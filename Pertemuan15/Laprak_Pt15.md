# Laporan Praktikum Pertemuan 15: Deployment & Pengujian dApp `CertiChain`

## 1. Informasi Proyek & Deployment
* **Nama Aplikasi:** CertiChain (Sistem Verifikasi Sertifikat & Ijazah Berbasis Blockchain)
* **Jaringan Blockchain:** Ethereum Sepolia Testnet (`Chain ID: 11155111`)
* **Alamat Smart Contract:** `0x4eab64Ce0CA70F0c928C910186132C5A80Bd091c`
* **Status Kontrak:** Verified on Sepolia Etherscan
* **URL Frontend Publik (Netlify):** [https://certichain-sepolia.netlify.app](https://certichain-sepolia.netlify.app)
* **Akun Admin Kampus (Deployer):** `0xDBf81...70aE8`
* **Akun Mahasiswa / Publik (Uji Coba):** `0x15761Fa0913b587D2830175c2d829108E54E1BB6`

---

## 2. Ringkasan Implementasi
Aplikasi **CertiChain** dibangun menggunakan Smart Contract Solidity yang di-deploy ke jaringan **Ethereum Sepolia** menggunakan Hardhat, serta antarmuka web (*frontend*) berbasis HTML/JavaScript (`ethers.js`) yang di-hosting secara publik melalui **Netlify**. 

Sistem menerapkan mekanisme *Role-Based Access Control* (RBAC):
1. **Admin Kampus:** Memiliki hak akses penuh untuk menerbitkan sertifikat/ijazah baru (`terbitkanSertifikat`) dan memperbarui referensi dokumen/IPFS CID.
2. **Mahasiswa / Pemilik Ijazah:** Dapat melihat daftar sertifikat yang terhubung ke alamat *wallet*-nya secara *real-time* dari blockchain.
3. **Publik / Verifikator (HRD):** Dapat memverifikasi keaslian ijazah berdasarkan Nomor Ijazah tanpa memerlukan izin khusus, namun ditolak oleh Smart Contract apabila mencoba menjalankan fungsi administratif.

---

## 3. Hasil Pengujian & Bukti Dokumentasi

### 3.1. Deployment Frontend Publik & Koneksi Wallet Admin
Frontend berhasil di-hosting secara publik di Netlify pada domain `https://certichain-sepolia.netlify.app` dan terhubung ke jaringan Sepolia Testnet menggunakan wallet **Admin Kampus (`0xDBf81...70aE8`)**.

![alt text](<Screenshot 2026-12-13 173030.png>)

---

### 3.2. Dashboard Pemilik Ijazah (Akun Mahasiswa)
Saat berpindah ke akun wallet penerima ijazah (`0x15761...E1BB6`) dan menekan **Refresh Dashboard**, sistem membaca data langsung dari Smart Contract Sepolia dan menampilkan sertifikat atas nama **Yu Jimin** beserta detail kelulusannya.

![alt text](<Screenshot 2026-12-13 173249.png>)

---

### 3.3. Pengujian Keamanan & Kontrol Akses (Non-Admin)
Pengujian dilakukan dengan menggunakan akun publik/mahasiswa (`0x15761...E1BB6`) untuk mencoba menekan tombol fungsi administratif (**Terbitkan Ijazah** / **Simpan CID Dokumen**). Transaksi ditolak secara otomatis oleh validasi Smart Contract (*revert* dengan pesan error `Hanya Admin Kampus yang dapat melakukan aksi ini`), membuktikan bahwa integritas data terjaga dari pihak yang tidak berwenang.

![alt text](<Screenshot 2026-12-13 173349.png>)

---

## 4. Kesimpulan
1. Smart contract **CertiChain** berhasil di-deploy dan diverifikasi pada jaringan **Ethereum Sepolia**, serta tercatat melakukan transaksi penerbitan sertifikat secara permanen (*on-chain*).
2. Antarmuka web dApp berhasil dipublikasikan secara online melalui **Netlify** (`https://certichain-sepolia.netlify.app`) dan dapat berinteraksi langsung dengan blockchain melalui integrasi MetaMask.
3. Mekanisme kontrol akses (*Role-Based Access Control*) berjalan sesuai rancangan, di mana hanya alamat **Admin Kampus** yang dapat menulis data baru, sedangkan akun mahasiswa dan publik hanya memiliki akses baca dan verifikasi.