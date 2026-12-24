# Peta sumber al-Durru al-Aniq — tahap penelitian

**Sumber primer:** `docs/referensi/terjemah-ad-durrul-aniq.pdf`, Kementerian Agama RI, 2025, SHA-256 `9882edf5532948296307be40eb5cb88f8c2ca0ad2381b623c502ed1818e6a294`. PDF berisi **360 halaman**; teks seluruh halaman telah diinventarisasi melalui ekstraksi (739.647 karakter). Nomor halaman cetak pada bab rumus umumnya = nomor PDF − 9; verifikasi nomor secara langsung pada halaman rujukan sebelum mengutip. Halaman kosong, sampul, dan pemisah tidak memuat rumus. **Ekstraksi seluruh halaman bukan telaah manusia satu per satu atas semua rumus, sel tabel, ilustrasi, dan kaligrafi.** Dokumen ini tidak mengesahkan seluruh kitab ataupun implementasinya.

| Halaman PDF | Halaman cetak / tema | Status PFI dan perhatian |
|---|---|---|
| 1–9 | Sampul, pengantar, isi | metadata; bukan algoritme |
| 10–16 | Pendahuluan, simbol, satuan, interpolasi | cek konvensi setiap operasi; jangan menganggap interpolasi menentukan ketelitian observasi |
| 17–24 | Ijtimak: tahun, bulan, delapan ta’dil, kalender, ΔT | tabel ijtimak telah ditranskripsi; rumus pendekatan ΔT cetak 14–15 (PDF 23–24) kini ada sebagai pembanding **terpisah**, belum mengganti konversi waktu Astronomy Engine |
| 25–39 | Data Matahari/Bulan, ghurub, tinggi dan Nurul Hilal, contoh Syakban | gerak, 21 koreksi, horizon, Nurul Qamar dan ghurub tersedia pada jalur tabel; tanggal historis, LMT dan waktu modern tidak boleh dicampur |
| 40–69 | Kriteria awal bulan dalam kitab, contoh Ramadan 1434 dan tahun −52 H | contoh regresi terbatas; kebijakan resmi awal bulan dan kriteria MABIMS adalah sumber/keputusan lain |
| 70–89 | Pengantar, bayangan, jenis gerhana | penjelasan geometri; ilustrasi tidak menggantikan data numerik |
| 90–149 | Gerhana Matahari global dan contoh total/cincin/hibrida/non-sentral | puncak, kontak/titik tertentu tersedia sebagian; klasifikasi global penuh dan semua batas tetap perlu telaah manusia terhadap cetakan |
| 150–199 | Gerhana Matahari lokal dan contoh berbagai jenis | beberapa fungsi dan kontak bersyarat tersedia; tabel koefisien lokasi lengkap belum ditranskripsi/terverifikasi; **jangan tampilkan prediksi lengkap otomatis** |
| 200–229 | Gerhana Bulan, puncak, magnitudo, kontak, posisi, contoh | lembar terpisah tersedia; keterlihatan lokal dan semua kalender historis belum terbukti |
| 230–231 | Penutup | bukan algoritme |
| 232–241 | Tabel ijtimak | transkripsi JSON; contoh regresi tidak membuktikan seluruh sel |
| 242–267 | Tabel gerak, ghurub, ta’dil hilal, Nurul Qamar | transkripsi/ekstraksi diuji terhadap PDF; cek sel dan satuan secara independen |
| 268–323 | Awamil kusuf Matahari | hanya rentang tahun pada cetakan; celah historis dan ketidakpastian ΔT tidak boleh diisi dengan angka buatan |
| 324–359 | Awamil khusuf Bulan | dua baris anomali 624 ditahan; celah tahun cetak tidak boleh diinterpolasi tanpa sumber |
| 360 | Penerbit | metadata |

## Pemeriksaan transkripsi yang dijalankan

`scripts/verify-ad-durrul-tables.py` berhasil dijalankan pada PDF yang checksum-nya cocok: 21 tabel ta’dil × 361 nilai, 12 bulan/366 entri data Matahari harian, tabel tahun/bulan/8 ta’dil ijtimak, 181 nilai Nurul Qamar, 1.375 baris gerhana Matahari modern, 50 historis, dan 873 baris gerhana Bulan cocok dengan hasil ekstraksi ulang. **Kecocokan dua ekstraksi oleh algoritme yang sama bukan pembandingan independen terhadap cetakan**; anomali, OCR, penafsiran satuan, dan validasi astronomis masih memerlukan telaah manusia.

## Temuan rumus yang dipastikan pada tahap ini

1. **ΔT cetak 14–15 / PDF 23–24:** `TM = Y + (M − 1)/12 + D/365`; terdapat **15** cabang rentang `TM` (≤−500, −500…500, …, >2150). Implementasi `src/lib/adDurrulDeltaT.js` menyalin setiap koefisien dari sumber, menguji contoh 10 April 571 (5013,990359 detik) dan 9 Maret 2016 (69,60156535 detik), memeriksa tanggal, dan mengembalikan status **perkiraan**. ΔT asli harus diukur; rumus bukan pengukuran dan tidak otomatis menentukan kalender historis. Angka ditampilkan untuk pembanding, bukan digunakan diam-diam sebagai pengganti ΔT Astronomy Engine. Untuk baris gerhana **modern**, tombol eksplisit dapat mengisi ΔT perkiraan ini pada formulir; pengguna tetap wajib meninjau dan boleh mengubahnya. Baris historis tidak menawarkan tombol karena konvensi tanggal cetaknya belum dipastikan.
2. **Rangkaian hilal:** halaman cetak 18–21, 25–29 dan tabel 224–256 mendasari jalur yang menghitung ijtimak tabel, pemilihan tanggal, ghurub tabel, gerak, horizon dan Nurul Qamar. Hasil dipisah dari model hibrida dan modern; perbedaan tanggal/waktu atau pengaman batas harus ditampilkan. **Belum ada** pengesahan visibilitas, penetapan awal bulan, maupun validasi independen atas setiap tahun/lokasi.
3. **Gerhana:** rumus puncak/kontak tidak boleh dianggap mesin lengkap hanya karena contoh cetak cocok. Pada halaman cetak 151, batas jenis lokal ketika `G=0` atau `m=|S′|` tidak dirinci, sehingga program tidak boleh mengarang jenis pada kesetaraan. Nilai ΔT dan satu baris elemen harus konsisten. Observasi Matahari memerlukan sumber keselamatan tersendiri.

## Sebelum mengklaim mesin kitab lengkap

- Telaah visual **tiap halaman** dan tiap sel transkripsi secara independen, termasuk simbol pangkat/tanda yang rawan salah ekstraksi dan ilustrasi.
- Buat matriks rumus-ke-halaman-ke-fungsi-ke-fixture, uji contoh cetak **serta** rujukan astronomi independen dan pengamatan untuk berbagai zaman/lokasi.
- Tentukan konvensi kalender historis, LMT/ET/TT/UT, nilai ΔT dan kebijakan visibilitas melalui sumber berwenang; jangan mencampur tanggal acuan Umm al-Qura, ghurub tabel dan tanggal MABIMS.
- Lengkapi transkripsi tabel koefisien lokasi gerhana yang tidak ada, dan uraikan klasifikasi pada batas yang ambigu sebelum otomatisasi penuh. Bila sumber tidak cukup, tampilkan *tidak dapat ditentukan* alih-alih mengarang hasil.

Rincian status modul dan batas numerik terdahulu tetap berada pada `docs/referensi/README.md`, `docs/AUDIT_RUMUS_LANJUTAN.md` dan `docs/AUDIT_PERHITUNGAN_2026-12.md`.
