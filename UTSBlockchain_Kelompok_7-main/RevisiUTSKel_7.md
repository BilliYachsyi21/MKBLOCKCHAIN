# 🎓 CertiChain: Sistem Verifikasi Sertifikat & Ijazah Digital Berbasis Blockchain

Proyek ini merupakan **Tugas Ujian Tengah Semester (UTS)** Mata Kuliah **Teknolgi & Rekayasa Blockchain (Berbasis Proyek)** yang telah diperbaiki sesuai panduan revisi UTS.


## 👥 Anggota Kelompok 7
- **Akhmad Febri Dimyati** (2530801094)
- **Moh. Ni'am Billi Yachsyi** (2530801024)
- **Agung Dwi Jaya** (2530801093)
- **Jouvan Labib** (2530801089)

## 📌 Informasi Proyek & Deployment
* **Mata Kuliah:** Teknologi & Rekayasa Blockchain
* **Dosen Pengampu:** Mohamad Firdaus, M.Kom.
* **Nama Kontrak:** `CertiChain`
* **File Contract:** `CertiChain.sol`
* **Compiler Solidity:** `v0.8.20`
* **Alamat Kontrak (Deployment):** `0x5B38Da6a701c568545dCfcB03FcB875f56beddC4`

## 📜 Kode Smart Contract (`CertiChain.sol`)

Berikut adalah kode sumber Smart Contract `CertiChain` versi 2.0 yang telah diperbaiki mencakup validasi input, mapping alamat mahasiswa, serta penyimpanan alasan dan timestamp pencabutan secara *on-chain*:

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title CertiChain
 * @notice Sistem Verifikasi Sertifikat dan Ijazah Digital Berbasis Blockchain
 */
contract CertiChain {

    // ------------------------------------------------------------------------
    // 1. ENUM & STRUCT
    // ------------------------------------------------------------------------

    enum StatusSertifikat {
        Valid,
        Dicabut
    }

    struct DataSertifikat {
        string namaPemilik;
        string programStudi;
        string hashDokumen;
        address mahasiswa; // Tambahan: menyimpan dompet mahasiswa di struct
        uint256 tanggalTerbit;
        StatusSertifikat status;

        // Revisi 7.P1
        string alasanPencabutan;
        uint256 waktuPencabutan;
    }

    // ------------------------------------------------------------------------
    // 2. STATE VARIABLES & MAPPING
    // ------------------------------------------------------------------------

    address public adminKampus;

    // Nomor ijazah => data ijazah
    mapping(string => DataSertifikat) public daftarSertifikat;

    // Revisi 7.2 (private/internal agar getter tidak bentrok)
    mapping(address => string[]) private sertifikatMilik;

    // ------------------------------------------------------------------------
    // 3. EVENTS
    // ------------------------------------------------------------------------

    event SertifikatDiterbitkan(
        string indexed nomorIjazah,
        string namaPemilik,
        string programStudi,
        address indexed mahasiswa
    );

    event SertifikatDicabut(
        string indexed nomorIjazah,
        string alasan,
        uint256 waktu
    );

    // ------------------------------------------------------------------------
    // 4. MODIFIER
    // ------------------------------------------------------------------------

    modifier onlyAdmin() {
        require(
            msg.sender == adminKampus,
            "Error: Hanya Admin Kampus yang memiliki akses!"
        );
        _;
    }

    // ------------------------------------------------------------------------
    // 5. CONSTRUCTOR
    // ------------------------------------------------------------------------

    constructor() {
        adminKampus = msg.sender;
    }

    // ------------------------------------------------------------------------
    // 6. FUNGSI PENERBITAN IJAZAH
    // ------------------------------------------------------------------------

    function terbitkanIjazah(
        string memory _nomorIjazah,
        string memory _namaPemilik,
        string memory _programStudi,
        string memory _hashDokumen,
        address _mahasiswa
    ) external onlyAdmin {

        // Validasi nomor ijazah
        require(
            bytes(_nomorIjazah).length > 0,
            "Error: Nomor Ijazah tidak boleh kosong!"
        );

        // Memastikan nomor ijazah belum digunakan
        require(
            bytes(daftarSertifikat[_nomorIjazah].namaPemilik).length == 0,
            "Error: Nomor Ijazah sudah terdaftar!"
        );

        // Revisi 7.1
        require(
            bytes(_namaPemilik).length > 0,
            "Nama pemilik wajib diisi"
        );

        require(
            bytes(_programStudi).length > 0,
            "Program studi wajib diisi"
        );

        require(
            bytes(_hashDokumen).length > 0,
            "Hash dokumen wajib diisi"
        );

        // Revisi 7.2
        require(
            _mahasiswa != address(0),
            "Error: Alamat mahasiswa tidak boleh kosong!"
        );

        // Menyimpan data ijazah
        daftarSertifikat[_nomorIjazah] = DataSertifikat({
            namaPemilik: _namaPemilik,
            programStudi: _programStudi,
            hashDokumen: _hashDokumen,
            mahasiswa: _mahasiswa,
            tanggalTerbit: block.timestamp,
            status: StatusSertifikat.Valid,
            alasanPencabutan: "",
            waktuPencabutan: 0
        });

        // Menambahkan nomor ijazah ke daftar milik mahasiswa
        sertifikatMilik[_mahasiswa].push(_nomorIjazah);

        emit SertifikatDiterbitkan(
            _nomorIjazah,
            _namaPemilik,
            _programStudi,
            _mahasiswa
        );
    }

    // ------------------------------------------------------------------------
    // 7. FUNGSI PENCABUTAN IJAZAH
    // ------------------------------------------------------------------------

    function cabutIjazah(
        string memory _nomorIjazah,
        string memory _alasan
    ) external onlyAdmin {

        // Memastikan ijazah terdaftar
        require(
            bytes(daftarSertifikat[_nomorIjazah].namaPemilik).length > 0,
            "Error: Nomor Ijazah tidak ditemukan!"
        );

        // Memastikan ijazah masih valid
        require(
            daftarSertifikat[_nomorIjazah].status == StatusSertifikat.Valid,
            "Error: Ijazah sudah dalam status dicabut!"
        );

        // Validasi alasan pencabutan
        require(
            bytes(_alasan).length > 0,
            "Error: Alasan pencabutan wajib diisi!"
        );

        // Mengubah status & mencatat info pencabutan
        daftarSertifikat[_nomorIjazah].status = StatusSertifikat.Dicabut;
        daftarSertifikat[_nomorIjazah].alasanPencabutan = _alasan;
        daftarSertifikat[_nomorIjazah].waktuPencabutan = block.timestamp;

        emit SertifikatDicabut(
            _nomorIjazah,
            _alasan,
            block.timestamp
        );
    }

    // ------------------------------------------------------------------------
    // 8. VERIFIKASI IJAZAH
    // ------------------------------------------------------------------------

    function verifikasiIjazah(
        string memory _nomorIjazah
    )
        external
        view
        returns (
            string memory namaPemilik,
            string memory programStudi,
            string memory hashDokumen,
            address mahasiswa,
            uint256 tanggalTerbit,
            bool isValid,
            string memory alasanPencabutan,
            uint256 waktuPencabutan
        )
    {
        require(
            bytes(daftarSertifikat[_nomorIjazah].namaPemilik).length > 0,
            "Error: Ijazah tidak terdaftar di sistem!"
        );

        DataSertifikat memory cert = daftarSertifikat[_nomorIjazah];
        bool statusValid = (cert.status == StatusSertifikat.Valid);

        return (
            cert.namaPemilik,
            cert.programStudi,
            cert.hashDokumen,
            cert.mahasiswa,
            cert.tanggalTerbit,
            statusValid,
            cert.alasanPencabutan,
            cert.waktuPencabutan
        );
    }

    // ------------------------------------------------------------------------
    // 9. MELIHAT DAFTAR IJAZAH MILIK MAHASISWA
    // ------------------------------------------------------------------------

    function lihatIjazahMahasiswa(
        address _mahasiswa
    )
        external
        view
        returns (string[] memory)
    {
        require(
            _mahasiswa != address(0),
            "Error: Alamat mahasiswa tidak valid!"
        );

        return sertifikatMilik[_mahasiswa];
    }
}
```

## 🚀 Pengujian & Demonstrasi Fungsi Revisi

Berikut adalah dokumentasi hasil perbaikan dan demonstrasi pengujian fungsi-fungsi Smart Contract `CertiChain` di Remix IDE:

### 1. Compilation & Deployment Success
Menampilkan bukti bahwa Smart Contract `CertiChain.sol` berhasil di-compile tanpa error pada compiler `0.8.20` dan sukses di-deploy oleh akun Admin Kampus.

> **Dokumentasi Deployment:**

![Deploy](image.png)


### 2. Fungsi `terbitkanIjazah` (Happy Path & Validasi Input)
Penerbitan ijazah baru oleh **Admin Kampus** yang mencatat nama pemilik, program studi, hash IPFS dokumen, serta mengaitkan langsung ke alamat dompet mahasiswa penerima.

* **Fungsi:** `terbitkanIjazah(string _nomorIjazah, string _namaPemilik, string _programStudi, string _hashDokumen, address _mahasiswa)`
* **Akses:** Hanya Admin Kampus (`onlyAdmin`)

> **Dokumentasi Penerbitan Ijazah:**

![Terbitkkan Ijazah](<Screen Recording 2026-11-01 200909.gif>)


### 3. Fungsi `lihatIjazahMahasiswa` (Getter Mapping Address)
Fungsi *view/read-only* untuk menampilkan daftar seluruh nomor ijazah yang dimiliki oleh suatu alamat dompet mahasiswa secara instan dan bebas biaya *gas* (Free Gas).

* **Fungsi:** `lihatIjazahMahasiswa(address _mahasiswa)`
* **Output:** Array String `["IJZ-2026-001"]`

> **Dokumentasi View Ijazah Mahasiswa:**

![Lihat Ijazah](<Screen Recording 2026-11-01 201043.gif>)


### 4. Pengujian Keamanan & Simulasi Serangan (Revert Checks)
Pengujian skenario kegagalan (*negative test*) untuk membuktikan keandalan validasi kontrak:
1. **Akses Non-Admin:** Akun selain Admin memanggil `terbitkanIjazah` $\rightarrow$ Revert: `"Error: Hanya Admin Kampus yang memiliki akses!"`
2. **Input Kosong:** Memanggil `terbitkanIjazah` dengan nama/prodi/hash kosong $\rightarrow$ Revert: `"Nama pemilik wajib diisi"`
3. **Alamat Nol (Zero Address):** Memanggil `terbitkanIjazah` dengan `_mahasiswa = 0x0000000000000000000000000000000000000000` $\rightarrow$ Revert: `"Error: Alamat mahasiswa tidak boleh kosong!"`

> **Dokumentasi Revert Check / Simulasi Serangan:**

1. **Akses Non-Admin**

![Akses Non-Admin](<Screen Recording 2026-11-01 201212.gif>)

2. **Input Kosong**

![Input Kosong](<Screen Recording 2026-11-01 211700.gif>)

3. **Alamat Nol (Zero Address)**

![Alamat Nol (Zero Address)](<Screen Recording 2026-11-01 211919.gif>)


### 5. Log Events (`SertifikatDiterbitkan`)
Pancaran *Event* pada terminal Remix IDE untuk membuktikan pencatatan transaksi di-chain secara hemat gas fee.

> **Dokumentasi Logs Event:**

![Logs](image-1.png)


### 6. Fungsi `cabutIjazah` & `verifikasiIjazah` (Pencabutan & Jejak Audit On-Chain)
Proses pencabutan keabsahan ijazah oleh Admin jika terjadi pelanggaran, serta pengecekan ulang oleh HRD/Publik yang menampilkan status `isValid = false` beserta alasan dan *timestamp* pencabutan secara *on-chain*.

* **Fungsi Pencabutan:** `cabutIjazah(string _nomorIjazah, string _alasan)`
* **Fungsi Verifikasi:** `verifikasiIjazah(string _nomorIjazah)`

> **Dokumentasi Cabut & Verifikasi Ijazah:**

1. **Ijazah DiCabut**

![Ijazah DiCabut](<Screen Recording 2026-11-01 201347.gif>)

2. **Verifikasi**

![Verifikasi](<Screen Recording 2026-11-01 201537.gif>)

## 📁 Struktur Repository

```text
.
├── SmartContract/
│   └── CertiChain.sol           # Kode Sumber Smart Contract Solidity (v2.0)
├── Document/
│   └── Laporan_Revisi_UTS_Kelompok7.pdf  # Laporan Desain Arsitektur System (PDF)
├── assets/                      # Folder Gambar / GIF Demo Pengujian
│   ├── 01-deploy-success.gif
│   ├── 02-terbitkan-ijazah.gif
│   ├── 03-lihat-ijazah-mahasiswa.gif
│   ├── 04-revert-checks.gif
│   ├── 05-logs-event.gif
│   └── 06-cabut-verifikasi.gif
└── RevisiUTSKel_7.md            # Dokumentasi Proyek & Hasil Revisi