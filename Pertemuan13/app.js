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

const inputCariIjazah = document.getElementById("inputCariIjazah");
const pilihIjazah = document.getElementById("pilihIjazah");
const filterEvent = document.getElementById("filterEvent");
const btnTerbitkan = document.getElementById("btnTerbitkan");
const btnKirim = document.getElementById("btnKirim");

// ---------- 2. Konfigurasi Smart Contract ----------
const alamatKontrak = "0x5FbDB2315678afecb367f032d93F642f64180aa3";

const abi = [
  "function adminKampus() view returns (address)",
  "function verifikasiIjazah(string _nomorIjazah) view returns (string namaPemilik, string programStudi, string hashDokumen, address mahasiswa, uint256 tanggalTerbit, bool isValid, string alasanPencabutan, uint256 waktuPencabutan)",
  "function lihatIjazahMahasiswa(address _mahasiswa) view returns (string[])",
  "function terbitkanIjazah(string _nomorIjazah, string _namaPemilik, string _programStudi, string _hashDokumen, address _mahasiswa)",
  "function cabutIjazah(string _nomorIjazah, string _alasan)",
  "event SertifikatDiterbitkan(string indexed nomorIjazah, string namaPemilik, string programStudi, address indexed mahasiswa)",
  "event SertifikatDicabut(string indexed nomorIjazah, string alasan, uint256 waktu)"
];

let provider = null;
let signer = null;
let kontrakBaca = null;
let kontrakTulis = null;
let akunAktif = null;

// Cache pemetaan hash nomorIjazah -> { nomor, nama, prodi }
const petaSertifikat = new Map();

function setStatusTx(pesan, tipe = "normal") {
  elTx.innerText = pesan;
  elTx.className = "tx-banner";
  if (tipe === "error") elTx.classList.add("tx-error");
  if (tipe === "success") elTx.classList.add("tx-success");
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

// ---------- 3. Pertemuan 9: Connect Wallet & Cek Jaringan ----------
async function hubungkanWallet() {
  if (!window.ethereum) {
    alert("MetaMask tidak terdeteksi. Pasang ekstensi MetaMask terlebih dahulu.");
    return;
  }

  try {
    await window.ethereum.request({ method: "eth_requestAccounts" });

    provider = new ethers.BrowserProvider(window.ethereum);
    const net = await provider.getNetwork();
    if (net.chainId !== 31337n) {
      setStatusTx("Jaringan salah! Pindahkan MetaMask ke Hardhat Local (Chain ID 31337).", "error");
      return;
    }

    signer = await provider.getSigner();
    akunAktif = await signer.getAddress();
    const saldoWei = await provider.getBalance(akunAktif);

    elAddress.innerText = akunAktif;
    elSaldo.innerText = `${Number(ethers.formatEther(saldoWei)).toFixed(4)} ETH`;
    btnConnect.innerText = `${akunAktif.slice(0, 6)}...${akunAktif.slice(-4)}`;

    kontrakBaca = new ethers.Contract(alamatKontrak, abi, provider);
    kontrakTulis = kontrakBaca.connect(signer);

    const adminOnChain = await kontrakBaca.adminKampus();
    elAdmin.innerText = adminOnChain;

    btnTerbitkan.disabled = false;
    btnKirim.disabled = false;

    setStatusTx("Wallet terhubung ke Hardhat Local. Siap melakukan transaksi.", "success");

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

  elStatus.innerHTML = `<span class="empty-state">Memeriksa data <strong>${nomorCari}</strong> di blockchain...</span>`;

  try {
    const data = await kontrakBaca.verifikasiIjazah(nomorCari);

    // Simpan ke peta lookup agar event pencabutan punya data nama & prodi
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
          <div class="verify-item-val" style="color: var(--danger);">${data.alasanPencabutan}</div>
        </div>
        <div>
          <div class="verify-item-label">Waktu Pencabutan</div>
          <div class="verify-item-val">${formatTanggal(data.waktuPencabutan)}</div>
        </div>
      `
      : "";

    elStatus.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
        <div>
          <span class="kartu-nomor">${nomorCari}</span>
          <strong style="margin-left: 8px; font-size: 1rem;">${data.namaPemilik}</strong>
        </div>
        ${badgeHtml}
      </div>
      <div class="verify-detail-grid">
        <div>
          <div class="verify-item-label">Program Studi</div>
          <div class="verify-item-val">${data.programStudi}</div>
        </div>
        <div>
          <div class="verify-item-label">Tanggal Terbit</div>
          <div class="verify-item-val">${formatTanggal(data.tanggalTerbit)}</div>
        </div>
        <div>
          <div class="verify-item-label">Hash Dokumen (IPFS)</div>
          <div class="verify-item-val mono">${data.hashDokumen}</div>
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
        Ijazah dengan nomor "${nomorCari}" tidak ditemukan atau belum terdaftar di smart contract.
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
      return;
    }

    const detailList = await Promise.all(
      daftarNomor.map((nomor) => kontrakBaca.verifikasiIjazah(nomor))
    );

    // Simpan seluruh sertifikat akun ke peta lookup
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
          ? `<div style="color: var(--danger);"><strong>Alasan Cabut:</strong> ${item.alasanPencabutan} (${formatTanggal(item.waktuPencabutan)})</div>`
          : "";

        return `
          <div class="kartu">
            <div class="kartu-top">
              <span class="kartu-nomor">${nomor}</span>
              ${statusBadge}
            </div>
            <div class="kartu-nama">${item.namaPemilik}</div>
            <div class="kartu-prodi">${item.programStudi}</div>
            <div class="kartu-meta">
              <div><strong>Hash IPFS:</strong> <span class="mono">${item.hashDokumen}</span></div>
              <div><strong>Terbit:</strong> ${formatTanggal(item.tanggalTerbit)}</div>
              ${catatanCabut}
            </div>
          </div>
        `;
      })
      .join("");

    const opsiValid = daftarNomor.filter((_, idx) => detailList[idx].isValid);
    if (opsiValid.length === 0) {
      pilihIjazah.innerHTML = `<option value="">-- Semua ijazah sudah dicabut --</option>`;
    } else {
      pilihIjazah.innerHTML =
        `<option value="">-- Pilih Nomor Ijazah Valid --</option>` +
        opsiValid.map((nomor) => `<option value="${nomor}">${nomor}</option>`).join("");
    }
  } catch (err) {
    elDaftar.innerHTML = `<p style="color: var(--danger);">Gagal memuat dashboard: pastikan kontrak sudah ter-deploy di alamat yang benar.</p>`;
    console.error(err);
  }
}

document.getElementById("btnRefresh").addEventListener("click", muatDashboard);

// ---------- 6. Form Write + Audit Validasi Ketat ----------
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

// ---------- 7. Live Feed Event (Dengan Nama & Prodi pada Pencabutan) ----------
function formatTeksPencabutan(hashNomor, alasan, waktu) {
  const info = petaSertifikat.get(hashNomor);
  const identitas = info
    ? `<strong>${info.nama}</strong> (${info.prodi})`
    : `Sertifikat <span class="mono">${hashNomor.slice(0, 10)}...</span>`;

  return `<strong style="color: var(--danger);">Pencabutan:</strong> ${identitas} — Alasan: "${alasan}" pada ${formatTanggal(waktu)}`;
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

  elFeed.innerHTML = "Memuat histori event...";
  const modeFilter = filterEvent.value;

  try {
    // Selalu muat event penerbitan untuk membangun peta hash nomorIjazah -> { nama, prodi }
    const evTerbitSemua = await kontrakBaca.queryFilter("SertifikatDiterbitkan", 0, "latest");

    // Jika ada akun mahasiswa yang belum ter-cache, ambil daftar nomornya agar pencabutan selalu punya nama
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
      const evCabut = await kontrakBaca.queryFilter("SertifikatDicabut", 0, "latest");

      const gabungan = [
        ...evTerbitSemua.map((e) => ({
          block: e.blockNumber,
          idx: e.index,
          teks: `<strong>Penerbitan:</strong> ${e.args.namaPemilik} (${e.args.programStudi}) → Wallet <span class="mono">${e.args.mahasiswa.slice(0, 10)}...</span>`
        })),
        ...evCabut.map((e) => {
          const hashNomor = e.args.nomorIjazah.hash || e.topics[1];
          return {
            block: e.blockNumber,
            idx: e.index,
            teks: formatTeksPencabutan(hashNomor, e.args.alasan, e.args.waktu)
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
          `<strong>Penerbitan:</strong> ${nama} (${prodi}) → Wallet <span class="mono">${mhs.slice(0, 10)}...</span>`,
          true
        );
      });

      kontrakBaca.on("SertifikatDicabut", (nomorIndexed, alasan, waktu, payload) => {
        const hashNomor = nomorIndexed?.hash || payload?.log?.topics?.[1] || "";
        renderItemFeed(formatTeksPencabutan(hashNomor, alasan, waktu), true);
      });
    } else {
      const targetAddress =
        modeFilter === "ADMIN"
          ? "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266"
          : "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";

      const filterTerbit = kontrakBaca.filters.SertifikatDiterbitkan(null, null, null, targetAddress);
      const hasil = await kontrakBaca.queryFilter(filterTerbit, 0, "latest");

      if (hasil.length === 0) {
        elFeed.innerHTML = `Belum ada event penerbitan untuk filter ${targetAddress.slice(0, 10)}...`;
      } else {
        elFeed.innerHTML = "";
        hasil.forEach((e) => {
          renderItemFeed(
            `<strong>Penerbitan Terfilter:</strong> ${e.args.namaPemilik} (${e.args.programStudi}) → <span class="mono">${e.args.mahasiswa}</span>`,
            false
          );
        });
      }

      kontrakBaca.on(filterTerbit, (_nomor, nama, prodi, mhs) => {
        renderItemFeed(
          `<strong>Penerbitan Terfilter:</strong> ${nama} (${prodi}) → <span class="mono">${mhs}</span>`,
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
  }
});