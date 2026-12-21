# Website Bina Menu (binamenu.binalab.my)

Satu halaman statik (HTML + CSS + sedikit JavaScript). Tiada build, tiada pakej.

## Sebelum go-live

1. Buka `index.html`, cari `WHATSAPP_NUMBER` dan isi nombor WhatsApp BinaLab (format `60123456789`).
   Borang demo dan semua butang "Tempah demo" menghantar pelanggan ke WhatsApp ini.
2. **Bayaran outlet kepada BinaLab:** Fasa semasa guna WhatsApp untuk sahkan tempahan dan kos penghantaran, kemudian pindahan bank manual. Jangan aktifkan checkout sebenar daripada dokumen ini.
   - **BayarCash** ialah satu-satunya payment gateway untuk fasa akan datang, jika diperlukan. Kekalkan aliran manual sehingga akaun merchant, kaedah bayaran yang diperlukan, semakan status bayaran dan ujian hujung-ke-hujung disahkan. Jangan anggap caj berulang tersedia sebelum disahkan untuk akaun yang digunakan.
   - **Bayaran pelanggan kepada restoran** bukan sebahagian daripada billing BinaLab. Tiada gateway untuk pesanan restoran: pembayaran terus kepada restoran, contohnya di kaunter, semasa pickup atau DuitNow QR manual jika diaktifkan.
3. Tetapkan kadar caj pemasangan Kota Bharu (sekarang laman hanya sebut "ikut jarak").
4. Tambah logo rasmi BinaLab jika mahu (sekarang hanya teks "Bina Menu oleh BinaLab").
5. Pastikan fungsi yang disebut dalam pelan Smart (pesanan meja, mod pelayan, pilihan item,
   laporan mingguan) sudah boleh didemo sebelum laman ini diiklankan.

## Deploy ke Vercel dengan subdomain

1. Vercel → **Add New Project**.
2. Pilih repo `websitebinamenu`. Framework Preset: **Other**. Tiada build command; biarkan Root Directory kosong.
3. Deploy, kemudian **Settings → Domains** → tambah `binamenu.binalab.my`.
4. Di pengurus DNS `binalab.my`, tambah rekod **CNAME**: nama `binamenu`, nilai seperti yang Vercel tunjukkan (biasanya `cname.vercel-dns.com`).

App Bina Menu (menu pelanggan, admin, skrin kru) berada dalam repo `binamenu` dan dideploy sebagai projek Vercel yang berasingan.
