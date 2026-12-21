# Login Google langsung

**Status: implementasi lokal tersedia untuk verifikasi, tetapi belum aktif di produksi.** Perubahan ini menghapus jalur autentikasi penyedia lama dari frontend, Worker, legacy Express, konfigurasi, dan dependensi; hanya Google OpenID Connect langsung yang tersisa. Perubahan lokal tidak mengubah service produksi yang sedang berjalan. E2E dengan Client Google dan akun penguji nyata masih wajib sebelum aktivasi.

## Yang sudah diimplementasikan lokal

- `GET /api/auth/google/start` membuat transaksi OAuth dengan state, nonce, PKCE S256, ikatan browser, dan masa berlaku singkat.
- `GET /api/auth/google/callback` mengonsumsi transaksi sekali pakai secara atomik, menukar kode, memverifikasi ID token melalui `jose` dan JWKS Google (signature, issuer, audience, authorized party, nonce, expiration), lalu membuat sesi.
- Callback selalu berasal dari binding `GOOGLE_REDIRECT_URI` HTTPS yang eksplisit, bukan dari Host/origin request. Request lokal HTTP tetap dapat dipakai untuk smoke, tetapi cookie dikirim dengan atribut `Secure` hanya pada koneksi HTTPS.
- Untuk identitas Google yang sudah memiliki tautan, Worker dan legacy Express mempertahankan `user_id` yang ditautkan. Untuk identitas baru, pembuatan akun, tautan, username awal, pencabutan sesi lama, dan sesi pengganti digabungkan dalam satu batch D1/SQLite. Kegagalan salah satu tahap membatalkan seluruh perubahan; sesi lama tetap aktif bila pengganti gagal dibuat.
- First-time login detection memakai flag database `onboarding_required`, bukan metadata browser. Akun Google baru menyimpan nama/email dari claims dan flag `1`, lalu callback mengarah ke `/onboarding?masuk=1`. Akun yang sudah tertaut dan onboarding-nya selesai langsung menuju `/?masuk=1`; akun dengan onboarding yang belum selesai tetap diarahkan ke formulir saat login ulang.
- Formulir `/onboarding` mengisi nama, username, nomor WhatsApp, organisasi, dan bio. `PUT /api/profile` dengan `completeOnboarding=true` hanya menghapus flag setelah nama, username unik, dan WhatsApp valid tersimpan. WhatsApp hanya dikembalikan pada session/profil privat milik pengguna, bukan profil publik atau daftar anggota grup.
- Header `Authorization` tidak digunakan untuk menetapkan atau mengganti identitas. Autentikasi request hanya berasal dari sesi Google HttpOnly yang tervalidasi di Worker.
- `GET /api/auth/google/session` memeriksa status sesi dan memperbaiki cookie CSRF tanpa memperpanjang masa sesi. Respons profil/preferensi/grup/riwayat tetap tersedia di `GET /api/session`.
- `POST /api/auth/google/logout` mencabut sesi di D1/SQLite dan menghapus cookie.
- Route pengaitan akun lama tidak diaktifkan pada alur ini. Tautan Google yang sudah tersimpan tetap dibaca, tetapi tidak ada alur baru untuk menautkan akun yang belum memiliki tautan.
- Cookie sesi dan browser bersifat `HttpOnly`, `Secure` pada HTTPS, dan `SameSite=Lax`. Cookie CSRF terpisah dapat dibaca SPA same-origin; hanya hash-nya yang disimpan di D1. Sesi memiliki batas keras 24 jam.
- Semua mutasi yang memakai cookie sesi wajib membawa token CSRF yang cocok. Header `Authorization` tidak dapat melewati pemeriksaan CSRF.
- Legacy Express menggunakan adapter SQLite untuk modul sesi/transaksi yang sama. Route password/register/login/logout lama telah dihapus; cookie `pfi_session` lama tidak lagi menetapkan identitas. Baris akun dan sesi lama tetap disimpan, tetapi tidak dipakai untuk login password.
- Frontend mengarahkan tombol Google ke endpoint start tanpa Client ID di bundle build. Server memeriksa konfigurasi runtime dan menolaknya dengan jelas bila belum lengkap. Sesi refresh terjadi saat inisialisasi, fokus browser, dan koneksi online.

Migrasi `0006`–`0011` terdapat di repository dan telah diterapkan pada D1 lokal. Migrasi bersifat aditif: tabel transaksi OAuth lama tidak dijatuhkan dan draf pengaitan lama tetap tersimpan, tetapi hanya transaksi `login` yang dipakai alur HTTP. `0011` memakai `ADD COLUMN` satu arah seperti migrasi profil sebelumnya; D1 mencatat migrasi yang sudah diterapkan, jadi jangan menerapkannya ulang. Untuk skema pengembangan yang sudah memiliki kolom tersebut karena perubahan manual, helper skema runtime mendeteksi kolom yang absen dan mempertahankan nilainya; jangan menambahkan kolom manual atau rebuild tabel. Migrasi produksi belum dijalankan.

## Kebijakan akun dan privasi

- ID, profil, peran, riwayat, foto R2, membership, dan relasi akun lama tidak diubah. `google_identity_links` adalah peta satu-ke-satu `google_sub → user_id` dan tetap digunakan untuk mengenali akun yang sudah terhubung.
- Akun baru hanya dibuat untuk identitas Google yang belum memiliki tautan. ID aplikasi barunya stabil dan URL-safe; tautan subjek Google disimpan terpisah.
- **Email tidak pernah dipakai sebagai bukti kepemilikan atau untuk menggabungkan akun.** Jika email Google sudah dipakai akun yang belum memiliki tautan, callback berhenti dengan `akun_email_sudah_terpakai`; tidak ada sesi atau penggabungan yang dibuat.
- Akun lama yang belum memiliki tautan Google saat ini tidak memiliki alur pemulihan mandiri. Administrator perlu menyiapkan proses pemulihan yang aman sebelum akun tersebut dapat digunakan melalui login baru. Jangan mengaktifkan penggabungan berdasarkan email sebagai gantinya.
- Draf privasi tetap `public/kebijakan-privasi.html`. Pemilik masih perlu menetapkan masa penyimpanan dan prosedur permintaan data sebelum halaman dijadikan kebijakan resmi.

## Konfigurasi yang diperlukan sebelum aktivasi

1. Di Google Cloud Console, gunakan **Web application** dengan scope hanya `openid`, `email`, dan `profile`. Tambahkan authorized redirect URI yang sama persis dengan lingkungan yang diuji, misalnya `https://pfi.cgs.my.id/api/auth/google/callback`. Jangan memakai callback production untuk preview.
2. Siapkan `GOOGLE_CLIENT_ID` untuk Worker/legacy. Client ID tidak perlu dimasukkan ke build frontend. Client secret hanya disimpan sebagai `GOOGLE_CLIENT_SECRET` di environment server/Worker secret; jangan masukkan ke repository, `.env.production`, frontend, atau chat.
3. Tetapkan `GOOGLE_REDIRECT_URI` pada Worker dan legacy ke callback HTTPS yang sama persis dengan transaksi. Keduanya tidak akan menurunkan callback dari origin/host request, sehingga alur ditolak bila konfigurasi tidak lengkap. Untuk legacy di belakang proxy, aktifkan `PFI_TRUST_PROXY=1` hanya jika proxy tepercaya; jangan mempercayai header forwarding secara langsung.
4. Jalankan migrasi lokal `0006`–`0011`, build, dan seluruh tes. Smoke melalui Cloudflare Worker/Wrangler dapat memakai konfigurasi dummy. Legacy dapat diuji dengan `node --test tests/legacy-google-auth.test.mjs`; skema Google legacy ditambahkan secara aditif tanpa menghapus akun/sesi lama.
5. Setelah preview disetujui, terapkan migrasi `0006`–`0011` ke target yang sesuai setelah backup/review, deploy Worker/frontend melalui proses yang disetujui, lalu uji akun baru dan akun yang sudah memiliki tautan. Aktivasi produksi belum dilakukan oleh perubahan ini.

## Pengujian lokal

- `node --test tests/google-auth-http.test.mjs` menjalankan SQLite + migrasi, JWT RS256/JWKS lokal, start/callback, first-time/returning login, onboarding, cookie, session, CSRF, logout, konflik email, dan penolakan header identitas.
- `node --test tests/legacy-google-auth.test.mjs` menjalankan alur Google legacy melalui HTTP Express, termasuk preservasi akun/membership, onboarding paritas, CSRF, logout, konflik email, foto/grup privat, dan sanitasi metadata.
- `npx vitest run tests/onboarding.test.jsx` memeriksa prefilling Google, penyimpanan identitas, dan form yang tidak muncul lagi setelah selesai.
- `npm run test:all` menjalankan seluruh uji Node dan UI.
- `npm run build` memeriksa bundle frontend.
- `npx wrangler d1 migrations apply falaq --local --config wrangler.local.toml` hanya mengubah D1 lokal.
- Smoke `npm start` legacy dan `wrangler dev --local` Worker dengan konfigurasi dummy telah memeriksa health, session, postingan publik, dan pembuatan URL OAuth; server lokal telah dihentikan. Migrasi `0001`–`0011` juga berhasil pada D1 lokal terisolasi. Ini bukan bukti login Google nyata atau deployment.

Preview berikutnya masih wajib menguji onboarding dengan akun Google nyata, login berulang tanpa form setelah selesai, penolakan Google, timeout, browser berbeda, peralihan akun, role/riwayat/foto akun yang sudah tertaut, logout, serta penanganan akun yang belum tertaut tanpa penggabungan otomatis. Audit rumus di `docs/AUDIT_RUMUS_LANJUTAN.md` tetap merupakan pekerjaan terpisah yang belum selesai.

Rujukan Google: [OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect), [membuat OAuth client](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid), dan [OAuth untuk web server](https://developers.google.com/identity/protocols/oauth2/web-server).
