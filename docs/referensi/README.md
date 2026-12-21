# Referensi Perhitungan PFI

Dokumen di direktori ini menjadi bahan rujukan untuk menelusuri, menerapkan, dan menguji metode perhitungan dalam aplikasi PFI.

## Ad-Durrul Aniq

- **Berkas:** [`terjemah-ad-durrul-aniq.pdf`](./terjemah-ad-durrul-aniq.pdf)
- **Topik:** penentuan hilal serta gerhana Bulan dan Matahari dengan hisab.
- **SHA-256:** `9882edf5532948296307be40eb5cb88f8c2ca0ad2381b623c502ed1818e6a294`

## Aturan penggunaan dalam kode

1. Setiap rumus yang diterapkan dari kitab harus mencantumkan bab atau halaman sumber dalam komentar kode dan dokumentasi teknis.
2. Istilah, satuan, urutan koreksi, pembulatan, serta sistem waktu harus ditranskripsikan secara eksplisit; jangan menebak bagian yang ambigu.
3. Hasil implementasi harus diuji menggunakan contoh perhitungan dari kitab apabila tersedia.
4. Perbedaan antara hasil kitab, algoritme astronomi modern, dan kebijakan resmi harus ditampilkan secara transparan, bukan disamarkan.
5. Perubahan metode hisab wajib melalui pengujian regresi sebelum diterapkan ke Production.

Dokumen PDF disimpan sebagai sumber primer yang diberikan untuk pengembangan proyek. Keberadaannya di repositori tidak berarti seluruh perhitungan aplikasi saat ini telah diverifikasi terhadap setiap halaman kitab; verifikasi dilakukan bertahap dan harus dicatat dalam kode serta pengujian.

## Status implementasi

- **Sudah tersedia:** koreksi data hilal halaman 41–43, meliputi tinggi geosentris, paralaks, refraksi, dip, semidiameter, tinggi toposentris, elongasi, muktsul, beda azimut, beda tinggi, dan jarak sudut.
- **Masih hibrida:** nilai Nurul Hilal saat ini memakai fraksi fase Astronomy Engine. Rumus dan tabel anomali kitab (`A` dan `m`) belum ditranskripsi penuh, sehingga keluaran ini wajib diberi label ephemeris hibrida dan tidak boleh diklaim sebagai Nurul Hilal tabel asli kitab.
- **Sudah diuji:** contoh akhir Ramadan 1434 H di Trianggulasi Palengkung, Banyuwangi, halaman 39–43; aljabar rantai koreksi, elongasi toposentris, beda tinggi, dan jarak sudut juga memiliki pemeriksaan regresi.
- **Jejak keluaran:** laporan mempertahankan nilai awal `hc`, `HP`, `P`, nilai antara `hc − P`, status penerapan koreksi lanjutan, setiap komponen koreksi, elongasi, beda azimut/tinggi, jarak sudut, muktsul, serta perkiraan Bulan terbenam.
- **Ephemeris dasar:** masih memakai Astronomy Engine agar model dapat digunakan untuk tanggal dan lokasi umum secara stabil.
- **Ijtimak tabel:** tahun majmu’ah/mabsuthah, bulan, dan delapan ta’dil halaman 224–231 telah ditranskripsikan ke `src/lib/data/ad-durrul-ijtima.json`. Contoh 1434 H dan −52 H diuji; input tahun akhir bulan −180 hingga 1799. Interpolasi dibulatkan empat desimal hari per ta’dil mengikuti contoh kitab. Alamah muaddalah menggunakan ET, dikonversi dari pendekatan TT ke UT dengan ΔT Astronomy Engine, lalu UT didekati sebagai UTC; tanggal UTC memakai kalender Gregorian proleptik. Hasil ini ditampilkan terpisah dan belum menggerakkan sunset atau data hilal hibrida.
- **Belum selesai:** tabel ephemeris Matahari/Bulan untuk perhitungan data hilal penuh, serta tabel anomali Nurul Hilal.
- **Belum selesai:** metode gerhana Matahari global/lokal dan gerhana Bulan dari tabel kitab.
- **Batas perbandingan:** selisih antarmodel pada UI hanya diagnostik. Selisih tersebut bukan skor akurasi atau keputusan bahwa suatu model benar/salah karena definisi koreksi tingginya tidak identik.
- **Gerhana modern:** status LIVE memakai waktu kontak Astronomy Engine dan ketinggian benda langit untuk lokasi pengguna; ilustrasi tidak menjadi sumber data ilmiah.

Bagian yang belum selesai tidak boleh diberi label sebagai implementasi penuh Ad-Durrul Aniq. Setiap tahap berikutnya harus memiliki data tabel terstruktur, rujukan halaman, dan pengujian terhadap contoh kitab sebelum ditampilkan sebagai hasil resmi model kitab.

## Lembar Nurul Hilal dengan input kitab

Tabel Nurul Qamar hlm. 256 (i 0–180° per derajat) ditranskripsi ke `src/lib/data/ad-durrul-nurul-qamar.json`. Fungsi `nurulHilalAdDurrul` menggunakan rumus sudut fase hlm. 29 dan interpolasi linear tabel, dengan masukan elongasi geosentris, Khassah Qamar A, dan Khassah Syams m **pada waktu pengamatan**. Contoh Syakban dan Ramadan 1434 H diuji terhadap hlm. 29 dan 43. Antarmuka menyediakan lembar input manual terpisah; anomali ijtimak tidak dipakai sebagai pengganti.

Lembar ini tidak menggantikan nilai Nurul Hilal otomatis pada hisab utama yang masih hibrida. Implementasi gerhana kitab juga masih belum tersedia.

## Lembar data Matahari dan Bulan dengan input kitab

Tabel 21 ta’dil S1–S2, R1–R2, M1–M9, B1–B4, dan r1–r4 (hlm. 246–256) ditranskripsikan ke `src/lib/data/ad-durrul-hilal-corrections.json` menggunakan `scripts/extract-ad-durrul-hilal.py` (membutuhkan PyMuPDF). Setiap tabel memuat nilai bertanda 0–360° dan diinterpolasi secara linear. Fungsi `dataMatahariBulanKitab` menerapkan pembulatan ta’dil sesuai contoh cetak: lima desimal untuk R, empat untuk yang lain; kemudian menghitung bujur, lintang, jarak, deklinasi, dan asensiorekta. Contoh Syakban dan Ramadan 1434 H diuji terhadap hlm. 25–27 dan 40–42.

Antarmuka menyediakan lembar yang menerima S, m, M, A, N, D, O secara manual atau menghitungnya dari tabel gerak untuk waktu pengamatan dengan koreksi bujur Sampang. Pemilihan tanggal tersedia sebagai perkiraan terpisah; pengaitan ghurub ke hisab utama **belum diotomatisasi**; lembar data dapat diteruskan ke lembar horizon kitab terpisah, tetapi tidak menggantikan hasil hisab otomatis atau menentukan kriteria visibilitas. Hasil Nurul Hilal manual tetap dihitung terpisah dengan masukan Elo, A dan m pada waktu yang sama. Metode gerhana kitab juga belum diimplementasikan.

## Tabel gerak awal hilal

Tabel tahun majmu’ah dan mabsuthah, bulan, tanggal, jam, menit, dan detik pada hlm. 237–245 ditranskripsikan ke `src/lib/data/ad-durrul-motion.json`; sumber dapat direproduksi dengan `scripts/extract-ad-durrul-motion.py` dan PyMuPDF. Fungsi `dataGerakKitab` menjumlahkan data dan melakukan koreksi selisih bujur Sampang minus bujur lokasi (dibulatkan ke detik waktu), kemudian meneruskan S, m, M, A, N, D, O ke lembar koreksi. Nilai ST dan hari/pasaran ditampilkan sebagai jejak; 0 pasaran dinormalisasi menjadi 5.

Contoh Sampang, Banyuwangi, Vancouver dan Mekah diuji sesuai hlm. 24–25, 40, 47 dan 53, termasuk kedua arah koreksi bujur. Tahun tabel yang didukung −180 sampai 1829 H. Tanggal tabel dan hari yang sesuai dengan ijtimak dapat dipilih pengguna atau diperkirakan dengan fitur terpisah di bawah; waktu rata-rata lokal (LMT) dapat dimasukkan manual atau diperkirakan dengan rumus ghurub kitab. Tanggal tabel tidak otomatis sama dengan tanggal Hijriah sipil; aplikasi belum menghitung ghurub kitab otomatis atau menerapkan hasil ini pada hisab utama.

## Ghurub wasaty dari tabel kitab

Rumus hlm. 20–21 menggunakan `m` hasil penjumlahan tahun, bulan, dan tanggal kitab, serta tabel deklinasi dan perata waktu hlm. 235–236. Tabel tanggal tetap ini ditranskripsikan ke `src/lib/data/ad-durrul-solar-daily.json` dengan `scripts/extract-ad-durrul-solar-table.py`; tabel ini **tidak spesifik tahun** dan hasilnya adalah pendekatan, bukan ephemeris presisi modern. Pengguna memilih tanggal tabel kitab, tanggal Masehi pada tabel Matahari, lintang, bujur, elevasi dan zona waktu; hasil LMT bisa mengisi lembar gerak. Tanggal harus diperiksa pengguna, termasuk 29 Februari. Jika tidak ada terbenam di parameter geometris tersebut, fungsi menolak perhitungan alih-alih mengarang waktu. Waktu daerah melaporkan pergantian hari.

Regresi memeriksa contoh Sampang, Banyuwangi, Vancouver dan Mekah, termasuk tanda lintang, bujur dan perata waktu. Perbedaan yang perlu dicatat: pada hlm. 53 contoh Mekah menyatakan 18:17:47 LMT pada judul, tetapi persamaan dan tabel sesudahnya menggunakan sekitar **18:20:01 LMT**; implementasi mengikuti angka dari persamaan dan tabel, bukan judul. Pada hlm. 40–41 Banyuwangi, rumus awal menghasilkan sekitar **17:59:13.83 LMT** atau **17:21:47.09 WIB**, sedangkan hasil terbenam yang tercantum kemudian didasarkan pada nilai LMT yang berbeda (17:59:15.51); tidak disamakan diam-diam.

Ghurub wasaty ini belum dihubungkan sebagai pengganti sunset pada hisab otomatis utama. Pemilihan tanggal tabel dapat menggunakan perkiraan terpisah atau dilakukan pengguna; perhitungan hilal dan gerhana kitab belum lengkap.

## Pemilihan hari pengamatan perkiraan

Fungsi `pilihPengamatanKitab` mencocokkan **hari dan alamah tanggal** untuk tanggal tabel 27–30 dengan tanggal lokal ijtimak tabel. Ghurub perkiraan pada hari itu dibandingkan dengan ijtimak; bila sudah lewat, digunakan hari berikutnya. Jika tanggal tabel ijtimak 30, hari berikutnya memakai data tanggal 30 ditambah satu hari, sesuai hlm. 19–20. Hasil dapat mengisi lembar gerak; bukan penetapan resmi dan bukan prediksi keberhasilan rukyat.

Ijtimak memakai pendekatan ET≈TT dan ΔT Astronomy Engine; tanggal menggunakan kalender Gregorian proleptik dan zona waktu UTC tetap; tabel ghurub memakai tabel bulan/tanggal tetap tanpa data tahun. Sistem menolak tanggal sebelum 15 Oktober 1582, perbedaan hari LMT dan waktu daerah, keadaan tanpa ghurub, dan selisih ijtimak–ghurub kurang dari 10 menit. Batas 10 menit hanyalah batas penolakan konservatif yang dipilih aplikasi, **bukan** ketidakpastian terukur atau jaminan akurasi. Tidak boleh menafsirkan hasil sebagai implementasi hisab utama penuh atau keputusan awal bulan.

## Lembar horizon dari tabel kitab

Lembar data Matahari dan Bulan kini dapat dilanjutkan ke horizon kitab dengan masukan ST, lintang, bujur dan elevasi pada perkiraan ghurub yang sama. `horizonHilalKitab` menerapkan rumus hlm. 25–29 dan 41–43 untuk posisi Matahari dan Bulan, paralaks, hc′, Elo, Elo′ dan Nurul Hilal dari tabel. Ia memakai koordinat **tabel kitab**, bukan hasil posisi Astronomy Engine; ijtimak dan pemilihan hari/waktu masih merupakan langkah terpisah dan membutuhkan pemeriksaan pengguna. Waktu ghurub dihitung kembali dari posisi Matahari tabel, dan bisa berbeda dari ghurub wasaty yang digunakan untuk menyusun gerak. Tidak ada penggantian diam-diam terhadap hasil hisab utama atau keputusan awal bulan.

Tes `tests/ad-durrul-horizon.test.mjs` memeriksa hasil cetak Sampang, Banyuwangi, Vancouver dan Mekah (hlm. 28–29, 42–43, 49–50, 55–56) dengan toleransi sudut 0,001° dan iluminasi 0,00015 poin persen. Batas `hc−P = 0` ditolak karena sumber hanya membahas positif dan negatif. Waktu tunggu/terbenam Bulan belum dihasilkan lembar ini karena contoh negatif menunjukkan rincian kelayakan yang perlu diverifikasi; ini bukan implementasi lengkap seluruh metode kitab.

## Pemeriksaan transkripsi yang dapat diulang

Dengan PyMuPDF terpasang, jalankan `python3 scripts/verify-ad-durrul-tables.py`. Skrip memeriksa SHA-256 PDF, mengekstrak kembali 21 tabel ta’dil hilal, tabel gerak dan Matahari ke direktori sementara, serta memeriksa sel tahun/bulan/8 ta’dil ijtimak dan 181 nilai Nurul Qamar. Semua nilai dalam lima JSON saat ini cocok dengan ekstraksi PDF. Ini tidak membuktikan algoritme ekstraksi atau interpretasi seluruh sumber bebas kesalahan: tetap diperlukan peninjauan independen manusia dan pemeriksaan tabel gerhana.

## Langkah puncak gerhana Matahari global (elemen manual)

`puncakGerhanaMatahariKitab` dan lembar di halaman Hisab menerapkan **hanya** langkah waktu puncak global hlm. 84: M, m, N, n, tm, `SWK = TD + tm − ΔT`, R dan S. Pengguna memasukkan elemen satu baris tabel yang sama dan ΔT; TD dalam jam ET desimal, ΔT dalam detik, dan waktu hasil dalam UT beserta pergeseran hari terhadap tanggal TD. Rumus tm memakai hasil perkalian titik yang secara aljabar setara dengan rumus kitab dan tetap terdefinisi ketika A0=B0=0. Gerak nol atau hampir nol ditolak; masukan yang menghasilkan nilai tidak terhingga, R tidak positif, atau |tm| > 24 jam juga ditolak sebagai batas keselamatan lembar, bukan aturan kitab.

Tes `tests/ad-durrul-solar-peak.test.mjs` memeriksa enam contoh cetak: total dan cincin 2016 (hlm. 96, 106), hibrid 2023 (hlm. 116), non-sentral total 2043 (hlm. 126), cincin 2014 (hlm. 132), dan sebagian 2018 (hlm. 138). Tes juga mencakup perubahan hari dan masukan degenerat. Elemen contoh dipakai hanya sebagai fixture pengujian, tidak diisikan otomatis ke aplikasi.

Ini **bukan implementasi gerhana kitab lengkap**: pencarian tabel elemen Matahari hanya mencakup hlm. 258–314; jenis yang dihitung, koordinat dan lintasan, kontak global/perlokal dan keterlihatan lokal belum diimplementasikan. Gerhana Bulan baru mencakup puncak dan magnitudo dari elemen manual atau tabel. Perhitungan manual hanya bermakna jika elemen, tanggal TD dan ΔT benar untuk peristiwa yang sama. Jangan menjadikan lembar ini dasar mengamati Matahari; gunakan informasi berwenang dan perlindungan mata yang sesuai.

## Tabel elemen gerhana Matahari (621–640 dan 1981–2562)

Sebanyak 1.375 baris tabel awamil kusuf pada hlm. cetak 260–314 (PDF 269–323) ditranskripsikan ke `src/lib/data/ad-durrul-solar-eclipses.json` dengan `scripts/extract-ad-durrul-solar-eclipses.py`. Ekstraksi mempertahankan tanggal yang tercetak, bulan/tahun Hijriah, TD, jenis tercetak, 14 elemen dan nomor halaman; setiap halaman diperiksa 25 baris, urutan/keunikan tanggal serta batas kewajaran. Sebanyak 50 baris historis hlm. cetak 258–259 (PDF 267–268) juga tersedia dalam `ad-durrul-solar-eclipses-historical.json`, diekstraksi dengan opsi `--historical`; tidak ada data antara tahun 640 dan 1981. Tanggal historis disimpan sesuai cetakan, tanpa mengasumsikan kalender Julian atau Gregorian. Karena konvensinya belum dipastikan, UI hanya menampilkan pergeseran hari UT relatif terhadap tanggal tabel, bukan tanggal UT hasil konversi. Pemilihan tahun dan baris mengisi elemen lembar puncak; ΔT **wajib dimasukkan manual**. Jika elemen diedit, asosiasi dengan tanggal tabel dibatalkan agar hasil tidak memakai tanggal yang salah.

Beberapa baris mencetak TD = 24, yang kini diterima sebagai akhir hari TD; pergeseran tanggal UT dihitung setelah menerapkan tm dan ΔT. UT adalah skala waktu yang disebut kitab, bukan jaminan identik UTC. Tanggal historis belum diverifikasi independen dan ΔT historis dapat sangat tidak pasti. Enam baris contoh modern dicocokkan terhadap perhitungan cetak. `scripts/verify-ad-durrul-tables.py` membandingkan hasil ekstraksi dengan JSON, tetapi ini belum merupakan telaah independen seluruh tabel dan tidak memverifikasi ketepatan prediksi. Tidak ada jenis, kontak, lintasan atau hasil gerhana Bulan yang diturunkan otomatis dari tabel ini.

## Lembar manual puncak gerhana Bulan

`adDurrulLunarPeak.js` menerapkan hlm. cetak 203 langkah II–III: n², T, T0 UT, L1, L2, Sc, m, magnitudo penumbra/umbra dan jenis menurut batas yang tertulis. Elemen dapat dipilih dari tabel atau dimasukkan manual, sedangkan ΔT selalu dimasukkan manual; angka harus berasal dari baris yang sama, dengan laju per jam. Nilai nol tepat pada Mag P atau Mag U yang tidak dicakup aturan cetak dibiarkan tidak terklasifikasi. Lembar menampilkan selisih hari relatif TD; tanggal UT ditampilkan hanya untuk baris tabel modern yang dipilih dan tidak diedit. Untuk entri manual maupun historis, tanggal UT tidak dihitung. Hasil tidak menghitung kontak, tinggi, azimut maupun keterlihatan lokal, dan tidak memvalidasi peristiwa atau ketepatan ΔT.

Tes mencocokkan angka tiga contoh cetak total 2015, sebagian 2017 dan penumbra 2016 pada hlm. 208, 214 dan 218; ini reproduksi contoh, bukan validasi independen. Khusus contoh sebagian, judul menyebut 8 Agustus 2017 sementara baris elemen mencetak 7 Agustus dan T0 UT 18:20; perbedaan tanggal lokal/UT harus diperhatikan. Pembulatan elemen dapat memengaruhi jenis yang sangat dekat batas. Kontak, tinggi, azimut, dan keterlihatan lokal belum diimplementasikan.

## Tabel elemen gerhana Bulan

Sebanyak **873 baris** hlm. cetak 316–350 (PDF 325–359) ditranskripsikan ke `src/lib/data/ad-durrul-lunar-eclipses.json` dengan `scripts/extract-ad-durrul-lunar-eclipses.py` (PyMuPDF). Sumber melompat dari tahun 632 langsung ke 2009 dan berakhir pada 2368; tidak ada data untuk tahun sela itu. Baris menyimpan 16 elemen, waktu TD, kode jenis tercetak, tanggal dan halaman. Tanggal awal dipertahankan sebagaimana cetakan tanpa menyimpulkan kalender Julian/Gregorian, dan tidak dikonversi menjadi tanggal UT. Untuk baris modern tanggal UT hasil memakai tanggal cetak sebagai Gregorian proleptik dan offset hari yang dihitung; ΔT tetap wajib diisi dan diperiksa. Kode N/P/T adalah kode tabel, bukan validasi jenis atau keterlihatan.

Dua baris 11 Januari dan 6 Juli 624 pada hlm. 316 menghasilkan |T| sekitar 5,06 dan 6,48 jam, sementara seluruh baris lain memiliki |T| ≤ 1 jam. Nilai disimpan persis sebagaimana diekstraksi, tidak dikoreksi, dan baris ini dinonaktifkan untuk pemilihan otomatis sampai ditelaah terhadap sumber independen. Ini tanda anomali, bukan bukti penyebabnya. Pada hlm. 332 baris 7 Maret 2175 beberapa nilai dicetak dengan dua/tiga desimal dan dipertahankan. Re-ekstraksi cocok terhadap JSON dan tiga contoh kitab cocok terhadap hasil, tetapi keduanya **bukan telaah independen seluruh sel atau validasi astronomis**.
