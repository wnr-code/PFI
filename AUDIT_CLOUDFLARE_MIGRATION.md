# Audit & Roadmap Migrasi PFI ke Cloudflare

Tanggal audit awal: 2026-11-19
Audit lanjutan: 2026-12-18
Repository: https://github.com/wnr-code/PFI
Branch kerja: `arena/3828054c-pfi`

## Temuan baseline sebelum migrasi

Bagian ini mencatat kondisi awal saat audit dimulai, bukan seluruh kondisi branch saat ini.

## Ringkasan temuan terverifikasi

1. **Runtime backend belum kompatibel dengan Workers.** `package.json` menjalankan Express melalui `server/start.mjs`; `server/database.mjs` menggunakan `node:sqlite`, `node:fs`, dan `node:path`. Wrangler config saat ini hanya mendeklarasikan binding D1/R2, tetapi tidak menunjuk entrypoint Worker yang mengimplementasikan API.
2. **Kontrak autentikasi frontend dan backend awal tidak tersambung.** Frontend mengirim access token melalui `Authorization: Bearer ...`, sedangkan backend membaca cookie sesi lokal. Akibatnya kontrak autentikasi frontend dan backend tidak cocok dan API tidak memiliki identitas yang konsisten.
3. **Skema D1 tidak sesuai dengan backend saat ini.** `schema.sql` mendefinisikan `users`, `groups`, `group_members`, `agendas`, dan `reports`. Database yang dibuat `server/database.mjs` memakai `accounts`, `sessions`, `calculations`, `posts`, `photos`, `likes`, `comments`, `memberships`, `reviews`, `group_coordinators`, dan `agendas`.
4. **Upload foto belum memakai R2.** Backend menyimpan bytes foto pada kolom BLOB `photos.original` di SQLite. Binding R2 di Wrangler belum dipakai dalam jalur upload.
5. **Peta rukyat memuat data contoh lokal.** `src/pages/PetaRukyat.jsx` memiliki array contoh dua laporan, sehingga belum membuktikan peta berbasis data laporan nyata.
6. **Build/deploy belum terbukti.** Konfigurasi proyek mengandung `[pages]` dan binding Worker, tetapi script build berjalan dengan esbuild khusus dan API dev masih Express. Belum ada bukti CI atau pengujian terhadap runtime Workers/D1/R2.
7. **Keamanan perlu ditinjau ulang saat migrasi.** Middleware backend memakai `X-PFI-Request` sebagai pembatas permintaan mutasi, session cookie lokal, throttle berbasis Map in-memory, dan validasi berbasis Express. Semua ini harus dipindah ke strategi Worker: autentikasi token terverifikasi, kontrol akses per-resource, proteksi CSRF/origin untuk cookie (bila dipakai), rate limiting yang tidak mengandalkan Map per-isolate, dan batas ukuran upload R2.
8. **Tata kelola peran perlu dibakukan.** Role backend mencakup `observer` dan `reviewer`; UI serta schema D1 lama menyebut `member`, `koordinator`, `admin`. Matriks izin perlu diputuskan dan ditegakkan di sisi server, bukan dari metadata user yang dapat diedit klien.

## Perbaikan audit lanjutan pada branch kerja

- Worker memverifikasi Google OpenID Connect langsung melalui ID token, JWKS, nonce, PKCE, dan sesi cookie; role/status verifikasi diambil dari profil D1, bukan metadata browser.
- Legacy Express/SQLite juga menggunakan alur Google/cookie/CSRF yang sama melalui adapter SQLite. Route password/register/login/logout lama dihapus; akun, ID, membership, dan baris sesi lama tidak dihapus atau digabung berdasarkan email.
- First-time Google login dibedakan dengan flag aditif `onboarding_required` dan `whatsapp`. Akun baru mengisi formulir `/onboarding`; akun tertaut yang sudah selesai langsung masuk. Penyimpanan `PUT /api/profile` menutup flag hanya setelah nama, username unik, dan WhatsApp valid tersimpan, dengan paritas Worker/D1 dan legacy/SQLite. Avatar, cover theme, org, dan bio juga dipertahankan pada partial update. WhatsApp tidak disertakan pada response publik. Regression schema drift memeriksa nilai onboarding yang sudah ada tetap utuh; migrasi `0011` tetap satu arah dan tidak boleh diterapkan ulang.
- Akses laporan rukyat pending dibatasi ke pemilik dan reviewer/admin. Catatan verifikasi tidak dikirim ke publik. Metadata JSON lama diserialisasi hanya melalui allowlist field observasi scalar yang dikenal, termasuk pada peta rukyat Worker dan legacy.
- Migrasi transaksi OAuth bersifat aditif: tabel/draf lama tidak dijatuhkan; hanya transaksi `login` yang dipakai alur HTTP. Konfigurasi OAuth dibaca dari server, sehingga frontend tidak memerlukan Client ID saat build.
- Cache offline memakai allowlist field publik, menghapus store non-post legacy saat upgrade, menutup koneksi IndexedDB dengan benar, dan dibersihkan saat logout eksplisit; cache orbital ISS publik dan preferensi tampilan tidak dihapus.
- Akses postingan, komentar, like, anggota kelompok, foto grup, dan penghapusan agenda diperiksa dengan membership saat ini. Legacy dan Worker menyelaraskan moderasi reviewer/admin serta aturan pembuatan postingan grup; data email anggota tidak diekspos ke daftar anggota.
- Cache offline hanya menyimpan postingan publik yang bukan milik grup dan laporan rukyat yang sudah terverifikasi. Peta nasional juga hanya menampilkan rukyat terverifikasi.
- Metadata rukyat mewajibkan koordinat numerik dalam rentang bumi, waktu ISO dengan zona waktu, serta elevasi yang valid; waktu dinormalisasi ke UTC.
- Upload R2 membatasi ukuran, memeriksa signature JPEG/PNG/WebP, dan menyimpan metadata/hash tanpa membuka objek privat.
- UI login Google, preferensi, pengajuan verifikasi, antrean moderasi reviewer/admin, like, komentar, foto privat dengan sesi cookie dan CSRF, serta agenda telah dihubungkan ke endpoint yang tersedia.
- Hisab Worker menerima metode `comparison` dan MABIMS. Posisi hilal dihitung pada sunset lokal; tinggi memakai koordinat topocentric dengan refraction normal dan elongasi geocentric. Tampilan membedakan pemenuhan kriteria dari klaim hilal benar-benar terlihat.
- Dashboard memakai peristiwa astronomi dinamis, bukan tanggal contoh lama. Kalender tetap menandai Umm al-Qura sebagai referensi, bukan penetapan resmi Indonesia.

## Fitur UI yang masih perlu diselesaikan

- UI mendukung pembuatan kelompok oleh admin, bergabung/keluar, direktori anggota, penunjukan koordinator saat belum ada, diskusi privat, serta pembuatan/penghapusan agenda oleh koordinator. Transfer koordinator, pengelolaan/arsip kelompok, dan moderasi khusus kelompok masih perlu diselesaikan.
- Pembuatan dan pengelolaan agenda kelompok belum memiliki formulir UI lengkap.
- Peta rukyat saat ini berupa daftar koordinat dan tautan peta, belum peta interaktif.
- Preferensi notifikasi sudah tersimpan, tetapi pengiriman push/email otomatis belum diaktifkan.
- Lokasi hisab yang tersedia masih berupa daftar titik acuan proyek; perlu diverifikasi/ditambah dari data geospasial resmi dan dapat diperluas dengan input koordinat pengamat.
- Hisab yang tampil menghitung lokasi terpilih; belum menghitung evaluasi nasional multi-titik. Daftar lokasi rukyat Kemenag berubah menurut periode: Kemenag memublikasikan 96 titik untuk awal Ramadan 1447 H dan 117 titik untuk awal Syawal 1447 H. Karena itu jangan mengunci jumlah titik atau menganggap daftar contoh saat ini sebagai daftar resmi. Sumber: [Bimas Islam Kemenag — 96 lokasi Ramadan 1447 H](https://bimasislam.kemenag.go.id/artikel/jelang-ramadan-1447-h-kemenag-gelar-rukyatulhilal-di-96-lokasi), [Kemenag Sulteng — 117 lokasi Syawal 1447 H](https://sulteng.kemenag.go.id/berita/3qxv/16-03-2026-pemantauan-hilal-awal-syawal-1447-h-di-117-titik-ini-lokasinya).

## Status validasi dan pekerjaan yang belum selesai

- Tes tambahan telah ditulis untuk otorisasi grup, metadata rukyat, waktu sunset, dan elongasi Bulan.
- **Gate lokal 2026-12-18 lulus:** `npm test` **255/255**, UI **153/153 di 23 file**, build **31 aset**, Wrangler dry-run **36 file/287.43 KiB (gzip 76.94 KiB)**, dan `npm audit`/`npm audit --omit=dev` **0 vulnerabilities**. CI untuk perubahan head ini belum dijalankan/dikonfirmasi.
- Smoke lokal berhasil pada `npm start` legacy dan `wrangler dev --local` Worker dengan OAuth dummy: health/session/posts/map dan Google start merespons sesuai konfigurasi; route `/onboarding` mengembalikan SPA. Migrasi `0001`–`0011` juga berhasil pada D1 lokal terisolasi. Ini bukan E2E Google nyata atau deployment.
- Belum ada uji integrasi terhadap D1/R2 remote, OAuth end-to-end dengan akun Google nyata, migrasi data SQLite lama ke D1, backup/restore, atau uji beban.
- Fixture sanity-check Syawal 1443 (1 Mei 2022) telah ditambahkan dengan rentang pembanding publik Kemenag; tetap perlu validasi independen yang lebih luas untuk beberapa bulan, lokasi, dan kondisi dekat ambang MABIMS sebelum hasil dipakai sebagai rujukan operasional.
- Akun admin pertama harus ditetapkan melalui prosedur operator yang terkontrol di D1; tidak ada endpoint self-service untuk menaikkan role. Prosedur bootstrap admin perlu didokumentasikan sebelum produksi.
- Rate limiting terdistribusi, observability, backup terjadwal, dan prosedur rollback masih perlu disiapkan.

## Keputusan arsitektur target

- React 19 + Vite dipertahankan.
- API dipindahkan ke Cloudflare Worker (modul `fetch(request, env, ctx)`).
- D1 menjadi sumber data relasional utama.
- R2 untuk foto dan dokumen; D1 hanya menyimpan metadata/object key/hash.
- Satu otoritas autentikasi: Google OpenID Connect langsung. Worker memverifikasi identitas sebelum membaca profil D1; frontend hanya memakai cookie sesi same-origin dan CSRF untuk mutasi. Tidak ada fallback bearer atau penggabungan akun berdasarkan email.
- D1 migrations versioned; jangan memakai `schema.sql` sebagai skema kedua yang tak terhubung.
- Deploy Worker + static assets terintegrasi dari satu konfigurasi Wrangler; hapus ketergantungan Express/node:sqlite pada production path.
- Jangan menyimpan rahasia OAuth/JWT dalam variabel `VITE_*`. Publishable/anon key yang memang publik boleh berada di frontend, tetapi semua secret ada di Worker secrets.

## Urutan implementasi yang aman

### P0 — Kontrak dan keamanan
- Dokumentasikan seluruh endpoint dan request/response.
- Tetapkan satu identitas pengguna dan satu sumber role.
- Implementasikan validasi Google ID token di Worker (issuer, audience, signature/JWKS, nonce, expiry, dan PKCE).
- Terapkan otorisasi per laporan, grup, agenda, moderation, komentar, foto.
- Tambahkan migrasi D1 berdasarkan skema operasional aktual, bukan hanya skema awal yang tak cocok.

### P1 — Port backend
- Port route `/health`, `/session`, `/hisab`, `/posts`, `/photos`, `/groups`, `/agendas`, `/verification`, `/moderation` secara bertahap ke Worker.
- Ganti SQL synchronous dengan D1 prepared statements.
- Ganti throttle in-memory dengan Cloudflare Rate Limiting binding atau layanan terdistribusi yang sesuai.
- Pindahkan foto dari BLOB ke R2; gunakan object key acak, validasi MIME dan signature, limit ukuran, dan authorization saat download.
- Pastikan transaksi multi-statement memakai D1 batch/transaction pattern yang didukung.

### P2 — Frontend dan pengalaman
- Ubah API helper agar base URL same-origin, cookie sesi konsisten, dan setiap mutasi cookie membawa CSRF.
- Tambahkan status loading/error/retry yang jelas; offline cache hanya sebagai cache, bukan sumber kebenaran.
- Ganti data contoh peta rukyat dengan endpoint laporan yang terverifikasi/terfilter.
- Pastikan laporan memiliki status pending/verified/revision, lokasi, koordinat, waktu lokal dan UTC, instrumen, cuaca, metadata foto, serta jejak verifikasi.
- Selesaikan validasi perhitungan astronomi dengan fixture independen dan dokumentasikan skala waktu, zona waktu, koordinat, metode, parameter, dan versi engine.

### P3 — verifikasi sebelum rilis
- Unit tests untuk helper, auth, role, hisab.
- Integration tests D1/R2 menggunakan runtime lokal Workers.
- E2E tests untuk pendaftaran/login, hisab, kirim laporan, upload, moderasi, komunitas, dan offline.
- Build, lint/typecheck (tambahkan bila belum ada), dependency audit, dan pemeriksaan secrets.
- Uji migrasi data/rollback dan backup sebelum deploy produksi.

## Batasan audit saat ini

Audit ini berbasis pembacaan source code, tes unit/integration lokal, smoke Wrangler/Express, dan migrasi D1 lokal terisolasi. Belum ada bukti uji D1/R2 remote, E2E Google nyata, migrasi D1 remote, CI head terbaru, atau deployment produksi. Karena itu belum ada klaim bahwa seluruh fitur siap produksi.
