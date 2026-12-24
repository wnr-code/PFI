# Lembaga Falaq fanpage

Fanpage adalah halaman resmi dari `partner_institutions`, bukan grup komunitas.
Rute publiknya adalah `/lembaga` dan `/lembaga/:slug`; detail postingan memakai
`/lembaga/:slug/:postId`. Like dan komentar tetap memakai kontrak `/api/posts`
yang sudah ada, sehingga pengunjung dapat membaca/membagikan dan anggota masuk
dapat berinteraksi tanpa approval owner untuk setiap tindakan.

## Role dan permission

- `owner` adalah superuser. Hanya owner yang membuka `/api/institution-owner`,
  menugaskan page admin, dan meninjau pengajuan lembaga.
- `reviewer` dan `admin` mempertahankan hak validasi yang sudah ada. Admin biasa
  tidak otomatis menjadi owner atau page admin.
- Owner capability disimpan aditif di `user_owner_flags` untuk tabel D1 `users`.
  Role lama tetap dipertahankan; baris legacy yang sudah memiliki
  `role='owner'` tetap diakui sebagai owner.
- Server SQLite legacy menyimpan flag yang sama pada kolom aditif
  `accounts.is_owner`; role legacy `owner` juga tetap didukung.
- Page admin diberi baris di `institution_page_managers` dengan permission
  `profile`, `posts`, dan/atau `comments`. Permission tersebut hanya berlaku untuk
  lembaga yang ditugaskan; page admin tidak mendapat akses owner.
- Pengajuan tetap `pending` sampai owner/reviewer menyetujui, meminta revisi, atau
  menolak. Approval membuat partner dan fanpage dalam satu transaksi, menetapkan
  `coordinator_user_id` kepada applicant, dan menambahkan applicant sebagai page
  admin dengan permission `profile`, `posts`, serta `comments`.
- Koordinator/page admin lembaga hanya mengelola fanpage yang ditugaskan. Approval
  tidak mengubah `users.role`, `accounts.is_owner`, atau `user_owner_flags`; applicant
  tidak memperoleh akses owner/superuser platform atau dashboard `/api/institution-owner`.
  Penugasan page admin lain tetap hanya oleh owner PFI.

## Migrasi dan bootstrap owner

Migrasi `0012_institution_fanpages.sql` hanya membuat objek fanpage secara aditif.
Migrasi `0013_owner_permissions.sql` membuat `user_owner_flags`. Migrasi
`0014_institution_coordinators.sql` mengisi koordinator applicant untuk partner
lama yang belum memiliki koordinator dan menambahkan page-admin row yang belum
ada; permission page admin yang sudah ada tidak ditimpa. Migrasi ini tidak
me-rename, me-rebuild, atau mengubah constraint/role akun serta owner flags.

Jangan menjalankan apply langsung sebelum inspeksi dan backup. Workflow Production
memiliki mode read-only yang tidak menulis D1 maupun R2:

```sh
gh workflow run migrate-production-d1.yml --ref main \
  -f confirm_database=INSPECT-PRODUCTION-pfi-falaq
```

Mode apply berikutnya akan mengekspor D1, mengunggah backup ke bucket R2 Production,
mengunduh kembali backup tersebut, dan membandingkan isi byte-for-byte sebelum
migrasi dijalankan. Apply juga dihentikan jika inspeksi menemukan drift yang
belum terselesaikan, tetapi backup tetap dipertahankan untuk operator.

Setelah migrasi berhasil, operator tepercaya dapat memberi owner pertama dengan
memeriksa e-mail yang cocok dengan tepat satu akun:

```sh
npx wrangler d1 execute pfi-falaq --remote --config wrangler.toml --command \
  "SELECT u.id,u.email,u.role,COALESCE(f.is_owner,0) AS is_owner FROM users u LEFT JOIN user_owner_flags f ON f.user_id=u.id WHERE lower(u.email)=lower('EMAIL_YANG_DISETUJUI')"
```

Jika tepat satu baris terkonfirmasi, gunakan ID akun tersebut (bukan update
berdasarkan e-mail yang berpotensi ambigu):

```sh
npx wrangler d1 execute pfi-falaq --remote --config wrangler.toml --command \
  "INSERT INTO user_owner_flags(user_id,is_owner) VALUES ('ID_AKUAN_YANG_DISETUJUI',1) ON CONFLICT(user_id) DO UPDATE SET is_owner=excluded.is_owner"
```

Untuk server SQLite lokal, gunakan CLI yang sama dengan akses database lokal:

```sh
node scripts/owner.mjs EMAIL_YANG_DISETUJUI
```

Jangan membuat endpoint publik untuk bootstrap atau menggabungkan akun berdasarkan
email. Setelah owner pertama ada, owner dapat menugaskan page admin dari dashboard
fanpage tanpa mengubah role akun pengguna.

## Checklist sebelum Production

1. Gunakan `wrangler.toml` dan konfirmasi bahwa binding Production adalah D1
   `pfi-falaq` / `0ae91ae2-8bec-474f-b72d-1b793f951d4a` dan bucket R2
   `pfi-falaq-r2`; `--preview` memilih `sanbok-pfi`, bukan Production. Jangan
   mencampur kedua target.
2. Jalankan inspeksi read-only dan tinjau daftar migrasi serta schema. Jangan
   menerapkan ulang migrasi yang sudah tercatat berhasil; gunakan rollback atau
   pemulihan backup yang telah ditinjau.
3. Untuk apply, pastikan workflow berhasil menyelesaikan backup R2 dan
   perbandingan checksum sebelum langkah migrasi. Jangan mengabaikan peringatan
   drift atau foreign-key violation.
4. Setelah apply, jalankan `PRAGMA foreign_key_check` dan verifikasi sampel akun,
   postingan, like, serta partner lama. Hentikan deploy jika ada violation.
5. Deploy Worker/front-end Production hanya setelah PR yang berisi migrasi dan
   fanpage di-review/di-merge, preview telah diuji, serta backup/rollback siap.
   Jangan mengarahkan domain Production ke Preview.

Perintah pemeriksaan target (tidak mengubah data):

```sh
npx wrangler d1 execute pfi-falaq --remote --config wrangler.toml \
  --command "PRAGMA foreign_key_check"
npx wrangler d1 execute pfi-falaq --remote --config wrangler.toml \
  --command "SELECT id,name FROM d1_migrations ORDER BY id"
```

Backup dan rollback harus dikonfirmasi oleh pemilik proyek melalui Cloudflare;
tidak ada migrasi remote yang dijalankan oleh dokumen ini.
