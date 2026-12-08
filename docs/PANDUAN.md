# Panduan Penggunaan MyzFlow

> Dokumen ini dibuat otomatis dari `src/lib/guide.ts` (`npm run docs:guide`). Versi interaktifnya ada di menu **Panduan** di dalam aplikasi. English version: [GUIDE.md](GUIDE.md).

MyzFlow membantu Anda mencatat penjualan, stok barang, uang masuk dan keluar, bon pelanggan, utang ke supplier, dan melihat laporan untung-rugi. Panduan ini mengikuti urutan pemakaian sehari-hari: mulai dari menyiapkan barang sampai membaca laporan.

**Coba langsung:** [myzflow.vercel.app](https://myzflow.vercel.app) → **Coba dengan akun demo**.

## Daftar isi

1. [Mulai cepat (5 menit)](#mulai-cepat)
2. [Barang, satuan & stok](#barang)
3. [Kasir: mencatat penjualan](#kasir)
4. [Pembelian stok dari supplier](#pembelian)
5. [Pemasukan & pengeluaran](#kas)
6. [Piutang (bon) & utang supplier](#piutang-utang)
7. [Laporan & istilah keuangan](#laporan)
8. [Dashboard](#dashboard)
9. [Sampah & riwayat aktivitas](#sampah-aktivitas)
10. [Pengaturan, akun & data](#pengaturan)
11. [Pasang di HP seperti aplikasi](#install-hp)
12. [Pertanyaan umum & masalah](#faq)

<a id="mulai-cepat"></a>

## 1. Mulai cepat (5 menit)

_Urutan pertama kali memakai MyzFlow untuk toko baru._

1. **Daftar akun.** Buka halaman **Daftar**, isi nama, nama toko, email, dan password (minimal 8 karakter). Satu akun = satu toko; data toko lain tidak bisa melihat data Anda.
2. **Atur profil toko.** Buka **Pengaturan → Profil toko**: isi alamat dan nomor telepon (tampil di struk). Di **Preferensi**, pilih zona waktu (WIB/WITA/WIT) dan teks di bawah struk.
3. **Buat kategori barang.** **Kategori Barang → Tambah kategori**, misalnya Rokok, Beras, Minuman, Sabun & Deterjen.
4. **Tambah barang beserta stok awal.** **Semua Barang → Tambah barang**. Isi harga beli, harga jual, satuan, dan **Stok awal** (jumlah yang ada di toko sekarang).
5. **Catat penjualan pertama.** Tekan **Penjualan baru** (tombol hijau di atas, atau menu **Jual** di HP). Stok, kas, dan laporan langsung ter-update.

> 💡 Ingin mencoba dulu tanpa daftar? Di halaman Masuk, pilih **Coba dengan akun demo**: toko contoh berisi 60 hari transaksi.

Buka: [Pengaturan](https://myzflow.vercel.app/settings) · [Kategori Barang](https://myzflow.vercel.app/inventory/categories) · [Tambah barang](https://myzflow.vercel.app/inventory/products/new)

<a id="barang"></a>

## 2. Barang, satuan & stok

_Mengelola daftar barang, satuan bertingkat (bungkus/slop, ons/kg), dan stok._

1. **Pilih satuan dasar.** **Satuan dasar** adalah satuan terkecil yang Anda jual. Rokok yang dijual per bungkus → satuan dasar **bungkus**. Beras yang bisa dijual per ons → satuan dasar **ons**. Stok selalu dihitung dalam satuan ini, jadi tidak pernah ada selisih pembulatan.
2. **Tambah satuan lebih besar.** Di bagian **Satuan lebih besar (opsional)**, tekan **Tambah satuan**. Contoh: **slop** isi 10 bungkus, harga jual Rp 292.000; **kg** isi 10 ons. Kasir dan pembelian bisa memakai satuan ini, dan stok tetap tepat.
3. **Ubah stok dengan alasan.** Di halaman barang, tekan **Sesuaikan stok**: pilih **Tambah**, **Kurangi**, atau **Set jumlah** (stok opname), lalu tulis alasannya. Jumlah stok tidak bisa diketik langsung di form edit, supaya setiap perubahan tercatat.
4. **Pantau stok.** Atur **Stok minimum** per barang. Barang yang stoknya ≤ minimum muncul di **Stok Menipis**, stok 0 di **Stok Habis**, dan keduanya diberi angka merah di menu serta notifikasi di Dashboard.

- **Riwayat Stok** mencatat setiap perubahan: stok sebelum, perubahan, sesudah, jenis (penjualan, pembelian, penyesuaian, pembatalan), alasan, dan siapa yang melakukan.
- Barang yang stoknya habis **tidak** terhapus; cukup restok lewat Pembelian atau Sesuaikan stok.
- Kode barang / SKU boleh diisi kode barcode, sehingga bisa dicari atau di-scan di kasir.

> 💡 Untuk barang dari supplier, pakai menu **Pembelian** (bukan Sesuaikan stok) agar uang keluar dan utang ikut tercatat.

Buka: [Semua Barang](https://myzflow.vercel.app/inventory/products) · [Stok Menipis](https://myzflow.vercel.app/inventory/low-stock) · [Riwayat Stok](https://myzflow.vercel.app/inventory/movements)

![Detail barang dan riwayat stok](screenshots/product-detail.png)

<a id="kasir"></a>

## 3. Kasir: mencatat penjualan

_Mencatat transaksi dengan diskon, pembayaran campuran, kembalian, dan bon._

1. **Pilih barang.** Di **Penjualan baru**, ketik nama barang atau scan barcode di kolom pencarian, lalu ketuk barangnya. Ketuk lagi untuk menambah jumlah, atau pakai tombol − / +.
2. **Atur satuan, harga, dan diskon.** Ganti satuan (mis. bungkus → slop) dan harga otomatis menyesuaikan. Harga masih bisa diubah manual. Isi **Diskon** per barang atau **Diskon transaksi** untuk seluruh belanja.
3. **Terima pembayaran.** Tekan **Lunas tunai** atau **Lunas QRIS** untuk pembayaran penuh. Untuk **pembayaran campuran**, tekan **Metode lain** (mis. sebagian tunai, sebagian QRIS).
4. **Kembalian otomatis.** Jika pelanggan membayar tunai lebih dari total, ketik uang yang diterima; MyzFlow menampilkan **Kembalian**. Yang dicatat sebagai pemasukan hanya total belanja, bukan uang kembalian.
5. **Penjualan bon (belum bayar / kurang bayar).** Tekan **Belum bayar (bon)** atau isi pembayaran sebagian. Sisa kekurangan otomatis menjadi **piutang**: pilih pelanggan (atau tambah baru dengan ikon orang) dan isi jatuh tempo bila perlu.
6. **Simpan dan cetak struk.** Tekan **Simpan penjualan**. Di halaman transaksi, tekan **Cetak struk**; struk muat di printer thermal 58/80 mm dan bisa disimpan sebagai PDF.

- Penjualan ditolak bila stok tidak cukup; tidak ada data yang setengah tersimpan.
- **Koreksi**: untuk mengubah barang atau pembayaran. Transaksi lama dibatalkan dan transaksi pengganti dibuat, sehingga stok dan kas otomatis disesuaikan.
- **Batalkan**: membatalkan transaksi (wajib menulis alasan). Stok dikembalikan, uangnya tidak dihitung lagi, tetapi transaksi tetap terlihat dengan status Dibatalkan.
- Penjualan bon yang sudah dicicil tidak bisa dibatalkan sebelum pembayaran cicilannya dibatalkan.
- Di HP, bar hijau di bawah menampilkan jumlah barang dan total; ketuk **Bayar ↓** untuk langsung ke pembayaran.

Buka: [Penjualan baru](https://myzflow.vercel.app/sales/new) · [Riwayat penjualan](https://myzflow.vercel.app/sales)

<img src="screenshots/mobile-cashier.png" alt="Kasir di HP" width="300">

<img src="screenshots/receipt.png" alt="Struk" width="340">

<a id="pembelian"></a>

## 4. Pembelian stok dari supplier

_Kulakan: stok bertambah, uang keluar, dan utang tercatat sekaligus._

1. **Buat pembelian.** **Pembelian → Pembelian baru**. Pilih barang, jumlah, satuan, dan harga beli per satuan sesuai nota supplier.
2. **Pilih supplier dan pembayaran.** Isi pembayaran yang sudah dibayar. Jika belum lunas, sisanya otomatis menjadi **utang** ke supplier (supplier wajib dipilih) dengan jatuh tempo.
3. **Simpan.** Stok bertambah, pengeluaran **Pembelian stok** tercatat untuk bagian yang dibayar, dan harga beli barang diperbarui (rata-rata tertimbang) untuk menghitung modal/HPP.

- Jangan mencatat kulakan lagi di Pengeluaran; kategori **Pembelian stok** sengaja dikunci agar tidak tercatat dua kali.
- Pembelian bisa dibatalkan selama barangnya belum terjual dan utangnya belum dicicil.

Buka: [Pembelian baru](https://myzflow.vercel.app/purchases/new) · [Supplier](https://myzflow.vercel.app/payables/suppliers)

<a id="kas"></a>

## 5. Pemasukan & pengeluaran

_Buku kas: semua uang yang benar-benar masuk dan keluar._

- Penjualan, pembayaran bon, pembelian, dan pembayaran utang masuk ke buku kas **otomatis** (label *Otomatis*). Catatan ini hanya bisa diubah dari transaksi asalnya.
- Catat sendiri uang lain lewat **Tambah pemasukan** (mis. modal tambahan, pendapatan lain) atau **Tambah pengeluaran** (listrik, air, internet, gaji, transportasi, prive).
- **Saldo kas** di Dashboard = total uang masuk − total uang keluar, dipisah per Tunai, Transfer, dan QRIS. Saldo tidak pernah diketik manual.
- Catatan manual yang dihapus masuk **Sampah** dan bisa dipulihkan.
- Kategori pemasukan/pengeluaran bisa ditambah di **Pengaturan → Kategori kas**. Tandai *Biaya operasional* untuk biaya yang mengurangi laba (listrik, gaji), dan jangan tandai untuk prive atau cicilan pinjaman.

Buka: [Pemasukan](https://myzflow.vercel.app/income) · [Pengeluaran](https://myzflow.vercel.app/expenses) · [Kategori kas](https://myzflow.vercel.app/settings#kategori-kas)

<a id="piutang-utang"></a>

## 6. Piutang (bon) & utang supplier

_Menagih bon pelanggan dan membayar tagihan supplier, termasuk dicicil._

1. **Lihat yang belum lunas.** **Piutang** menampilkan bon pelanggan, **Utang** menampilkan tagihan supplier. Filter **Lewat jatuh tempo** untuk yang terlambat; menu juga menampilkan angka merah untuknya.
2. **Catat pembayaran.** Buka satu catatan, tekan **Catat pembayaran**. Bayar penuh dengan **Lunasi**, atau ketik jumlah cicilan. Uangnya otomatis masuk ke Pemasukan (piutang) atau Pengeluaran (utang).
3. **Bon lama sebelum memakai MyzFlow.** Pakai **Catat piutang lama** / **Catat utang lama**. Ini hanya mencatat utang-piutang tanpa mengubah kas atau stok.

- Pembayaran yang salah bisa dibatalkan (ikon larangan di riwayat pembayaran); sisa tagihan kembali bertambah.
- Tab **Pelanggan** / **Supplier** berisi kontak beserta total yang belum lunas. Kontak yang masih punya bon tidak bisa dihapus.
- Dashboard memberi pengingat untuk tagihan yang jatuh tempo dalam 3 hari atau sudah lewat.

Buka: [Piutang](https://myzflow.vercel.app/receivables) · [Utang](https://myzflow.vercel.app/payables)

![Daftar piutang](screenshots/receivables.png)

<a id="laporan"></a>

## 7. Laporan & istilah keuangan

_Membaca laporan harian, mingguan, bulanan, tahunan, atau rentang tanggal._

- **Omzet**: total nilai penjualan (termasuk yang masih bon). Omzet **bukan** keuntungan.
- **Pemasukan / pengeluaran kas**: uang yang benar-benar diterima / dibayarkan pada periode itu.
- **HPP (harga pokok penjualan)**: modal barang yang terjual, dicatat saat barang dijual. Laporan lama tidak berubah walau harga beli naik.
- **Laba kotor** = omzet − HPP.
- **Estimasi laba bersih** = laba kotor + pendapatan lain − biaya operasional. Modal tambahan bukan pendapatan; kulakan bukan biaya.
- **Produk terlaris** dan **kurang laku** membantu memutuskan barang yang perlu ditambah atau dikurangi.
- Pilih periode di kanan atas (Hari ini, Minggu ini, Bulan ini, Tahun ini, atau Rentang tanggal). Tekan **CSV** untuk dibuka di Excel, atau **Cetak / PDF** untuk mencetak dan menyimpan PDF.

Buka: [Laporan Harian](https://myzflow.vercel.app/reports/daily) · [Laporan Bulanan](https://myzflow.vercel.app/reports/monthly)

![Laporan bulanan](screenshots/report-monthly.png)

<a id="dashboard"></a>

## 8. Dashboard

_Ringkasan kondisi toko dalam satu layar._

- Kartu atas: saldo kas, total penjualan, pemasukan, pengeluaran. Kartu kedua: piutang, utang, jumlah produk, stok menipis, stok habis. Ketuk kartu untuk membuka halaman detailnya.
- Grafik pemasukan vs pengeluaran dan grafik penjualan per hari mengikuti periode yang dipilih.
- **Perlu perhatian** menampilkan stok menipis dan tagihan jatuh tempo; **Aktivitas terbaru** menampilkan perubahan data terakhir.

Buka: [Dashboard](https://myzflow.vercel.app/dashboard)

![Dashboard](screenshots/dashboard-light.png)

<a id="sampah-aktivitas"></a>

## 9. Sampah & riwayat aktivitas

_Memulihkan data yang terhapus dan melihat jejak setiap perubahan._

- Barang, kategori, pelanggan, supplier, serta pemasukan/pengeluaran manual yang dihapus masuk **Sampah**. Tekan **Pulihkan** untuk mengembalikan.
- **Hapus permanen** hanya berlaku untuk data yang tidak dipakai di riwayat transaksi, agar laporan lama tetap utuh.
- Penjualan dan pembelian tidak dihapus, melainkan **dibatalkan**, sehingga tetap ada jejaknya.
- **Riwayat Aktivitas** mencatat siapa mengubah apa dan kapan, termasuk nilai sebelum → sesudah.

Buka: [Sampah](https://myzflow.vercel.app/trash) · [Riwayat Aktivitas](https://myzflow.vercel.app/activity)

<a id="pengaturan"></a>

## 10. Pengaturan, akun & data

_Profil toko, preferensi, keamanan akun, tema, backup, dan ekspor._

- **Profil toko** dan **teks struk** tampil di struk dan laporan cetak.
- **Zona waktu** menentukan batas hari pada laporan (penjualan jam 23.30 tetap masuk hari yang benar).
- **Ganti password** mengeluarkan akun dari semua perangkat lain. Akun demo tidak bisa diganti email/password-nya.
- **Tampilan**: Terang, Gelap, atau Ikuti perangkat. Tombol bulan/matahari di menu juga bisa dipakai kapan saja.
- **Backup lengkap (JSON)** mengunduh seluruh data toko (tanpa password). Ekspor **CSV** tersedia untuk barang, penjualan, pemasukan, dan pengeluaran.

Buka: [Pengaturan](https://myzflow.vercel.app/settings)

<a id="install-hp"></a>

## 11. Pasang di HP seperti aplikasi

_Membuka MyzFlow dari layar utama HP tanpa mengetik alamat._

- **Android (Chrome)**: buka MyzFlow, ketuk menu ⋮ → **Instal aplikasi** / **Tambahkan ke layar utama**.
- **iPhone (Safari)**: ketuk ikon Bagikan → **Tambah ke Layar Utama**.
- Data yang dicatat di HP langsung terlihat di laptop (dan sebaliknya) karena tersimpan di server yang sama. MyzFlow memerlukan koneksi internet.

<a id="faq"></a>

## 12. Pertanyaan umum & masalah

_Jawaban singkat untuk kendala yang sering muncul._

- **"Stok … tidak cukup"** saat menjual: stok di sistem lebih kecil dari yang dijual. Cek stok fisik, lalu **Sesuaikan stok → Set jumlah**.
- **Kategori tidak bisa dihapus**: masih berisi barang. Pindahkan atau hapus barangnya dulu.
- **Saldo kas berbeda dengan uang di laci**: saldo memisahkan Tunai, Transfer, dan QRIS. Cek juga pengeluaran kecil yang belum dicatat.
- **Laba kotor kecil padahal omzet besar**: wajar untuk sembako; lihat HPP dan pastikan harga beli tiap barang benar.
- **"Akun tidak ditemukan"** saat masuk: email belum terdaftar. Tekan **Daftar sekarang**.
- **Terlalu banyak percobaan login**: tunggu 15 menit, lalu coba lagi.
- **Lupa password**: reset lewat email belum tersedia di versi ini.
- **Halaman pertama terasa lambat**: server bisa sedang "bangun" setelah lama tidak dipakai (1–3 detik). Bar hijau di atas menandakan halaman sedang dimuat.

---

© 2026 m7ynzla · MyzFlow
