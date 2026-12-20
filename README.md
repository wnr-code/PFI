# PFI — Platform Falak Indonesia

Ruang observasi digital untuk hisab awal bulan, simulasi hilal, peta rukyat, dan kolaborasi komunitas pengamat di Indonesia.

## Informasi proyek

- Dibuat/diperbarui: **19 November 2026**
- Dibuat oleh: **AEP**
- GitHub: [https://github.com/wnr-code/PFI](https://github.com/wnr-code/PFI)
- Maintainer / pengelola repository: [@wnr-code](https://github.com/wnr-code)
- Dukung pengembang: [https://trakteer.id/lanteraku/tip](https://trakteer.id/lanteraku/tip)

## Arsitektur data

- Supabase hanya digunakan untuk autentikasi Google dan pengelolaan sesi identitas.
- Cloudflare Worker menangani API aplikasi.
- Cloudflare D1 menyimpan data terstruktur.
- Cloudflare R2 menyimpan foto dan berkas pengguna.

## Pengembangan lokal

```bash
npm ci
npm run test:all
npm run dev
```

`npm run dev` membangun aset lalu menjalankan Worker yang sama dengan produksi
melalui Wrangler, memakai D1 dan R2 **lokal** di `.wrangler/`. Migrasi lokal
aplikasi dijalankan otomatis. Hentikan proses dan jalankan ulang setelah perubahan
kode. Jangan gunakan `--remote` dengan `wrangler.local.toml`.

Login Google tetap memerlukan jaringan ke Supabase dan Google serta URL callback
pengembangan yang diizinkan pada konfigurasi Supabase Auth. Pemeriksaan `/api/health`
hanya memeriksa konfigurasi, bukan membuktikan OAuth end-to-end. Database lokal
tidak berisi data produksi. `npm run dev:legacy` tersedia untuk backend Express
lama, tetapi tidak kompatibel dengan login Google dan bukan acuan pengujian akun.

Pengingat saat ini hanya tampil pada menu lonceng selama aplikasi dibuka: agenda
kelompok hari ini dan peristiwa langit dalam 24 jam. Belum ada push atau email.

## Lisensi dan kontribusi

Silakan gunakan GitHub Issues pada repository utama untuk laporan masalah, usulan fitur, dan kontribusi kode.
