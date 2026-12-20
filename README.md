# Lootin 2.1

Marketplace game berbahasa Indonesia. Katalog dimulai kosong. Pengunjung boleh mencari dan membaca produk. Untuk bertransaksi mereka harus masuk dengan Google dan membuat username unik.

**Status beta.** Pilihan QRIS, e-wallet, transfer bank, dan minimarket masih simulasi. Pesanan yang dibuat saat terhubung ke Firebase benar-benar disimpan dan mengurangi stok. Jangan mengirim uang atau menyerahkan item. Gunakan ID tujuan contoh. Belum ada pembayaran, penahanan dana, pengembalian dana, atau pengiriman item otomatis.

## Pilih cara membuka

- **Satu file tanpa build** — [standalone/index.html](standalone/index.html) memuat HTML, CSS, JavaScript vanilla, ikon, ilustrasi, dan font. Unduh berkas mentah lalu klik dua kali untuk memeriksa tampilan, kategori, filter, dan FAQ. Login Google memerlukan localhost atau HTTPS dan konfigurasi Firebase. File ini tidak membuat akun tiruan.
- **Aplikasi lengkap** — folder utama berisi sumber React, TypeScript, Vite, Tailwind, Motion, Lucide, dan SDK Firebase. Pakai versi ini untuk seluruh panel, chat, notifikasi, favorit, pengaturan tampilan, moderasi, dan PWA. Firebase Hosting menyajikan versi ini ketika memakai perintah deploy di bawah.

## Menjalankan aplikasi lengkap di laptop

Gunakan Node.js 24 LTS, npm, dan Git. Dari terminal di folder yang akan menampung proyek, jalankan perintah berikut. Jika repo sudah ada, cukup masuk ke foldernya dan perbarui dengan `git pull --ff-only`.

```sh
git clone https://github.com/ranzzyidz/lootin-marketplace.git
cd lootin-marketplace
npm ci
npx firebase login
npm run setup
```

Masuk ke CLI memakai akun yang punya akses ke proyek Firebase **lootin-marketplace**. Akun CLI bisa berbeda dari akun developer di aplikasi. Skrip setup mengambil konfigurasi aplikasi web dari Firebase dan menulis `public/firebase-config.json` yang diabaikan Git. Jika proyek memiliki beberapa aplikasi web, tentukan ID sesudah argumen `WEB` di `scripts/setup.mjs`. Jangan memasukkan kredensial Admin SDK, kata sandi, atau token CLI ke berkas publik.

1. Di Firebase Console, pastikan Google aktif di Authentication, `localhost` ada dalam Authorized domains, dan Cloud Firestore memakai database `(default)`. Proyek ini ditujukan untuk region Jakarta yang sudah dipilih.
2. Bandingkan tab **Firestore → Rules** dengan [firestore.rules](firestore.rules). Simpan salinan aturan sebelumnya jika pernah diubah. Perintah deploy berikut mengganti aturan aktif di proyek. Jalankan sebelum uji login pertama.
3. Mulai server lokal dan buka alamat **localhost** yang ditampilkan Vite.

```sh
npx firebase deploy --only firestore:rules --project lootin-marketplace
npm run dev
```

Biasanya aplikasi ada di [localhost:5173](http://localhost:5173/). Jika PowerShell membatasi skrip npm, jalankan perintah lewat Command Prompt. Untuk menguji versi vanilla pada server yang sama, buka [standalone/index.html](http://localhost:5173/standalone/index.html). Versi vanilla memakai modul Firebase dari CDN Google saat dikonfigurasi, tanpa proses build. Pemeriksaan lokal tanpa Firebase tetap dapat dilakukan dengan `npm ci` dan `npm run dev`.

## Dari katalog kosong ke pesanan pertama

1. **Pemilik** masuk lewat tombol Masuk dengan akun Google pemilik yang ditetapkan di fungsi `eligible()` dalam aturan Firestore. Saat pertama kali masuk, profil **Bryan · @ranzzyidz** dibuat dengan centang biru dan akses Developer Panel. Username ini dicadangkan. Profil publik tidak menyimpan alamat email. Identitas developer diatur di aturan server. Pertahankan repo privat karena email tersebut ada di aturan dan pengujian.
2. Dari menu profil, buka **Developer Panel → Game**, tambahkan game dan ikon buatan sendiri. Berikutnya buka **Produk → Tambah produk**. Isi deskripsi, harga, nominal, stok, dan pengiriman. Flash sale hanya muncul bila ada potongan harga yang masih berlaku.
3. **Penjual lain** masuk dengan Google, menyelesaikan profil, lalu mengajukan toko di Seller Center. Pemilik atau admin bisa menerima atau menolak lewat **Pengajuan toko**. Produk dari penjual biasa masuk antrean persetujuan. Penjual terverifikasi bisa menerbitkan langsung. Centang verifikasi dan peran admin dikendalikan pemilik.
4. **Pembeli** menggunakan akun berbeda. Pilih varian, jumlah, dan tujuan contoh. Keranjang menyimpan satu varian per produk dan dapat memproses hingga tiga produk berbeda sekaligus. Voucher berlaku untuk satu jenis produk per checkout. Stok dipakai bersama oleh seluruh varian.
5. Buka **Pesanan → Penjualan** pada akun penjual lalu proses dan tandai dikirim. Pembeli dapat konfirmasi selesai atau mengajukan komplain. Setelah selesai, angka terjual diperbarui dan pembeli bisa memberi satu ulasan. Angka tersebut mengukur simulasi selesai. Tidak ada ulasan atau testimoni bawaan.

## Memperbarui instalasi 2.0

Hentikan Vite dengan Ctrl+C, lalu jalankan dari folder repo. Periksa perubahan lokal dengan `git status`. Jika ada modifikasi pribadi, simpan dulu sebelum menarik versi baru.

```sh
git pull --ff-only origin main
npm test
npm run build
```

Dependensi tetap sama. Jika konfigurasi lokal masih ada, lewati `npm run setup`. Bandingkan aturan Console dengan aturan versi sebelumnya. Jika keduanya sama, jalankan `npm run deploy:rules` lalu `npm run dev` dan muat ulang semua tab. Perintah pertama mengganti aturan di proyek Firebase tanpa menerbitkan Hosting. Jika situs 2.0 sudah tersedia untuk umum, jadwalkan pembaruan UI dan aturan bersama karena tab lama tidak bisa mengirim chat atau checkout setelah aturan berubah.

### Perilaku 2.1

- Satu akun bisa mengirim satu pesan setiap 2 detik dan membuat satu checkout setiap 5 detik. Satu checkout mencakup maksimal 3 produk berbeda. Firestore mencatat waktu server pada `chatLimits` dan `checkoutLimits` saat transaksi berhasil. Ini menambah satu penulisan per tindakan. Jeda berlaku lintas tab dan perangkat untuk akun yang sama.
- ID checkout bertahan selama percobaan ulang dari formulir yang sama. Keranjang dan stok diperiksa ulang sebelum disimpan. Pesanan lama tetap tersedia. Tidak ada pengisian katalog atau penghapusan data.
- Pengelola dapat membatalkan sengketa di **Pesanan**. Status dan pengembalian stok disimpan bersama. Pembatalan lama tidak dihitung ulang. Jika produk sudah dihapus permanen, pembatalan otomatis tidak bisa dilanjutkan.
- Chat memuat 50 pesan terbaru dan menyediakan tombol untuk riwayat sebelumnya. Panel memuat voucher, laporan, dan 100 aktivitas terakhir hanya saat tab terkait dibuka. Batas berlaku pada tampilan, riwayat tetap tersimpan.

## Pengujian

```sh
npm test
npm run build
npm run test:rules
```

Pengujian aturan menggunakan proyek lokal `demo-lootin` dan Firestore Emulator. Siapkan Java yang kompatibel dengan emulator di Firebase CLI (gunakan JDK 25 untuk emulator terbaru dalam versi CLI ini). Pesan `PERMISSION_DENIED` muncul juga pada pengujian negatif. Lihat jumlah tes gagal di akhir proses. Untuk hasil build lokal, gunakan `npm run preview`. Login dan deploy sungguhan memerlukan akses Google milik pemilik proyek.

## Publikasi opsional

```sh
npm run deploy
```

Perintah ini membangun aplikasi, memasang aturan Firestore, dan memublikasikan hasil dari `dist` ke Firebase Hosting proyek **lootin-marketplace**. Periksa URL yang dikembalikan CLI. Jika memakai domain khusus, tambahkan domain itu ke Firebase Authentication. Periksa alur pengguna biasa, seller, dan developer dari browser berbeda sebelum membagikan link. Pengaturan repo privat terpisah dari akses publik ke situs Hosting.

### Menghubungkan lootin.my.id

1. Sesudah menguji URL Hosting, buka [Hosting Lootin](https://console.firebase.google.com/project/lootin-marketplace/hosting) dan pilih **Add custom domain**. Masukkan `lootin.my.id`.
2. Di pengelola DNS aktif, masukkan nama, jenis, dan nilai record yang ditampilkan Firebase. Pertahankan record verifikasi. Jangan mengganti record email atau menyalin IP dari contoh proyek lain.
3. Buka [Authentication](https://console.firebase.google.com/project/lootin-marketplace/authentication/settings) → **Authorized domains**, lalu tambahkan `lootin.my.id` tanpa protokol. Jika `www` juga dipakai, tambahkan dan arahkan secara terpisah.
4. Tunggu sampai HTTPS siap. Uji login di jendela privat, akses pengunjung, pembuatan username, chat, dan checkout simulasi sebelum membagikan alamat.

[Panduan domain Firebase Hosting](https://firebase.google.com/docs/hosting/custom-domain) · [Pengelolaan aturan](https://firebase.google.com/docs/rules/manage-deploy)

## Batas penggunaan beta

- Profil, username, gambar, produk tayang, ulasan dan ringkasan jumlah terjual dapat dibaca publik. Jangan memasukkan informasi sensitif. Pesanan tersedia bagi pihak terkait dan pengelola. Isi chat hanya untuk peserta.
- UI mengompresi gambar ke WebP sampai 140.000 karakter data URL per gambar, maksimum tiga gambar per produk. Gambar disimpan bersama dokumen Firestore. Pantau kuota pembacaan dan penulisan, terutama karena katalog dan profil menggunakan listener waktu nyata. Untuk skala lebih besar, pisahkan penyimpanan gambar, gunakan paginasi dan agregasi di server.
- Produk di Sampah bisa dipulihkan selama 30 hari. Setelah itu pengelola dapat menghapus permanen secara manual. Panel menahan penghapusan permanen selama ada pesanan terkait yang belum selesai. Log aktivitas mencatat tindakan panel dan belum menjadi audit independen.
- Fitur bantuan menerima laporan kapan saja. Waktu respons bergantung pada pengelola. Hanya izinkan produk dan jasa yang diizinkan penerbit game. Jangan meminta kata sandi atau OTP.
- Sebelum menerima uang sungguhan, diperlukan layanan backend tepercaya, integrasi penyedia pembayaran, verifikasi pembayaran, penanganan sengketa dan stok, perlindungan penyalahgunaan, serta pengujian operasional terpisah.

