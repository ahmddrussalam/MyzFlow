# MyzFlow — Project Specification

> **Manage Your Store. Understand Your Money.**
> Smart Store & Financial Management untuk UMKM (toko kelontong, sembako, retail kecil).

Dokumen ini adalah hasil **Phase 0 — Specification Audit**. Isinya: kebutuhan, aturan bisnis, keputusan teknis, desain database, struktur halaman, strategi testing, serta daftar konflik/risiko di spesifikasi awal beserta solusinya.

---

## 1. Ringkasan Audit

### 1.1 Fitur yang teridentifikasi

| Modul | Fitur inti |
|---|---|
| Auth | Registrasi, login, logout, ganti password, sesi aman |
| Dashboard | Statistik ringkas, grafik kas & penjualan, transaksi/aktivitas terbaru, produk terlaris, notifikasi stok & jatuh tempo, filter periode |
| Inventaris | Kategori, produk, satuan bertingkat, stok, status stok, riwayat stok, cari/filter/sort/paginasi |
| Penjualan | Kasir (multi item), diskon, pembayaran campuran, bon → piutang, struk, koreksi, pembatalan, ekspor |
| Pembelian | Pembelian stok dari supplier, bayar sebagian → utang |
| Pemasukan / Pengeluaran | Catatan kas manual + tampilan kas otomatis dari modul lain |
| Utang / Piutang | Pelanggan, supplier, cicilan, pelunasan, jatuh tempo |
| Laporan | Harian, mingguan, bulanan, tahunan, custom; grafik; CSV & PDF |
| Sampah | Pulihkan & hapus permanen data master dan catatan manual |
| Riwayat Aktivitas | Audit log dengan nilai sebelum/sesudah |
| Pengaturan | Profil toko, preferensi, kategori kas, akun, tema, backup/ekspor |
| About | Info produk, developer **m7ynzla**, versi, teknologi, copyright |

### 1.2 Konflik, celah, dan keputusan

| # | Temuan | Risiko | Keputusan |
|---|---|---|---|
| K1 | "Pembelian stok harus terhubung ke inventaris dan supplier" tetapi menu **Pembelian** tidak ada di navigasi. | Stok ditambah lewat inventaris **dan** dicatat lagi sebagai pengeluaran → uang/stok tercatat dua kali. | Tambah menu **Transaksi → Pembelian**. Satu pembelian = stok masuk + kas keluar (bagian yang dibayar) + utang (sisanya), dalam **satu transaksi database**. Kategori pengeluaran "Pembelian stok" dikunci: tidak bisa dipilih di form pengeluaran manual. |
| K2 | Pemasukan punya kategori "Penjualan" dan "Pembayaran piutang", padahal penjualan & piutang punya modul sendiri. | Penjualan dihitung dua kali (di Penjualan dan di Pemasukan). | Semua uang masuk/keluar disimpan di **satu buku kas** (`cash_entries`). Penjualan & pembayaran piutang otomatis membuat entri kas dengan kategori sistem. Halaman Pemasukan/Pengeluaran menampilkan buku kas tersebut; entri otomatis **read-only** dan menautkan ke sumbernya. Tiap rupiah hanya tercatat sekali. |
| K3 | "Utang/bon" dan "Pembayaran campuran" ditulis sebagai metode pembayaran. | Bon bukan uang masuk; campuran butuh beberapa nominal. | Metode pembayaran nyata: **Tunai, Transfer, QRIS**. Satu penjualan boleh punya beberapa pembayaran (= campuran). Total − dibayar = sisa → otomatis menjadi **piutang** (wajib pilih pelanggan). |
| K4 | "Edit transaksi" penjualan. | Mengubah item/harga langsung merusak stok, kas, dan HPP historis. | Edit catatan (note) langsung. Edit item/pembayaran = **koreksi**: transaksi lama di-*void* dan transaksi baru dibuat (tertaut `replaces_sale_id`) dalam satu transaksi DB. Audit trail tetap utuh. |
| K5 | Sampah berisi "Transaksi", dengan restore & hapus permanen. | Hapus permanen penjualan menghilangkan jejak audit; restore bisa mengubah stok/kas dua kali. | Penjualan & pembelian **tidak masuk Sampah**: dibatalkan dengan **void** (status *Dibatalkan*, alasan, user, waktu) + pergerakan stok pembalik. Data void tetap terlihat dengan filter "Dibatalkan". Sampah hanya untuk data tanpa efek berantai: produk, kategori, pelanggan, supplier, pemasukan manual, pengeluaran manual. |
| K6 | Hapus permanen produk/kategori yang punya riwayat. | Foreign key rusak, laporan lama hilang. | Hapus permanen hanya bila data **tidak dirujuk** transaksi apa pun. Jika dirujuk, tetap di Sampah dan user diberi penjelasan. |
| K7 | Hapus kategori yang masih berisi produk. | Produk "yatim". | Ditolak dengan pesan; pindahkan/hapus produk dulu. Restore produk ditolak bila kategorinya masih di Sampah. |
| K8 | Void penjualan bon yang sudah dicicil. | Uang cicilan "menggantung". | Void penjualan ditolak bila piutangnya sudah punya pembayaran aktif. Pembayaran bisa dibatalkan lebih dulu. |
| K9 | Satuan bertingkat (dus → bungkus → pcs) dan barang timbangan (beras). | Pecahan desimal (0,5 kg) → error pembulatan stok. | Stok disimpan sebagai **bilangan bulat dalam satuan dasar** (satuan terkecil). Satuan lain punya **faktor bulat** ke satuan dasar (1 dus = 120 pcs). Barang timbangan memakai satuan dasar kecil (mis. *ons* atau *gram*) dengan satuan kg = faktor 10/1000. Stok tidak pernah pecahan → tidak ada error pembulatan. |
| K10 | Laba bersih vs omzet. | Omzet dianggap untung; modal tambahan dianggap pendapatan. | Kategori pemasukan punya flag `counts_as_revenue`, kategori pengeluaran punya flag `is_operating`. Rumus di §4.3. Pembelian stok **bukan** biaya; ia menjadi HPP saat barang terjual. |
| K11 | HPP berubah bila harga beli diedit. | Laporan bulan lalu ikut berubah. | HPP **di-snapshot** per baris penjualan (`cost_total`) saat transaksi dibuat. |
| K12 | Saldo disimpan sebagai angka. | Saldo bisa "dibenahi" manual, tak bisa direkonsiliasi. | Saldo kas **tidak disimpan**: selalu `SUM` dari buku kas. Stok disimpan sebagai cache di `products.stock_qty` tetapi **hanya** berubah bersama baris `inventory_movements` (ledger) di transaksi DB yang sama; ada tes rekonsiliasi. |
| K13 | Stok minus. | Penjualan melebihi stok → angka negatif. | Ditolak (constraint `CHECK stock_qty >= 0` + validasi). Pesan jelas berapa stok tersisa. |
| K14 | Zona waktu. | Transaksi pukul 23.30 WIB masuk "besok" bila memakai UTC. | Waktu disimpan UTC (`timestamptz`). Laporan dihitung dengan offset zona toko (WIB/WITA/WIT, tanpa DST). |
| K15 | Mata uang sebagai preferensi. | Multi-mata uang butuh kurs & pecahan sen. | Didukung **IDR (rupiah bulat) dan USD (sen bulat)**, dipilih per toko saat daftar dan dikunci begitu toko punya data. Tidak ada konversi kurs. |
| K16 | Piutang manual tanpa penjualan. | Kas keluar atau tidak? | "Tambah piutang" manual = **piutang lama/di luar aplikasi** (tidak memengaruhi kas & stok). Dijelaskan di form. Sama untuk utang manual. |
| K17 | Pelanggan & Supplier tidak ada di navigasi. | Tidak ada tempat mengelolanya. | Dikelola sebagai tab di halaman Piutang (Pelanggan) dan Utang (Supplier). |
| K18 | Ekspor PDF & cetak struk. | Library PDF berat & rawan masalah font. | Halaman laporan & struk punya **tampilan cetak** khusus; tombol "Cetak / Simpan PDF" memakai dialog cetak browser (bisa simpan PDF di semua perangkat). Ekspor data memakai **CSV** (UTF-8 BOM, terbuka di Excel). |
| K19 | Gambar produk, logo toko, bukti pengeluaran. | Butuh object storage. | Ditunda ke fase lanjutan (lihat §9). Struktur kolom disiapkan. |
| K20 | Multi-store di masa depan. | Refactor besar. | Semua tabel bisnis punya `store_id`; user ↔ store via `store_members` (role). v1: 1 user = 1 toko (owner). |

### 1.3 Fitur tambahan yang disarankan (dan diambil)
- **Pembelian** (K1) — wajib demi integritas.
- **Kembalian** di kasir (uang diterima − total).
- **Rekonsiliasi stok**: tes otomatis memastikan `stock_qty` = jumlah ledger.
- **Rate limit login** sederhana untuk mencegah brute-force.

---

## 2. Requirements

### 2.1 Functional requirements
1. User dapat registrasi (nama, email, password, nama toko) dan login. Registrasi otomatis membuat toko, kategori kas default, satuan & pengaturan default.
2. Semua data terikat ke toko; user hanya dapat mengakses toko tempat ia menjadi anggota.
3. Inventaris: CRUD kategori & produk; satuan bertingkat; tambah/kurangi/penyesuaian stok dengan alasan; riwayat stok per produk dan global; status stok otomatis.
4. Penjualan: keranjang multi produk dengan pilihan satuan, diskon per baris dan per transaksi, multi pembayaran, sisa menjadi piutang, kembalian, struk cetak, koreksi, void, filter & pencarian, ekspor CSV.
5. Pembelian: multi produk dari supplier, harga beli per satuan, bayar sebagian → utang, void.
6. Pemasukan & pengeluaran manual: CRUD (hapus = ke Sampah), filter kategori & tanggal, total.
7. Piutang & utang: daftar, detail, pembayaran sebagian, pelunasan, batalkan pembayaran, status, jatuh tempo.
8. Laporan harian/mingguan/bulanan/tahunan/custom dengan grafik, tabel, ekspor CSV dan cetak/PDF.
9. Sampah: daftar data terhapus, pulihkan, hapus permanen (dengan konfirmasi dan pengecekan referensi).
10. Riwayat aktivitas untuk setiap operasi yang mengubah data.
11. Pengaturan toko, preferensi, kategori kas, akun, tema, backup JSON & ekspor CSV.
12. Halaman About.

### 2.2 Non-functional requirements
- **Responsive & mobile-first**: 360 px – desktop lebar; target sentuh ≥ 40 px; tabel berubah menjadi kartu di layar kecil.
- **Integritas data**: operasi multi-tabel selalu di dalam transaksi DB; constraint di level database.
- **Keamanan**: password di-hash (scrypt), cookie sesi `HttpOnly` + `SameSite=Lax` + `Secure` (production), token sesi disimpan sebagai hash, otorisasi per toko di setiap query, validasi input dengan Zod di server.
- **Aksesibilitas**: kontras WCAG AA di light & dark, label form, fokus terlihat, navigasi keyboard.
- **Performa**: Server Components, query teragregasi di database, paginasi.
- **Maintainability**: TypeScript strict, service layer terpisah dari UI, tes untuk logika bisnis.
- **PWA ringan**: manifest + ikon agar bisa "Install app"; tanpa offline mode (data harus konsisten dengan server).

---

## 3. Keputusan Teknis

| Area | Pilihan | Alasan |
|---|---|---|
| Framework | **Next.js 16 (App Router) + React + TypeScript** | Satu codebase untuk UI dan backend (Server Actions & Route Handlers). Satu deploy, satu sumber data — sesuai "satu aplikasi, satu backend". |
| Database | **PostgreSQL** | Transaksi ACID, constraint, partial unique index, agregasi kuat. Standar industri. |
| DB lokal | **PGlite** (Postgres versi WASM) | Postgres asli tanpa instalasi. `npm install` langsung jalan di laptop mana pun. Juga dipakai untuk tes (in-memory). Production memakai Postgres sungguhan (Neon/Supabase/dll) lewat `DATABASE_URL`. |
| ORM | **Drizzle ORM + drizzle-kit** | Type-safe, SQL-nya transparan (bagus untuk portfolio), migrasi berbasis file. |
| Auth | **Session-based buatan sendiri** (scrypt bawaan Node + tabel `sessions`) | Tidak butuh layanan pihak ketiga, mudah dijelaskan, aman. Tanpa dependensi native. |
| Validasi | **Zod** | Skema dipakai di server action. |
| UI | **Tailwind CSS v4 + komponen gaya shadcn/ui (Radix)** + **lucide-react** | Komponen aksesibel, kode komponen ada di repo sendiri (bisa dikustom). |
| Chart | **Recharts** | Ringan, responsif, mudah diberi tema. |
| Font | **Geist Sans** (UI) + angka `tabular-nums` | Modern, sangat terbaca, angka sejajar di tabel keuangan. |
| Tema | `next-themes` | Light/dark/system, tersimpan di browser, tanpa kedip saat load. |
| Testing | **Vitest** + PGlite in-memory | Tes integrasi service layer terhadap Postgres sungguhan, cepat. Cek UI & responsif dilakukan di browser. |
| Deploy | Vercel + Neon Postgres (rekomendasi) | Gratis untuk portfolio; cara lain dijelaskan di README. |

### 3.1 Arsitektur

```
Browser (desktop / HP)
   │  HTML (RSC) + Server Actions
   ▼
Next.js app/            ← halaman & form (UI saja)
   │
src/server/actions/     ← auth check, parse input (Zod), panggil service, revalidate
   │
src/server/services/    ← LOGIKA BISNIS murni: (db, ctx, input) → hasil
   │                       semua operasi multi-tabel di dalam db.transaction()
src/server/db/          ← skema Drizzle, koneksi (PGlite / node-postgres), migrasi, seed
```

- Service tidak tahu soal HTTP/cookie → bisa dites langsung.
- `ctx = { userId, storeId }` selalu diambil dari sesi, tidak pernah dari input user.

---

## 4. Aturan Bisnis

### 4.1 Stok
- `products.stock_qty` (bilangan bulat, satuan dasar) hanya berubah lewat fungsi `applyStockMovement()` yang dalam satu transaksi: mengunci baris produk, menghitung stok baru, menolak bila < 0, menulis `inventory_movements` (sebelum, perubahan, sesudah, jenis, alasan, referensi).
- Jenis pergerakan: `opening` (stok awal), `purchase`, `purchase_void`, `sale`, `sale_void`, `adjustment` (tambah/kurang/set manual, wajib alasan).
- Status: **Habis** bila `stock = 0`; **Menipis** bila `0 < stock ≤ min_stock`; selain itu **Tersedia**.
- Produk habis tetap tersimpan dan tetap tampil.

### 4.2 Kas
- Buku kas `cash_entries`: `direction` (in/out), `amount` (> 0), `method` (cash/transfer/qris), `category_id`, `occurred_at`, `source_type` (`manual`, `sale`, `receivable_payment`, `purchase`, `payable_payment`), `source_id`.
- **Saldo kas** = Σ in − Σ out dari entri yang tidak void & tidak dihapus. Ditampilkan total dan per metode.
- Entri otomatis tidak bisa diedit/dihapus dari halaman Pemasukan/Pengeluaran; mereka ikut ter-void bila sumbernya di-void.

### 4.3 Rumus laporan (per periode, transaksi non-void)
| Istilah | Rumus |
|---|---|
| **Omzet** (penjualan bersih) | Σ `sales.total` (setelah diskon) |
| **Pemasukan kas** | Σ `cash_entries` in |
| **Pengeluaran kas** | Σ `cash_entries` out |
| **Arus kas bersih** | Pemasukan kas − Pengeluaran kas |
| **HPP** | Σ `sale_items.cost_total` |
| **Laba kotor** | Omzet − HPP |
| **Pendapatan lain** | Σ entri kas masuk manual dengan kategori `counts_as_revenue = true` |
| **Biaya operasional** | Σ entri kas keluar dengan kategori `is_operating = true` |
| **Estimasi laba bersih** | Laba kotor + Pendapatan lain − Biaya operasional |

Bukan pendapatan: modal tambahan, pembayaran piutang (sudah dihitung di omzet saat jual). Bukan biaya: pembelian stok (masuk HPP saat terjual), pembayaran utang supplier.

### 4.4 Penjualan
1. Validasi item (produk aktif, satuan valid, qty > 0, stok cukup), harga ≥ 0, diskon ≤ subtotal.
2. `subtotal baris = qty × harga satuan − diskon baris`; `total = Σ subtotal − diskon transaksi`.
3. Σ pembayaran ≤ total (kelebihan uang tunai = kembalian, tidak dicatat sebagai pemasukan).
4. Sisa > 0 → wajib pelanggan → dibuat `receivables` (jatuh tempo opsional).
5. Satu transaksi DB: header, item (dengan snapshot nama, faktor satuan, qty dasar, HPP), pergerakan stok, entri kas per pembayaran, piutang, activity log.
6. Nomor transaksi unik per toko: `INV-YYYYMMDD-XXXX`.
7. **Void**: ditolak bila piutang punya pembayaran aktif. Stok dikembalikan lewat movement `sale_void`, entri kas & piutang ikut ter-void.

### 4.5 Pembelian
- Harga beli per satuan; qty dikonversi ke satuan dasar.
- Harga beli produk diperbarui dengan **rata-rata tertimbang** (moving average).
- Dibayar → entri kas keluar kategori sistem "Pembelian stok"; sisa → `payables` (wajib supplier).
- Void: ditolak bila stok saat ini tidak cukup untuk dikembalikan, atau utangnya sudah dibayar sebagian. Harga beli rata-rata tidak dihitung ulang (keterbatasan yang didokumentasikan).

### 4.6 Utang & piutang
- `remaining = amount − Σ pembayaran aktif`. Pembayaran ditolak bila > sisa.
- Status turunan: **Lunas** (sisa 0), **Sebagian**, **Belum bayar**; label **Jatuh tempo** bila lewat tanggal dan belum lunas. Pengingat: jatuh tempo ≤ 3 hari ke depan atau terlewat.
- Pembayaran piutang → kas masuk "Pembayaran piutang". Pembayaran utang → kas keluar "Pembayaran utang".

### 4.7 Hapus, Sampah, Void
- Soft delete (`deleted_at`, `deleted_by`) untuk: kategori, produk, pelanggan, supplier, entri kas manual.
- Void (`voided_at`, `voided_by`, `void_reason`) untuk: penjualan, pembelian, pembayaran.
- Restore = hapus tanda `deleted_at` setelah cek konflik (nama/SKU unik, induk masih ada).
- Hapus permanen hanya bila tidak dirujuk transaksi.

---

## 5. Desain Database

Konvensi: PK `uuid` (`gen_random_uuid()`), uang `bigint` (Rupiah), qty `integer` (satuan dasar), waktu `timestamptz`, semua tabel bisnis punya `store_id` + index.

```
users ─┬─< store_members >─┬─ stores ── store_settings (1:1)
       └─< sessions        │
                           ├─< product_categories ─< products ─< product_units
                           │                             │
                           │                             ├─< inventory_movements
                           ├─< customers ─< receivables ─┤─< receivable_payments
                           ├─< suppliers ─< payables ────┤─< payable_payments
                           ├─< sales ─< sale_items ──────┘   sale_payments
                           ├─< purchases ─< purchase_items
                           ├─< cash_categories ─< cash_entries
                           └─< activity_logs
```

| Tabel | Kolom penting | Constraint / index |
|---|---|---|
| `users` | email (unik, lowercase), name, password_hash | unique(email) |
| `sessions` | id = sha256(token), user_id, expires_at | index(user_id) |
| `stores` | name, address, phone | |
| `store_members` | store_id, user_id, role (`owner`/`staff`) | PK(store_id,user_id) |
| `store_settings` | store_id, currency, date_format, timezone_offset_min, default_min_stock | PK(store_id) |
| `product_categories` | name, description, deleted_* | unique(store_id, lower(name)) where not deleted |
| `products` | category_id, name, sku, base_unit, buy_price, sell_price, stock_qty, min_stock, description, deleted_* | unique(store_id, sku) where not deleted; CHECK stock_qty ≥ 0 |
| `product_units` | product_id, name, factor (>1), sell_price | unique(product_id, lower(name)) |
| `inventory_movements` | product_id, type, qty_change, qty_before, qty_after, reason, ref_type, ref_id, created_by | index(store_id, product_id, created_at) |
| `customers` / `suppliers` | name, phone, note, deleted_* | index(store_id) |
| `sales` | number, occurred_at, customer_id, subtotal, discount, total, paid, note, status, replaces_sale_id, void_* | unique(store_id, number); index(store_id, occurred_at) |
| `sale_items` | sale_id, product_id, product_name, unit_name, unit_factor, qty, base_qty, unit_price, discount, subtotal, cost_total | index(sale_id), index(product_id) |
| `sale_payments` | sale_id, method, amount | |
| `purchases` / `purchase_items` | supplier_id, number, total, paid, status, void_* / product_id, unit, qty, base_qty, unit_cost, subtotal | |
| `receivables` / `payables` | customer_id / supplier_id, sale_id / purchase_id, amount, due_date, note, occurred_at, void_* | index(store_id, due_date) |
| `receivable_payments` / `payable_payments` | parent_id, amount, method, occurred_at, void_* | |
| `cash_categories` | direction, name, system_key, counts_as_revenue, is_operating, deleted_* | unique(store_id, direction, lower(name)) where not deleted |
| `cash_entries` | direction, amount (>0), method, category_id, occurred_at, description, source_type, source_id, deleted_*, void_* | index(store_id, occurred_at), index(source_type, source_id) |
| `activity_logs` | user_id, action, entity_type, entity_id, entity_label, before (jsonb), after (jsonb) | index(store_id, created_at) |
| `login_attempts` | email, created_at, success | index(email, created_at) |

Catatan: tabel "trash" terpisah tidak dibuat; Sampah membaca kolom `deleted_at` dari tiap tabel. Ini menghindari duplikasi data dan membuat restore cukup satu `UPDATE`.

---

## 6. Struktur Halaman (route)

```
/login, /register
/dashboard
/sales, /sales/new, /sales/[id], /sales/[id]/edit, /sales/[id]/receipt
/purchases, /purchases/new, /purchases/[id]
/income, /expenses
/inventory/products, /inventory/products/new, /inventory/products/[id], /inventory/products/[id]/edit
/inventory/categories
/inventory/low-stock, /inventory/out-of-stock, /inventory/movements
/receivables, /receivables/[id], /receivables/customers
/payables, /payables/[id], /payables/suppliers
/reports/daily, /reports/weekly, /reports/monthly   (+ ?period=year|custom&from&to)
/activity, /trash, /settings, /about
/api/export/[resource]  (CSV), /api/backup (JSON)
```

Navigasi sidebar mengikuti spesifikasi, dengan tambahan **Pembelian** di grup TRANSACTIONS (lihat K1). Di mobile: top bar + drawer + bottom bar berisi 4 aksi utama (Dashboard, Jual, Barang, Menu).

---

## 7. Design System

- **Warna dasar**: netral slate (white / off-white / slate / charcoal).
- **Aksen**: satu warna **teal tua** (tenang, berasosiasi dengan uang & pertumbuhan, tidak neon). Merah & kuning hanya untuk status (habis/menipis/jatuh tempo).
- **Tipografi**: Geist Sans. Skala: page title 24/28 semibold, section 16 semibold, body 14, tabel 14, metadata 12 muted. Angka uang: `tabular-nums`, format `Rp 1.250.000`.
- **Komponen**: Button, Input, Select, Dialog, Sheet (drawer), Dropdown, Table → Card list (mobile), Badge status, StatCard, EmptyState, PageHeader, Pagination, ConfirmDialog, MoneyInput.
- Radius 8–10 px, shadow hanya untuk lapisan melayang, border tipis sebagai pemisah utama.
- Referensi: pola dashboard SaaS modern (Linear, Stripe Dashboard, Vercel), dipakai sebagai prinsip (hierarki, spasi, kepadatan informasi), bukan disalin.

---

## 8. Strategi Testing

| Jenis | Alat | Cakupan |
|---|---|---|
| Unit | Vitest | konversi satuan, format uang, hitung total/diskon, status stok, rentang periode & zona waktu, rumus laporan |
| Integrasi (DB) | Vitest + PGlite in-memory + migrasi asli | Skenario 1–21 dan 26–27 dari spesifikasi: registrasi, kategori, produk, stok, jual, stok berkurang, pemasukan, pengeluaran, saldo, piutang (sebagian/lunas), utang, laporan, hapus & pulihkan, void, rekonsiliasi stok & kas, validasi, isolasi antar toko |
| UI / responsif | Browser (manual, terdokumentasi) | light/dark, desktop 1440 px, tablet 768 px, mobile 375 px |
| Keamanan | Tes integrasi + review | akses data antar toko, sesi kedaluwarsa, hash password, validasi input |

Hasil tes ditulis apa adanya di README; fitur yang belum selesai disebutkan jelas.

---

## 9. Roadmap

| Fase | Isi | Status |
|---|---|---|
| 0 | Audit spesifikasi, dokumen ini | ✅ |
| 1 | Setup Next.js, Drizzle, PGlite, skema, migrasi, auth | ✅ |
| 2 | Design system, layout, sidebar, drawer, tema | ✅ |
| 3 | Inventaris → Penjualan → Pembelian → Kas → Utang/Piutang → Laporan → Dashboard → Sampah → Aktivitas → Pengaturan → About | ✅ |
| 4 | Tes otomatis (51 tes) + cek responsif + perbaikan bug | ✅ (tanpa E2E otomatis) |
| 5 | Demo data, README, persiapan deploy | ✅ (deploy belum dijalankan) |
| Lanjutan | Upload gambar produk/logo/bukti (object storage), restore backup, multi-user staff dengan role, multi-store switcher, multi-mata uang, offline mode, barcode scanner | 📋 |
