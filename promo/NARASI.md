# Narasi video promo MyzFlow (untuk ElevenLabs)

> Dibuat otomatis oleh `npm run prepare-timeline` dari `src/narration.ts`. Ubah teksnya di sana, bukan di sini.

**Videonya menyesuaikan suara kamu.** Panjang tiap adegan dihitung dari durasi audio ElevenLabs, jadi suara dan gambar pasti pas. Tidak perlu mengatur kecepatan bicara.

## Pengaturan ElevenLabs yang disarankan

- Model: **Eleven Multilingual v2** (bahasa Indonesia natural, dan mendukung tag jeda `<break>`).
- Suara: pilih suara yang hangat dan jelas; coba beberapa di Voice Library dengan filter bahasa Indonesia.
- Stability ±45 · Similarity ±75 · Style ±20 · Speed 1.0.

## Cara A — satu file per adegan (paling presisi)

Buat audio tiap baris di bawah, unduh MP3-nya, lalu simpan di `promo/public/voice/` dengan nama file persis seperti tertulis.

1. `01-hook.mp3`

   Jualan rame, tapi catatan masih berantakan? Stok sering selisih, bon pelanggan lupa dicatat, dan untungnya nggak pernah jelas.

2. `02-intro.mp3`

   Kenalin, MyzFlow. Kasir, stok, dan keuangan toko kamu, semuanya dalam satu aplikasi.

3. `03-demo.mp3`

   Mau coba? Cukup satu klik pakai akun demo, langsung masuk tanpa perlu daftar.

4. `04-tour.mp3`

   Pertama kali masuk, tur singkat langsung memandu kamu. Bisa dilewati kapan saja.

5. `05-dashboard.mp3`

   Di dashboard, saldo kas, penjualan, piutang, dan stok yang menipis kelihatan dalam sekali lihat.

6. `06-cashier.mp3`

   Di kasir, cari barang, pilih satuannya, lalu bayar. Tunai, QRIS, atau campuran. Kembaliannya dihitung otomatis.

7. `07-saved.mp3`

   Begitu disimpan, stok dan kas langsung ter-update. Struknya siap dicetak, atau disimpan jadi PDF.

8. `08-stock.mp3`

   Satu barang bisa dijual per butir, per kilo, atau per tray. Stoknya tetap akurat, lengkap dengan riwayatnya.

9. `09-debts.mp3`

   Penjualan bon otomatis jadi piutang. Catat cicilan atau pelunasan, dan nggak ada lagi yang terlewat.

10. `10-reports.mp3`

   Laporan harian sampai tahunan: omzet, laba kotor, laba bersih, dan arus kas. Tinggal ekspor ke Excel.

11. `11-extras.mp3`

   Ada mode gelap, dua bahasa, Indonesia dan Inggris, serta pilihan mata uang Rupiah atau Dolar.

12. `12-mobile.mp3`

   Jalan di laptop maupun HP, tanpa perlu instal apa pun.

13. `13-cta.mp3`

   MyzFlow. Toko rapi, untung jelas. Coba gratis sekarang di myzflow titik vercel titik app.

## Cara B — sekali tempel, satu file

Tempel semua teks di bawah sekaligus (tag `<break>` membuat jeda antar adegan), unduh, lalu simpan sebagai `promo/public/voice/full.mp3`. Skrip memotongnya otomatis di jeda-jeda itu.

```text
Jualan rame, tapi catatan masih berantakan? Stok sering selisih, bon pelanggan lupa dicatat, dan untungnya nggak pernah jelas.
<break time="1.2s" />
Kenalin, MyzFlow. Kasir, stok, dan keuangan toko kamu, semuanya dalam satu aplikasi.
<break time="1.2s" />
Mau coba? Cukup satu klik pakai akun demo, langsung masuk tanpa perlu daftar.
<break time="1.2s" />
Pertama kali masuk, tur singkat langsung memandu kamu. Bisa dilewati kapan saja.
<break time="1.2s" />
Di dashboard, saldo kas, penjualan, piutang, dan stok yang menipis kelihatan dalam sekali lihat.
<break time="1.2s" />
Di kasir, cari barang, pilih satuannya, lalu bayar. Tunai, QRIS, atau campuran. Kembaliannya dihitung otomatis.
<break time="1.2s" />
Begitu disimpan, stok dan kas langsung ter-update. Struknya siap dicetak, atau disimpan jadi PDF.
<break time="1.2s" />
Satu barang bisa dijual per butir, per kilo, atau per tray. Stoknya tetap akurat, lengkap dengan riwayatnya.
<break time="1.2s" />
Penjualan bon otomatis jadi piutang. Catat cicilan atau pelunasan, dan nggak ada lagi yang terlewat.
<break time="1.2s" />
Laporan harian sampai tahunan: omzet, laba kotor, laba bersih, dan arus kas. Tinggal ekspor ke Excel.
<break time="1.2s" />
Ada mode gelap, dua bahasa, Indonesia dan Inggris, serta pilihan mata uang Rupiah atau Dolar.
<break time="1.2s" />
Jalan di laptop maupun HP, tanpa perlu instal apa pun.
<break time="1.2s" />
MyzFlow. Toko rapi, untung jelas. Coba gratis sekarang di myzflow titik vercel titik app.
```

Kalau hasil potongannya meleset (jedanya kurang terdengar), pakai Cara A.

## Lalu render

```powershell
cd promo
npm run render
```

Hasilnya: `promo/out/myzflow-promo.mp4`. Musik latar opsional: simpan sebagai `promo/public/music.mp3` sebelum render (volumenya otomatis dikecilkan saat ada suara).

## Timeline saat ini (perkiraan, belum ada suara)

| # | Adegan | Mulai | Durasi | Teks |
|---|---|---|---|---|
| 1 | hook | 0:00.0 | 9.8 s | Jualan rame, tapi catatan masih berantakan? Stok sering selisih, bon pelanggan lupa dicatat, dan untungnya nggak pernah jelas. |
| 2 | intro | 0:09.8 | 6.7 s | Kenalin, MyzFlow. Kasir, stok, dan keuangan toko kamu, semuanya dalam satu aplikasi. |
| 3 | demo | 0:16.5 | 6.0 s | Mau coba? Cukup satu klik pakai akun demo, langsung masuk tanpa perlu daftar. |
| 4 | tour | 0:22.6 | 6.2 s | Pertama kali masuk, tur singkat langsung memandu kamu. Bisa dilewati kapan saja. |
| 5 | dashboard | 0:28.8 | 7.3 s | Di dashboard, saldo kas, penjualan, piutang, dan stok yang menipis kelihatan dalam sekali lihat. |
| 6 | cashier | 0:36.1 | 8.3 s | Di kasir, cari barang, pilih satuannya, lalu bayar. Tunai, QRIS, atau campuran. Kembaliannya dihitung otomatis. |
| 7 | saved | 0:44.4 | 7.4 s | Begitu disimpan, stok dan kas langsung ter-update. Struknya siap dicetak, atau disimpan jadi PDF. |
| 8 | stock | 0:51.8 | 8.1 s | Satu barang bisa dijual per butir, per kilo, atau per tray. Stoknya tetap akurat, lengkap dengan riwayatnya. |
| 9 | debts | 0:59.9 | 7.6 s | Penjualan bon otomatis jadi piutang. Catat cicilan atau pelunasan, dan nggak ada lagi yang terlewat. |
| 10 | reports | 1:07.4 | 7.6 s | Laporan harian sampai tahunan: omzet, laba kotor, laba bersih, dan arus kas. Tinggal ekspor ke Excel. |
| 11 | extras | 1:15.1 | 7.1 s | Ada mode gelap, dua bahasa, Indonesia dan Inggris, serta pilihan mata uang Rupiah atau Dolar. |
| 12 | mobile | 1:22.2 | 4.8 s | Jalan di laptop maupun HP, tanpa perlu instal apa pun. |
| 13 | cta | 1:26.9 | 7.1 s | MyzFlow. Toko rapi, untung jelas. Coba gratis sekarang di myzflow.vercel.app |

Total: 94.0 detik.
