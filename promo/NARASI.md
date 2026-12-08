# Narasi video promo MyzFlow — ElevenLabs (otomatis)

> Dibuat otomatis oleh `npm run prepare-timeline` dari `src/narration.ts` (ubah teksnya di sana).

Cara **otomatis**: suara dimasukkan saat render. Kalau kamu menaruh suara sendiri di CapCut, pakai **TRANSKRIP.md** (berisi `[mulai – selesai]` per kalimat).

Beberapa kata sengaja ditulis sesuai bunyinya (*kiuris* = QRIS, *pe-de-ef* = PDF, *hape* = HP, *myzflow titik vercel titik app*); subtitle tetap menampilkan tulisan aslinya.

## 1. Pengaturan di ElevenLabs

- Suara: pilih yang hangat dan jelas, cocok untuk iklan; dengarkan dulu contoh kalimat bahasa Indonesia.
- Stability ±45 · Similarity ±75 · Speed 1.0.

## 2. Teks untuk ditempel (sekali tempel)

Salin semua teks di kotak ini ke ElevenLabs, generate, unduh MP3-nya, lalu simpan sebagai **`promo/public/voice/full.mp3`**.

```text
Jualan rame, tapi catatan masih berantakan? Stok sering selisih, bon pelanggan lupa dicatat, dan untungnya nggak pernah jelas.

Kenalin, MyzFlow. Kasir, stok, dan keuangan toko kamu, semuanya dalam satu aplikasi.

Mau coba? Cukup satu klik pakai akun demo, langsung masuk tanpa perlu daftar.

Pertama kali masuk, tur singkat langsung memandu kamu. Bisa dilewati kapan saja.

Di dashboard, saldo kas, penjualan, piutang, dan stok yang menipis kelihatan dalam sekali lihat.

Di kasir, cari barang, pilih satuannya, lalu bayar. Tunai, kiuris, atau campuran. Kembaliannya dihitung otomatis.

Begitu disimpan, stok dan kas langsung ter-apdet. Struknya siap dicetak, atau disimpan jadi pe-de-ef.

Satu barang bisa dijual per butir, per kilo, atau per tray. Stoknya tetap akurat, lengkap dengan riwayatnya.

Penjualan bon otomatis jadi piutang. Catat cicilan atau pelunasan, dan nggak ada lagi yang terlewat.

Laporan harian sampai tahunan: omzet, laba kotor, laba bersih, dan arus kas. Tinggal ekspor ke Excel.

Ada mode gelap, dua bahasa, Indonesia dan Inggris, serta pilihan mata uang Rupiah atau Dolar.

Jalan di laptop maupun hape, tanpa perlu instal apa pun.

MyzFlow. Toko rapi, untung jelas. Coba gratis sekarang di myzflow titik vercel titik app.
```

## 3. Render

```powershell
cd promo
npm run render
```

Skrip memotong `full.mp3` per adegan di jeda antar paragraf, menyesuaikan panjang tiap adegan dengan suaranya, lalu merender `promo/out/myzflow-promo.mp4` lengkap dengan suara dan subtitle. Musik latar opsional: simpan sebagai `promo/public/music.mp3`.

Mau cek dulu sebelum render? `npm run studio` membuka pratinjau di browser.

## Timeline video (video sekarang, sebelum ada suara)

| # | Adegan | Mulai | Durasi | Yang dibaca | Subtitle |
|---|---|---|---|---|---|
| 1 | hook | 0:00.0 | 9.8 s | Jualan rame, tapi catatan masih berantakan? Stok sering selisih, bon pelanggan lupa dicatat, dan untungnya nggak pernah jelas. | Jualan rame, tapi catatan masih berantakan? Stok sering selisih, bon pelanggan lupa dicatat, dan untungnya nggak pernah jelas. |
| 2 | intro | 0:09.8 | 6.7 s | Kenalin, MyzFlow. Kasir, stok, dan keuangan toko kamu, semuanya dalam satu aplikasi. | Kenalin, MyzFlow. Kasir, stok, dan keuangan toko kamu, semuanya dalam satu aplikasi. |
| 3 | demo | 0:16.5 | 6.0 s | Mau coba? Cukup satu klik pakai akun demo, langsung masuk tanpa perlu daftar. | Mau coba? Cukup satu klik pakai akun demo, langsung masuk tanpa perlu daftar. |
| 4 | tour | 0:22.6 | 6.2 s | Pertama kali masuk, tur singkat langsung memandu kamu. Bisa dilewati kapan saja. | Pertama kali masuk, tur singkat langsung memandu kamu. Bisa dilewati kapan saja. |
| 5 | dashboard | 0:28.8 | 7.3 s | Di dashboard, saldo kas, penjualan, piutang, dan stok yang menipis kelihatan dalam sekali lihat. | Di dashboard, saldo kas, penjualan, piutang, dan stok yang menipis kelihatan dalam sekali lihat. |
| 6 | cashier | 0:36.1 | 8.3 s | Di kasir, cari barang, pilih satuannya, lalu bayar. Tunai, kiuris, atau campuran. Kembaliannya dihitung otomatis. | Di kasir, cari barang, pilih satuannya, lalu bayar. Tunai, QRIS, atau campuran. Kembaliannya dihitung otomatis. |
| 7 | saved | 0:44.4 | 7.4 s | Begitu disimpan, stok dan kas langsung ter-apdet. Struknya siap dicetak, atau disimpan jadi pe-de-ef. | Begitu disimpan, stok dan kas langsung ter-update. Struknya siap dicetak, atau disimpan jadi PDF. |
| 8 | stock | 0:51.8 | 8.1 s | Satu barang bisa dijual per butir, per kilo, atau per tray. Stoknya tetap akurat, lengkap dengan riwayatnya. | Satu barang bisa dijual per butir, per kilo, atau per tray. Stoknya tetap akurat, lengkap dengan riwayatnya. |
| 9 | debts | 0:59.9 | 7.6 s | Penjualan bon otomatis jadi piutang. Catat cicilan atau pelunasan, dan nggak ada lagi yang terlewat. | Penjualan bon otomatis jadi piutang. Catat cicilan atau pelunasan, dan nggak ada lagi yang terlewat. |
| 10 | reports | 1:07.4 | 7.6 s | Laporan harian sampai tahunan: omzet, laba kotor, laba bersih, dan arus kas. Tinggal ekspor ke Excel. | Laporan harian sampai tahunan: omzet, laba kotor, laba bersih, dan arus kas. Tinggal ekspor ke Excel. |
| 11 | extras | 1:15.1 | 7.1 s | Ada mode gelap, dua bahasa, Indonesia dan Inggris, serta pilihan mata uang Rupiah atau Dolar. | Ada mode gelap, dua bahasa, Indonesia dan Inggris, serta pilihan mata uang Rupiah atau Dolar. |
| 12 | mobile | 1:22.2 | 4.8 s | Jalan di laptop maupun hape, tanpa perlu instal apa pun. | Jalan di laptop maupun HP, tanpa perlu instal apa pun. |
| 13 | cta | 1:26.9 | 7.1 s | MyzFlow. Toko rapi, untung jelas. Coba gratis sekarang di myzflow titik vercel titik app. | MyzFlow. Toko rapi, untung jelas. Coba gratis sekarang di myzflow.vercel.app |

Total: 94.0 detik.

## Cadangan: satu file per adegan

Kalau potongan otomatis dari `full.mp3` meleset (misalnya jeda antar adegan terlalu pendek), buat tiap baris sebagai file sendiri dan simpan di `promo/public/voice/` dengan nama berikut. File per adegan dipakai lebih dulu daripada `full.mp3`.

1. `01-hook.mp3` — Jualan rame, tapi catatan masih berantakan? Stok sering selisih, bon pelanggan lupa dicatat, dan untungnya nggak pernah jelas.
2. `02-intro.mp3` — Kenalin, MyzFlow. Kasir, stok, dan keuangan toko kamu, semuanya dalam satu aplikasi.
3. `03-demo.mp3` — Mau coba? Cukup satu klik pakai akun demo, langsung masuk tanpa perlu daftar.
4. `04-tour.mp3` — Pertama kali masuk, tur singkat langsung memandu kamu. Bisa dilewati kapan saja.
5. `05-dashboard.mp3` — Di dashboard, saldo kas, penjualan, piutang, dan stok yang menipis kelihatan dalam sekali lihat.
6. `06-cashier.mp3` — Di kasir, cari barang, pilih satuannya, lalu bayar. Tunai, kiuris, atau campuran. Kembaliannya dihitung otomatis.
7. `07-saved.mp3` — Begitu disimpan, stok dan kas langsung ter-apdet. Struknya siap dicetak, atau disimpan jadi pe-de-ef.
8. `08-stock.mp3` — Satu barang bisa dijual per butir, per kilo, atau per tray. Stoknya tetap akurat, lengkap dengan riwayatnya.
9. `09-debts.mp3` — Penjualan bon otomatis jadi piutang. Catat cicilan atau pelunasan, dan nggak ada lagi yang terlewat.
10. `10-reports.mp3` — Laporan harian sampai tahunan: omzet, laba kotor, laba bersih, dan arus kas. Tinggal ekspor ke Excel.
11. `11-extras.mp3` — Ada mode gelap, dua bahasa, Indonesia dan Inggris, serta pilihan mata uang Rupiah atau Dolar.
12. `12-mobile.mp3` — Jalan di laptop maupun hape, tanpa perlu instal apa pun.
13. `13-cta.mp3` — MyzFlow. Toko rapi, untung jelas. Coba gratis sekarang di myzflow titik vercel titik app.
