# Panduan deployment Cloudflare PFI

## Status

Worker tahap migrasi tersedia di `worker/index.js`. Endpoint yang sudah dipindahkan:

- `GET /api/health`
- `GET /api/session` (profil D1, kelompok pengguna, dan riwayat hisab)
- `PUT /api/profile` dan `PUT /api/preferences`
- `POST /api/hisab`
- `GET /api/posts` dan `POST /api/posts`
- `POST /api/posts/:id/photo` dan `GET /api/photos/:id` (R2; JPEG/PNG/WebP maksimal 3 MB)
- `POST /api/posts/:id/like` dan `POST /api/posts/:id/comments`
- `GET /api/groups`, `POST /api/groups/:id`
- `GET /api/groups/:id/members`, `GET /api/groups/:id/posts`, `POST /api/groups/:id/coordinator`
- `POST /api/verification`
- `GET /api/moderation` dan `POST /api/moderation/:entity/:id`
- `GET /api/agendas`, `GET /api/agendas/:id`, `POST /api/agendas`, `DELETE /api/agendas/:id`

Laporan rukyat berstatus `pending` hanya dapat dilihat oleh pemiliknya dan reviewer/admin. Pengunjung umum hanya melihat laporan rukyat yang sudah `verified`.

**Jangan arahkan domain produksi ke Worker ini dan jangan deploy sebagai pengganti Express sebelum preview dan pengujian selesai.** Endpoint di atas belum memiliki bukti runtime produksi. Migrasi data SQLite lama, pemeriksaan hak akses end-to-end, dan uji beban juga belum dilakukan.

Autentikasi yang disediakan Worker adalah Google OpenID Connect langsung dengan cookie sesi dan CSRF. Header `Authorization` tidak digunakan untuk memilih identitas pengguna.

## Persiapan Cloudflare

1. Pastikan D1 database `pfi-falaq` dan R2 bucket `pfi-falaq-r2` memang milik proyek ini.
2. Pastikan database ID di `wrangler.toml` cocok dengan dashboard Cloudflare akun yang akan digunakan.
3. Atur runtime variables/secrets pada Worker:
   - `GOOGLE_CLIENT_ID`: Client ID Google untuk Worker.
   - `GOOGLE_CLIENT_SECRET`: secret Worker; jangan masukkan ke frontend atau repository.
   - `GOOGLE_REDIRECT_URI`: callback HTTPS yang sama persis dengan Google OAuth client, misalnya `https://pfi.cgs.my.id/api/auth/google/callback` setelah diverifikasi untuk deployment sebenarnya.
   - `VITE_API_URL`: opsional untuk build frontend; API same-origin adalah default. Client ID Google tidak perlu dimasukkan ke build frontend.
4. Frontend mengarahkan tombol Google ke endpoint start; server memeriksa konfigurasi runtime. Variabel `VITE_*` tidak otomatis tersedia di runtime Worker. Client secret tidak boleh disimpan di `.env.production`, konfigurasi preview, atau chat.
5. Daftarkan callback Google pada Google Cloud Console untuk setiap environment yang diuji. Jangan menggunakan callback production untuk preview.

## Pengujian lokal

Jalankan dari root repository:

```sh
npm ci
npm test
npm run test:ui
npm run build
npx wrangler d1 migrations apply falaq --local --config wrangler.local.toml
npx wrangler dev --local --config wrangler.local.toml --ip 0.0.0.0
```

Buka endpoint `/api/health` pada alamat lokal Wrangler. Uji login dan hisab setelah konfigurasi Google tersedia di lingkungan lokal. Smoke dengan credential dummy tidak menggantikan E2E dengan akun Google nyata. Jangan jalankan migrasi remote sebelum migrasi lokal dan backup ditinjau.

Migrasi `0006`–`0011` meliputi tautan identitas, transaksi OAuth, sesi, CSRF, indeks transaksi login, serta kolom onboarding/WhatsApp. Tabel transaksi OAuth tidak dijatuhkan dan draf lama tetap tersimpan; alur HTTP hanya menyimpan serta mengonsumsi transaksi `login`. `0011` adalah migrasi `ADD COLUMN` satu arah seperti migrasi profil sebelumnya; jangan menerapkannya ulang. Skema drift yang sudah memiliki kolom ditangani oleh introspeksi runtime yang mempertahankan data. Migrasi ini belum dijalankan di produksi.

## Deployment (belum untuk produksi)

Setelah preview disetujui, seluruh endpoint selesai dipindahkan, dan semua pengujian lulus, konfigurasi dapat diterapkan melalui dashboard/Secret Manager Cloudflare. Jangan menjalankan migrasi remote tanpa backup dan review skema. Setelah itu build frontend dan deploy Worker hanya melalui proses yang disetujui pemilik proyek.

Perintah migrasi remote mengubah database Cloudflare. Buat backup dan review skema terlebih dahulu.

## Catatan autentikasi dan pemulihan akun

Worker memverifikasi ID token Google melalui JWKS, issuer, audience, nonce, expiration, dan PKCE transaksi browser-bound. Profil, role, membership, dan riwayat dibaca dari D1; metadata browser tidak menjadi sumber otorisasi. Cookie sesi berumur maksimum 24 jam dan mutasi cookie wajib membawa CSRF yang cocok.

ID, profil, peran, membership, riwayat, foto, dan tautan Google yang sudah ada dipertahankan. Email tidak pernah digunakan untuk menggabungkan akun secara otomatis. Akun baru dengan `onboarding_required=1` diarahkan ke `/onboarding`; akun tertaut yang sudah selesai langsung masuk. WhatsApp hanya dikembalikan pada session/profil privat. Akun lama yang belum memiliki tautan Google tidak dapat masuk melalui alur baru sampai pemulihan akun disediakan; alur pemulihan mandiri saat ini belum tersedia dan harus ditangani oleh administrator.

## Catatan konfigurasi frontend

File `.env.production` hanya memuat konfigurasi publik yang diperlukan untuk build. Jangan memasukkan client secret atau credential privat ke variabel `VITE_*`. API memakai same-origin URL secara default.

## Catatan laporan rukyat dan komunitas

UI `src/pages/Laporan.jsx` menyediakan formulir laporan dengan koordinat GPS, waktu, cuaca, instrumen, visibilitas, elevasi, dan unggahan foto. Foto dipindahkan ke R2 setelah laporan tersimpan. Halaman komunitas mengarahkan laporan rukyat ke formulir khusus agar data wajib tidak terlewat.

### Validasi posting ke kelompok

Saat membuat posting dengan `groupId`, Worker memeriksa bahwa kelompok tersebut benar-benar ada dan pengguna merupakan anggota kelompok. Admin dapat membuat posting ke kelompok tanpa membership biasa. Permintaan dengan kelompok yang tidak ada ditolak sebagai HTTP 400; pengguna yang bukan anggota ditolak sebagai HTTP 403.
