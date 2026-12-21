# PFI UI/UX Design System

## Arah visual: observatorium falak

Identitas visual mengambil inspirasi dari instrumen observasi, peta langit, dan catatan pengamatan: tenang, presisi, dan mudah dibaca. Gunakan aksen garis orbit dan warna kuningan secukupnya; data dan tindakan tetap menjadi pusat perhatian. Ilustrasi fase bulan harus disebut sebagai ilustrasi, bukan representasi posisi yang presisi.

## Warna dan tema
- Malam: latar biru-hijau pekat `#091722`, panel `#122533`, garis `#304651`.
- Aksen kuningan lembut `#DEC184`, hijau langit `#9DCBBD`, dan teks terang `#EDF3F1`.
- Siang: kanvas hangat `#F2F1E9` dengan teks gelap, sementara panel instrumen dan visual langit tetap gelap agar label dan simulasi tetap terbaca.
- Status sukses, peringatan, dan kesalahan tidak boleh mengandalkan warna saja.
- Preferensi tema adalah pilihan lokal perangkat dan dapat diubah dari bilah atas atau Pengaturan.

## Aturan tata letak
1. Utamakan ponsel: konten muat dalam lebar 320–390px, target sentuh minimal 44px, dan ruang aman untuk navigasi bawah.
2. Navigasi bawah mengikuti akses yang tersedia: Beranda, Hisab, Kalender, Astronomi, Peta, serta Komunitas bagi pengguna yang masuk.
3. Judul singkat, deskripsi jelas, kemudian tindakan atau data utama; jangan menumpuk panel dekoratif.
4. Kartu dan kontrol menggunakan batas halus, radius konsisten, serta bayangan tipis; hindari efek 3D atau cahaya berlebihan.
5. Aksen kuningan dipakai untuk tindakan utama, pilihan aktif, dan penanda penting, bukan untuk seluruh teks.
6. Tampilkan satuan, zona waktu, lokasi, metode, waktu data, dan status verifikasi yang relevan pada layar data.
7. Gunakan data API sebenarnya dan tampilkan kondisi memuat, kosong, offline, serta kesalahan; jangan membuat observasi fiktif.
8. Pertahankan fokus keyboard yang terlihat, kontras teks, label kontrol, dan dukungan reduced motion.

## Screen patterns
- Dashboard: welcome header, lunar phase hero, next astronomy event, quick-action grid, latest verified field activity.
- Hisab: month/location/method controls, one prominent calculate action, result summary, detailed values, source/method notes, export/share.
- Astronomy: large sky/simulation canvas, date/time/location controls, phase and position metrics.
- Community: feed tabs, readable report cards, compose action, verified/pending labels.
- Calendar: monthly grid, selected-day detail, astronomy agenda list, clear note that official Hijri dates follow authorized announcements.
- Observation map: location/report filters, map/list switch, actual report pins only, status legend.
- Report centre: filters, report history, export, report detail and verification trail.
- Profile: identity and organization, role/verification, preferences, notification settings, sign-out.
- Admin/reviewer: moderation queue, report detail, evidence, decision and audit trail; never expose this screen to non-authorized roles.

## Content and trust
- Never label a calculated visibility estimate as an official decision.
- Distinguish hisab, rukyat observations, and government/organizational announcement.
- Show WIB/WITA/WIT or explicit UTC offset alongside observation times.
- Explain that final start-of-month determination follows the competent authority's announcement.
