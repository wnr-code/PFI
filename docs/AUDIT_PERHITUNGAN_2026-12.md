# Audit perhitungan PFI — 18 Desember 2026

## Ruang lingkup dan batas

Audit ini memeriksa alur hisab utama, sebagian rumus Ad-Durrul Aniq, pemakaian Astronomy Engine, kriteria MABIMS, dan beberapa batas kalkulator lapangan. Ini **bukan sertifikasi seluruh perhitungan**: belum ada pencocokan seluruh isi tabel terhadap tiap halaman PDF, uji ephemeris independen lintas rentang tanggal, validasi kebijakan resmi, atau pengujian visual/perangkat lapangan. Tes lulus saja tidak membuktikan kesesuaian sumber.

Sumber primer kitab: `referensi/terjemah-ad-durrul-aniq.pdf`, terjemahan Kemenag, halaman cetak 27–29 dan 42–43 (PDF halaman 36–38 dan 51–52). Status yang lebih rinci tersedia di `referensi/README.md`. Mesin modern: Astronomy Engine **2.1.19**, dokumentasi dan kode paket terpasang. Parameter MABIMS 3° dan 6,4°: [Kemenag, Syawal 1443 H](https://sulteng.kemenag.go.id/berita/v8md/secara-hisab-hilal-awal-syawal-1443-h-dimungkinkan-berhasil-dirukyat). Subuh −20°: [Kemenag](https://kemenag.go.id/nasional/kriteria-waktu-subuh-20-derajat-benar-secara-fikih-dan-sains-qq3pfh). Jurnal Kemenag membahas praktik −18° Isya dan ihtiyat yang dapat berbeda: https://jurnalbimasislam.kemenag.go.id/jbi/article/download/166/114/519.

## Temuan prioritas

### Tinggi — periode yang tidak konsisten diterima di batas fungsi hisab

`src/lib/astro.js`, `calculateHisab`: kode memeriksa `period.day === 1` dan validitas `period.start`, tetapi tidak memeriksa apakah `start`, `month`, dan `year` merujuk ke tanggal Hijriah yang sama. Ijtimak modern dicari berdasarkan `start`, sedangkan ijtimak tabel kitab menggunakan `month/year`. Akibatnya dua hasil untuk bulan berbeda bisa dibandingkan seakan satu periode.

Reproduksi dengan Tasikmalaya: `start: '2026-12-10', day: 1, month: 8, year: 1448` diterima. Menurut konversi Umm al-Qura di lingkungan tes, tanggal tersebut **1 Rajab (bulan 7) 1448**; ijtimak modern 2026-12-09 00:52:31 UTC, sedangkan ijtimak kitab yang dikembalikan 2027-01-07 20:25:02 UTC — sekitar 29,81 hari berbeda. Dengan bulan 7, ijtimak tabel 2026-12-09 00:52:44 UTC. `tests/astronomy.test.mjs` sendiri memakai kombinasi bulan 8 tersebut, tetapi hanya memeriksa tipe/angka positif sehingga tidak menangkap ketidakkonsistenan.

Alur UI normal mengambil periode dari `periods()`, sehingga contoh ini membuktikan cacat validasi fungsi dan fixture, **bukan** bukti bahwa setiap hasil UI salah. Solusi perlu memvalidasi konsistensi menggunakan kalender yang benar-benar didukung atau membangun objek periode dari satu sumber otoritatif; jangan diam-diam menggeser bulan. Tambahkan regresi untuk data tidak cocok, pergantian tahun, dan kalender tidak tersedia.

### Tinggi — kalender Hijriah dapat diam-diam memakai kalender lain

`hijri()` menggunakan `Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn')` tetapi tidak memeriksa `resolvedOptions().calendar`. Pada implementasi Intl yang tidak mendukung kalender yang diminta, fallback dapat menghasilkan bagian kalender lain dan tetap dibaca sebagai Hijriah. Fungsi ini memengaruhi `periods()` dan pemilihan periode hisab. Belum direproduksi di browser Android aktual. Harus deteksi dukungan dan tampilkan kegagalan yang jelas atau fallback teruji dengan sumber yang sama, bukan melabeli kalender Gregorian sebagai Hijriah.

### Tinggi — keluaran kiblat terdefinisi secara palsu di titik singular

`qibla()` menggunakan rumus lintasan lingkaran besar bola dan langsung mengembalikan sudut `atan2`. Pada koordinat Ka'bah yang digunakan kode `(21.4225, 39.8262)`, hasilnya **0°**, padahal arah ke titik yang sama tidak terdefinisi. Di antipode `(-21.4225, -140.1738)` hasil contoh **90°**, padahal arah lintasan terpendek juga tidak unik. UI menerima koordinat global, sehingga perlu deteksi singularitas dan status tidak tersedia; uji batas dekat singularitas serta jelaskan model Bumi bola dan ketidakpastian kompas.

### Sedang — tinggi dan elongasi MABIMS memerlukan definisi lebih presisi

Ambang `>= 3` dan `>= 6.4` pada `meetsMabims()` sesuai angka yang disebut sumber Kemenag di atas. Namun hisab modern memakai tinggi pusat Bulan **toposentris dengan refraksi normal** (`position`/`Horizon`) dan elongasi **geosentris** (`AngleFromSun`). Model hibrida memakai `hc′` kitab yang juga memuat refraksi, dip, dan pengurangan semidiameter; kedua tinggi tidak memiliki definisi yang sama. Sumber populer di atas menyebut geosentris maupun toposentris, tetapi tidak cukup untuk menyimpulkan definisi teknis resmi yang dipilih untuk setiap komponen. Jadi label lulus adalah **uji angka lokal berdasarkan definisi aplikasi**, bukan pengesahan resmi. Harus cocokkan dokumen teknis berwenang sebelum mengubah rumus/klaim, tampilkan definisi parameter dan pertahankan perbedaan model.

### Sedang — `Elo′` kitab adalah rumus khusus, bukan elongasi toposentris modern murni

PDF halaman cetak 29/43 memang memberikan `acos(sin hc′ sin hm + cos hc′ cos hm cos z)` dan kode hibrida mengikutinya. Namun `hc′` mencakup koreksi kitab sedangkan `hm` dan `z` bersumber dari posisi geosentris; hasil ini tidak identik dengan sudut antara dua vektor toposentris modern. Label perlu menyebut **Elo′ menurut rumus kitab/hibrida** agar tidak tertukar dengan hasil ephemeris toposentris murni.

### Sedang — terbit/terbenam dan waktu salat bukan otomatis jadwal resmi

`SearchRiseSet` dipanggil tanpa `metersAboveGround`, yang menurut dokumentasi Astronomy Engine berarti 0 meter di atas permukaan setempat. Mesin memakai refraksi tipikal 34′ dan ukuran piringan, tetapi tidak otomatis menganggap elevasi di atas permukaan laut sebagai tinggi terhadap ufuk yang turun. Model ghurub kitab tersendiri justru menambahkan dip dari elevasi. Ini perbedaan asumsi ufuk, bukan bukti bahwa salah satu algoritme universal lebih benar: jelaskan model, sumber elevasi dan jenis horizon, serta uji kasus elevasi tinggi dan ufuk terhalang sebelum memilih perubahan.

Salat memakai Subuh −20°, Isya −18°, Asar bayangan satu kali dan tanpa ihtiyat, sudah dinyatakan di `KalkulatorLapangan.jsx`. Sudut saja tidak membuktikan jadwal identik Kemenag; perlu pembandingan contoh rujukan resmi yang sama lokasi, tanggal, pembulatan dan ihtiyat. Pada lintang tinggi waktu yang tidak terjadi dikembalikan kosong; diperlukan kebijakan yang jelas alih-alih mengarang jam.

### Sedang — tanggal/waktu awal kalkulator lapangan memakai zona perangkat

`todayLocal()` dan waktu awal di `KalkulatorLapangan.jsx` berasal dari jam lokal perangkat, sedangkan lokasi awal bisa berada pada zona berbeda. Jika dua zona sudah berbeda tanggal atau jam, input awal tidak merepresentasikan waktu lokal lokasi terpilih. Hitung default dari instant yang sama memakai offset lokasi, dengan tes batas tengah malam; jangan ubah tanggal yang sudah diedit pengguna tanpa pemberitahuan.

## Yang diperiksa terhadap sumber

- `adDurrulHilal.js`: struktur argumen S1–S2, M1–M9, B1–B4 dan r1–r4, penjumlahan bujur/lintang/jarak, serta rumus deklinasi diperiksa pada contoh PDF halaman 27. RA dihitung `atan2` dalam derajat, berbeda satuan dari `Equator().ra` Astronomy Engine yang dalam jam; keduanya tidak boleh dipertukarkan tanpa konversi.
- `astro.js`: HP, semidiameter, refraksi, paralaks, `hc′`, Y dan C cocok dengan bentuk rumus yang tercetak pada halaman 28–29/42–43 dalam cakupan yang diperiksa. Nilai masukan hisab otomatis tetap ephemeris modern dan sunset modern, bukan rantai tabel kitab penuh. Kasus tepat `hc−P = 0` tidak secara eksplisit diselesaikan oleh teks ‘negatif/positif’ dan perlu keputusan sumber sebelum mengklaim perilakunya.
- `nurulHilalAdDurrul`: rumus sudut fase dan tabel masukan manual sesuai bentuk halaman 29; contoh uji halaman 29/43 ada. Angka iluminasi otomatis masih `Illumination` Astronomy Engine, bukan hasil tabel kitab. Lembar manual menggunakan data waktu pengamatan, bukan anomali ijtimak.
- `ijtimaAdDurrul`: ada regresi contoh 1434 dan −52 H serta delapan koreksi, tetapi konversi ET≈TT, ΔT mesin, UT≈UTC, kalender Gregorian proleptik dan toleransi tes adalah asumsi aplikasi; ini bukan reproduksi identik semua konvensi kalender/waktu historis kitab.
- `prayers`: Subuh −20° selaras dengan parameter yang disebut Kemenag, sementara Isya −18° adalah salah satu praktik yang dibahas jurnal. Ini bukan verifikasi jadwal resmi secara menyeluruh.

## Verifikasi dan langkah berikutnya

Pada audit ini `npm run test:all`: **82 tes Node dan 73 tes UI lulus**; `git diff --check` lulus. Tes mencakup contoh kitab, tetapi tidak menggantikan pencocokan seluruh tabel atau pembandingan independen. Penilaian audit ini belum menerapkan perbaikan temuan di atas.

Urutan kerja: (1) amankan validasi periode dan kalender, (2) tangani singularitas kiblat dan default waktu lokasi, (3) bedakan definisi kriteria/model dalam UI dan ekspor, (4) buat fixture referensi independen tanggal/lokasi beragam dan jejak tabel per halaman, (5) verifikasi visual smartphone, kompas nyata dan kompatibilitas Intl. Jangan sebut hisab otomatis sebagai implementasi Ad-Durrul Aniq lengkap atau hasil penetapan resmi.

## Tindak lanjut pada branch kerja

- Validasi hisab kini menolak tanggal yang tidak cocok dengan hari pertama, bulan dan tahun Umm al-Qura; fixture 10 Desember 2026 diperbaiki menjadi Rajab. Ada uji pergantian tahun dan periode tidak konsisten.
- Resolusi kalender diperiksa sebelum digunakan. Jika Umm al-Qura tidak didukung, hisab tidak dijalankan, kalender dan dashboard menampilkan ketidaktersediaan, dan agenda tetap dapat dipakai tanpa mengarang nama bulan Hijriah. Tes mensimulasikan fallback Intl; pengujian pada browser Android fisik masih diperlukan.
- Arah kiblat singular tidak ditampilkan; jarak dan pendekatan Bumi bola dijelaskan. Ada uji titik Ka'bah, antipoda, dan titik di sekitarnya.
- Waktu awal kalkulator lapangan menggunakan offset lokasi awal dan ada peringatan untuk memeriksa ulang input saat lokasi/zona diubah. Data yang sudah dimasukkan tidak diubah diam-diam.
- UI dan laporan menjelaskan bahwa uji ambang memakai definisi tinggi berbeda dan elongasi geosentris; Elo′ kitab diberi label rumus hibrida. Asumsi ufuk, refraksi dan ketiadaan ihtiyat dijelaskan; tidak ada klaim jadwal resmi.
- Perbaikan ini **tidak** menyelesaikan transkripsi penuh ephemeris/gerhana kitab, membuktikan seluruh tabel atau memverifikasi satu definisi teknis MABIMS resmi yang belum ditemukan. Penetapan standar sumber dan validasi independen tambahan tetap diperlukan; jangan mengisi kekosongan dengan data buatan.

## Tindak lanjut berikutnya: tabel dan horizon kitab

Lembar horizon tabel kitab telah ditambahkan dan diuji pada empat contoh kitab; lihat `referensi/README.md`. Lima dataset tabel yang sudah ada cocok dengan pembacaan ulang PDF melalui skrip `scripts/verify-ad-durrul-tables.py`; ini bukan verifikasi independen atas algoritme ekstraksi. Hasil utama masih hibrida dan lembar memerlukan verifikasi waktu serta lokasi oleh pengguna. Gerhana kitab, verifikasi independen manusia menyeluruh, dan uji perangkat fisik masih belum selesai.

## Tindak lanjut berikutnya: gerhana Matahari kitab

Langkah waktu puncak global dengan elemen manual telah ditambahkan, beserta enam uji contoh kitab dan penanganan pergantian hari. Cakupannya serta hal-hal yang belum tersedia dijelaskan pada `referensi/README.md`; perhitungan ini tidak menentukan adanya gerhana maupun keterlihatan setempat. Tahap kontak dan keseluruhan rantai gerhana masih belum selesai.

## Tindak lanjut: elemen gerhana Matahari

Tabel hlm. 260–314 tersedia sebagai 1.375 baris yang dapat dipilih di lembar puncak; ΔT tetap masukan pengguna. TD = 24 dipertahankan dan pergantian hari UT dihitung. Ekstraksi cocok dengan JSON, namun belum ditelaah independen untuk seluruh sel. Sebanyak 50 baris historis awal hlm. 258–259 kini ditranskripsikan; kalender tanggal cetak belum terverifikasi, sehingga UI tidak menghitung tanggal UT historis otomatis. ΔT historis juga dapat sangat tidak pasti. Tidak ada data tabel antara 640 dan 1981. Jenis gerhana Matahari yang dihitung, kontak, koordinat dan keterlihatan lokal masih belum dikerjakan; gerhana Bulan kini memiliki lembar manual puncak dan magnitudo saja.

## Tindak lanjut: puncak gerhana Bulan

Lembar manual puncak/magnitudo menggunakan hlm. 203 dan dicocokkan dengan tiga contoh pada hlm. 208, 214 dan 218. Tanggal UT dihitung hanya jika baris tabel modern dipilih tanpa mengedit elemennya; batas tepat nol yang tidak dijelaskan sumber dibiarkan tanpa klasifikasi. Ini bukan verifikasi independen dan bukan hasil kontak ataupun keterlihatan setempat. Contoh sebagian hlm. 214 mencetak tanggal elemen 7 Agustus 2017 sementara judul menyebut 8 Agustus (tanggal waktu lokal).

## Tindak lanjut: tabel gerhana Bulan

Tabel hlm. 316–350 diekstraksi menjadi 873 baris; sumber mencakup 621–632 dan 2009–2368, tanpa tahun di antaranya. Input ΔT tetap wajib. Dua baris historis 624 memiliki |T| di atas lima jam, jauh dari baris lain; nilainya dipertahankan tetapi tidak bisa dipilih otomatis sampai ditelaah. Kalender tanggal historis belum dipastikan. Pemeriksaan re-ekstraksi dan kesesuaian tiga contoh bukan telaah independen semua data.
