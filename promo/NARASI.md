# Narasi video promo MyzFlow — ElevenLabs v3

> Dibuat otomatis oleh `npm run prepare-timeline` dari `src/narration.ts` (ubah teksnya di sana).

Teks di dalam `[ ]` adalah **tag suara ElevenLabs v3**: mengatur gaya bicara (`[excited]`, `[curious]`, `[sighs]`, …) dan jeda (`[pause]`). Tag ini **tidak dibaca** dan **tidak muncul di subtitle**. Beberapa kata sengaja ditulis sesuai bunyinya (*kiuris* = QRIS, *pe-de-ef* = PDF, *hape* = HP, *myzflow titik vercel titik app*); subtitle tetap menampilkan tulisan aslinya.

**Suara dan subtitle otomatis sinkron.** Saat render, panjang tiap adegan mengikuti audio kamu, lalu suara diletakkan di awal adegannya dan subtitle menyala kata demi kata mengikuti suara itu.

## 1. Pengaturan di ElevenLabs

- Model: **Eleven v3** (wajib, karena tag `[ ]` hanya bekerja di v3).
- Suara: pilih yang hangat dan jelas, cocok untuk iklan; dengarkan dulu contoh kalimat bahasa Indonesia.
- Stability: **Natural** (atau Creative kalau mau lebih ekspresif).
- Kalau ada tag yang ikut terbaca, hapus tag itu saja lalu generate ulang.

## 2. Teks untuk ditempel (sekali tempel)

Salin semua teks di kotak ini ke ElevenLabs, generate, unduh MP3-nya, lalu simpan sebagai **`promo/public/voice/full.mp3`**.

```text
[curious] Jualan rame... tapi catatan masih berantakan? [sighs] Stok sering selisih, bon pelanggan lupa dicatat, dan untungnya nggak pernah jelas.

[pause]

[excited] Kenalin, MyzFlow! Kasir, stok, dan keuangan toko kamu, semuanya dalam satu aplikasi.

[pause]

[happily] Mau coba? Cukup satu klik pakai akun demo, langsung masuk tanpa perlu daftar.

[pause]

[warm, friendly tone] Pertama kali masuk, tur singkat langsung memandu kamu. Bisa dilewati kapan saja.

[pause]

[confident] Di dashboard, saldo kas, penjualan, piutang, dan stok yang menipis kelihatan dalam sekali lihat.

[pause]

[excited] Di kasir, cari barang, pilih satuannya, lalu bayar. Tunai, kiuris, atau campuran. Kembaliannya dihitung otomatis.

[pause]

Begitu disimpan, stok dan kas langsung ter-apdet. Struknya siap dicetak, atau disimpan jadi pe-de-ef.

[pause]

Satu barang bisa dijual per butir, per kilo, atau per tray. Stoknya tetap akurat, lengkap dengan riwayatnya.

[pause]

[reassuring] Penjualan bon otomatis jadi piutang. Catat cicilan atau pelunasan, dan nggak ada lagi yang terlewat.

[pause]

[confident] Laporan harian sampai tahunan: omzet, laba kotor, laba bersih, dan arus kas. Tinggal ekspor ke Excel.

[pause]

[happily] Ada mode gelap, dua bahasa, Indonesia dan Inggris, serta pilihan mata uang Rupiah atau Dolar.

[pause]

Jalan di laptop maupun hape, tanpa perlu instal apa pun.

[pause]

[excited] MyzFlow... Toko rapi, untung jelas! Coba gratis sekarang di myzflow titik vercel titik app.
```

## 3. Render

```powershell
cd promo
npm run render
```

Skrip memotong `full.mp3` per adegan di jeda-jeda `[pause]`, menyesuaikan panjang tiap adegan dengan suaranya, lalu merender `promo/out/myzflow-promo.mp4` lengkap dengan suara dan subtitle. Musik latar opsional: simpan sebagai `promo/public/music.mp3`.

Mau cek dulu sebelum render? `npm run studio` membuka pratinjau di browser.

## Timeline video (video sekarang, sebelum ada suara)

| # | Adegan | Mulai | Durasi | Yang dibaca | Subtitle |
|---|---|---|---|---|---|
| 1 | hook | 0:00.0 | 10.5 s | [curious] Jualan rame... tapi catatan masih berantakan? [sighs] Stok sering selisih, bon pelanggan lupa dicatat, dan untungnya nggak pernah jelas. | Jualan rame... tapi catatan masih berantakan? Stok sering selisih, bon pelanggan lupa dicatat, dan untungnya nggak pernah jelas. |
| 2 | intro | 0:10.5 | 7.1 s | [excited] Kenalin, MyzFlow! Kasir, stok, dan keuangan toko kamu, semuanya dalam satu aplikasi. | Kenalin, MyzFlow! Kasir, stok, dan keuangan toko kamu, semuanya dalam satu aplikasi. |
| 3 | demo | 0:17.7 | 6.4 s | [happily] Mau coba? Cukup satu klik pakai akun demo, langsung masuk tanpa perlu daftar. | Mau coba? Cukup satu klik pakai akun demo, langsung masuk tanpa perlu daftar. |
| 4 | tour | 0:24.1 | 6.6 s | [warm, friendly tone] Pertama kali masuk, tur singkat langsung memandu kamu. Bisa dilewati kapan saja. | Pertama kali masuk, tur singkat langsung memandu kamu. Bisa dilewati kapan saja. |
| 5 | dashboard | 0:30.7 | 7.8 s | [confident] Di dashboard, saldo kas, penjualan, piutang, dan stok yang menipis kelihatan dalam sekali lihat. | Di dashboard, saldo kas, penjualan, piutang, dan stok yang menipis kelihatan dalam sekali lihat. |
| 6 | cashier | 0:38.4 | 9.0 s | [excited] Di kasir, cari barang, pilih satuannya, lalu bayar. Tunai, kiuris, atau campuran. Kembaliannya dihitung otomatis. | Di kasir, cari barang, pilih satuannya, lalu bayar. Tunai, QRIS, atau campuran. Kembaliannya dihitung otomatis. |
| 7 | saved | 0:47.4 | 8.1 s | Begitu disimpan, stok dan kas langsung ter-apdet. Struknya siap dicetak, atau disimpan jadi pe-de-ef. | Begitu disimpan, stok dan kas langsung ter-update. Struknya siap dicetak, atau disimpan jadi PDF. |
| 8 | stock | 0:55.5 | 8.6 s | Satu barang bisa dijual per butir, per kilo, atau per tray. Stoknya tetap akurat, lengkap dengan riwayatnya. | Satu barang bisa dijual per butir, per kilo, atau per tray. Stoknya tetap akurat, lengkap dengan riwayatnya. |
| 9 | debts | 1:04.1 | 8.0 s | [reassuring] Penjualan bon otomatis jadi piutang. Catat cicilan atau pelunasan, dan nggak ada lagi yang terlewat. | Penjualan bon otomatis jadi piutang. Catat cicilan atau pelunasan, dan nggak ada lagi yang terlewat. |
| 10 | reports | 1:12.1 | 8.1 s | [confident] Laporan harian sampai tahunan: omzet, laba kotor, laba bersih, dan arus kas. Tinggal ekspor ke Excel. | Laporan harian sampai tahunan: omzet, laba kotor, laba bersih, dan arus kas. Tinggal ekspor ke Excel. |
| 11 | extras | 1:20.2 | 7.5 s | [happily] Ada mode gelap, dua bahasa, Indonesia dan Inggris, serta pilihan mata uang Rupiah atau Dolar. | Ada mode gelap, dua bahasa, Indonesia dan Inggris, serta pilihan mata uang Rupiah atau Dolar. |
| 12 | mobile | 1:27.8 | 5.1 s | Jalan di laptop maupun hape, tanpa perlu instal apa pun. | Jalan di laptop maupun HP, tanpa perlu instal apa pun. |
| 13 | cta | 1:32.9 | 7.6 s | [excited] MyzFlow... Toko rapi, untung jelas! Coba gratis sekarang di myzflow titik vercel titik app. | MyzFlow. Toko rapi, untung jelas. Coba gratis sekarang di myzflow.vercel.app |

Total: 100.5 detik.

## Cadangan: satu file per adegan

Kalau potongan otomatis dari `full.mp3` meleset (misalnya jeda antar adegan terlalu pendek), buat tiap baris sebagai file sendiri dan simpan di `promo/public/voice/` dengan nama berikut. File per adegan dipakai lebih dulu daripada `full.mp3`.

1. `01-hook.mp3` — [curious] Jualan rame... tapi catatan masih berantakan? [sighs] Stok sering selisih, bon pelanggan lupa dicatat, dan untungnya nggak pernah jelas.
2. `02-intro.mp3` — [excited] Kenalin, MyzFlow! Kasir, stok, dan keuangan toko kamu, semuanya dalam satu aplikasi.
3. `03-demo.mp3` — [happily] Mau coba? Cukup satu klik pakai akun demo, langsung masuk tanpa perlu daftar.
4. `04-tour.mp3` — [warm, friendly tone] Pertama kali masuk, tur singkat langsung memandu kamu. Bisa dilewati kapan saja.
5. `05-dashboard.mp3` — [confident] Di dashboard, saldo kas, penjualan, piutang, dan stok yang menipis kelihatan dalam sekali lihat.
6. `06-cashier.mp3` — [excited] Di kasir, cari barang, pilih satuannya, lalu bayar. Tunai, kiuris, atau campuran. Kembaliannya dihitung otomatis.
7. `07-saved.mp3` — Begitu disimpan, stok dan kas langsung ter-apdet. Struknya siap dicetak, atau disimpan jadi pe-de-ef.
8. `08-stock.mp3` — Satu barang bisa dijual per butir, per kilo, atau per tray. Stoknya tetap akurat, lengkap dengan riwayatnya.
9. `09-debts.mp3` — [reassuring] Penjualan bon otomatis jadi piutang. Catat cicilan atau pelunasan, dan nggak ada lagi yang terlewat.
10. `10-reports.mp3` — [confident] Laporan harian sampai tahunan: omzet, laba kotor, laba bersih, dan arus kas. Tinggal ekspor ke Excel.
11. `11-extras.mp3` — [happily] Ada mode gelap, dua bahasa, Indonesia dan Inggris, serta pilihan mata uang Rupiah atau Dolar.
12. `12-mobile.mp3` — Jalan di laptop maupun hape, tanpa perlu instal apa pun.
13. `13-cta.mp3` — [excited] MyzFlow... Toko rapi, untung jelas! Coba gratis sekarang di myzflow titik vercel titik app.
