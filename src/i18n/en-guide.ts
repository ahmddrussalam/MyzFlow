/** English for the user guide (src/lib/guide.ts), keyed by the Indonesian text. */
export const enGuide: Record<string, string> = {
  "MyzFlow membantu Anda mencatat penjualan, stok barang, uang masuk dan keluar, bon pelanggan, utang ke supplier, dan melihat laporan untung-rugi. Panduan ini mengikuti urutan pemakaian sehari-hari: mulai dari menyiapkan barang sampai membaca laporan.":
    "MyzFlow helps you record sales, stock, money in and out, customer credit and supplier debts, and see profit & loss reports. This guide follows the order of daily use: from setting up products to reading reports.",

  // 1. Quick start
  "Mulai cepat (5 menit)": "Quick start (5 minutes)",
  "Urutan pertama kali memakai MyzFlow untuk toko baru.": "The first steps for a new store.",
  "Daftar akun": "Create an account",
  "Buka halaman **Daftar**, isi nama, nama toko, email, dan password (minimal 8 karakter). Satu akun = satu toko; data toko lain tidak bisa melihat data Anda.":
    "Open **Sign up**, enter your name, store name, email and a password (at least 8 characters). One account = one store; no other store can see your data.",
  "Atur profil toko": "Set up your store profile",
  "Buka **Pengaturan → Profil toko**: isi alamat dan nomor telepon (tampil di struk). Di **Preferensi**, pilih zona waktu (WIB/WITA/WIT) dan teks di bawah struk.":
    "Go to **Settings → Store profile**: add your address and phone (shown on receipts). Under **Preferences**, choose the time zone and the receipt footer.",
  "Buat kategori barang": "Create product categories",
  "**Kategori Barang → Tambah kategori**, misalnya Rokok, Beras, Minuman, Sabun & Deterjen.":
    "**Categories → Add category**, for example Snacks, Rice, Drinks, Soap & Detergent.",
  "Tambah barang beserta stok awal": "Add products with opening stock",
  "**Semua Barang → Tambah barang**. Isi harga beli, harga jual, satuan, dan **Stok awal** (jumlah yang ada di toko sekarang).":
    "**All Products → Add product**. Enter the cost price, sell price, unit and **Opening stock** (how many you have now).",
  "Catat penjualan pertama": "Record your first sale",
  "Tekan **Penjualan baru** (tombol hijau di atas, atau menu **Jual** di HP). Stok, kas, dan laporan langsung ter-update.":
    "Press **New sale** (the green button at the top, or **Sell** on phones). Stock, cash and reports update immediately.",
  "Ingin mencoba dulu tanpa daftar? Di halaman Masuk, pilih **Coba dengan akun demo**: toko contoh berisi 60 hari transaksi.":
    "Want to try before signing up? On the sign-in page, choose **Try the demo account**: a sample store with 60 days of transactions.",
  "Tambah barang": "Add product",

  // 2. Products
  "Barang, satuan & stok": "Products, units & stock",
  "Mengelola daftar barang, satuan bertingkat (bungkus/slop, ons/kg), dan stok.": "Managing products, multi-level units (pack/carton, 100 g/kg) and stock.",
  "Pilih satuan dasar": "Choose the base unit",
  "**Satuan dasar** adalah satuan terkecil yang Anda jual. Rokok yang dijual per bungkus → satuan dasar **bungkus**. Beras yang bisa dijual per ons → satuan dasar **ons**. Stok selalu dihitung dalam satuan ini, jadi tidak pernah ada selisih pembulatan.":
    "The **base unit** is the smallest unit you sell. Sold per pack → base unit **pack**. Rice sold per 100 g → base unit **100 g**. Stock is always counted in this unit, so there are never rounding errors.",
  "Tambah satuan lebih besar": "Add larger units",
  "Di bagian **Satuan lebih besar (opsional)**, tekan **Tambah satuan**. Contoh: **slop** isi 10 bungkus, harga jual Rp 292.000; **kg** isi 10 ons. Kasir dan pembelian bisa memakai satuan ini, dan stok tetap tepat.":
    "Under **Larger units (optional)**, press **Add unit**. For example **carton** = 10 packs with its own price; **kg** = 10 × 100 g. The cashier and purchases can use these units and stock stays exact.",
  "Ubah stok dengan alasan": "Change stock with a reason",
  "Di halaman barang, tekan **Sesuaikan stok**: pilih **Tambah**, **Kurangi**, atau **Set jumlah** (stok opname), lalu tulis alasannya. Jumlah stok tidak bisa diketik langsung di form edit, supaya setiap perubahan tercatat.":
    "On the product page, press **Adjust stock**: choose **Add**, **Remove** or **Set quantity** (stock count), then write a reason. Stock can't be typed in the edit form, so every change is logged.",
  "Pantau stok": "Watch your stock",
  "Atur **Stok minimum** per barang. Barang yang stoknya ≤ minimum muncul di **Stok Menipis**, stok 0 di **Stok Habis**, dan keduanya diberi angka merah di menu serta notifikasi di Dashboard.":
    "Set a **Minimum stock** per product. Products at or below it appear in **Low Stock**, zero stock in **Out of Stock**; both get a red count in the menu and an alert on the Dashboard.",
  "**Riwayat Stok** mencatat setiap perubahan: stok sebelum, perubahan, sesudah, jenis (penjualan, pembelian, penyesuaian, pembatalan), alasan, dan siapa yang melakukan.":
    "**Stock History** logs every change: stock before, change, after, type (sale, purchase, adjustment, void), reason and who did it.",
  "Barang yang stoknya habis **tidak** terhapus; cukup restok lewat Pembelian atau Sesuaikan stok.":
    "Out-of-stock products are **not** deleted; just restock them via Purchases or Adjust stock.",
  "Kode barang / SKU boleh diisi kode barcode, sehingga bisa dicari atau di-scan di kasir.":
    "The product code / SKU can be a barcode, so it can be searched or scanned at the cashier.",
  "Untuk barang dari supplier, pakai menu **Pembelian** (bukan Sesuaikan stok) agar uang keluar dan utang ikut tercatat.":
    "For goods from suppliers, use **Purchases** (not Adjust stock) so the payment and any debt are recorded too.",
  "Stok Menipis": "Low Stock",

  // 3. Cashier
  "Kasir: mencatat penjualan": "Cashier: recording sales",
  "Mencatat transaksi dengan diskon, pembayaran campuran, kembalian, dan bon.": "Recording sales with discounts, mixed payments, change and credit.",
  "Di **Penjualan baru**, ketik nama barang atau scan barcode di kolom pencarian, lalu ketuk barangnya. Ketuk lagi untuk menambah jumlah, atau pakai tombol − / +.":
    "In **New sale**, type a product name or scan a barcode in the search box, then tap the product. Tap again to add more, or use − / +.",
  "Atur satuan, harga, dan diskon": "Set unit, price and discount",
  "Ganti satuan (mis. bungkus → slop) dan harga otomatis menyesuaikan. Harga masih bisa diubah manual. Isi **Diskon** per barang atau **Diskon transaksi** untuk seluruh belanja.":
    "Change the unit (e.g. pack → carton) and the price follows. You can still edit the price. Add a **Discount** per line or an **Order discount** for the whole sale.",
  "Terima pembayaran": "Take payment",
  "Tekan **Lunas tunai** atau **Lunas QRIS** untuk pembayaran penuh. Untuk **pembayaran campuran**, tekan **Metode lain** (mis. sebagian tunai, sebagian QRIS).":
    "Press **Paid in cash** or **Paid by QRIS** for full payment. For a **mixed payment**, press **Another method** (e.g. part cash, part QRIS).",
  "Kembalian otomatis": "Automatic change",
  "Jika pelanggan membayar tunai lebih dari total, ketik uang yang diterima; MyzFlow menampilkan **Kembalian**. Yang dicatat sebagai pemasukan hanya total belanja, bukan uang kembalian.":
    "If the customer pays more cash than the total, type the amount received; MyzFlow shows the **Change**. Only the sale total is recorded as income, not the change.",
  "Penjualan bon (belum bayar / kurang bayar)": "Credit sales (unpaid / partly paid)",
  "Tekan **Belum bayar (bon)** atau isi pembayaran sebagian. Sisa kekurangan otomatis menjadi **piutang**: pilih pelanggan (atau tambah baru dengan ikon orang) dan isi jatuh tempo bila perlu.":
    "Press **Not paid (credit)** or enter a partial payment. The rest becomes a **receivable** automatically: pick a customer (or add one with the person icon) and set a due date if needed.",
  "Simpan dan cetak struk": "Save and print the receipt",
  "Tekan **Simpan penjualan**. Di halaman transaksi, tekan **Cetak struk**; struk muat di printer thermal 58/80 mm dan bisa disimpan sebagai PDF.":
    "Press **Save sale**. On the sale page, press **Print receipt**; it fits 58/80 mm thermal printers and can be saved as PDF.",
  "Penjualan ditolak bila stok tidak cukup; tidak ada data yang setengah tersimpan.": "A sale is refused when stock is short; nothing is ever half-saved.",
  "**Koreksi**: untuk mengubah barang atau pembayaran. Transaksi lama dibatalkan dan transaksi pengganti dibuat, sehingga stok dan kas otomatis disesuaikan.":
    "**Correct**: to change items or payments. The original sale is voided and a replacement is created, so stock and cash adjust automatically.",
  "**Batalkan**: membatalkan transaksi (wajib menulis alasan). Stok dikembalikan, uangnya tidak dihitung lagi, tetapi transaksi tetap terlihat dengan status Dibatalkan.":
    "**Void**: cancels a sale (a reason is required). Stock is returned and the money no longer counts, but the sale stays visible as Voided.",
  "Penjualan bon yang sudah dicicil tidak bisa dibatalkan sebelum pembayaran cicilannya dibatalkan.":
    "A credit sale with instalments can't be voided until those payments are voided.",
  "Di HP, bar hijau di bawah menampilkan jumlah barang dan total; ketuk **Bayar ↓** untuk langsung ke pembayaran.":
    "On phones, the green bar at the bottom shows the item count and total; tap **Pay ↓** to jump to payment.",
  "Riwayat penjualan": "Sales history",

  // 4. Purchases
  "Pembelian stok dari supplier": "Buying stock from suppliers",
  "Kulakan: stok bertambah, uang keluar, dan utang tercatat sekaligus.": "Restocking: stock in, money out and debt recorded together.",
  "Buat pembelian": "Create a purchase",
  "**Pembelian → Pembelian baru**. Pilih barang, jumlah, satuan, dan harga beli per satuan sesuai nota supplier.":
    "**Purchases → New purchase**. Pick products, quantity, unit and cost per unit from the supplier invoice.",
  "Pilih supplier dan pembayaran": "Choose supplier and payment",
  "Isi pembayaran yang sudah dibayar. Jika belum lunas, sisanya otomatis menjadi **utang** ke supplier (supplier wajib dipilih) dengan jatuh tempo.":
    "Enter what was paid. If not fully paid, the rest automatically becomes a **payable** to the supplier (a supplier is required) with a due date.",
  "Stok bertambah, pengeluaran **Pembelian stok** tercatat untuk bagian yang dibayar, dan harga beli barang diperbarui (rata-rata tertimbang) untuk menghitung modal/HPP.":
    "Stock goes up, a **Stock purchase** expense is recorded for the paid part, and the product cost is updated (weighted average) for COGS.",
  "Jangan mencatat kulakan lagi di Pengeluaran; kategori **Pembelian stok** sengaja dikunci agar tidak tercatat dua kali.":
    "Don't record restocking again under Expenses; the **Stock purchase** category is locked so it's never counted twice.",
  "Pembelian bisa dibatalkan selama barangnya belum terjual dan utangnya belum dicicil.":
    "A purchase can be voided as long as the goods haven't been sold and the debt hasn't been partly paid.",

  // 5. Cash book
  "Pemasukan & pengeluaran": "Income & expenses",
  "Buku kas: semua uang yang benar-benar masuk dan keluar.": "The cash book: all money that actually came in and went out.",
  "Penjualan, pembayaran bon, pembelian, dan pembayaran utang masuk ke buku kas **otomatis** (label *Otomatis*). Catatan ini hanya bisa diubah dari transaksi asalnya.":
    "Sales, credit payments, purchases and debt payments enter the cash book **automatically** (labelled *Automatic*). They can only be changed from their source transaction.",
  "Catat sendiri uang lain lewat **Tambah pemasukan** (mis. modal tambahan, pendapatan lain) atau **Tambah pengeluaran** (listrik, air, internet, gaji, transportasi, prive).":
    "Record other money yourself with **Add income** (e.g. owner capital, other income) or **Add expense** (electricity, water, internet, wages, transport, owner's drawings).",
  "**Saldo kas** di Dashboard = total uang masuk − total uang keluar, dipisah per Tunai, Transfer, dan QRIS. Saldo tidak pernah diketik manual.":
    "The **cash balance** on the Dashboard = total money in − total money out, split by Cash, Transfer and QRIS. It is never typed in by hand.",
  "Catatan manual yang dihapus masuk **Sampah** dan bisa dipulihkan.": "Deleted manual entries go to the **Trash** and can be restored.",
  "Kategori pemasukan/pengeluaran bisa ditambah di **Pengaturan → Kategori kas**. Tandai *Biaya operasional* untuk biaya yang mengurangi laba (listrik, gaji), dan jangan tandai untuk prive atau cicilan pinjaman.":
    "Add income/expense categories in **Settings → Cash categories**. Mark *Operating expense* for costs that reduce profit (electricity, wages), not for owner's drawings or loan repayments.",
  "Kategori kas": "Cash categories",

  // 6. Credit
  "Piutang (bon) & utang supplier": "Receivables (credit) & supplier payables",
  "Menagih bon pelanggan dan membayar tagihan supplier, termasuk dicicil.": "Collecting customer credit and paying supplier bills, including instalments.",
  "Lihat yang belum lunas": "See what's unpaid",
  "**Piutang** menampilkan bon pelanggan, **Utang** menampilkan tagihan supplier. Filter **Lewat jatuh tempo** untuk yang terlambat; menu juga menampilkan angka merah untuknya.":
    "**Receivables** lists customer credit, **Payables** lists supplier bills. Filter **Overdue** for late ones; the menu also shows a red count for them.",
  "Buka satu catatan, tekan **Catat pembayaran**. Bayar penuh dengan **Lunasi**, atau ketik jumlah cicilan. Uangnya otomatis masuk ke Pemasukan (piutang) atau Pengeluaran (utang).":
    "Open a record and press **Record payment**. Pay in full with **Pay in full**, or type an instalment. The money goes to Income (receivables) or Expenses (payables) automatically.",
  "Bon lama sebelum memakai MyzFlow": "Old credit from before MyzFlow",
  "Pakai **Catat piutang lama** / **Catat utang lama**. Ini hanya mencatat utang-piutang tanpa mengubah kas atau stok.":
    "Use **Record old receivable** / **Record old payable**. It only records the debt without changing cash or stock.",
  "Pembayaran yang salah bisa dibatalkan (ikon larangan di riwayat pembayaran); sisa tagihan kembali bertambah.":
    "A wrong payment can be voided (the ban icon in the payment history); the balance goes back up.",
  "Tab **Pelanggan** / **Supplier** berisi kontak beserta total yang belum lunas. Kontak yang masih punya bon tidak bisa dihapus.":
    "The **Customers** / **Suppliers** tabs list contacts with their unpaid totals. Contacts with open balances can't be deleted.",
  "Dashboard memberi pengingat untuk tagihan yang jatuh tempo dalam 3 hari atau sudah lewat.":
    "The Dashboard reminds you of bills due within 3 days or already overdue.",

  // 7. Reports
  "Laporan & istilah keuangan": "Reports & financial terms",
  "Membaca laporan harian, mingguan, bulanan, tahunan, atau rentang tanggal.": "Reading daily, weekly, monthly, yearly or date-range reports.",
  "**Omzet**: total nilai penjualan (termasuk yang masih bon). Omzet **bukan** keuntungan.":
    "**Revenue**: total sales value (including sales still on credit). Revenue is **not** profit.",
  "**Pemasukan / pengeluaran kas**: uang yang benar-benar diterima / dibayarkan pada periode itu.":
    "**Cash in / cash out**: money actually received / paid in that period.",
  "**HPP (harga pokok penjualan)**: modal barang yang terjual, dicatat saat barang dijual. Laporan lama tidak berubah walau harga beli naik.":
    "**COGS (cost of goods sold)**: the cost of the goods sold, frozen at the moment of sale. Old reports don't change when cost prices rise.",
  "**Laba kotor** = omzet − HPP.": "**Gross profit** = revenue − COGS.",
  "**Estimasi laba bersih** = laba kotor + pendapatan lain − biaya operasional. Modal tambahan bukan pendapatan; kulakan bukan biaya.":
    "**Estimated net profit** = gross profit + other income − operating expenses. Owner capital isn't income; restocking isn't an expense.",
  "**Produk terlaris** dan **kurang laku** membantu memutuskan barang yang perlu ditambah atau dikurangi.":
    "**Best sellers** and **slow movers** help decide what to stock more or less of.",
  "Pilih periode di kanan atas (Hari ini, Minggu ini, Bulan ini, Tahun ini, atau Rentang tanggal). Tekan **CSV** untuk dibuka di Excel, atau **Cetak / PDF** untuk mencetak dan menyimpan PDF.":
    "Choose the period at the top right (Today, This week, This month, This year or Date range). Press **CSV** to open in Excel, or **Print / PDF** to print or save a PDF.",

  // 8. Dashboard
  "Ringkasan kondisi toko dalam satu layar.": "Your store at a glance.",
  "Kartu atas: saldo kas, total penjualan, pemasukan, pengeluaran. Kartu kedua: piutang, utang, jumlah produk, stok menipis, stok habis. Ketuk kartu untuk membuka halaman detailnya.":
    "Top cards: cash balance, total sales, income, expenses. Second row: receivables, payables, products, low stock, out of stock. Tap a card to open its page.",
  "Grafik pemasukan vs pengeluaran dan grafik penjualan per hari mengikuti periode yang dipilih.":
    "The income vs expenses chart and the daily sales chart follow the selected period.",
  "**Perlu perhatian** menampilkan stok menipis dan tagihan jatuh tempo; **Aktivitas terbaru** menampilkan perubahan data terakhir.":
    "**Needs attention** shows low stock and bills that are due; **Recent activity** shows the latest changes.",

  // 9. Trash
  "Sampah & riwayat aktivitas": "Trash & activity log",
  "Memulihkan data yang terhapus dan melihat jejak setiap perubahan.": "Restoring deleted data and seeing the trail of every change.",
  "Barang, kategori, pelanggan, supplier, serta pemasukan/pengeluaran manual yang dihapus masuk **Sampah**. Tekan **Pulihkan** untuk mengembalikan.":
    "Deleted products, categories, customers, suppliers and manual income/expenses go to the **Trash**. Press **Restore** to bring them back.",
  "**Hapus permanen** hanya berlaku untuk data yang tidak dipakai di riwayat transaksi, agar laporan lama tetap utuh.":
    "**Delete permanently** only works for data not used in transaction history, so old reports stay intact.",
  "Penjualan dan pembelian tidak dihapus, melainkan **dibatalkan**, sehingga tetap ada jejaknya.":
    "Sales and purchases are never deleted but **voided**, so their trail remains.",
  "**Riwayat Aktivitas** mencatat siapa mengubah apa dan kapan, termasuk nilai sebelum → sesudah.":
    "The **Activity Log** records who changed what and when, including the values before → after.",

  // 10. Settings
  "Pengaturan, akun & data": "Settings, account & data",
  "Profil toko, preferensi, keamanan akun, tema, backup, dan ekspor.": "Store profile, preferences, account security, theme, backup and export.",
  "**Profil toko** dan **teks struk** tampil di struk dan laporan cetak.": "The **store profile** and **receipt footer** appear on receipts and printed reports.",
  "**Zona waktu** menentukan batas hari pada laporan (penjualan jam 23.30 tetap masuk hari yang benar).":
    "The **time zone** sets where each day begins in reports (a sale at 11:30 pm still lands on the right day).",
  "**Ganti password** mengeluarkan akun dari semua perangkat lain. Akun demo tidak bisa diganti email/password-nya.":
    "**Change password** signs you out of every other device. The demo account's email/password can't be changed.",
  "**Tampilan**: Terang, Gelap, atau Ikuti perangkat. Tombol bulan/matahari di menu juga bisa dipakai kapan saja.":
    "**Theme**: Light, Dark or Use device setting. The moon/sun button in the menu works any time too.",
  "**Backup lengkap (JSON)** mengunduh seluruh data toko (tanpa password). Ekspor **CSV** tersedia untuk barang, penjualan, pemasukan, dan pengeluaran.":
    "**Full backup (JSON)** downloads all store data (without passwords). **CSV** exports are available for products, sales, income and expenses.",

  // 11. Install
  "Pasang di HP seperti aplikasi": "Install on your phone like an app",
  "Membuka MyzFlow dari layar utama HP tanpa mengetik alamat.": "Open MyzFlow from your home screen without typing the address.",
  "**Android (Chrome)**: buka MyzFlow, ketuk menu ⋮ → **Instal aplikasi** / **Tambahkan ke layar utama**.":
    "**Android (Chrome)**: open MyzFlow, tap the ⋮ menu → **Install app** / **Add to Home screen**.",
  "**iPhone (Safari)**: ketuk ikon Bagikan → **Tambah ke Layar Utama**.": "**iPhone (Safari)**: tap the Share icon → **Add to Home Screen**.",
  "Data yang dicatat di HP langsung terlihat di laptop (dan sebaliknya) karena tersimpan di server yang sama. MyzFlow memerlukan koneksi internet.":
    "Anything recorded on the phone shows up on the laptop right away (and vice versa) because it's stored on the same server. MyzFlow needs an internet connection.",

  // 12. FAQ
  "Pertanyaan umum & masalah": "FAQ & troubleshooting",
  "Jawaban singkat untuk kendala yang sering muncul.": "Short answers to common issues.",
  "**\"Stok … tidak cukup\"** saat menjual: stok di sistem lebih kecil dari yang dijual. Cek stok fisik, lalu **Sesuaikan stok → Set jumlah**.":
    "**\"Not enough stock\"** when selling: the recorded stock is lower than what you're selling. Count the real stock, then **Adjust stock → Set quantity**.",
  "**Kategori tidak bisa dihapus**: masih berisi barang. Pindahkan atau hapus barangnya dulu.":
    "**A category can't be deleted**: it still has products. Move or delete them first.",
  "**Saldo kas berbeda dengan uang di laci**: saldo memisahkan Tunai, Transfer, dan QRIS. Cek juga pengeluaran kecil yang belum dicatat.":
    "**Cash balance differs from the drawer**: the balance separates Cash, Transfer and QRIS. Also check for small expenses not yet recorded.",
  "**Laba kotor kecil padahal omzet besar**: wajar untuk sembako; lihat HPP dan pastikan harga beli tiap barang benar.":
    "**Low gross profit despite high revenue**: normal for groceries; check COGS and make sure every cost price is right.",
  '**"Akun tidak ditemukan"** saat masuk: email belum terdaftar. Tekan **Daftar sekarang**.':
    '**"Account not found"** when signing in: the email isn\'t registered. Press **Sign up now**.',
  "**Terlalu banyak percobaan login**: tunggu 15 menit, lalu coba lagi.": "**Too many sign-in attempts**: wait 15 minutes, then try again.",
  "**Lupa password**: reset lewat email belum tersedia di versi ini.": "**Forgot password**: email reset isn't available in this version yet.",
  '**Halaman pertama terasa lambat**: server bisa sedang "bangun" setelah lama tidak dipakai (1–3 detik). Bar hijau di atas menandakan halaman sedang dimuat.':
    '**The first page feels slow**: the server may be "waking up" after a quiet period (1–3 seconds). The green bar at the top means the page is loading.',
};
