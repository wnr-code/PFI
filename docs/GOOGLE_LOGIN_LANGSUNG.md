# Rencana login Google langsung

**Status: persiapan, belum aktif.** Login yang sedang berjalan masih memakai Supabase Auth. Modul `worker/google-identity.js` dan migrasi `0006_google_identity_links.sql` belum terhubung ke endpoint maupun tombol login. Jangan menghapus konfigurasi Supabase atau menerapkan migrasi ke produksi sebagai pengganti penyelesaian alur ini.

## Kebijakan privasi

Draf halaman publik tersedia sebagai `public/kebijakan-privasi.html` dan direncanakan pada `https://pfi.cgs.my.id/kebijakan-privasi` setelah deploy. **Jangan masukkan sebagai kebijakan resmi di Google dahulu:** pemilik perlu meninjau isinya, menetapkan masa penyimpanan dan prosedur permintaan data, serta memastikan halaman sudah tersedia di produksi.

## Persiapan Google Cloud

1. Masuk ke Google Cloud Console, buat atau pilih proyek yang dikelola pemilik PFI.
2. Buka **Google Auth Platform → Branding**, isi nama aplikasi, alamat kontak, domain, homepage dan kebijakan privasi sesuai kebutuhan Google. Pada **Audience**, pilih External bila login untuk umum; pada mode Testing tambahkan akun penguji. Untuk publikasi, ikuti persyaratan dan status verifikasi Google yang berlaku.
3. Di **Data Access**, batasi informasi ke identitas dasar: `openid`, `email`, dan `profile`. Tidak diperlukan akses Gmail atau Google Drive.
4. Di **Clients → Create client**, pilih **Web application**. Alamat asal produksi yang direncanakan adalah `https://pfi.cgs.my.id`. Tambahkan **Authorized redirect URI** yang direncanakan: `https://pfi.cgs.my.id/api/auth/google/callback`. Alamat harus sama persis, termasuk skema dan path. Endpoint ini **belum tersedia** sampai implementasi selesai; jangan menguji login produksi saat ini.
5. Simpan Client ID dan Client secret di tempat aman. Jangan mengirim password, secret, token, atau file kredensial melalui chat dan jangan memasukkannya ke repository. Saat alur selesai dan sudah disetujui, administrator akan memasukkan secret melalui pengaturan secret Cloudflare Worker; nama binding final dan prosedur aktivasi akan dikonfirmasi setelah implementasi diuji.

Preview/development memerlukan callback dan client yang sesuai dengan alamat lingkungannya. Jangan menambahkan alamat preview sembarang ke client produksi. Jangan menonaktifkan login lama saat pengujian.

## Prinsip migrasi

- Profil dan relasi aplikasi tetap memakai ID pengguna D1 lama. `google_identity_links` menyiapkan peta `google_sub → user_id`; migrasi saja tidak membuat peta dan tidak mengubah akun yang ada.
- Pengaitan akun lama memerlukan pembuktian kendali sesi lama dan identitas Google baru dalam alur terikat pada browser, dengan persetujuan eksplisit. Kesamaan alamat email saja tidak cukup. Pengguna yang tidak dapat masuk dengan sesi lama memerlukan proses pemulihan aman yang belum ditentukan.
- Alur wajib memeriksa state sekali pakai, ikatan transaksi dengan browser, nonce, PKCE, batas masa berlaku, signature Google, issuer, audience, expiration dan authorized party; endpoint callback dan sesi harus dilindungi terhadap CSRF, replay dan session fixation. Kredensial serta token tidak boleh dicatat di log.
- Implementasi saat ini baru menghasilkan parameter state/nonce/PKCE dan memverifikasi ID token menggunakan `jose` dan JWKS Google; penyimpanan serta pemakaian satu kali transaksi, pertukaran kode, sesi, logout, CSRF, pembatasan percobaan, UI pengaitan, migrasi pengguna, dan pemeriksaan end-to-end **belum dibuat**.
- Uji preview bersama akun baru dan akun lama terlebih dahulu, termasuk akses profil/role/riwayat, login berulang, peralihan akun, penolakan Google, timeout dan logout. Selama migrasi, jangan mematikan Supabase sebelum seluruh jalur pemulihan dan rollback terbukti.

Rujukan Google: [OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect), [membuat OAuth client](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid), dan [OAuth untuk web server](https://developers.google.com/identity/protocols/oauth2/web-server).
