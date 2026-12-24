# Rancangan Komunitas PFI — mobile, untuk ditinjau

**Status (implementasi bertahap):** arsitektur lima tujuan utama, layar Jelajah dan Akun, empat ruang Komunitas, kategori UI, dan pengelompokan publikasi telah diterapkan di branch kerja. Dokumen ini tetap mencatat rancangan lengkap; tidak semua bagian sudah didukung backend. **Tahap awal dan lanjutan pertama sudah di-deploy; pekerjaan berikutnya masih di branch dan belum di-deploy.**

### Yang sudah berfungsi di branch kerja
- Navigasi aplikasi: Beranda · Jelajah · Peta · Komunitas · Profil/Akun. Alat ilmiah hanya ditautkan dari Jelajah; direktori dan arsip laporan berada di Komunitas.
- Komunitas: Forum, Observatorium, Kelompok & Lembaga, Agenda kelompok akun. Data lama tanpa kategori ditandai `Belum dikategorikan`.
- Publikasi UI baru meminta satu kategori dari sepuluh bidang. Worker dan API lokal menyimpan kategori pada JSON `details` yang sudah ada; tidak ada perubahan skema. Penelitian, artikel, dan observasi umum disimpan sebagai tipe SQL `diskusi` dengan `publicationKind` yang tervalidasi agar CHECK constraint lama tetap utuh.

### Lanjutan yang diimplementasikan pada branch ini
- Pengumuman resmi dibuat melalui fanpage lembaga oleh owner atau page admin berizin `posts`; validasi kategori di server. Kiriman biasa tidak dapat mengklaim jenis `pengumuman`.
- Observasi astronomi umum menyimpan objek, alat, cuaca, hasil, waktu, serta koordinat dan dapat melampirkan satu foto opsional maksimal 3 MB. Ini tidak sama dengan rukyat terverifikasi.
- Kegiatan publik disimpan sebagai publikasi tersendiri, dibatasi ke koordinator kelompok atau pengelola platform. Agenda kelompok lama tetap privat untuk anggota dan tidak otomatis dipublikasikan.
- Pembuatan kelompok baru tetap dibatasi pengelola platform; aturan pembentukan dan kewenangan koordinator dicatat di bawah.

### Batas yang masih berlaku
- Penelitian lama tetap tanpa label telaah. Penelitian baru dapat diajukan penulis untuk ditinjau reviewer; hanya keputusan reviewer yang menampilkan status `Ditelaah`. Ini bukan otomatis menyatakan penelitian sebagai kebenaran ilmiah.
- API tetap menerima permintaan dari klien lama tanpa kategori demi kompatibilitas; hanya formulir baru yang mewajibkannya. Pengetatan API memerlukan rencana migrasi klien.
- Agenda publik menggunakan endpoint arsip terpisah dengan pagination berbasis cursor; kegiatan privat tidak ikut terbaca. Tidak ada migrasi otomatis kategori konten lama.

## Alur penelaahan penelitian (lanjutan)

- Penulis dapat menyunting naskah penelitian miliknya sebelum telaah atau setelah keputusan revisi, lalu mengajukan telaah secara eksplisit. Kiriman penelitian tetap dapat dibaca selama menunggu; label `Menunggu telaah` bukan pengesahan.
- Reviewer platform tidak dapat meninjau karyanya sendiri. Setiap keputusan memerlukan catatan 8–1.000 karakter dan dicatat pada tabel riwayat `reviews`; keputusan berupa `Ditelaah` atau permintaan revisi. Penulis dapat melihat catatan revisi dan mengajukan ulang setelah memperbaiki naskah.
- Naskah yang sedang ditelaah atau sudah disetujui terkunci dari perubahan penulis agar keputusan tidak merujuk pada teks yang berubah. Telaah ini bersifat administratif-keilmuan oleh petugas yang ditunjuk, bukan peer review jurnal atau sertifikasi kebenaran hasil.

## Kebijakan operasional kelompok kajian (implementasi lanjutan)

- Kelompok kajian adalah wadah kerja keilmuan, bukan grup pertemanan. Pembentukan kelompok baru hanya melalui pengelola platform (`admin`/`owner`) dengan nama, tujuan kajian, dan deskripsi yang jelas; pengguna umum bergabung ke kelompok yang sudah tersedia. Hindari membuat duplikat kelompok untuk topik yang sama.
- Koordinator ditetapkan dari anggota kelompok; hanya koordinator aktif (atau pengelola platform untuk publikasi kegiatan) dapat menerbitkan agenda. Perpindahan koordinator wajib ke anggota yang sah. Keluar dari kelompok mencabut kewenangan koordinator.
- Agenda privat yang sudah ada tetap untuk anggota, dan tidak disalin otomatis ke agenda publik. Kegiatan umum diterbitkan sebagai posting publik tersendiri dengan penyelenggara, waktu (zona waktu eksplisit), lokasi, dan kategori bidang ilmu; hanya koordinator kelompok atau pengelola platform yang boleh menerbitkan.
- Pengumuman resmi lembaga berada di fanpage lembaga, diterbitkan hanya oleh pemilik atau page admin dengan izin `posts`; bukan lewat composer forum umum. Kategori wajib untuk pengumuman baru. Penelitian/artikel tidak diberi label telah ditelaah tanpa proses telaah ilmiah.
- Foto observasi umum bersifat opsional, terbatas 3 MB, dan hanya dapat diunggah penulis. Observasi umum tidak otomatis terverifikasi sebagai rukyat.

## Identitas dan batas

**PFI — Platform Forum Interaksi Ilmu Falak dan Astronomi Islam**

Ruang belajar, diskusi, penelitian, observasi, dan kolaborasi. Forum keilmuan, bukan jejaring sosial umum. Tampilan mobile mengutamakan *tujuan pengguna*; kategori bidang ilmu menjadi penyaring lintas menu, bukan sepuluh tab pada layar kecil.

## Arsitektur informasi

| Pintu komunitas | Isi | Tindakan utama |
| --- | --- | --- |
| Forum Diskusi | Pertanyaan, diskusi, penelitian, artikel | Ajukan pertanyaan / tulis publikasi |
| Observatorium | Laporan rukyat, pengamatan langit, foto, data pengamatan | Catat observasi |
| Kelompok & Lembaga | Kelompok kajian, pesantren, observatorium, organisasi, direktori lembaga | Jelajahi kelompok |
| Agenda & Kegiatan | Seminar, pelatihan, musyawarah, observasi bersama | Lihat agenda |

Empat pintu ini **bukan** empat tab baru di navigasi bawah aplikasi. Navigasi global tetap Beranda, Hisab, Komunitas, Lainnya. Di dalam Komunitas, gunakan daftar tujuan yang mudah dipindai; pada layar sempit jangan paksa empat label panjang sejajar.

## Wireframe teks: halaman awal ponsel

```text
┌─────────────────────────────────┐
│ Komunitas PFI       [Akun]       │  ← header global ringkas
├─────────────────────────────────┤
│ ILMU FALAK & ASTRONOMI ISLAM     │
│ Belajar dan berkolaborasi        │
│ [ Cari topik atau publikasi…  ]  │
│                                 │
│ [ Forum Diskusi          › ]     │
│   Pertanyaan, kajian, artikel    │
│ [ Observatorium          › ]     │
│   Data dan laporan pengamatan    │
│ [ Kelompok & Lembaga     › ]     │
│   Kelompok kajian dan direktori  │
│ [ Agenda & Kegiatan      › ]     │
│   Pelatihan dan observasi        │
│                                 │
│ Publikasi terbaru     [Lihat ›]  │
│ [Jenis] [Kategori]               │
│ Judul yang jelas                 │
│ Penulis/lembaga · tanggal        │
│ Ringkasan 2–3 baris              │
│                                 │
│ [ + Buat publikasi ]             │
├─────────────────────────────────┤
│ Beranda  Hisab  Komunitas  Lainnya│
└─────────────────────────────────┘
```

Satu kartu publikasi tidak menampilkan seluruh koordinat, metode, dan catatan sekaligus. Data lengkap tersedia di halaman detail. Status peninjauan ditampilkan jelas, tanpa menduplikasi jumlah apresiasi dan komentar. Tidak ada story atau penghitung pengikut.

## Wireframe teks: Forum Diskusi

```text
← Komunitas                 Forum Diskusi
[ Cari judul atau isi…               ]
[ Semua jenis ▾ ]  [ Bidang ilmu ▾ ]

Pertanyaan · Arah Kiblat
Bagaimana memeriksa arah kiblat di lapangan?
Penulis · waktu · 4 jawaban

Penelitian · Kalender Hijriah
Perbandingan parameter pengamatan …
Penulis/lembaga · waktu · 2 komentar

[ + Ajukan pertanyaan / tulis kajian ]
```

Filter jenis: Semua, Pertanyaan, Diskusi, Penelitian, Artikel. Filter bidang ilmu merupakan satu pilihan terstruktur, bukan deretan sepuluh chip yang terpotong. Pencarian tetap berguna tanpa login; membuat publikasi meminta login. Apresiasi tidak dipakai untuk mengurutkan kredibilitas secara otomatis.

## Wireframe teks: Observatorium

```text
← Komunitas                 Observatorium
[ Laporan rukyat ] [ Pengamatan lain ]
[ Lokasi ▾ ] [ Waktu ▾ ] [ Status ▾ ]

Observasi · Observasi Langit
Pengamatan planet dari Tasikmalaya
Pengamat · tanggal · lokasi
Hasil singkat / foto bila tersedia
[ Lihat data & metodologi › ]

[ + Catat observasi ]
```

Detail observasi menampung objek, waktu dan zona waktu, lokasi dan ketelitian koordinat, instrumen, cuaca, metode, hasil, berkas/foto, sumber data, dan status verifikasi yang relevan. Jangan menyamakan observasi astronomi umum dengan laporan rukyat: keduanya dapat memiliki formulir dan proses verifikasi berbeda. Data yang tidak diketahui tidak dibuat-buat.

## Wireframe teks: Kelompok & Lembaga

```text
← Komunitas            Kelompok & Lembaga
[ Cari nama atau wilayah…           ]
[ Kelompok kajian ] [ Direktori lembaga ]

Kelompok Kajian Falak Tasikmalaya
Bidang: Hisab dan Rukyat · Jawa Barat
Deskripsi singkat
[ Lihat kelompok › ]
```

Kelompok baru tidak otomatis terbuka untuk semua tujuan. Jenis, penanggung jawab, deskripsi kajian, dan aturan moderasi harus jelas. Direktori lembaga yang sudah ada tidak dihapus atau dipindahkan tanpa rencana migrasi tautan.

## Wireframe teks: Agenda & Kegiatan

```text
← Komunitas              Agenda & Kegiatan
[ Mendatang ] [ Arsip ]
[ Jenis kegiatan ▾ ] [ Wilayah ▾ ]

Pelatihan pengamatan hilal
Penyelenggara · 12 Januari · Tasikmalaya
[ Rincian & pendaftaran › ]
```

Pengumuman kegiatan resmi hanya dapat diterbitkan oleh akun/peran yang berwenang. Publikasi diskusi biasa tidak diberi label 'resmi'.

## Alur membuat publikasi

```text
Buat publikasi
  1. Pilih tujuan: Pertanyaan | Diskusi | Penelitian | Observasi | Artikel
     Pengumuman: hanya akun lembaga/peran berwenang.
  2. Pilih satu bidang ilmu wajib dari daftar kategori.
  3. Isi judul jelas dan konten sesuai jenis; Observasi meminta data yang relevan.
  4. Tinjau pratinjau dan aturan keilmuan → Kirim.
```

**Sepuluh kategori awal:** Ilmu Falak; Hisab dan Rukyat; Astronomi Islam; Astrofisika dan Tata Surya; Kalender Hijriah; Arah Kiblat; Waktu Salat; Observasi Langit; Sejarah dan Kitab Falak; Pendidikan dan Penelitian. Kategori tidak menyatakan verifikasi ilmiah; status verifikasi adalah atribut terpisah.

## Transisi dari data yang ada (belum dieksekusi)

- Publikasi `tanya` → Pertanyaan; `diskusi` → Diskusi; `rukyat` → Observasi dengan subtype rukyat; `panduan` → Artikel/panduan **hanya setelah** aturan pemetaan sumber dan kewenangan disepakati.
- Publikasi lama tanpa kategori tetap dapat dibaca dan ditemukan. Tandai `Belum dikategorikan`, lalu moderasi/penulis memilih kategori; jangan mengarang kategori dari isi secara diam-diam.
- Tautan lama, komentar, foto, izin akses, status verifikasi, dan kepemilikan harus tetap bekerja. Tidak ada penghapusan massal konten atau kelompok.
- Label UI `Suka` dapat berubah menjadi `Apresiasi` tanpa mengubah makna/angka data lama terlebih dahulu; jangan jadikan jumlah apresiasi indikator mutu ilmiah.
- Fitur sosial yang sudah ada (jika ada) tidak dihapus dari data hanya karena tidak ditampilkan di rancangan. Perubahan skema dan migrasi butuh rencana tersendiri.

## Keputusan implementasi

1. Identitas PFI tetap sebagai forum keilmuan Ilmu Falak dan Astronomi Islam.
2. Kategori diwajibkan di formulir baru; konten lama tanpa kategori tetap `Belum dikategorikan`. API klien lama belum ditutup.
3. Pengumuman resmi hanya lewat fanpage berizin; observasi umum bukan rukyat terverifikasi.
4. Kegiatan publik memakai publikasi tersendiri; agenda privat anggota tidak dipublikasikan otomatis.

## Kriteria tinjau mobile

Pada lebar 320–430 px, keempat pintu masuk terbaca tanpa potongan label atau scroll horizontal; pencarian dan tindakan utama mudah ditemukan; publikasi punya satu judul, jenis, kategori, sumber, ringkasan; data panjang dibuka sesuai kebutuhan; semua aksi bisa dioperasikan dengan sentuhan dan pembaca layar. Desktop tidak boleh rusak. Gunakan pemeriksaan ini setiap kali menambah ruang Komunitas; jangan menyimpulkan kualitas visual hanya dari tes overflow.

## Aksi label, profil, dan notifikasi dalam aplikasi

- Label jenis/kategori publikasi membuka lembar rincian. Kategori yang diketahui dapat membawa pembaca ke filter Forum; konten lama tetap ditandai `Belum dikategorikan`. Nama anggota yang memiliki username membuka profil publik. Pada konten fanpage, sumber lembaga membuka halaman lembaga yang bersangkutan.
- Header ponsel menampilkan pintasan akun saat login; menu akun berisi profil, edit profil, dan keluar. Menu lokasi, akun, notifikasi, serta lembar rincian menutup ketika area luar atau Escape digunakan.
- Notifikasi dalam aplikasi (bukan push/email) mencakup komentar dan apresiasi pada kiriman sendiri, keputusan peninjauan, agenda kelompok dan peristiwa langit, kegiatan publik mendatang, serta pengumuman resmi lembaga aktif. Setiap item mengarah ke konten atau ruang yang relevan. Preferensi aktif/nonaktif disimpan pada akun; tanda sudah-dilihat hanya disimpan di browser perangkat yang sama, tanpa menyimpan judul/isi pesan di penyimpanan lokal.

## Pengelolaan kiriman oleh penulis dan owner

- Penulis dapat menyunting judul, isi, dan kategori kiriman biasa miliknya atau menghapusnya dengan konfirmasi eksplisit. Data bukti terstruktur (koordinat/waktu/foto observasi dan waktu/lokasi kegiatan) tidak diam-diam diubah melalui formulir teks; foto dan komentar ikut dihapus melalui jalur penghapusan yang membersihkan penyimpanan.
- Penulis tidak dapat mengubah rukyat/penelitian yang sedang atau sudah ditinjau. Rukyat yang diminta revisi kembali antre setelah penyuntingan. Owner situs dapat mengelola kiriman orang lain tanpa harus mengisi alasan, tetapi tidak mengambil alih identitas, like, komentar, atau akses Google orang tersebut. Jika owner mengubah rukyat terverifikasi, status kembali `pending`; penelitian yang sudah ditelaah kembali `revision` agar label keilmuan lama tidak tetap berlaku pada teks baru.
- Konten fanpage lembaga tetap harus dikelola lewat izin pengelolaan fanpage; endpoint kiriman umum menolaknya. Tindakan owner pada kiriman orang lain dicatat dalam `post_management_audit` dengan ID, aksi, penanda tindakan otomatis, status dan waktu, tanpa menyalin isi kiriman. Riwayat tersedia hanya untuk owner pada panel penghapusan. Penghapusan lewat panel owner yang lama juga dicatat dengan alasan konfirmasi panel.
- Penghapusan fisik mengutamakan konsistensi D1 dan R2. Jika database sudah terhapus tetapi pembersihan objek gagal, respons menandai pekerjaan pembersihan susulan; aplikasi tidak mengklaim semuanya bersih.

## Redaksi dan identitas penerbit

- “Redaksi PFI” adalah publikasi resmi yang hanya dapat dibuat oleh owner situs. Pilihannya disembunyikan dari akun biasa, tetapi hasil publikasinya dapat dibaca semua orang. Kiriman Redaksi tampil satu kali dalam rak ringkas di atas isi Komunitas pada seluruh bagian/kategori; jika lebih dari satu, rak bergulir horizontal dan berganti otomatis, berhenti saat interaksi/fokus, serta tidak bergerak otomatis bila perangkat meminta reduced motion. Identitas aktor tetap tercatat sebagai akun owner.
- Komposer menyediakan pilihan identitas penerbit: profil pribadi atau fanpage lembaga aktif yang memberikan izin `posts` kepada akun tersebut. Daftar pilihan diberikan dari server dan perubahan izin diverifikasi lagi oleh endpoint fanpage saat menerbitkan. Kiriman lembaga tidak pernah dikirim melalui endpoint kiriman pribadi atau disamarkan atas nama pengguna lain; setelah terbit pembaca diarahkan ke halaman fanpage. Hanya diskusi dan pertanyaan biasa yang saat ini dapat dipublikasikan lewat pengalihan ini; penelitian dan laporan observasi tetap memakai alur pribadi beserta aturan buktinya.
