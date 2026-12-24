# Rancangan Komunitas PFI — mobile, untuk ditinjau

**Status (implementasi bertahap):** arsitektur lima tujuan utama, layar Jelajah dan Akun, empat ruang Komunitas, kategori UI, dan pengelompokan publikasi telah diterapkan di branch kerja. Dokumen ini tetap mencatat rancangan lengkap; tidak semua bagian sudah didukung backend. **Belum deploy produksi.**

### Yang sudah berfungsi di branch kerja
- Navigasi aplikasi: Beranda · Jelajah · Peta · Komunitas · Profil/Akun. Alat ilmiah hanya ditautkan dari Jelajah; direktori dan arsip laporan berada di Komunitas.
- Komunitas: Forum, Observatorium, Kelompok & Lembaga, Agenda kelompok akun. Data lama tanpa kategori ditandai `Belum dikategorikan`.
- Publikasi UI baru meminta satu kategori dari sepuluh bidang. Worker dan API lokal menyimpan kategori pada JSON `details` yang sudah ada; tidak ada perubahan skema. Penelitian, artikel, dan observasi umum disimpan sebagai tipe SQL `diskusi` dengan `publicationKind` yang tervalidasi agar CHECK constraint lama tetap utuh.

### Belum termasuk (jangan dianggap sudah tersedia)
- Pengumuman resmi dengan otorisasi koordinator lembaga; penelitian belum punya proses penelaahan ilmiah; observasi astronomi umum belum punya unggahan foto/formulir data terstruktur. Rukyat tetap memakai validasi dan foto lama.
- API masih menerima permintaan dari klien lama yang tidak memiliki kategori demi kompatibilitas; hanya formulir baru yang mewajibkannya. Pengetatan API memerlukan rencana migrasi klien.
- Agenda umum publik (seminar/pelatihan) dan alur pengajuannya belum ada. Ruang Agenda saat ini hanya menampilkan agenda kelompok akun yang sudah tersimpan.
- Kebijakan pembuatan kelompok kajian dan moderasi kategorinya belum berubah; data kelompok dan tautan lama dipertahankan.

**Jangan merilis fitur di atas sebagai sudah tuntas.**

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

## Hal yang perlu disetujui sebelum implementasi

1. Apakah identitas panjang 'Platform Forum Interaksi Ilmu Falak dan Astronomi Islam' digunakan sebagai nama resmi, atau sebagai deskripsi di bawah nama PFI yang sudah dikenal?
2. Apakah kategori wajib berlaku hanya untuk publikasi baru, sementara publikasi lama ditandai `Belum dikategorikan`?
3. Siapa yang dapat menerbitkan Pengumuman resmi dan siapa yang memverifikasi masing-masing jenis observasi?
4. Apakah Agenda & Kegiatan memakai agenda PFI yang sudah ada, atau memerlukan alur pengajuan kegiatan baru?

## Kriteria tinjau mobile

Pada lebar 320–430 px, keempat pintu masuk terbaca tanpa potongan label atau scroll horizontal; pencarian dan tindakan utama mudah ditemukan; publikasi punya satu judul, jenis, kategori, sumber, ringkasan; data panjang dibuka sesuai kebutuhan; semua aksi bisa dioperasikan dengan sentuhan dan pembaca layar. Desktop tidak boleh rusak. Konsep ini perlu ditinjau bersama sebelum perubahan kode, migrasi, maupun deployment.
