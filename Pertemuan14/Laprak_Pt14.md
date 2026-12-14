# Laporan Praktikum Pertemuan 14: Integrasi IPFS & Penyimpanan Terdesentralisasi (`CertiChain`).

**Mata Kuliah:** Teknologi & Rekayasa Blockchain  
**Proyek dApp:** CertiChain (Sistem Penerbitan & Verifikasi Ijazah Digital)  
**Alamat Kontrak Lokal:** `0x5FbDB2315678afecb367f032d93F642f64180aa3`  
**Jaringan Pengujian:** Hardhat Local (Chain ID `31337`)  
**Penyedia Pinning IPFS:** Pinata Cloud (`https://plum-generous-possum-639.mypinata.cloud/ipfs/`)


## 1. Arsitektur Penyimpanan Hybrid (On-Chain & Off-Chain IPFS)

Untuk menjaga efisiensi biaya gas (*gas fee*) dan skalabilitas jaringan blockchain, sistem `CertiChain` memisahkan penyimpanan antara **metadata & bukti referensi (On-Chain)** dengan **berkas dokumen fisik PDF (Off-Chain IPFS)**:

| Komponen Data | Lokasi Penyimpanan | Mekanisme & Fungsi | Keuntungan Teknis |
| :--- | :--- | :--- | :--- |
| Identitas Ijazah & Status Validasi | Smart Contract (`Certichain.sol`) | Disimpan di `mapping daftarIjazah` | *Immutable*, transparan, dan dapat diverifikasi publik secara instan |
| Referensi Dokumen (`CID`) | Smart Contract (`Certichain.sol`) | Disimpan di `mapping dokumenIjazah` via `simpanDokumen()` | Hanya menyimpan *string* pendek CID (~59 karakter) sehingga hemat gas |
| Berkas Sertifikat Digital (`.pdf`) | IPFS (Pinata Pinning Service) | Diunggah ke jaringan terdesentralisasi berbasis *Content Addressing* | Bebas *single point of failure* dan terjamin integritas isinya lewat kriptografi hash |


## 2. Pembaruan Smart Contract (`Certichain.sol`) & Frontend (`index.html`, `app.js`)

### A. Penambahan State, Event, dan Fungsi pada `Certichain.sol`
1. **State Mapping:** Menambahkan `mapping(string => string) private dokumenIjazah;` untuk memetakan setiap nomor ijazah ke alamat CID IPFS-nya.
2. **Event Audit:** Menambahkan `event DokumenDitautkan(string nomorIjazah, string cid, uint256 waktu);` sebagai jejak log permanen setiap kali admin menautkan atau memperbarui CID dokumen.
3. **Fungsi Tulis (`simpanDokumen`):** Diproteksi dengan modifier `onlyAdmin` serta validasi keberadaan nomor ijazah (`ijazahAda`) dan input CID tidak kosong (`bytes(_cid).length > 0`).
4. **Fungsi Baca (`ambilDokumen`):** Fungsi `view` publik untuk mengambil string CID aktif berdasarkan nomor ijazah tanpa biaya gas.

### B. Integrasi Antarmuka pada `index.html` & `app.js`
1. **Form Tautkan Dokumen IPFS:** Dilengkapi dropdown dinamis daftar ijazah serta validasi input sebelum memicu tanda tangan MetaMask.
2. **Kartu Dokumen Terlampir (IPFS Gateway):** Menampilkan CID aktif beserta tautan tombol langsung menuju gateway Pinata (`https://plum-generous-possum-639.mypinata.cloud/ipfs/<CID>`).
3. **Live Feed Event On-Chain:** Mendengarkan dan menampilkan riwayat event `DokumenDitautkan` secara *real-time* beserta tautan gateway setiap versi dokumen.


## 3. Artefak Pengujian & Bukti Eksekusi

### A. Ringkasan Artefak Uji (CID & Hash Transaksi)

| Tahap Pengujian | Nomor Ijazah | Akun Eksekutor | Content Identifier (CID) / Hasil | Hash Transaksi / Status |
| :--- | :--- | :--- | :--- | :--- |
| **1. Unggah & Tautkan Dokumen Awal (v1)** | `IJZ-2026-002` | Admin Kampus (`0xf39F...2266`) | `bafybeiepuxcz6rshbo2lz42bzbomjnofq3bv3hrkjgvtutnatysermh3um` | `0x615c398aabfcd81af89af0060041cc30f6df9b8919e83c929a43cdd213c84c52` ✓ |
| **2. Uji Kontrol Akses Non-Admin (Revert)** | `IJZ-2026-003` | Publik / HRD (`0x7099...79C8`) | Percobaan penautan CID oleh akun non-admin | `revert`: `"Hanya Admin Kampus yang boleh menautkan CID dokumen!"` ✓ |
| **3. Uji Content Addressing & Revisi (v2)** | `IJZ-2026-002` | Admin Kampus (`0xf39F...2266`) | `bafybeiga74nnppafkmklkrcl2sxr4hjskdlwpgilsekqoq5bfdnqfe6qou` | `[ISI_HASH_TRANSAKSI_V2_DI_SINI]` ✓ |

---

### B. Bukti Upload File ke Pinata & Penautan CID v1 On-Chain
Berkas sertifikat digital PDF berhasil diunggah dan di-pin melalui dashboard Pinata, menghasilkan **CID v1** (`bafybeiepuxcz6rshbo2lz42bzbomjnofq3bv3hrkjgvtutnatysermh3um`), kemudian ditautkan ke smart contract menggunakan akun **Admin Kampus** (`0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`).

![alt text](image.png)

![alt text](<Screenshot 2026-12-13 054133.png>)

---

### C. Verifikasi Dokumen Terlampir, Live Feed & Akses Gateway PDF
Setelah transaksi terkonfirmasi, dashboard `CertiChain` menampilkan CID aktif pada kartu **Dokumen Terlampir**, mencatat riwayat pada **Live Feed Event On-Chain**, dan berhasil membuka berkas PDF secara utuh melalui **Pinata IPFS Gateway**.

![alt text](<Screenshot 2026-12-13 054207.png>)

![alt text](image-1.png)

---

### D. Pengujian Kontrol Akses (Revert Akun Bukan-Admin)
Pengujian dilakukan dengan mengganti akun aktif MetaMask menjadi akun mahasiswa/publik (`0x70997970C51812dc3A010C7d01b50e0d17dc79C8`) dan mencoba menautkan CID pada nomor ijazah `IJZ-2026-003`. Modifier `onlyAdmin` berhasil menolak transaksi (*revert*) dengan pesan `"Ditolak: Hanya Admin Kampus yang boleh menautkan CID dokumen!"`.

![alt text](image-2.png)

---

### E. Pengujian Content Addressing (Modifikasi 1 Karakter `.` & Pembaruan CID v2)
Untuk menguji sifat *content-addressed storage* pada IPFS, berkas PDF dimodifikasi sangat kecil (penambahan 1 karakter titik `.` pada isi dokumen) lalu diunggah ulang ke Pinata. Perubahan 1 karakter tersebut menghasilkan **CID v2** yang sepenuhnya berbeda (`bafybeiga74nnppafkmklkrcl2sxr4hjskdlwpgilsekqoq5bfdnqfe6qou`), yang kemudian ditautkan kembali oleh Admin Kampus ke nomor ijazah `IJZ-2026-002`.

**Perbandingan CID V1 dan CID V2**
``CID v1``
![alt text](<Screenshot 2026-12-13 055405.png>)

``CID v2``
![alt text](<Screenshot 2026-12-13 060106.png>)

![alt text](ScreenRecording2026-12-13060053-ezgif.com-video-to-gif-converter.gif)


## 4. Analisis & Pembahasan Konsep

### 1. Mengapa File PDF Tidak Disimpan Langsung di Smart Contract?
Menyimpan berkas biner seperti PDF berukuran puluhan hingga ratusan kilobyte secara langsung di *storage* EVM membutuhkan biaya gas yang sangat mahal (karena setiap *word* 32-byte dikenakan biaya `SSTORE` tinggi) serta membebani ukuran *state* seluruh node validator. Dengan menyimpan file di IPFS dan hanya mencatat **CID** ke smart contract, biaya gas menjadi sangat ringan dan konstan tanpa mengorbankan verifikasi keaslian dokumen.

### 2. Mekanisme Content Addressing & Deteksi Manipulasi (CID v1 vs CID v2)
Berbeda dengan sistem *location-addressed* (URL web konvensional) di mana isi file di balik suatu tautan bisa diubah diam-diam, IPFS menggunakan **Content Addressing** berbasis fungsi hash kriptografi (SHA-256). Ketika isi dokumen sertifikat diubah walau hanya **1 karakter titik (`.`)**, nilai *cryptographic hash*-nya berubah total sehingga menghasilkan alamat baru (**CID v2**: `bafybeiga74...` vs **CID v1**: `bafybeiepux...`). Mekanisme ini menjamin bahwa dokumen yang diunduh dari gateway tidak pernah dimodifikasi sejak CID-nya dicatat ke blockchain.

### 3. Perbedaan "Update Dokumen" di Web2 vs IPFS + Blockchain
Pada arsitektur Web2 konvensional, pembaruan berkas akan menimpa (*overwrite*) file lama di direktori server yang sama sehingga versi sebelumnya hilang. Sebaliknya, pada arsitektur `CertiChain`:
- **Di sisi IPFS:** Berkas **CID v1** tetap tersimpan utuh sebagai objek *immutable* terpisah dan masih dapat diakses melalui gateway selama masih di-pin, sementara berkas revisi menjadi objek baru dengan **CID v2**.
- **Di sisi Blockchain:** Pemanggilan ulang `simpanDokumen()` hanya memindahkan *pointer* aktif `dokumenIjazah["IJZ-2026-002"]` ke **CID v2**, namun riwayat transaksi **CID v1** tetap terekam permanen di dalam log blok dan event `DokumenDitautkan` (*immutable audit trail*).

### 4. Pentingnya IPFS Pinning Service (Pinata)
Node IPFS secara bawaan melakukan *garbage collection* (pembersihan cache sementara) terhadap data yang jarang diakses. Dengan menggunakan layanan *pinning* seperti **Pinata**, berkas sertifikat digital dikunci (*pinned*) secara persisten agar tetap tersedia (*high availability*) dan dapat diakses setiap saat oleh pihak kampus, mahasiswa, maupun verifikator eksternal (HRD).


## 5. Kesimpulan

Integrasi **IPFS (Pinata)** dengan smart contract **`CertiChain`** berhasil membangun sistem penyimpanan ijazah digital *hybrid* yang efisien, aman, dan terverifikasi. Smart contract menjaga kontrol akses penautan dokumen secara ketat melalui modifier `onlyAdmin`, sementara mekanisme *content addressing* IPFS memastikan setiap perubahan sekecil apa pun pada dokumen langsung terdeteksi melalui perubahan CID dan tercatat sebagai jejak audit permanen di blockchain.