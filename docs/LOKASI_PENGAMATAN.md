# Lokasi pengamatan: sumber dan batas data

Lokasi berikut ditambahkan sebagai titik yang pernah dilaporkan untuk pengamatan, **bukan daftar lokasi aktif atau jadwal resmi**. Pengamat perlu memverifikasi titik, akses, ketinggian instrumen, horizon dan agenda terkini. Bujur timur dan lintang utara positif; lintang selatan negatif. Elevasi adalah nilai sumber, tidak selalu sama dengan tinggi alat pada saat ini; offset adalah zona waktu tetap Indonesia.

| ID | Lokasi/wilayah | Koordinat dan elevasi yang dilaporkan | Sumber |
|---|---|---|---|
| `bmkg-bali` | Rooftop BBMKG Wilayah III, Badung, Bali | 8°44′19″ LS, 115°10′43″ BT; ±54 m; UTC+8 | [Laporan pengamatan BMKG, 7 Oktober 2021](https://bbmkg3.bmkg.go.id/bbmkg3_pdf_files/08102021125136.pdf) |
| `pekalongan-ppnp` | Sea World Mini, PPNP, Kota Pekalongan, Jawa Tengah | 6°51′32,86″ LS, 109°41′32,47″ BT; 6 m; UTC+7 | [Kemenag Kota Pekalongan, 2023](https://kotapekalongan.kemenag.go.id/penerangan-agama-islam-zakat-dan-wakaf/kakankemenag-awal-1-ramadhan-ikuti-keputusan-resmi-pemerintah-melalui-sidang-itsbat-yang-dilakukan-menteri-agama/) |
| `bandung-albiruni` | Observatorium Albiruni Unisba, Kota Bandung, Jawa Barat | 6°54′12″ LS, 107°36′32″ BT; 750 m; UTC+7. **Sumber berbeda: lihat catatan di bawah** | [Pikiran Rakyat, laporan 17 Februari 2026](https://www.pikiran-rakyat.com/news/amp/pr-0110015284/fakultas-syariah-unisba-selenggarakan-pemantauan-hilal-ramadan-di-observatorium-albiruni-unisba) |
| `pob-cibeas` | POB Cibeas, Simpenan, Kabupaten Sukabumi | 7°4′26,20″ LS, 106°31′52,70″ BT; 137 m; UTC+7 | [Qubaca, data hisab 2024](https://www.qubaca.id/keislaman/1103720361/ini-penjelasan-awal-bulan-rajab-jatuh-di-hari-sabtu-13-januari-2024); [Kemenag Jabar, lokasi dan koordinat 2026](https://jabar.kemenag.go.id/daerah/hilal-tidak-terlihat-di-pob-cibeas-pemerintah-tetapkan-idulfitri-1447-h-jatuh-pada-21-maret-2026-3ogBKc) |
| `cirebon-baro-gebang` | Pantai Baro, Gebang Mekar, Kabupaten Cirebon | 6°48′22,58″ LS, 108°43′50,96″ BT; 2 m; UTC+7 | [Samsudin, penelitian UIN Siber Syekh Nurjati, 2023](https://repository.syekhnurjati.ac.id/11725/) — data dilaporkan berasal dari Tim BHR Kabupaten Cirebon |
| `bosscha-itb` | Observatorium Bosscha, Lembang, Kabupaten Bandung Barat | 6°49′ LS, 107°36′ BT; 1.310 m; UTC+7. **Koordinat sumber hanya sampai menit busur** | [Institut Teknologi Bandung, 2006](https://www.itb.ac.id/berita/bosscha-yang-menua/1184) |

Konversi DMS ke derajat desimal dilakukan sebagai `tanda × (derajat + menit/60 + detik/3600)` tanpa pembulatan tambahan di data. Kode lama tetap memakai ID dan angka yang sama demi kompatibilitas, tetapi sumber koordinat/elevasi sembilan lokasi awal belum diverifikasi dalam audit ini. Jangan menyimpulkan bahwa seluruh kabupaten/kota telah tercakup. Daftar [125 lokasi Kemenag untuk Ramadan 1446 H](https://kemenag.go.id/nasional/pemantauan-hilal-awal-ramadan-1446-h-digelar-di-125-titik-SNcqC?audio=1) menyediakan nama titik tetapi tidak memberi koordinat dan elevasi untuk masing-masing; nama saja tidak cukup untuk mengisi data perhitungan. Tambahan lain menunggu data yang bisa ditelusuri, terutama bila koordinat dan elevasi saling bertentangan atau tak tersedia.


## Perbedaan sumber Albiruni

Data pilihan `bandung-albiruni` mengikuti laporan Februari 2026 di atas, tetapi [laporan Mei 2026](https://media-kampus.com/fakultas-syariah-unisba-gelar-rukyat-hilal-awal-zulhijah-1447-h-di-observatorium-albiruni/) menyebut gedung yang sama dengan koordinat 6°55′2,87″ LS, 107°37′8,84″ BT dan elevasi 696 m. Perbedaan belum diselesaikan dengan pengelola; aplikasi menampilkan peringatan dan kedua sumber, bukan menyatakan salah satu telah tervalidasi. Pemilihan lokasi tidak membuktikan ketepatan lokasi teleskop.

Kemenag Jabar mencatat Cibeas dengan bujur 106°31′52″, sementara laporan 2024 memakai 106°31′52,70″; angka elevasi diambil hanya dari laporan 2024, bukan dari Kemenag. Bosscha ditambahkan secara terpisah dari lokasi lama `lembang`; angka sumber ITB bersifat pendekatan dan tidak boleh dianggap koordinat instrumen yang presisi.

## Titik lain di Jawa Barat yang belum dimasukkan sebagai pilihan hitung

Nama berikut pernah tercantum dalam rencana atau laporan rukyat; **bukan bukti lokasi aktif saat ini**. Belum ditemukan koordinat titik instrumen dan elevasi bersama dalam sumber yang cukup untuk dimasukkan ke katalog hitung, sehingga sengaja tidak diisi dengan koordinat pusat kota atau angka perkiraan.

- **Kuningan — Gunung Tenjo:** [Kemenag, rencana Ramadan 2014](https://kemenag.go.id/en/nasional/lokasi-rukyatul-hilal-awal-ramadlan-1435h2014m-kkgq16). Sumber tidak memberikan koordinat maupun elevasi. Nama ini tidak boleh otomatis disamakan dengan Tenjo Laut atau lokasi lain yang bernama mirip.
- **Kota Banjar — Gunung Babakan:** [Kemenag, rencana Ramadan 2014](https://kemenag.go.id/en/nasional/lokasi-rukyatul-hilal-awal-ramadlan-1435h2014m-kkgq16). **POB Lapas Banjar** juga [dilaporkan digunakan pada Februari 2026](https://jabar.times.co.id/news/peristiwa/5shSxpf1B/rukyatul-hilal-kota-banjar-tentukan-1-ramadan-jatuh-pada-kamis-19-februari-2026); jangan dianggap sama dengan titik Gunung Babakan tanpa verifikasi.
- **Kabupaten Pangandaran — Pantai Keusik Luhur, Blok Pasirlasih, Desa Kertamukti, Kecamatan Cimerak:** [laporan pemantauan Maret 2026](https://fokusjabar.id/2026/03/19/tidak-memenuhi-kriteria-posisi-rukyatul-hilal-di-pangandaran-18-derajat/). Laporan tersebut tidak memberikan koordinat dan elevasi instrumen.
- **Kabupaten Tasikmalaya, Subang dan Garut:** Pantai Cipatujah, Pantai Pondok Bali, dan Tower Observatory Hilal Manalusu Cikelet tercantum dalam [daftar rencana Kemenag untuk Ramadan 2024 yang dipublikasikan IAIN Sultan Amai](https://iaingorontalo.ac.id/kemenag-gelar-pemantauan-hilal-awal-ramadan-1445-h-di-134-titik/); dokumen itu tidak mencantumkan koordinat/elevasi.

Bagi pengguna yang mengetahui lokasi instrumen, halaman Hisab menyediakan lokasi khusus dengan input GPS atau manual termasuk elevasi dan zona waktu. Verifikasi izin dan akses; GPS perangkat biasanya tidak menjamin elevasi instrumen yang akurat. Perluasan katalog daerah lainnya masih memerlukan pemeriksaan data sumber dan tidak berarti setiap kabupaten sudah tercakup.
