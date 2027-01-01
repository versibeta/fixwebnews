# FixWebNews

**Prototype portal berita dan majalah digital Indonesia**  
Repository utama: `versibeta/fixwebnews`  
Status: **Tahap perintisan / prototype kelayakan**  
Portal publik yang direncanakan: [news.fixweb.id](https://news.fixweb.id)

---

## 1. Visi dan tujuan

FixWebNews dikembangkan sebagai prototipe portal berita/majalah digital yang memiliki karakter editorial sendiri, mudah digunakan, nyaman dibaca, dan berpotensi melayani pembaca Indonesia.

Tujuan tahap sekarang bukan langsung menyaingi portal besar atau membangun infrastruktur mahal. Tujuannya membuktikan bahwa produk dan sistemnya benar-benar dapat berjalan dengan baik, konsisten, aman, dan cukup andal untuk diuji oleh pengguna.

Setelah kelayakan produk terbukti melalui sistem yang berjalan dan penggunaan nyata, barulah kebutuhan sponsor, pendanaan, kapasitas infrastruktur, dan pertumbuhan dibahas berdasarkan data dan kebutuhan yang terukur.

## 2. Prinsip produk dan pengalaman pengguna

Arah desain yang disepakati:

- Sederhana tetapi profesional; modern tanpa terlihat rumit.
- User-friendly dan nyaman diakses melalui ponsel maupun desktop (mobile-first).
- Fokus pada berita dan pengalaman membaca/menonton, bukan banyaknya tombol atau pilihan.
- Navigasi ringkas; fitur tambahan tidak perlu memenuhi halaman utama.
- Tipografi mudah dibaca, tata letak rapi, ruang antar-elemen cukup, dan warna tidak berlebihan.
- Pertahankan desain halaman utama tiga kolom yang sudah dirintis sebagai baseline. Penyempurnaan responsif diperbolehkan, tetapi jangan mengganti karakter desain atau melakukan redesign besar tanpa alasan dan persetujuan.
- Artikel dapat berupa teks saja, foto, video, atau kombinasi; jika tidak ada media, jangan tampilkan kotak media kosong.

Ukuran keberhasilan bukan jumlah fitur, melainkan apakah pembaca dapat menemukan berita, membaca atau menonton dengan nyaman, dan ingin kembali.

## 3. Status dan sumber kebenaran proyek

Repository ini adalah **pusat pengembangan utama dan sumber kebenaran proyek** untuk kode, keputusan arsitektur, status, dan rencana kerja.

Repository terkait:
- `versibeta/fixwebnews` — repository utama yang dipelihara dan dikembangkan.
- `versibeta/fixweb` — sumber Video Publishing & Social Sharing (sinkronisasi video, FFmpeg cover, Open Graph share pages, dan manifest); salin dan adaptasi setelah audit dependensi, jangan memindahkan atau menghapus sumber.\n- `versibeta/media` — sumber Media Engine (editor, resolver, renderer, dan CSS); pertahankan sebagai referensi/rollback sampai integrasi dan pengujian FixWebNews terverifikasi.
- `versibeta/fixweb-media` — referensi historis bila diperlukan, bukan pusat pengembangan aktif.

Jangan mengembangkan dua produk terpisah. Media Engine dan Content Management akan menjadi modul dalam satu produk FixWebNews. Pemindahan kode dilakukan bertahap setelah struktur, dependensi, dan perilaku yang sudah berjalan diperiksa. Jangan menghapus atau menimpa fungsi yang bekerja tanpa pemeriksaan.

## 4. Arsitektur sasaran

Arsitektur berikut adalah **rancangan sasaran**, bukan pernyataan bahwa seluruh modul sudah selesai diimplementasikan.

### Frontend dan hosting
- HTML, CSS, dan JavaScript.
- Hosting/deployment web melalui Netlify sesuai konfigurasi yang sudah berjalan.
- `news.fixweb.id`: portal publik untuk pembaca.
- `media.fixweb.id`: alamat pengelolaan media yang masih dapat dipakai selama masa transisi; pengelolaan media pada akhirnya menjadi bagian dari modul administrasi FixWebNews. Perubahan domain/deployment harus diuji dan disetujui terlebih dahulu.

### Backend
- Supabase menjadi backend awal: PostgreSQL untuk data, Supabase Auth untuk autentikasi, dan Supabase Storage untuk aset yang memang perlu disimpan.
- Gunakan satu proyek/backend Supabase sebagai sumber data dan autentikasi; hindari database ganda.
- Google OAuth dapat digunakan mengikuti konfigurasi login yang sudah ada dan diverifikasi kembali saat integrasi.
- Firebase pernah dikonfigurasi tetapi belum digunakan; tidak menjadi backend tahap sekarang. Jangan migrasi teknologi tanpa keputusan baru.

### Media
Aplikasi mendukung pilihan media yang sesuai dengan jenis konten:
- Gambar/foto.
- Video MP4/WebM yang di-host secara langsung.
- Embed/tautan video dari platform eksternal seperti YouTube, TikTok, Instagram, dan Facebook, sepanjang platform menyediakan cara embed yang sesuai.
- Artikel tanpa gambar atau video.

Simpan URL, jenis media, dan metadata media pada data artikel; jangan mengunduh ulang video sosial media hanya untuk menampilkannya. Video berukuran besar dan distribusi video tidak harus dibebankan ke Supabase Storage. Pemilihan hosting video/CDN khusus dapat dilakukan ketika kebutuhan dan biaya sudah jelas.

### Pemisahan tanggung jawab
- **Public News Frontend**: beranda, kategori, detail artikel, pencarian/penemuan konten bila diperlukan.
- **Content Management**: membuat, mengedit, menyimpan draft, menerbitkan, dan mengelola artikel.
- **Media Engine**: mengenali sumber media, menampilkan gambar/video/embed, serta menyediakan preview sebelum disimpan.
- **Authentication & Authorization**: login dan pembatasan hak akses pengelola.
- **Data Layer**: akses terpusat ke Supabase agar modul tidak membuat koneksi dan aturan data yang saling berbeda.

## 5. Struktur repository saat ini

Struktur yang sudah teridentifikasi pada repository saat dokumen ini diperbarui:

```text
fixwebnews/
├── index.html
├── readme.md
├── components/
│   ├── header.html
│   └── navigation.html
├── data/
│   └── categories.json
├── assets/
│   ├── css/
│   └── js/
└── (folder/halaman lain ditambahkan sesuai kebutuhan)
```

Catatan: struktur ini menggambarkan bagian yang sudah teridentifikasi, bukan daftar lengkap seluruh file atau struktur final. Rancangan pengembangan dapat menambahkan modul seperti `admin/`, `pages/article/`, `pages/category/`, `assets/js/media/`, `assets/js/data/`, dan `docs/` setelah memeriksa file serta dependensi yang ada. Jangan memindahkan file hanya demi mengikuti contoh struktur.

## 6. Model data yang direncanakan

Skema berikut merupakan rancangan awal untuk ditinjau terhadap database Supabase yang sudah ada sebelum membuat atau mengubah tabel:

- `articles`: judul, slug, ringkasan, isi, status publikasi, penulis, kategori, tanggal.
- `article_media`: relasi artikel dengan media, tipe media, URL/sumber, metadata, urutan, teks alternatif/caption.
- `categories`: nama, slug, deskripsi, urutan, status.
- `profiles`: identitas profil pengguna dan peran/otorisasi.

Satu artikel dapat memiliki nol, satu, atau beberapa media. Aturan keamanan/RLS harus membatasi pembuatan, perubahan, dan publikasi sesuai peran. Jangan menganggap tabel-tabel ini sudah tersedia; periksa skema aktual Supabase sebelum migrasi atau perubahan database.

## 7. Infrastruktur dan batas prototipe

Tahap awal harus hemat biaya, tetapi tidak boleh membuat arsitektur buntu.

- Mulai dengan kuota layanan yang tersedia dan pantau pemakaian database, storage, bandwidth/egress, ukuran file, serta batas autentikasi.
- Gunakan Supabase untuk database, autentikasi, dan aset yang sesuai; hindari menjadikan Supabase sebagai tempat distribusi video besar tanpa perhitungan.
- Prioritaskan embed eksternal untuk video sosial media dan hosting video eksternal bila diperlukan.
- Sediakan pemisahan antara metadata media dan lokasi file sehingga penyedia storage/video dapat diganti tanpa membangun ulang seluruh aplikasi.
- Pantau error, performa, backup, keamanan, dan perilaku aplikasi pada perangkat nyata.
- Periksa kuota dan ketentuan harga Supabase terbaru sebelum keputusan kapasitas atau biaya; batas layanan dapat berubah.

**Prinsip:** prototype kecil dan hemat biaya, tetapi reliabel, terukur, dan siap ditingkatkan ketika memang dibutuhkan.

## 8. Tahapan pengembangan

### Tahap 1 — Prototype terintegrasi
- Pertahankan desain tiga kolom yang sudah ada.
- Audit struktur dan dependensi repository utama.
- Integrasikan Media Engine dari repository media secara bertahap.
- Pertahankan dukungan MP4/WebM, tautan/embed sosial media, dan preview sebelum penyimpanan.
- Pastikan artikel dapat memiliki gambar, video, kombinasi media, atau tanpa media.
- Hubungkan data artikel dengan Supabase setelah skema aktual diverifikasi.

### Tahap 2 — Content Management
- Login dan sesi pengguna.
- Hak akses admin/editor sesuai kebutuhan.
- CRUD artikel, kategori, dan media.
- Draft, preview, dan publish.
- Validasi input dan kebijakan keamanan/RLS.

### Tahap 3 — Reliability dan pengujian
- Uji Android dan desktop.
- Uji tautan TikTok, YouTube, media MP4/WebM, gambar, dan artikel tanpa media.
- Uji preview editor, penyimpanan, perubahan, dan penghapusan.
- Uji performa, responsif, keamanan, error handling, dan batas kuota.
- Dokumentasikan masalah dan hasil uji; jangan menyatakan fitur selesai sebelum diverifikasi.

### Tahap 4 — Uji kelayakan pengguna
- Uji dengan pembaca/pengguna terbatas.
- Evaluasi kemudahan menemukan dan membaca berita.
- Amati penggunaan nyata, konsistensi penerbitan, stabilitas, dan kebutuhan operasional.
- Tentukan apakah produk memiliki manfaat dan karakter yang cukup kuat untuk dikembangkan.

### Tahap 5 — Pertumbuhan
Setelah kelayakan terbukti, susun kebutuhan sponsor/pendanaan berdasarkan bukti: kapasitas server, storage, bandwidth/CDN, keamanan, operasional editorial, dan pengembangan tim. Tidak perlu mencari pendanaan besar hanya karena ingin terlihat siap sejak awal.

## 9. Aturan kerja dan kesinambungan antar-sesi

Agar pekerjaan tidak kehilangan arah saat berpindah chat atau hari:

1. Baca `readme.md` ini sebelum mengusulkan perubahan besar.
2. Periksa kode dan kondisi repository terbaru; jangan mengandalkan ingatan percakapan saja.
3. Catat keputusan penting, perubahan, dan hasil pengujian di dokumentasi repository.
4. Jangan mengubah tampilan yang telah disepakati tanpa alasan dan persetujuan.
5. Jangan mengganti teknologi, backend, atau skema database tanpa audit dampak.
6. Jangan menimpa file yang ada sebelum membaca file, dependensi, dan fungsi terkait.
7. Lakukan perubahan kecil, terukur, dan dapat ditinjau/di-rollback.
8. Bedakan dengan jelas antara **sudah diterapkan**, **sedang dikerjakan**, **rencana**, dan **belum diverifikasi**.
9. Setelah perubahan, catat file yang berubah, alasan, commit, serta langkah pengujian berikutnya.
10. Repository adalah sumber kebenaran lintas percakapan; ringkasan chat bukan pengganti dokumentasi proyek.

## 10. Dokumentasi lanjutan yang direncanakan

Dokumen berikut dapat ditambahkan secara bertahap ketika isi dan keputusan sudah cukup matang:

- `docs/PROJECT.md` — tujuan, ruang lingkup, dan karakter produk.
- `docs/ARCHITECTURE.md` — arsitektur modul dan alur integrasi.
- `docs/DATABASE.md` — skema aktual Supabase, relasi, dan RLS.
- `docs/ROADMAP.md` — tahapan, prioritas, dan kriteria selesai.
- `docs/CHANGELOG.md` — riwayat perubahan yang bermakna.
- `docs/CURRENT-STATUS.md` — kondisi terakhir, fitur terverifikasi, masalah terbuka, dan langkah berikutnya.

README ini menjadi peta awal. Detail teknis dan status harian/pekerjaan harus diperbarui pada dokumen khusus agar tidak membuat README terlalu padat.

---

## Catatan sesi terakhir — 1 Januari 2027

- Fokus utama ditegaskan pada repository `versibeta/fixwebnews`.
- FixWebNews diposisikan sebagai prototipe kelayakan portal berita/majalah digital Indonesia, masih tahap merintis.
- Arah UI: sederhana, profesional, modern, user-friendly, nyaman diakses; pertahankan baseline desain tiga kolom.
- Artikel direncanakan fleksibel: teks, foto, video, atau tanpa media.
- Supabase dipilih sebagai backend awal karena database sudah berada di Supabase dan pendekatan ini lebih sederhana. Firebase ditunda.
- Media Engine dari `versibeta/media` akan diintegrasikan, bukan dipelihara sebagai produk terpisah.
- Perbaikan preview TikTok di repository `versibeta/media` telah dikonfirmasi pengguna berfungsi. Commit yang perlu dipertahankan:
  - `4662a7494c16f7081624d612783ca34b8cef2aa4` — restore async media preview menggunakan resolver bersama.
  - `8cf9dbc2eca4e4b6e049f719aa3e28ffe5d051b9` — mencegah preview lama muncul ketika URL sedang diubah.
- Tiga file inti Media Engine telah disalin ke `assets/js/media/` dan `assets/css/media/`; belum terhubung penuh ke halaman artikel/admin dan belum diuji di browser FixWebNews.\n- Materi video publishing dari `versibeta/fixweb/video/` belum disalin; integrasikan setelah audit workflow dan dependensinya.
- Pendanaan/sponsor dibahas setelah prototipe reliable dan kelayakan penggunaan dapat ditunjukkan.

**Langkah kerja berikutnya:** audit file aktual FixWebNews dan repository media, buat peta migrasi file/dependensi, lalu integrasikan modul media tanpa merusak desain dan fungsi yang sudah berjalan.
