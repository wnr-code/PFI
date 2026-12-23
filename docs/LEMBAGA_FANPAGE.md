# Lembaga Falaq fanpage

Fanpage adalah halaman resmi untuk `partner_institutions`, bukan grup komunitas.
Rute publiknya adalah `/lembaga` dan `/lembaga/:slug`; detail postingan memakai
`/lembaga/:slug/:postId`. Like dan komentar tetap memakai kontrak `/api/posts`
yang sudah ada, sehingga pengunjung dapat membaca/membagikan dan anggota masuk
dapat berinteraksi tanpa approval owner untuk setiap tindakan.

## Role dan permission

- `owner` adalah superuser. Hanya owner yang membuka `/api/institution-owner`,
  menugaskan page admin, dan meninjau pengajuan lembaga.
- `reviewer` dan `admin` mempertahankan hak validasi yang sudah ada. Admin biasa
  tidak otomatis menjadi owner atau page admin.
- Page admin diberi baris di `institution_page_managers` dengan permission
  `profile`, `posts`, dan/atau `comments`. Permission tersebut hanya berlaku untuk
  lembaga yang ditugaskan; page admin tidak mendapat akses owner.
- Pengajuan tetap `pending` sampai owner/reviewer menyetujui, meminta revisi, atau
  menolak. Approval membuat partner dan fanpage dalam satu transaksi.

## Migrasi dan bootstrap owner

Terapkan migrasi secara terkontrol sebelum deploy Worker:

```sh
npx wrangler d1 migrations apply pfi-falaq --remote
```

Migrasi `0012_institution_fanpages.sql` mempertahankan akun dan relasi lama,
memperluas constraint kolom `users.role` untuk `owner` tanpa me-rebuild tabel
`users`, serta membuat fanpage untuk partner lama. Setelah migrasi, operator yang
tepercaya dapat memberi role owner pertama melalui SQL D1. Pertama pastikan
e-mail cocok dengan tepat satu akun yang memang disetujui:

```sh
npx wrangler d1 execute pfi-falaq --remote --command "SELECT id,email,role FROM users WHERE lower(email)=lower('EMAIL_YANG_DISETUJUI')"
```

Setelah tepat satu baris terkonfirmasi, gunakan ID akun tersebut (bukan update
berdasarkan e-mail yang berpotensi ambigu):

```sh
npx wrangler d1 execute pfi-falaq --remote --command "UPDATE users SET role='owner' WHERE id='ID_AKUAN_YANG_DISETUJUI'"
```

Untuk server SQLite lokal, gunakan CLI yang sama dengan akses database lokal:

```sh
node scripts/owner.mjs EMAIL_YANG_DISETUJUI
```

Jangan membuat endpoint publik untuk bootstrap atau menggabungkan akun berdasarkan
email. Setelah owner pertama ada, owner dapat menugaskan page admin dari dashboard
fanpage tanpa mengubah role akun pengguna.

## Checklist sebelum Production

Migrasi di atas bersifat destructive pada skema `users.role`, sehingga jangan
menjalankannya sebagai perintah otomatis tanpa memeriksa target database:

1. Gunakan `wrangler.toml` dan konfirmasi bahwa binding Production adalah D1
   `pfi-falaq` / `0ae91ae2-8bec-474f-b72d-1b793f951d4a`; `--preview` memilih
   `sanbok-pfi`, bukan Production. Jangan mencampur kedua target.
2. Periksa daftar migrasi dan buat/konfirmasi backup D1 sebelum apply. Jangan
   menerapkan ulang `0012` jika sudah tercatat berhasil; gunakan rollback atau
   pemulihan backup yang telah ditinjau.
3. Setelah apply, jalankan `PRAGMA foreign_key_check` dan verifikasi sampel akun,
   postingan, like, serta partner lama. Hentikan deploy jika ada violation.
4. Deploy Worker/front-end Production hanya setelah PR yang berisi migrasi dan
   fanpage di-review/di-merge, preview telah diuji, serta backup/rollback siap.
   Jangan mengarahkan domain Production ke Preview.

Perintah pemeriksaan target (tidak mengubah data):

```sh
npx wrangler d1 migrations list pfi-falaq --remote --config wrangler.toml
npx wrangler d1 execute pfi-falaq --remote --config wrangler.toml \
  --command "PRAGMA foreign_key_check"
```

Backup dan rollback harus dikonfirmasi oleh pemilik proyek melalui Cloudflare;
tidak ada migrasi remote yang dijalankan oleh dokumen ini.
