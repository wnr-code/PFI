# Audit lanjutan rumus dan alur astronomi

## Ruang lingkup dan batas

Pemeriksaan ini menelaah ulang sebagian perhitungan gerhana kitab, konversi koefisien lokasi, logika horizon gerhana modern, dan agenda pada lintang tinggi. Rujukan utama adalah `referensi/terjemah-ad-durrul-aniq.pdf`: halaman cetak 28–29, 84–94, 144–154, 156–162, 172–177, 180–186, dan 203–205; juga dokumentasi Astronomy Engine yang dipasang. Rincian cakupan dan asumsi per modul ada pada `referensi/README.md`.

**Ini bukan sertifikasi semua rumus PFI**, telaah independen oleh ahli, validasi semua sel tabel, pembandingan data pengamatan, atau jaminan akurasi pada seluruh lokasi dan masa. Pengujian contoh cetak dan satu pustaka modern adalah pemeriksaan terbatas, bukan pembuktian umum. Audit ini tidak mengubah hasil utama hisab menjadi tabel kitab penuh.

## Temuan dan tindakan

### Diperbaiki — status LIVE Matahari menggunakan ambang yang tidak konsisten

`position()` memakai `Horizon(..., 'normal')`, yang memberikan tinggi pusat Matahari dengan refraksi; status LIVE sebelumnya membandingkannya dengan −0,833°, angka yang umumnya berkaitan dengan pusat geometris dan kondisi terbit/terbenam standar. Sementara pemeriksaan pada awal/puncak/akhir memakai tinggi tampak pusat > 0°. Contoh `2024-04-08T16:53:22.321Z`, lintang −30°, bujur −160°: tinggi pusat tampak sekitar −0,6165° tetapi sebelumnya berstatus LIVE. Kini keduanya memakai **pusat tampak > 0°** sebagai indikator konservatif, dan UI menyebut pusat benda. Ini bukan model lengkap tepi piringan, medan, cuaca, atau jaminan keterlihatan. Tes regresi memeriksa contoh tersebut.

### Diperbaiki — agenda gagal saat Matahari tidak terbenam

Pada lintang 78,2° dan bujur 15,6° pada Juni 2026, `SearchRiseSet` mengembalikan null dalam batas pencarian dua hari. Akses `.date` pada hasil null menyebabkan agenda dan agenda bulanan gagal. Kini ijtimak/fase tetap ditampilkan dan usulan rukyat tidak dibuat apabila terbenam tidak ditemukan dalam batas tersebut; tidak ada waktu karangan. Ini bukan kebijakan waktu lintang tinggi atau penentuan awal bulan. Tes mencakup agenda dan agenda bulanan.

### Diperbaiki — tanda P′1 dan urutan kontak lokal

Kitab hlm. 144 mensyaratkan tanda negatif untuk lintang selatan dan P′1; pada khatulistiwa P′1 nol. Masukan manual dengan tanda bertentangan kini ditolak; nilai P1 baris 0° yang tidak nol juga ditolak. Pemeriksaan ini **tidak memvalidasi** besaran P′1/P′2 lainnya, elevasi atau asal tabel. Kontak sentral lokal hanya dikeluarkan bila berada di dalam kontak awal/akhir sebagian yang berhasil dihitung; geometri batas dan iterasi yang tidak stabil tetap tidak diklaim. Contoh Palembang, Sampang dan Batam tetap cocok dengan toleransi tes yang tercantum pada `referensi/README.md`.

## Batas dan temuan terbuka

1. Tabel lengkap Ardlu Iqlim Rukyah belum ditemukan dalam PDF yang diperiksa; pembantu memakai dua baris yang dimasukkan pengguna. Tidak cukup bukti untuk mengisi data yang hilang atau memastikan semua koefisien manual sesuai lokasi/elevasi.
2. Klasifikasi otomatis gerhana Matahari global hlm. 84–85 masih ambigu karena pemakaian `m`, tumpang tindih kategori, dan batas sama dengan yang tidak dirinci. Kandidat kontak global memerlukan asumsi pengguna dan bukan pembuktian jenis atau keterlihatan.
3. Ketika `hc−P = 0`, uraian kitab hanya menyatakan positif/negatif; lembar horizon tabel dan hisab hibrida kini sama-sama menolak nilai tepat nol atau sangat dekat (toleransi 10⁻¹⁰° sebagai pengaman aplikasi). Penolakan ini bukan aturan tambahan dari kitab.
4. Tanggal tercetak historis gerhana belum terverifikasi konvensi kalendernya; ΔT dapat sangat tidak pasti. Hasil historis hanya memakai offset hari relatif, bukan konversi otomatis Gregorian/Julian.
5. Pemeriksaan `visible` gerhana modern hanya mengambil sampel tinggi pusat pada awal, puncak, dan akhir. Ketiganya di bawah horizon tidak membuktikan seluruh interval di bawah horizon; UI kini menyebut keterbatasan ini. Ketinggian refraksi standar dan ufuk ideal bukan pengamatan sebenarnya.
6. Rujukan teknis resmi tentang definisi tinggi dan elongasi MABIMS yang seragam belum dipastikan. Hasil uji ambang lokal bukan penetapan resmi. Model modern dan hibrida menggunakan definisi tinggi yang berbeda.
7. Perbandingan gerhana lokal dengan Astronomy Engine pada tiga contoh modern memakai UT≈UTC, koefisien dari contoh cetak, dan toleransi dua menit. Ini lintas model, bukan validasi pengamatan independen; magnitudo diameter tidak dibandingkan dengan persentase luas tertutup.
8. Implementasi hisab kitab utama tetap hibrida, dan hasil gerhana serta rangkaian terpisah memerlukan telaah sumber dan verifikasi manusia. Tidak ada pembenaran untuk menyatakan semua rumus pasti benar hanya karena tes lulus.

### Diperbaiki — waktu salat pada batas hari dan malam kutub

Dokumentasi Astronomy Engine untuk `SearchAltitude` menyebut tinggi geometris tanpa refraksi, sedangkan `SearchRiseSet` memperhitungkan radius dan refraksi standar; keduanya dipakai sesuai tujuan masing-masing. Namun pada 15 Desember 2026 di 78,2° LU, 15,6° BT, transit Matahari masih di bawah ufuk dan rumus tangen sudut zenit sebelumnya menghasilkan Asar palsu; Zuhur dan Asar kini dikosongkan bila pusat geometris saat transit tidak di atas ufuk. Subuh/Isya dalam keadaan ekstrem tidak berarti metode ibadah lintang tinggi sudah ditentukan.

Asar sebelumnya dapat jatuh pada tanggal lokal berikutnya karena pencarian dimulai dari transit berikutnya dan berlangsung satu hari. Kini hasil dibatasi pada hari lokal yang dipilih, dengan memeriksa transit berdekatan sehingga Asar setelah tengah malam dapat berasal dari transit sebelumnya, dan pencarian tidak boleh melewati transit berikutnya. Contoh lintang 0°, bujur −180°, offset UTC+0 pada 15 Desember 2026 menguji kasus zona yang jauh dari bujur. Validasi tanggal kalkulator juga memeriksa hasil normalisasi `Date`; tampilan waktunya memakai offset tetap yang sama dengan perhitungan. Penghitungan tetap perkiraan astronomis, tanpa ihtiyat atau metode fikih khusus lintang tinggi. Tanggal fungsi `sunsetTime` memakai pencarian 1 hari dari tengah malam setempat; dokumentasi `SearchRiseSet` menyatakan batas ini untuk jendela satu hari, dan hasil tidak ada tetap `null`.


### Diperbaiki — jenis lokal dan kasus kutub geografis

Rumus jenis gerhana lokal pada hlm. cetak 151 telah diterapkan pada hasil puncak: G negatif berarti tidak terjadi; G positif dengan m lebih besar dari |S′| berarti sebagian; m lebih kecil dari |S′| berarti total jika S′ negatif atau cincin jika S′ positif. Persamaan batas tidak disimpulkan; toleransi 10⁻¹² adalah pengaman aplikasi, bukan angka kitab. Kontak diselaraskan dengan klasifikasi ini. Contoh cetak Palembang, Sampang dan Batam beserta kondisi batas diuji, tetapi belum divalidasi ahli atau observasi independen. Jenis lokal bukan jenis global dan tidak menjamin keterlihatan.

Pada kutub geografis tepat (±90°), meridian lokal tidak menentukan transit dan metode bayangan harian tidak aman untuk menyimpulkan Zuhur/Asar. Contoh −90°, 20 Maret 2026 sebelumnya menghasilkan Asar hanya beberapa detik setelah transit; keduanya sekarang dikosongkan tepat di kutub. Ini bukan implementasi kebijakan ibadah di lintang tinggi dan tidak menjamin kestabilan setiap lokasi yang dekat kutub.


### Diperbaiki — nilai kosong lokasi dan GPS

Input angka yang dikosongkan pada kalkulator sebelumnya berubah menjadi nol melalui `Number('')`, sehingga lokasi atau elevasi bisa salah tanpa peringatan. Sekarang nilai kosong ditolak, sedangkan angka nol yang benar tetap diterima. Jika GPS tidak memberikan elevasi, kalkulator dan hisab meminta elevasi alih-alih memakai kembali angka lokasi lama atau nol sebagai elevasi GPS. Penggunaan GPS tidak memvalidasi tinggi di atas tanah, zona waktu, posisi gedung, atau kondisi ufuk. Tes UI memeriksa kasus kosong dan elevasi GPS yang tidak tersedia.


### Diperbaiki — penyaringan arah kompas melintasi utara

Perata sensor kompas semula menggunakan rata-rata linear `0,82 × arah lama + 0,18 × arah baru`. Arah adalah besaran melingkar: ketika sensor berubah dari 359° ke 1°, rumus lama keliru bergerak ke 294,56°, padahal perubahan terpendek hanya +2°. Kini selisih dinormalisasi ke [−180°, 180°), diratakan, lalu hasil dinormalisasi ke [0°, 360°). Tes mencakup kedua arah melintasi 0° dan kasus biasa. Pada beda tepat 180° arah putaran dipilih secara konvensional; ini tidak mengatasi gangguan sensor, deklinasi magnetik, maupun membuktikan akurasi kompas.

### Diperbaiki — singularitas azimut dan asensio rekta pada lembar hilal kitab

Di zenit atau nadir, komponen mendatar vektor benda langit keduanya nol: azimut tidak terdefinisi. Implementasi sebelumnya memakai `atan2` secara langsung dan dapat memberikan angka arbitrer, yang kemudian masuk ke beda azimut, elongasi dan jarak sudut. Sekarang azimut dihitung dari komponen utara–timur dan lembar menolak kondisi dengan norma komponen kurang dari 10⁻¹². Contoh cetak tetap diuji; pengujian juga mencakup zenit, nadir, dan arah timur/barat. Ini batas pengaman numerik aplikasi, bukan angka dari kitab.

Demikian pula, asensio rekta tidak terdefinisi pada kutub langit. Masukan manual artifisial yang diizinkan sebelumnya, misalnya kemiringan 90° dan bujur ekliptika Matahari 90°, menghasilkan asensio rekta arbitrer 45° akibat sisa pembulatan. Transformasi ekliptika ke ekuator kini menggunakan komponen vektor, membatasi pembulatan input `asin` ke domain [−1,1], dan menolak komponen ekuator mendekati nol (<10⁻¹²). Ini tidak membuktikan akurasi seluruh tabel atau bahwa kemiringan 90° realistis; tes tetap memeriksa contoh kitab dan kasus normal di dekat kutub.

### Ditemukan — beda konvensi sudut waktu pada tinggi/azimut jalur sentral

Pada hlm. cetak 91–92 (PDF 100–101), kitab menghitung `λ = θ − W + 0,004178 ΔT` dan kemudian tinggi/azimut jalur memakai `t = W + λ`. Secara aljabar t tersebut berbeda dari θ sebesar `0,004178 ΔT`. Hlm. 86 menghitung tinggi/azimut puncak global memakai θ; prosedur lokal hlm. 148 memakai koreksi ΔT pada sudut waktu. Karena sumber prosedur jalur memang menuliskan `W + λ` dan contoh cetaknya cocok dengan itu, angka kitab tidak diam-diam diganti. Lembar sekarang menampilkan **keduanya**: hasil kitab dan alternatif geometris menggunakan θ, dengan keterangan bahwa alternatif bukan rumus eksplisit bagian jalur dan keduanya bukan bukti keterlihatan.

Sebagai diagnosis lintas model, pada titik 9 Maret 2016 pukul 00:20 UT dan ΔT 69,6 detik, tinggi rumus kitab sekitar 14,54287°, alternatif θ 14,25308°, dan Astronomy Engine tanpa refraksi sekitar 14,25288° (UT didekati UTC, elevasi nol). Tiga contoh modern diuji dengan toleransi 0,02° untuk alternatif dan angka cetak tetap diuji tersendiri. Ini bukan pengamatan independen, tidak membuktikan seluruh ketelitian lintasan, dan bukan jaminan keselamatan pengamatan Matahari.

### Diperbaiki — koefisien lokasi gerhana tidak boleh dipakai ulang setelah lintang berubah

P′1/P′2 bergantung pada lintang dan koreksi elevasi menurut hlm. 144–145. Sebelumnya perubahan lintang hanya mengosongkan koefisien hasil interpolasi, sedangkan angka yang diisi manual tetap ada dan dapat dihitung seolah berlaku untuk lintang baru. Sekarang perubahan lintang mengosongkan **kedua** koefisien, termasuk yang dimasukkan manual. Jika satu dari sepasang hasil interpolasi diedit manual, pasangan lain juga dikosongkan agar tidak tersembunyi berasal dari interpolasi lama. Tes UI memastikan hitungan tidak berlanjut sebelum keduanya diisi kembali. Ini tetap tidak memvalidasi nilai tabel manual atau elevasi.

Rumus turunan kecepatan bayangan `a` dan `b` pada puncak lokal juga diperiksa dengan beda hingga langsung terhadap rumus posisi `u` dan `v`, pada seluruh tahap iterasi dari tiga contoh cetak. Toleransi 10⁻⁷ satuan tabel/jam mencakup pembulatan faktor kitab 0,01745329 dibanding π/180 eksak. Pemeriksaan ini memeriksa konsistensi matematis lokal, bukan keakuratan semua elemen atau pengamatan.

### Diperbaiki — konsistensi fase gerhana Bulan dan arti obscuration

Pada model geometri piringan, radius fase total L3 harus sesuai dengan L2 − 2 Sc: L2 mencakup jari-jari Bulan, sedangkan kontak total memakai batas umbra dikurangi jari-jari Bulan. Sebelumnya L30/L31 manual yang salah atau dari baris lain bisa menghasilkan klasifikasi dan durasi fase total yang saling bertentangan meskipun 0 ≤ L3 ≤ L2. Lembar kontak kini menolak selisih melebihi `0,0021 × (1 + |T|)` satuan tabel, untuk memungkinkan pembulatan tiga desimal tiap elemen dan laju. Ini pengaman aplikasi, bukan toleransi kitab, dan bukan validasi menyeluruh baris data. Seluruh 873 baris yang ditranskripsi memenuhi hubungan ini; dua baris historis yang sudah dinonaktifkan tetap tidak diaktifkan. Contoh cetak dan tes UI masukan keliru diuji kembali.

Di simulasi modern, `obscuration` sebelumnya diberi label “magnitudo penutupan”. Menurut dokumentasi Astronomy Engine, pada gerhana Bulan angka itu adalah **bagian luas piringan Bulan di dalam umbra pada puncak**, bukan magnitudo diameter atau persentase penumbra. Label kini menyebutkan luas dan konteks puncak global; untuk Matahari label menyebut luas piringan pada puncak lokal. Kontak Bulan modern memakai durasi semi-fase rata-rata pustaka yang dipasang secara simetris, bukan kontak tepat hasil pencarian masing-masing tepi; keterangan ini sekarang tampil.

Pembandingan diagnostik tiga contoh Bulan (UT≈UTC) menemukan puncak kitab dan Astronomy Engine berbeda kurang dari 12 detik, tetapi durasi total 4 April 2015 sangat sensitif: kitab sekitar 4 menit 47,5 detik dan pustaka sekitar 12 menit 49,2 detik. NASA menyebut sekitar [4 menit 43 detik](https://science.nasa.gov/science-research/planetary-science/30mar_lunareclipse/). Definisi dan ukuran batas bayangan berbeda dapat memengaruhi hasil, khususnya dekat batas ([NASA tentang model bayangan](https://eclipse.gsfc.nasa.gov/OH/OHres/LEshadow.html)); belum ditetapkan bahwa satu faktor itu saja menjelaskan seluruh selisih. Ini perbandingan model dan sumber, bukan validasi observasi atau alasan mengubah tabel kitab.

### Diperbaiki — fase simulasi gerhana ditentukan dari interval kontak

Sebelumnya status fase hanya dibagi menjadi `beginning` sebelum puncak, `peak` sekitar puncak, dan `ending` setelah puncak. Itu bukan fase astronomis: misalnya di Dallas pada 8 April 2024 pukul 18:42 UTC sedang berada dalam interval totalitas, tetapi ditandai `beginning` karena belum melewati puncak. Kini fase model dihitung dari interval kontak: penumbra/sebagian/total untuk Bulan dan sebagian/total/cincin untuk Matahari. Tepat pada waktu kontak yang diberikan pustaka, status disebut batas kontak; sebelum dan sesudah interval tidak diberi fase. Fase geometri disimpan terpisah dari status pusat benda di bawah ufuk. Untuk Bulan batas fase tetap perkiraan simetris dari durasi rata-rata pustaka, bukan pengamatan atau jaminan visibilitas. Persentase animasi kini diberi label **durasi**, bukan luas tertutup.

Tes memeriksa seluruh batas interval, fase sebelum dan sesudah totalitas, gerhana cincin, kasus di bawah ufuk, kasus Dallas, dan tampilan ponsel secara DOM; tidak ada klaim uji visual perangkat atau kondisi atmosfer aktual.

### Diperbaiki — tanggal pengamatan tidak boleh tersamarkan oleh acuan bulan

Hisab otomatis memakai kalender Umm al-Qura untuk memilih bulan, lalu menghitung **sunset pertama setelah ijtimak modern**, bukan selalu sunset pada hari sebelum tanggal 1 kalender tersebut. Contoh Tasikmalaya Ramadan 1447: acuan Umm al-Qura 18 Februari 2026, ijtimak lokal 17 Februari setelah sunset, dan sunset pertama sesudahnya terjadi 18 Februari. Sebelumnya layar hanya memperlihatkan jam, sehingga hasil 18 Februari mudah disalahartikan sebagai hasil sunset 17 Februari. Kini tanggal lokal masing-masing ijtimak dan sunset ditampilkan, bersama tanggal acuan, aturan pemilihan, serta peringatan jika berbeda dari hari sebelum acuan. Laporan juga memuat konteks yang sama dan tidak menyatakan acuan tersebut sebagai keputusan Indonesia.

Ini memperjelas dan mengamankan interpretasi hasil **tanpa mengubah algoritma pemilihan sunset**. Aplikasi belum menyediakan pilihan langsung untuk menghitung sunset sebelum ijtimak sebagai kasus terpisah; interpretasi dan pemilihan tanggal rukyat sesuai otoritas/metode setempat masih harus dilakukan pengguna. Hasil ambang bukan keputusan awal bulan. Tes mencakup contoh perbedaan tersebut, kasus yang cocok hari sebelumnya, DOM, dan data laporan.

### Diperbaiki — pembulatan detik pada keluaran sudut dan muktsul

Laporan muktsul sebelumnya membulatkan detik secara terpisah sehingga misalnya 3 menit 59,7 detik dapat tertulis `3:60`. Sekarang detik total dibulatkan terlebih dahulu sehingga menjadi `4:00`. Pemformatan DMS pada layar hisab, kalkulator lapangan, dan laporan juga memakai pembulatan total 1/100 detik sebelum pemisahan derajat–menit–detik; batas seperti 12°59′59,999″ menjadi 13°00′00,00″, bukan detik 60. Perubahan hanya pada tampilan, bukan nilai astronomis. Catatan laporan tidak lagi menganggap seluruh koordinat katalog/pengguna pasti berdatum WGS84.

### Dilanjutkan — pilihan sunset sebelum tanggal acuan

Untuk keterbatasan pemilihan waktu di atas, formulir hisab kini menawarkan dua pilihan eksplisit: **sunset pertama setelah ijtimak modern** (default lama) atau **sunset pada hari sebelum tanggal 1 acuan Umm al-Qura**. Pilihan kedua memakai tanggal lokal sehari sebelum acuan, bukan pencarian sunset sesudah konjungsi. Tanggal acuan tetap bukan penetapan resmi Indonesia dan pilihan ini bukan pengganti otoritas penetapan atau kalender lokal.

Selisih `sunset − ijtimak` sekarang bertanda; bila nol atau negatif berdasarkan ijtimak modern, aplikasi menyatakan ijtimak belum terjadi/tepat terjadi, tidak mengevaluasi ambang hilal baru (nilai `meets` adalah `null`, bukan `false`) dan tidak mengeluarkan muktsul maupun perkiraan Bulan terbenam sebagai hilal baru. Posisi dan rumus geometri lain tetap dapat diperiksa dan bukan klaim hilal terlihat. Ijtimak kitab tetap dipaparkan terpisah dan tidak menentukan cabang ini. Bila sunset tidak ada, aplikasi tidak mengarang waktu; API mengembalikan 422. Pilihan mode disertakan dalam permintaan, dihitung ulang di Worker, disimpan dalam hasil, dan dituliskan di laporan. Permintaan lama tanpa mode tetap memakai default lama.

Regresi mencakup 17 Februari 2026 di Tasikmalaya (sunset sebelum ijtimak dan selisih negatif), sunset setelah ijtimak, validasi mode, sunset kutub, kesesuaian respons Worker, serta penyimpanan SQL lokal dengan penyedia identitas tiruan. Ini bukan pengujian end-to-end layanan produksi. Simulasi Astronomi yang bebas tanggal juga kini menjelaskan bahwa membandingkan tinggi dan elongasi saja bukan pendeteksi hilal baru dan tidak memeriksa kedekatan ijtimak.

### Diperbaiki — pembulatan koreksi bujur tabel gerak

Koreksi bujur dikonversi menjadi detik waktu dan dibulatkan untuk mengambil tabel detik. `Math.round` JavaScript membulatkan nilai negatif tepat setengah ke arah positif, sehingga kasus bujur timur dan barat yang sama jauhnya dapat memperoleh koreksi dengan besar berbeda. Sekarang kedua arah dibulatkan simetris menjauhi nol pada tepat setengah detik, dengan toleransi representasi 10⁻¹⁰ detik. Aturan pembulatan dan toleransi ini merupakan konvensi aplikasi, bukan aturan tambahan kitab. Tes meliputi ±0,5, ±1,5, ±10,5 dan ±100,5 detik serta mempertahankan contoh cetak.

### Dilanjutkan — tanggal sunset yang dipilih pengguna

Selain dua mode sebelumnya, hisab kini menerima **tanggal sunset lokal yang dipilih pengguna**, agar tidak harus mengasumsikan bahwa tanggal rukyat setempat mengikuti acuan Umm al-Qura. Tanggal harus valid dan berada maksimal lima hari dari tanggal acuan; batas ini adalah pengaman aplikasi untuk menjaga keterkaitan dengan bulan dan ijtimak yang dipilih, bukan ketentuan kitab atau aturan penetapan resmi. Sunset yang tidak ada tidak direka. Jika sebelum atau tepat pada ijtimak modern, ambang hilal baru dan muktsul tetap tidak dievaluasi. Mode serta tanggal melewati validasi ulang Worker, tersimpan dan dicantumkan dalam laporan; data klien tidak dipercaya sebagai hasil server. Pengujian SQL lokal memakai penyedia identitas tiruan, bukan layanan produksi.

Verifikasi ulang seluruh dataset dengan `scripts/verify-ad-durrul-tables.py` kembali cocok dengan ekstraksi dari PDF yang hash-nya diperiksa (termasuk 1.375 baris Matahari modern, 50 historis dan 873 Bulan). Ini pemeriksaan konsistensi ekstraksi dan bukan validasi independen pembacaan, kalender historis, seluruh rumus, atau hasil observasi.

### Dilanjutkan — konsistensi hasil dan laporan

- `resultRows` sebelumnya mencantumkan angka tinggi dan elongasi tetapi tidak mencantumkan hasil ambang kedua model. Kini laporan PNG/PDF menyajikan hasil modern dan hibrida secara terpisah serta definisi ambang aplikasi (tinggi ≥3°, elongasi geosentris ≥6,4°). Nilai `null` atau tidak tersedia tidak diubah menjadi gagal; ini tetap bukan penetapan resmi.
- Baris panjang di PNG sebelumnya digambar tanpa pembungkusan dan dapat terpotong. Kini teks diukur dan dibungkus, termasuk kata tanpa spasi; tinggi gambar mengikuti isi. PDF satu dan dua kolom sebelumnya memaksakan konten pada satu halaman dan dapat bertumpuk dengan catatan/kaki halaman; kini berpindah kolom/halaman dengan pembungkusan label dan nilai. Catatan dipindah ke halaman berikut jika ruang tidak cukup. PDF otomatis juga membungkus label.
- Koreksi keterangan sumber: tabel gerak dan Nurul Qamar **sudah tersedia pada lembar terpisah**, tetapi belum dipakai sebagai ephemeris/iluminasi hasil hisab hibrida utama. Metadata hisab baru dan teks layar telah disesuaikan; hasil arsip lama mempertahankan metadata yang direkam saat dibuat. Keterangan cabang `hc−P` pada PDF diperbaiki menjadi **positif**, bukan “tidak negatif”, karena nol memang ditolak.
- Tes regresi memeriksa status `true`/`false`/`null`, keluaran PNG dan pembungkusan teks. Uji tambahan membuat ketiga tata letak PDF dengan jsPDF dan memeriksa teks serta batas kaki halaman memakai PyMuPDF; ini bukan pengujian visual lintas browser. Hasil kitab masih memerlukan validasi independen dan audit keseluruhan belum selesai.
- Pemeriksaan ulang cetak hlm. 151 membuktikan rumus tinggi/azimut kontak sentral lokal memakai H tengah ± 15×T2 serta deklinasi tengah; meskipun berbeda dari menghitung ulang elemen pada waktu kontak, implementasi dipertahankan karena memang itulah persamaan yang dicetak.

### Diperbaiki — tahun acuan untuk tanggal sunset manual

Pemilihan bulan sebelumnya selalu mencari periode relatif terhadap **hari ini**, meskipun pengguna mengisi tanggal sunset manual. Contoh: pada Maret 2026, pengguna memilih Ramadan dan sunset 17 Februari 2026; aplikasi dapat memilih Ramadan berikutnya sehingga batas lima hari gagal atau acuan tahun keliru. Kini mode tanggal manual mencari tanggal 1 bulan Umm al-Qura **yang dipilih** dalam rentang ±5 hari dari tanggal sunset lokal, sehingga tahunnya mengikuti tanggal masukan, bukan jam sistem. Jika bulan atau tanggal tidak cocok, perhitungan ditolak dengan keterangan. Mode lain mempertahankan perilaku sebelumnya. Rentang lima hari tetap pengaman aplikasi, bukan aturan kitab/penetapan Indonesia; hasil dan permintaan server tetap memuat tanggal acuan yang dipilih.

Tes mencakup tanggal di kedua batas dan di luarnya, ketidakcocokan bulan, tahun 1434 dan 1447 H, offset −12 sampai +14, serta UI ketika tanggal pengamatan sudah lewat. Kalender Umm al-Qura tetap hanya acuan dan bukan verifikasi kalender historis kitab.

### Diperbaiki — refraksi yang tidak dihitung bukan nol

Pada model hilal hibrida, kode sebelumnya mengisi `refraction: 0` saat tinggi geosentris `hc ≤ −4,3°`, padahal persamaan tidak dihitung pada daerah tersebut. Nol dapat terbaca sebagai nilai fisik dan dilaporkan di jejak rumus. Sekarang nilainya `null`, ditampilkan sebagai tidak dihitung dan tidak diterapkan; ambang −4,3° ini adalah batas pengaman implementasi, **bukan batas yang diklaim berasal dari kitab**. Keputusan tinggi `hc′` tidak berubah karena pada daerah tersebut `hc−P` negatif dan sumber memang tidak menambahkan refraksi. Nilai arsip lama tidak ditulis ulang. Tes juga memastikan perhitungan refraksi pada contoh dekat ufuk tetap tersedia meski tidak diterapkan ketika `hc−P` negatif.

### Diperbaiki — batas singgung ghurub kitab di lintang tinggi

Persamaan `cos G = −tan φ tan δ + sin h/(cos φ cos δ)` mempunyai dua akar berbeda untuk lintasan naik dan turun hanya bila `−1 < cos G < 1`. Saat tepat `+1` atau `−1`, Matahari hanya menyentuh tinggi acuan di ekstrem siang atau malam; itu bukan perlintasan turun yang dapat dinyatakan sebagai ghurub. Sebelumnya lembar ghurub wasaty mengapit hasil ke [−1,1], sehingga dapat menghasilkan waktu palsu di batas atau sedikit di luarnya; lembar horizon juga dapat menerima salah satu batas akibat pembulatan.

Keduanya kini menolak `|cos G| ≥ 1−10⁻¹²` dengan keterangan batas singgung/tidak tersedia. Toleransi 10⁻¹² adalah pengaman numerik aplikasi, bukan ketentuan kitab. Tes membangun batas utara dan selatan secara geometris untuk masing-masing lembar, menguji tepat di batas serta 0,001° di kedua sisinya, dan mempertahankan contoh-contoh cetak serta rantai hilal. Pengujian ini tidak membuktikan visibilitas astronomis dan tidak menggantikan audit seluruh rumus.

### Koreksi audit — beda azimut z mengikuti pengurangan tercetak

Penelusuran ulang hlm. cetak 28 (PDF 37) menunjukkan rumus yang tertulis adalah **`z = azc − azm`**, dengan azimut Bulan dan Matahari pada skala 0–360°. Sumber menyebut tanda z untuk posisi utara/selatan, tetapi bagian ini tidak menjelaskan normalisasi pada peralihan 0°/360°. Implementasi hibrida dan horizon kitab sebelumnya langsung mengganti z dengan selisih melingkar terpendek. Walaupun sama dalam contoh cetak yang telah diuji, itu bukan pengurangan literal pada semua input.

Kini kedua jalur mempertahankan `z` hasil pengurangan langsung untuk rumus kitab. Selisih terpendek tersedia **terpisah sebagai diagnostik aplikasi**, bukan sebagai rumus kitab. Bila azimut melintasi batas 0° dan kedua tanda berlawanan, UI dan laporan memperingatkan agar arah fisik tidak disimpulkan hanya dari tanda z; pada beda 180° arah terpendek tidak tunggal, dan pada z nol sumber tidak memberi kategori tanda. Karena rumus Elo′ dan C menggunakan `cos z`, pengurangan literal dan sudut terpendek ekuivalen untuk rumus tersebut selain pembulatan numerik; bukan alasan mengubah angka z sumber.

Contoh uji buatan untuk batas: azimut Bulan 1°, Matahari 359° menghasilkan `z kitab = −358°`, sedangkan selisih terpendek diagnostik +2°. Satu kasus lintang tinggi dihitung dari ephemeris dan satu kasus dari tabel kitab juga diuji; ini bukan klaim keterlihatan hilal. Data tersimpan lama tidak ditulis ulang dan laporan tidak mengklaim konvensi z bila metadata arsip tidak mencatatnya. Perbaikan ini menggantikan normalisasi z dalam hasil kitab sebelumnya, bukan perubahan pada penyaringan kompas yang merupakan fungsi berbeda.

### Diperbaiki — kesinambungan waktu dan lokasi dalam lembar hilal kitab

Data gerak tabel harus digunakan pada waktu pengamatan dan lokasi yang sama dengan perhitungan horizon. Sebelumnya, setelah gerak dihitung, pengguna dapat mengubah ST atau bujur di lembar horizon tanpa menghitung ulang gerak yang sudah dikoreksi bujur Sampang. Jika ghurub dipilih dari tabel, lintang/elevasi untuk ghurub juga tidak dibawa ke horizon. Masukan bercampur seperti itu tetap menghasilkan angka tetapi bukan satu rangkaian perhitungan yang konsisten.

Sekarang ST dan bujur hasil gerak terikat ke sumbernya. Jika waktu berasal dari lembar ghurub atau pemilihan pengamatan kitab, lintang dan elevasi sumber juga diteruskan serta terikat. Untuk mengubahnya, ubah masukan sumber lalu hitung ulang; pemeriksaan saat submit juga menolak nilai yang dimodifikasi secara programatis. Jika data gerak dimasukkan manual dan asalnya tidak diketahui, parameter tetap dapat diisi manual dengan peringatan bahwa kesesuaian harus diperiksa pengguna. Hasil/kartu sumber yang lama dibersihkan ketika pengguna berganti metode pengisian, bahkan bila kedua metode kebetulan menghasilkan tanggal dan jam yang sama.

Sebagai ilustrasi sensitivitas, menggunakan data gerak contoh Banyuwangi 1434 H pada bujur 114,3614167° menghasilkan hc sekitar 4,21969°. Memakai data gerak yang sama dengan bujur horizon 113,25° menghasilkan hc sekitar 5,29924°; hasil kedua adalah campuran masukan, bukan perbandingan dua lokasi yang sah. Tes mencakup pengisian contoh, keterikatan masukan, perubahan sumber, serta alur data manual. Tidak ada rumus kitab yang diganti dan kecocokan masukan belum membuktikan ketelitian tabel atau observasi.

### Diperiksa dan diperbaiki — azimut kiblat pada kutub geografis

Audit kiblat sebelumnya telah mengamankan titik Ka'bah dan antipodanya, tetapi belum mencakup kutub geografis tepat. Pada ±90°, koordinat bujur yang berlainan merujuk pada titik fisik yang sama; arah acuan utara/timur lokal untuk bearing tidak tunggal. Fungsi sebelumnya menghasilkan sudut berbeda bergantung bujur masukan. Sekarang bearing tepat di kedua kutub dikosongkan, jarak tetap memakai lingkaran besar pada Bumi bola, dan layar menyebut alasan khusus kutub. Validasi koordinat tidak sah juga ditambahkan. Uji memeriksa kedua kutub dengan bujur berbeda, jarak dari lintang Ka'bah pada bola, dan titik dekat kutub; nilai dekat kutub yang tetap keluar bukan jaminan akurasi sensor atau stabilitas arah. Model ini bukan perhitungan kiblat kitab Ad-Durrul Aniq atau model elipsoid.

### Diperiksa — geometri waktu salat modern

Pengujian tambahan mengevaluasi kembali tinggi pusat Matahari **tanpa refraksi** pada waktu yang dikembalikan: Subuh −20° saat naik, Isya −18° saat turun, dan Asar ketika panjang bayangan mencapai satu kali tinggi benda ditambah bayangan transit. Empat lokasi dan tiga tanggal 2026 diperiksa dengan menghitung ulang posisi dan rasio bayangan; Subuh/Isya London pada sekitar solstis Juni memang tidak tersedia dan tidak diada-adakan. Nilai Asar memakai deklinasi saat transit untuk menentukan bayangan acuan, sehingga disebut pendekatan; UI sekarang menjelaskan asumsi tersebut dan membedakannya dari refraksi saat terbit/terbenam.

Uji ini menghitung ulang geometri dengan ephemeris Astronomy Engine yang sama, bukan validasi astronomi independen, bukan pembandingan jadwal resmi Kemenag, dan tidak menerapkan ihtiyat atau kebijakan lintang tinggi. Rumus kitab tidak diubah. Audit seluruh perhitungan belum selesai.

### Diperbaiki — pemeriksaan ufuk sepanjang interval gerhana modern

Sebelumnya status `visible` pada simulasi Astronomy Engine hanya memeriksa tinggi pusat pada awal, puncak, dan akhir. Itu tidak cukup untuk menyimpulkan bahwa pusat benda selalu di bawah ufuk. Contoh diagnostik gerhana Bulan 7 September 2025, lintang 83° LU dan bujur 112° BT (elevasi 0): tinggi tampak pusat pada awal, puncak, akhir sekitar −0,3205°, −0,0676°, −2,5972°, tetapi sekitar 16:33:30 UTC mencapai +0,1060°. Ketiga sampel sebelumnya negatif meskipun pusat sempat di atas ufuk.

Kini jika sampel belum membuktikan pusat di atas ufuk, aplikasi mencari perlintasan **pusat** pada seluruh interval kontak. `SearchAltitude` Astronomy Engine memakai tinggi geometris tanpa refraksi; ambang geometris diperoleh dengan `InverseRefraction('normal', 0)` agar konsisten dengan `Horizon(..., 'normal')` yang digunakan untuk tinggi tampak pusat, bukan dengan terbit tepi piringan atau ambang −0,833° yang berbeda. Pencarian gagal atau perlintasan terlalu dekat batas numerik dikembalikan tidak pasti (`null`), bukan disimpulkan tidak ada. Pemeriksaan ini model ufuk datar dan refraksi standar; cuaca, medan, kecerlangan langit dan tepi piringan tidak diperiksa dan tidak menjamin pengamatan. Kontak Bulan model masih perkiraan simetris seperti dijelaskan sebelumnya; ini bukan rumus gerhana kitab.

Tampilan kini juga membedakan kontak model yang berlangsung di bawah ufuk dari keadaan tanpa kontak, sehingga tidak menyatakan bahwa tidak ada gerhana hanya karena pusat benda sedang di bawah ufuk. Tes memeriksa contoh di atas, interval sepenuhnya di bawah, interval yang mencakup terbit, kesesuaian invers refraksi, data tidak valid, dan tampilan ketika kontak berlangsung di bawah ufuk. Perbandingan ini memakai model yang sama, bukan validasi pengamatan. Audit seluruh perhitungan masih berlanjut.

### Diperbaiki dan diperluas — konsistensi totalitas pada kontak Bulan kitab

Pada hlm. cetak 203–205, klasifikasi memakai `Mag U = (L2−m)/(2 Sc)`, sedangkan durasi total memakai `T3 = √(L3²−Δ²)/n`. Secara geometris `m = |Δ|` saat tengah dan `L3 ≈ L2−2Sc`. Pemeriksaan kesesuaian radius yang sudah ada memakai toleransi pembulatan, tetapi toleransi itu masih memungkinkan dua nilai berada di **sisi berlawanan** dari batas totalitas: magnitudo mengatakan total namun L3 tidak memotong, atau magnitudo mengatakan sebagian namun L3 menghasilkan irisan total. Contoh masukan uji yang dimodifikasi sebesar 0,001 satuan tabel dapat lolos pemeriksaan radius sebelumnya.

Lembar kontak kini menolak pertentangan tersebut dan meminta pemeriksaan elemen/pembulatan. Lingkungan numerik `10⁻⁹ × max(1,L3,|Δ|)` adalah toleransi aplikasi, bukan aturan kitab. Tepat pada batas tetap mengikuti klasifikasi sumber (`Mag U ≥ 1`) dan kontak dengan durasi nol tidak dibuat; perhitungan magnitudo kitab tidak diubah.

Pemeriksaan tambahan seluruh **873 baris yang ditranskripsi** menemukan kesesuaian antara kode N/P/T dan hasil persamaan masing-masing 321 penumbra, 305 sebagian, 247 total; urutan serta kesimetrian durasi kontak juga konsisten untuk lokasi uji. ΔT nol pada uji hanya memeriksa sifat geometri relatif, **bukan** nilai ΔT historis. Dua baris tahun 624 dengan koreksi waktu tak lazim tetap tidak dapat dipilih otomatis meskipun lolos tes jenis/kontak; kalender historis dan penyebab anomali masih belum terverifikasi. Ini pemeriksaan konsistensi internal, bukan validasi independen semua tabel atau pengamatan.

### Label cabang batas jalur Matahari kitab di lintang tinggi

Hlm. cetak 93–94 menamai cabang rumus sebagai batas utara dan selatan. Pemeriksaan diagnostik pada waktu `UT = TD` dengan ΔT 70 detik (nilai uji, bukan ΔT historis) menunjukkan bahwa urutan lintang kedua hasil tidak selalu mengikuti nama tersebut. Misalnya, untuk baris 2021-12-04, lintang cabang sentral “utara” ≈ −78,70445° dan “selatan” ≈ −70,76981°. Pasangan titik berada pada bujur berbeda; perbandingan lintang saja tidak membuktikan orientasi batas geografis yang sebenarnya.

UI sekarang secara eksplisit menyebut label sebagai **nama cabang kitab**, bukan jaminan urutan lintang, dan menampilkan peringatan saat kedua titik tersedia tetapi urutannya demikian. Rumus dan penamaan sumber tidak ditukar atau disortir. Pengamatan ini adalah pemeriksaan internal pada satu jam, bukan validasi independen lintasan; geometri batas di wilayah kutub masih memerlukan telaah lebih lanjut. Uji regresi mempertahankan tiga contoh cetak dan kasus lintang tinggi tersebut.

### Azimut kitab tepat di kutub geografis

Pada lokasi tepat ±90° lintang, koordinat bujur dapat memilih meridian acuan, tetapi arah utara setempat dan azimut berbasisnya tidak tunggal tanpa konvensi meridian tersebut. Sebelumnya posisi Matahari lokal dan kontak Bulan kitab menampilkan angka azimut yang berubah dengan bujur sekalipun lokasi kutub sama. Aplikasi kini mengembalikan `null` (ditampilkan `—`) untuk azimut tepat di kutub; waktu dan tinggi geometris tetap dihitung. Fungsi azimut horizon kitab yang dipanggil langsung juga menolak kasus ini; alur horizon utamanya memang sudah menolak lintang tepat ±90°. Zenit/nadir tetap tidak ditentukan seperti sebelumnya.

Pengaman ini adalah pilihan representasi aplikasi, bukan perubahan rumus kitab atau klaim pengamatan; azimut yang menggunakan meridian acuan eksplisit secara teoritis dapat didefinisikan, namun konvensi itu belum diterapkan di sini. Lintang dekat tetapi bukan tepat kutub tetap dihitung dan dapat sensitif. Uji memakai kedua kutub untuk Bulan dan kasus uji Matahari 2021-12-04, dengan ΔT dan koefisien contoh yang bukan validasi historis/lapangan.


### Diperbaiki — agenda setelah ijtimak tetapi sebelum sunset

Agenda semula mencari ijtimak berikutnya dari waktu sekarang, lalu menyarankan sunset pertama setelah ijtimak itu. Jika ijtimak bulan berjalan sudah terjadi tetapi sunset pertamanya masih akan datang, usulan malam tersebut hilang dan agenda melompat ke bulan berikutnya. Contoh lokasi Tasikmalaya pada 19 Maret 2026 pukul 06:11 UTC: ijtimak sekitar 01:24 UTC dan sunset sekitar 10:59 UTC, tetapi agenda lama hanya menampilkan usulan April.

Agenda kini juga memeriksa ijtimak sebelumnya, mempertahankan usulan sunset yang belum lewat, dan menyaring kegiatan lampau serta duplikasi. Aturannya tetap sunset pertama setelah ijtimak dalam batas pencarian dua hari, **bukan jadwal resmi atau prediksi keterlihatan**. Tes memeriksa sebelum dan sesudah sunset serta kondisi hari kutub yang sudah ada. Ini memperbaiki alur waktu, bukan memvalidasi seluruh perhitungan atau ketepatan pengamatan.


### Diperbaiki — elevasi negatif dalam koreksi dip hibrida

Rumus dip kitab yang digunakan dalam hisab perbandingan adalah `(1,76/60) √TT` (lihat jejak sumber hlm. 25). Kode sebelumnya diam-diam mengganti elevasi negatif menjadi nol sebelum mengambil akar, sehingga melaporkan dip nol dan hasil kitab seolah-olah angka nol berasal dari lokasi yang diberikan. Rumus akar real itu tidak menentukan dip untuk input negatif, dan elevasi di bawah permukaan laut tidak dengan sendirinya menentukan horizon lokal.

Hisab perbandingan sekarang menolak elevasi negatif dengan penjelasan, termasuk input GPS, hingga ada model dan data horizon yang sesuai. Angka nol tetap diterima dan menghasilkan dip nol; nilai positif tetap memakai rumus. Ini adalah batas penerapan hasil hibrida gabungan, bukan klaim bahwa pengamatan di elevasi negatif mustahil atau bahwa bagian modern secara umum tidak mendukungnya. Kalkulator/fitur lain tidak diubah. Tes mencakup elevasi negatif, nol dan positif serta pesan pada formulir. Audit lain dan validasi independen masih diperlukan.

Catatan lokasi pada formulir juga diperbarui: Baro Gebang dan Imah Noong sudah masuk katalog, sedangkan beberapa titik lain masih ditelusuri; ini bukan klaim status operasional.


### Diperiksa dan diamankan — tafsir muktsul ketika hc positif tetapi hc′ negatif

Pemeriksaan ulang terjemahan Ad-Durrul Aniq hlm. 28–30 menunjukkan contoh Syakban 1434 H di Sampang memiliki `hc` positif, `hc′` negatif, tetapi kolom muktsul dan Bulan terbenam pada contoh dibiarkan kosong. Hlm. 29 menyatakan rumus perkiraan `mh = hc × 4 menit`, tanpa menjelaskan aturan umum kapan contoh kosong tersebut harus terjadi. Karena itu nilai aritmetik tidak otomatis membuktikan Bulan berada di atas ufuk setelah sunset.

Hisab hibrida mempertahankan hasil aritmetika agar rumus sumber tetap dapat diperiksa, tetapi apabila `hc′ ≤ 0` ia memberi peringatan dan tidak menyimpulkan waktu Bulan terbenam dari nilai itu. Batas ini merupakan **pengaman aplikasi**, bukan aturan eksplisit kitab, dan bukan bukti observasi atau ketiadaan moonset di kemudian waktu. Hasil tersimpan lama tidak diubah; UI dan laporan juga menyaring penafsiran moonset lama pada kondisi tersebut. Kasus ijtimak belum terjadi atau hc tidak positif tetap mengikuti pengaman sebelumnya. Pengujian memakai contoh Sampang dengan ephemeris hibrida, termasuk tampilan laporan Indonesia/Inggris dan arsip simulasi. Konvensi contoh kosong masih membutuhkan klarifikasi sumber/ahli.
