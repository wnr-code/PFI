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
3. Ketika `hc−P = 0`, uraian kitab hanya menyatakan positif/negatif; lembar horizon tabel menolak nilai tepat nol, sedangkan hisab hibrida saat ini memakai cabang koreksi untuk nol (`>= 0`). Kondisi ini belum diselesaikan dan tidak boleh dianggap telah divalidasi terhadap sumber.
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
