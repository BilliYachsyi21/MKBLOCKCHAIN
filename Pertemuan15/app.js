// ---------- 1. Referensi Elemen DOM ----------
const btnConnect = document.getElementById("btnConnect");
const elAddress = document.getElementById("address");
const elSaldo = document.getElementById("saldo");
const elAdmin = document.getElementById("admin");
const elStatus = document.getElementById("status");
const elDaftar = document.getElementById("daftar");
const elJumlah = document.getElementById("jumlah");
const elTx = document.getElementById("elTx");
const elFeed = document.getElementById("elFeed");

// [BARU P14] Elemen DOM Dokumen IPFS
const elDokumen = document.getElementById("dokumen");
const elSimpanDokumen = document.getElementById("elSimpanDokumen");
const pilihDokumenIjazah = document.getElementById("pilihDokumenIjazah");
const btnSimpanDokumen = document.getElementById("btnSimpanDokumen");

const inputCariIjazah = document.getElementById("inputCariIjazah");
const pilihIjazah = document.getElementById("pilihIjazah");
const filterEvent = document.getElementById("filterEvent");
const btnTerbitkan = document.getElementById("btnTerbitkan");
const btnKirim = document.getElementById("btnKirim");

// ---------- 2. Konfigurasi Smart Contract ----------
const alamatKontrak = "0x4eab64Ce0CA70F0c928C910186132C5A80Bd091c";

const abi = [
  "function adminKampus() view returns (address)",
  "function verifikasiIjazah(string _nomorIjazah) view returns (string namaPemilik, string programStudi, string hashDokumen, address mahasiswa, uint256 tanggalTerbit, bool isValid, string alasanPencabutan, uint256 waktuPencabutan)",
  "function lihatIjazahMahasiswa(address _mahasiswa) view returns (string[])",
  "function terbitkanIjazah(string _nomorIjazah, string _namaPemilik, string _programStudi, string _hashDokumen, address _mahasiswa)",
  "function cabutIjazah(string _nomorIjazah, string _alasan)",
  "event SertifikatDiterbitkan(string indexed nomorIjazah, string namaPemilik, string programStudi, address indexed mahasiswa)",
  "event SertifikatDicabut(string indexed nomorIjazah, string alasan, uint256 waktu)",
  // [BARU P14] Fungsi & Event IPFS
  "function dokumenIjazah(string _nomorIjazah) view returns (string)",
  "function simpanDokumen(string _nomorIjazah, string _cid)",
  "event DokumenDitautkan(string indexed nomorIjazah, string cid, address pelaku)"
];

let provider = null;
let signer = null;
let kontrakBaca = null;
let kontrakTulis = null;
let akunAktif = null;

// Cache pemetaan hash nomorIjazah -> { nomor, nama, prodi }
const petaSertifikat = new Map();

function escapeHtml(teks) {
  return String(teks)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function setStatusTx(pesan, tipe = "normal") {
  elTx.innerText = pesan;
  elTx.className = "tx-banner";
  if (tipe === "error") elTx.classList.add("tx-error");
  if (tipe === "success") elTx.classList.add("tx-success");
}

function setStatusBanner(el, pesan, tipe = "normal") {
  el.innerText = pesan;
  el.className = "tx-banner";
  if (tipe === "error") el.classList.add("tx-error");
  if (tipe === "success") el.classList.add("tx-success");
}

function formatTanggal(unixSeconds) {
  const angka = Number(unixSeconds);
  if (!angka) return "-";
  return new Date(angka * 1000).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

// ---------- 3. Connect Wallet & Cek Jaringan Sepolia ----------
async function hubungkanWallet() {
  if (!window.ethereum) {
    alert("MetaMask tidak terdeteksi. Pasang ekstensi MetaMask terlebih dahulu.");
    return;
  }

  try {
    await window.ethereum.request({ method: "eth_requestAccounts" });

    provider = new ethers.BrowserProvider(window.ethereum);
    const net = await provider.getNetwork();
    if (net.chainId !== 11155111n) {
      setStatusTx("Jaringan salah! Pindahkan MetaMask ke Ethereum Sepolia (Chain ID 11155111).", "error");
      return;
    }

    signer = await provider.getSigner();
    akunAktif = await signer.getAddress();
    const saldoWei = await provider.getBalance(akunAktif);

    elAddress.innerText = akunAktif;
    elSaldo.innerText = `${Number(ethers.formatEther(saldoWei)).toFixed(4)} SepoliaETH`;
    btnConnect.innerText = `${akunAktif.slice(0, 6)}...${akunAktif.slice(-4)}`;

    kontrakBaca = new ethers.Contract(alamatKontrak, abi, provider);
    kontrakTulis = kontrakBaca.connect(signer);

    const adminOnChain = await kontrakBaca.adminKampus();
    elAdmin.innerText = adminOnChain;

    btnTerbitkan.disabled = false;
    btnKirim.disabled = false;
    btnSimpanDokumen.disabled = false;

    setStatusTx("Wallet terhubung ke Ethereum Sepolia. Siap melakukan transaksi.", "success");

    await Promise.all([
      muatDashboard(),
      verifikasiSatuIjazah(),
      muatFeed()
    ]);
  } catch (err) {
    setStatusTx("Koneksi wallet dibatalkan: " + (err.reason || err.message), "error");
  }
}

btnConnect.addEventListener("click", hubungkanWallet);

// ---------- 4. Verifikasi Bebas Berdasarkan Input Nomor ----------
async function verifikasiSatuIjazah() {
  if (!kontrakBaca) {
    elStatus.innerHTML = `<span class="empty-state">Hubungkan wallet terlebih dahulu untuk membaca smart contract.</span>`;
    return;
  }

  const nomorCari = inputCariIjazah.value.trim().toUpperCase();
  inputCariIjazah.value = nomorCari;

  if (!nomorCari) {
    elStatus.innerHTML = `<span style="color: var(--danger); font-weight: 600;">Masukkan nomor ijazah yang ingin diverifikasi (contoh: IJZ-2026-001).</span>`;
    return;
  }

  elStatus.innerHTML = `<span class="empty-state">Memeriksa data <strong>${escapeHtml(nomorCari)}</strong> di blockchain...</span>`;

  try {
    const [data, cidIpfs] = await Promise.all([
      kontrakBaca.verifikasiIjazah(nomorCari),
      kontrakBaca.dokumenIjazah(nomorCari).catch(() => "")
    ]);

    petaSertifikat.set(ethers.id(nomorCari), {
      nomor: nomorCari,
      nama: data.namaPemilik,
      prodi: data.programStudi
    });

    const badgeHtml = data.isValid
      ? `<span class="badge badge-valid">VALID • TERVERIFIKASI</span>`
      : `<span class="badge badge-revoked">DICABUT</span>`;

    const infoCabutHtml = !data.isValid
      ? `
        <div>
          <div class="verify-item-label">Alasan Pencabutan</div>
          <div class="verify-item-val" style="color: var(--danger);">${escapeHtml(data.alasanPencabutan)}</div>
        </div>
        <div>
          <div class="verify-item-label">Waktu Pencabutan</div>
          <div class="verify-item-val">${formatTanggal(data.waktuPencabutan)}</div>
        </div>
      `
      : "";

    const infoCidHtml = cidIpfs
      ? `<a href="https://gateway.pinata.cloud/ipfs/${escapeHtml(cidIpfs)}" target="_blank" style="color: var(--accent); text-decoration: underline;">Buka Dokumen IPFS (${escapeHtml(cidIpfs.slice(0, 14))}...)</a>`
      : `<span style="color: var(--text-muted);">Belum ditautkan</span>`;

    elStatus.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
        <div>
          <span class="kartu-nomor">${escapeHtml(nomorCari)}</span>
          <strong style="margin-left: 8px; font-size: 1rem;">${escapeHtml(data.namaPemilik)}</strong>
        </div>
        ${badgeHtml}
      </div>
      <div class="verify-detail-grid">
        <div>
          <div class="verify-item-label">Program Studi</div>
          <div class="verify-item-val">${escapeHtml(data.programStudi)}</div>
        </div>
        <div>
          <div class="verify-item-label">Tanggal Terbit</div>
          <div class="verify-item-val">${formatTanggal(data.tanggalTerbit)}</div>
        </div>
        <div>
          <div class="verify-item-label">Hash Dokumen Awal</div>
          <div class="verify-item-val mono">${escapeHtml(data.hashDokumen)}</div>
        </div>
        <div>
          <div class="verify-item-label">Dokumen IPFS (P14)</div>
          <div class="verify-item-val mono">${infoCidHtml}</div>
        </div>
        <div>
          <div class="verify-item-label">Wallet Pemilik</div>
          <div class="verify-item-val mono">${data.mahasiswa}</div>
        </div>
        ${infoCabutHtml}
      </div>
    `;
  } catch (err) {
    elStatus.innerHTML = `
      <div style="color: var(--danger); font-weight: 600;">
        Ijazah dengan nomor "${escapeHtml(nomorCari)}" tidak ditemukan atau belum terdaftar di smart contract.
      </div>
    `;
  }
}

document.getElementById("btnMuat").addEventListener("click", verifikasiSatuIjazah);
inputCariIjazah.addEventListener("keydown", (e) => {
  if (e.key === "Enter") verifikasiSatuIjazah();
});

// ---------- 5. Dashboard Banyak Data (Promise.all) ----------
async function muatDashboard() {
  if (!kontrakBaca || !akunAktif) return;

  elDaftar.innerHTML = `<p class="empty-state">Memuat daftar ijazah dari blockchain...</p>`;

  try {
    const daftarNomor = await kontrakBaca.lihatIjazahMahasiswa(akunAktif);
    elJumlah.innerText = `${daftarNomor.length} Sertifikat`;

    if (daftarNomor.length === 0) {
      elDaftar.innerHTML = `<p class="empty-state">Belum ada ijazah yang terdaftar untuk alamat wallet ini.</p>`;
      pilihIjazah.innerHTML = `<option value="">-- Tidak ada ijazah valid pada akun ini --</option>`;
      pilihDokumenIjazah.innerHTML = `<option value="">-- Tidak ada ijazah pada akun ini --</option>`;
      return;
    }

    const detailList = await Promise.all(
      daftarNomor.map((nomor) => kontrakBaca.verifikasiIjazah(nomor))
    );

    daftarNomor.forEach((nomor, idx) => {
      petaSertifikat.set(ethers.id(nomor), {
        nomor,
        nama: detailList[idx].namaPemilik,
        prodi: detailList[idx].programStudi
      });
    });

    elDaftar.innerHTML = detailList
      .map((item, idx) => {
        const nomor = daftarNomor[idx];
        const statusBadge = item.isValid
          ? `<span class="badge badge-valid">Valid</span>`
          : `<span class="badge badge-revoked">Dicabut</span>`;

        const catatanCabut = !item.isValid
          ? `<div style="color: var(--danger);"><strong>Alasan Cabut:</strong> ${escapeHtml(item.alasanPencabutan)} (${formatTanggal(item.waktuPencabutan)})</div>`
          : "";

        return `
          <div class="kartu">
            <div class="kartu-top">
              <span class="kartu-nomor">${escapeHtml(nomor)}</span>
              ${statusBadge}
            </div>
            <div class="kartu-nama">${escapeHtml(item.namaPemilik)}</div>
            <div class="kartu-prodi">${escapeHtml(item.programStudi)}</div>
            <div class="kartu-meta">
              <div><strong>Hash IPFS:</strong> <span class="mono">${escapeHtml(item.hashDokumen)}</span></div>
              <div><strong>Terbit:</strong> ${formatTanggal(item.tanggalTerbit)}</div>
              ${catatanCabut}
            </div>
          </div>
        `;
      })
      .join("");

    // Isi dropdown Pencabutan (hanya yang valid)
    const opsiValid = daftarNomor.filter((_, idx) => detailList[idx].isValid);
    if (opsiValid.length === 0) {
      pilihIjazah.innerHTML = `<option value="">-- Semua ijazah sudah dicabut --</option>`;
    } else {
      pilihIjazah.innerHTML =
        `<option value="">-- Pilih Nomor Ijazah Valid --</option>` +
        opsiValid.map((nomor) => `<option value="${nomor}">${nomor}</option>`).join("");
    }

    // [BARU P14] Isi dropdown Dokumen IPFS
    pilihDokumenIjazah.innerHTML =
      `<option value="">-- Pilih Nomor Ijazah --</option>` +
      daftarNomor
        .map((nomor, idx) => `<option value="${nomor}">${nomor} — ${escapeHtml(detailList[idx].namaPemilik)}</option>`)
        .join("");

    // Otomatis muat dokumen item pertama jika ada
    if (daftarNomor.length > 0) {
      pilihDokumenIjazah.value = daftarNomor[0];
      await muatDokumen(daftarNomor[0]);
    }
  } catch (err) {
    elDaftar.innerHTML = `<p style="color: var(--danger);">Gagal memuat dashboard: pastikan kontrak sudah ter-deploy di alamat yang benar.</p>`;
    console.error(err);
  }
}

document.getElementById("btnRefresh").addEventListener("click", muatDashboard);

// ---------- 6. Form Write: Terbitkan & Cabut ----------
async function prosesTerbitkanIjazah() {
  if (!kontrakTulis) {
    setStatusTx("Hubungkan wallet terlebih dahulu!", "error");
    return;
  }

  const nomor = document.getElementById("inputNomorBaru").value.trim().toUpperCase();
  const nama = document.getElementById("inputNamaBaru").value.trim();
  const prodi = document.getElementById("inputProdiBaru").value.trim();
  const hashDok = document.getElementById("inputHashBaru").value.trim();
  const alamatMhs = document.getElementById("inputMhsBaru").value.trim();

  if (!nomor || !nama || !prodi || !hashDok || !alamatMhs) {
    setStatusTx("Validasi Gagal: Semua kolom penerbitan wajib diisi!", "error");
    return;
  }

  if (!/^IJZ-\d{4}-\d{3}$/.test(nomor)) {
    setStatusTx("Validasi Gagal: Format nomor harus IJZ-YYYY-NNN (contoh: IJZ-2026-005).", "error");
    return;
  }

  if (!ethers.isAddress(alamatMhs)) {
    setStatusTx("Validasi Gagal: Alamat wallet mahasiswa tidak valid!", "error");
    return;
  }

  try {
    setStatusTx("Menunggu tanda tangan transaksi penerbitan di MetaMask...");
    const tx = await kontrakTulis.terbitkanIjazah(nomor, nama, prodi, hashDok, alamatMhs);

    setStatusTx(`Transaksi dikirim (${tx.hash.slice(0, 12)}...), menunggu konfirmasi block...`);
    const receipt = await tx.wait();

    if (receipt.status === 1) {
      petaSertifikat.set(ethers.id(nomor), { nomor, nama, prodi });
      setStatusTx(`Berhasil menerbitkan ${nomor}! Hash Tx: ${tx.hash}`, "success");

      document.getElementById("inputNomorBaru").value = "";
      document.getElementById("inputNamaBaru").value = "";
      document.getElementById("inputProdiBaru").value = "";
      document.getElementById("inputHashBaru").value = "";
      inputCariIjazah.value = nomor;

      await Promise.all([muatDashboard(), verifikasiSatuIjazah()]);
    } else {
      setStatusTx("Transaksi gagal (revert) di jaringan.", "error");
    }
  } catch (err) {
    if (err.code === 4001 || err.code === "ACTION_REJECTED") {
      setStatusTx("Transaksi penerbitan dibatalkan pengguna di MetaMask.", "error");
    } else {
      setStatusTx("Gagal menerbitkan: " + (err.reason || "Pastikan akun Anda adalah Admin Kampus & nomor belum terdaftar."), "error");
    }
  }
}

btnTerbitkan.addEventListener("click", prosesTerbitkanIjazah);

async function prosesCabutIjazah() {
  if (!kontrakTulis) {
    setStatusTx("Hubungkan wallet terlebih dahulu!", "error");
    return;
  }

  const nomor = pilihIjazah.value.trim();
  const alasan = document.getElementById("inputAlasan").value.trim();

  if (!nomor) {
    setStatusTx("Validasi Gagal: Pilih nomor ijazah yang akan dicabut terlebih dahulu.", "error");
    return;
  }

  if (!alasan) {
    setStatusTx("Validasi Gagal: Alasan pencabutan wajib diisi!", "error");
    return;
  }

  try {
    setStatusTx("Menunggu tanda tangan transaksi pencabutan di MetaMask...");
    const tx = await kontrakTulis.cabutIjazah(nomor, alasan);

    setStatusTx(`Transaksi dikirim (${tx.hash.slice(0, 12)}...), menunggu konfirmasi block...`);
    const receipt = await tx.wait();

    if (receipt.status === 1) {
      setStatusTx(`Ijazah ${nomor} berhasil dicabut! Hash Tx: ${tx.hash}`, "success");
      document.getElementById("inputAlasan").value = "";
      inputCariIjazah.value = nomor;

      await Promise.all([muatDashboard(), verifikasiSatuIjazah()]);
    } else {
      setStatusTx("Transaksi pencabutan gagal (revert).", "error");
    }
  } catch (err) {
    if (err.code === 4001 || err.code === "ACTION_REJECTED") {
      setStatusTx("Transaksi pencabutan dibatalkan pengguna di MetaMask.", "error");
    } else {
      setStatusTx("Gagal mencabut: " + (err.reason || "Hanya Admin Kampus yang dapat mencabut ijazah."), "error");
    }
  }
}

btnKirim.addEventListener("click", prosesCabutIjazah);

// ---------- 7. [BARU P14] Simpan & Tampilkan Dokumen IPFS ----------
async function kirimDokumen(event) {
  event.preventDefault();
  if (!kontrakTulis) {
    setStatusBanner(elSimpanDokumen, "Hubungkan wallet terlebih dahulu!", "error");
    return;
  }

  const nomor = pilihDokumenIjazah.value.trim();
  const cid = document.getElementById("inputCid").value.trim();

  if (!nomor || !cid) {
    setStatusBanner(elSimpanDokumen, "Validasi Gagal: Pilih nomor ijazah dan isi CID IPFS dulu.", "error");
    return;
  }

  try {
    setStatusBanner(elSimpanDokumen, "Menunggu tanda tangan transaksi simpanDokumen di MetaMask...");
    const tx = await kontrakTulis.simpanDokumen(nomor, cid);

    setStatusBanner(elSimpanDokumen, `Transaksi dikirim (${tx.hash.slice(0, 12)}...), menunggu konfirmasi...`);
    const receipt = await tx.wait();

    if (receipt.status === 1) {
      setStatusBanner(elSimpanDokumen, `Berhasil! CID tersimpan on-chain. Hash Tx: ${tx.hash}`, "success");
      document.getElementById("inputCid").value = "";
      await Promise.all([muatDokumen(nomor), verifikasiSatuIjazah()]);
    } else {
      setStatusBanner(elSimpanDokumen, "Gagal (revert) — cek aturan di smart contract.", "error");
    }
  } catch (err) {
    if (err.code === 4001 || err.code === "ACTION_REJECTED") {
      setStatusBanner(elSimpanDokumen, "Transaksi dibatalkan pengguna di MetaMask.", "error");
    } else if (String(err.message || err).includes("Hanya Admin")) {
      setStatusBanner(elSimpanDokumen, "Ditolak: Hanya Admin Kampus yang boleh menautkan CID dokumen!", "error");
    } else if (String(err.message || err).includes("tidak ditemukan")) {
      setStatusBanner(elSimpanDokumen, "Ditolak: Nomor ijazah tidak ditemukan di sistem!", "error");
    } else {
      setStatusBanner(elSimpanDokumen, "Gagal menyimpan CID: " + (err.reason || err.message), "error");
    }
  }
}

document.getElementById("formDokumen").addEventListener("submit", kirimDokumen);

async function muatDokumen(nomorIjazah) {
  if (!kontrakBaca) {
    elDokumen.innerHTML = `<span class="empty-state">Hubungkan wallet terlebih dahulu untuk membaca CID dari contract.</span>`;
    return;
  }

  if (!nomorIjazah) {
    elDokumen.innerHTML = `<span class="empty-state">Pilih nomor ijazah terlebih dahulu.</span>`;
    return;
  }

  elDokumen.innerHTML = `<span class="empty-state">Membaca CID on-chain untuk <strong>${escapeHtml(nomorIjazah)}</strong>...</span>`;

  try {
    const cid = await kontrakBaca.dokumenIjazah(nomorIjazah);
    if (!cid) {
      elDokumen.innerHTML = `<span class="empty-state">Belum ada dokumen IPFS yang ditautkan untuk <strong>${escapeHtml(nomorIjazah)}</strong>.</span>`;
      return;
    }

    const cidAman = escapeHtml(cid);
    elDokumen.innerHTML = `
      <div>
        <div style="margin-bottom: 10px;">
          <span class="kartu-nomor">${escapeHtml(nomorIjazah)}</span>
          <span class="badge badge-valid" style="margin-left: 6px;">TERTAUT IPFS</span>
        </div>
        <a href="https://gateway.pinata.cloud/ipfs/${cidAman}" target="_blank" class="ipfs-link">
          Buka Dokumen (Pinata Gateway) &nearr;
        </a>
        <div style="margin-top: 6px;">
          <a href="https://ipfs.io/ipfs/${cidAman}" target="_blank" style="font-size: 0.78rem; color: var(--accent);">
            Alternatif Gateway: ipfs.io &nearr;
          </a>
        </div>
        <div class="verify-item-label" style="margin-top: 12px;">CID On-Chain</div>
        <div class="verify-item-val mono">${cidAman}</div>
      </div>
    `;
  } catch (err) {
    elDokumen.innerHTML = `<span style="color: var(--danger);">Gagal membaca CID: pastikan kontrak sudah di-deploy ulang dengan fungsi dokumenIjazah.</span>`;
    console.error(err);
  }
}

document.getElementById("btnMuatDokumen").addEventListener("click", () => {
  muatDokumen(pilihDokumenIjazah.value);
});

pilihDokumenIjazah.addEventListener("change", (e) => {
  muatDokumen(e.target.value);
});

// ---------- 8. Live Feed Event (Terbit, Cabut & DokumenDitautkan) ----------
function formatTeksPencabutan(hashNomor, alasan, waktu) {
  const info = petaSertifikat.get(hashNomor);
  const identitas = info
    ? `<strong>${escapeHtml(info.nama)}</strong> (${escapeHtml(info.prodi)})`
    : `Sertifikat <span class="mono">${hashNomor.slice(0, 10)}...</span>`;

  return `<strong style="color: var(--danger);">Pencabutan:</strong> ${identitas} — Alasan: "${escapeHtml(alasan)}" pada ${formatTanggal(waktu)}`;
}

function formatTeksDokumen(hashNomor, cid, pelaku) {
  const info = petaSertifikat.get(hashNomor);
  const identitas = info
    ? `<strong>${escapeHtml(info.nomor)}</strong> — ${escapeHtml(info.nama)} (${escapeHtml(info.prodi)})`
    : `Sertifikat <span class="mono">${hashNomor.slice(0, 10)}...</span>`;
  const cidAman = escapeHtml(cid);

  return `
    <strong style="color: var(--accent);">Dokumen Ditautkan:</strong> ${identitas}<br>
    <span style="font-size: 0.78rem; color: var(--text-muted);">
      Pelaku: <span class="mono">${pelaku.slice(0, 6)}...${pelaku.slice(-4)}</span> &middot;
      CID: <span class="mono">${cidAman}</span> &middot;
      <a href="https://gateway.pinata.cloud/ipfs/${cidAman}" target="_blank" style="color: var(--accent); font-weight: 600;">Buka Dokumen (IPFS)</a>
    </span>
  `;
}

function renderItemFeed(teks, isBaru = false) {
  const tag = isBaru
    ? `<span class="feed-tag-new">LIVE</span>`
    : `<span class="feed-tag-hist">HISTORI</span>`;
  const html = `<div class="item">${tag} ${teks}</div>`;

  if (elFeed.innerText.includes("Memuat histori") || elFeed.innerText.includes("Belum ada event")) {
    elFeed.innerHTML = "";
  }

  if (isBaru) {
    elFeed.insertAdjacentHTML("afterbegin", html);
  } else {
    elFeed.insertAdjacentHTML("beforeend", html);
  }
}

async function muatFeed() {
  if (!kontrakBaca) return;

  kontrakBaca.removeAllListeners("SertifikatDiterbitkan");
  kontrakBaca.removeAllListeners("SertifikatDicabut");
  kontrakBaca.removeAllListeners("DokumenDitautkan");

  elFeed.innerHTML = "Memuat histori event...";
  const modeFilter = filterEvent.value;

  try {
    const blokSekarang = await provider.getBlockNumber();
    const dariBlok = Math.max(0, blokSekarang - 5000);

    const evTerbitSemua = await kontrakBaca.queryFilter("SertifikatDiterbitkan", dariBlok, "latest");

    const daftarMhsUnik = [...new Set(evTerbitSemua.map((e) => e.args.mahasiswa))];
    await Promise.all(
      daftarMhsUnik.map(async (mhs) => {
        try {
          const nomorList = await kontrakBaca.lihatIjazahMahasiswa(mhs);
          const detailList = await Promise.all(nomorList.map((n) => kontrakBaca.verifikasiIjazah(n)));
          nomorList.forEach((n, i) => {
            petaSertifikat.set(ethers.id(n), {
              nomor: n,
              nama: detailList[i].namaPemilik,
              prodi: detailList[i].programStudi
            });
          });
        } catch (_) {}
      })
    );

    if (modeFilter === "SEMUA") {
      const [evCabut, evDokumen] = await Promise.all([
        kontrakBaca.queryFilter("SertifikatDicabut", dariBlok, "latest"),
        kontrakBaca.queryFilter("DokumenDitautkan", dariBlok, "latest")
      ]);

      const gabungan = [
        ...evTerbitSemua.map((e) => ({
          block: e.blockNumber,
          idx: e.index,
          teks: `<strong>Penerbitan:</strong> ${escapeHtml(e.args.namaPemilik)} (${escapeHtml(e.args.programStudi)}) → Wallet <span class="mono">${e.args.mahasiswa.slice(0, 10)}...</span>`
        })),
        ...evCabut.map((e) => {
          const hashNomor = e.args.nomorIjazah.hash || e.topics[1];
          return {
            block: e.blockNumber,
            idx: e.index,
            teks: formatTeksPencabutan(hashNomor, e.args.alasan, e.args.waktu)
          };
        }),
        ...evDokumen.map((e) => {
          const hashNomor = e.args.nomorIjazah.hash || e.topics[1];
          return {
            block: e.blockNumber,
            idx: e.index,
            teks: formatTeksDokumen(hashNomor, e.args.cid, e.args.pelaku)
          };
        })
      ].sort((a, b) => a.block - b.block || a.idx - b.idx);

      if (gabungan.length === 0) {
        elFeed.innerHTML = "Belum ada event tercatat di blockchain.";
      } else {
        elFeed.innerHTML = "";
        gabungan.forEach((item) => renderItemFeed(item.teks, false));
      }

      kontrakBaca.on("SertifikatDiterbitkan", (_nomor, nama, prodi, mhs) => {
        renderItemFeed(
          `<strong>Penerbitan:</strong> ${escapeHtml(nama)} (${escapeHtml(prodi)}) → Wallet <span class="mono">${mhs.slice(0, 10)}...</span>`,
          true
        );
      });

      kontrakBaca.on("SertifikatDicabut", (nomorIndexed, alasan, waktu, payload) => {
        const hashNomor = nomorIndexed?.hash || payload?.log?.topics?.[1] || "";
        renderItemFeed(formatTeksPencabutan(hashNomor, alasan, waktu), true);
      });

      kontrakBaca.on("DokumenDitautkan", (nomorIndexed, cid, pelaku, payload) => {
        const hashNomor = nomorIndexed?.hash || payload?.log?.topics?.[1] || "";
        renderItemFeed(formatTeksDokumen(hashNomor, cid, pelaku), true);
      });
    } else {
      const targetAddress =
        modeFilter === "ADMIN"
          ? "0xDBf810Cc24A19c92fDCF91E7C92c16CCd0570aE8"
          : "0x157617E9869217C28479522423D54A2018FE1BB6";

      const filterTerbit = kontrakBaca.filters.SertifikatDiterbitkan(null, null, null, targetAddress);
      const hasil = await kontrakBaca.queryFilter(filterTerbit, dariBlok, "latest");

      if (hasil.length === 0) {
        elFeed.innerHTML = `Belum ada event penerbitan untuk filter ${targetAddress.slice(0, 10)}...`;
      } else {
        elFeed.innerHTML = "";
        hasil.forEach((e) => {
          renderItemFeed(
            `<strong>Penerbitan Terfilter:</strong> ${escapeHtml(e.args.namaPemilik)} (${escapeHtml(e.args.programStudi)}) → <span class="mono">${e.args.mahasiswa}</span>`,
            false
          );
        });
      }

      kontrakBaca.on(filterTerbit, (_nomor, nama, prodi, mhs) => {
        renderItemFeed(
          `<strong>Penerbitan Terfilter:</strong> ${escapeHtml(nama)} (${escapeHtml(prodi)}) → <span class="mono">${mhs}</span>`,
          true
        );
      });
    }
  } catch (err) {
    elFeed.innerHTML = "Gagal memuat histori event.";
    console.error(err);
  }
}

filterEvent.addEventListener("change", muatFeed);

window.addEventListener("beforeunload", () => {
  if (kontrakBaca) {
    kontrakBaca.removeAllListeners("SertifikatDiterbitkan");
    kontrakBaca.removeAllListeners("SertifikatDicabut");
    kontrakBaca.removeAllListeners("DokumenDitautkan");
  }
});