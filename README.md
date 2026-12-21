# PFI — Platform Falak Indonesia

Ruang observasi digital untuk hisab awal bulan, simulasi hilal, peta rukyat, dan kolaborasi komunitas pengamat di Indonesia.

## Informasi proyek

- Dibuat/diperbarui: **18 Desember 2026**
- Dibuat oleh: **AEP**
- GitHub: [https://github.com/wnr-code/PFI](https://github.com/wnr-code/PFI)
- Maintainer / pengelola repository: [@wnr-code](https://github.com/wnr-code)
- Dukung pengembang: [https://trakteer.id/lanteraku/tip](https://trakteer.id/lanteraku/tip)

## Arsitektur data dan autentikasi

- Cloudflare Worker menangani API aplikasi dan login Google OpenID Connect langsung.
- Cloudflare D1 menyimpan data terstruktur, profil, peran, riwayat, dan tautan identitas Google.
- Cloudflare R2 menyimpan foto dan berkas pengguna.
- Frontend memakai cookie sesi Google same-origin dan token CSRF untuk mutasi; tidak ada jalur login atau validasi Bearer lain.

## Pengembangan lokal

```bash
npm ci
npm run test:all
npm run build
npm run dev
```

`npm run dev` membangun aset lalu menjalankan Worker yang sama dengan produksi
melalui Wrangler, memakai D1 dan R2 **lokal** di `.wrangler/`. Migrasi lokal
aplikasi dijalankan otomatis, termasuk migrasi transaksi login Google. Hentikan
proses dan jalankan ulang setelah perubahan kode. Jangan gunakan `--remote`
dengan `wrangler.local.toml`.

Login Google memerlukan binding Worker `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
dan `GOOGLE_REDIRECT_URI`. Frontend tidak memerlukan Client ID saat build: tombol
mengarahkan ke endpoint start, dan server melaporkan konfigurasi yang belum lengkap.
Callback harus HTTPS dan didaftarkan pada Google OAuth client. Pemeriksaan
`/api/health` hanya memeriksa konfigurasi dan skema, bukan membuktikan OAuth
end-to-end. Database lokal tidak berisi data produksi. `npm run dev:legacy`
masing-masing tetap tersedia sebagai backend Express/SQLite lokal terpisah. Legacy
juga memakai alur Google/cookie/CSRF yang sama dengan Worker, tetapi bukan pengganti
Worker production dan belum memiliki paritas fitur serta bukti E2E yang sama.
Untuk legacy, sediakan `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, dan
`GOOGLE_REDIRECT_URI` sebagai environment server; frontend tidak memerlukan nilai tersebut.
Jangan aktifkan `PFI_TRUST_PROXY` kecuali server benar-benar berada di belakang
proxy tepercaya.

Akun yang sudah memiliki tautan Google dapat masuk melalui alur ini. Akun Google
baru diarahkan ke `/onboarding` untuk melengkapi nama, username unik, nomor
WhatsApp, organisasi, dan bio; data Google mengisi nama dan email awal. Flag
onboarding hanya dihapus setelah data wajib valid tersimpan. Akun yang sudah
tertaut dan selesai onboarding langsung masuk tanpa form lagi. WhatsApp bersifat
privat dan tidak ditampilkan pada profil publik atau daftar anggota grup.

Akun lama yang belum memiliki tautan tidak digabung berdasarkan email; saat ini
belum ada alur pemulihan mandiri untuk akun tersebut. Data, ID, peran, membership,
riwayat, dan tautan yang sudah ada tidak dihapus oleh perubahan autentikasi ini.

Pengingat saat ini hanya tampil pada menu lonceng selama aplikasi dibuka: agenda
kelompok hari ini dan peristiwa langit dalam 24 jam. Belum ada push atau email.

## Lisensi dan kontribusi

Silakan gunakan GitHub Issues pada repository utama untuk laporan masalah, usulan fitur, dan kontribusi kode.
