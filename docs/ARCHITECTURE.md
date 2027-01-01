# Architecture — FixWebNews

**Status dokumen:** rancangan arsitektur awal  
**Terakhir diperbarui:** 1 Januari 2027

Dokumen ini mencatat arah arsitektur yang disepakati. Bagian yang berstatus rencana tidak boleh dianggap sudah tersedia di kode produksi.

## 1. Prinsip arsitektur

- Satu produk terintegrasi: FixWebNews.
- Satu repository utama: `versibeta/fixwebnews`.
- Satu backend Supabase sebagai sumber data dan autentikasi pada tahap awal.
- Modul dipisahkan berdasarkan tanggung jawab, bukan dibuat menjadi aplikasi yang saling bersaing.
- Implementasi awal hemat biaya, tetapi metadata dan lokasi media dipisahkan agar penyedia dapat diganti.
- Perubahan dilakukan bertahap setelah file, dependensi, dan perilaku saat ini diperiksa.

## 2. Lapisan sistem

### A. Public News Frontend
Tanggung jawab:
- Beranda dengan desain tiga kolom yang sudah dirintis.
- Halaman kategori dan detail artikel.
- Penyajian berita teks, foto, video, atau kombinasi.
- Pengalaman mobile-first yang sederhana dan mudah dibaca.

### B. Content Management
Tanggung jawab sasaran:
- Login pengelola.
- Membuat, mengedit, menyimpan draft, preview, dan menerbitkan artikel.
- Mengelola kategori dan media.
- Hak akses admin/editor.

Modul ini belum boleh dianggap selesai sebelum alur CRUD, autentikasi, dan otorisasi diuji.

### C. Media Engine
Tanggung jawab:
- Mengidentifikasi sumber media dari URL dan tipe media.
- Menampilkan gambar, video langsung, atau embed eksternal.
- Menyediakan preview sebelum konten disimpan.
- Menangani kegagalan embed dengan fallback yang jelas.

Kemampuan preview TikTok pada repository sumber `versibeta/media` telah dikonfirmasi pengguna berfungsi. Integrasi ke FixWebNews masih merupakan pekerjaan tersendiri.

### D. Data Layer
Tanggung jawab:
- Menjadi jalur akses terpusat dari frontend ke Supabase.
- Memisahkan query data dari komponen tampilan.
- Menangani status loading, error, dan data kosong.
- Menghindari kredensial rahasia di kode frontend.

## 3. Backend dan data

Supabase menjadi backend awal untuk:
- PostgreSQL: artikel, kategori, profil, dan metadata media.
- Supabase Auth: autentikasi pengguna/pengelola.
- Supabase Storage: foto dan aset yang sesuai dengan batas layanan.

Skema konseptual yang perlu diverifikasi terhadap database aktual:
- `articles`: judul, slug, ringkasan, isi, status, penulis, kategori, tanggal.
- `article_media`: artikel, tipe media, URL/sumber, metadata, urutan, caption/alt.
- `categories`: nama, slug, deskripsi, urutan, status.
- `profiles`: identitas dan peran pengguna.

Satu artikel dapat memiliki nol, satu, atau beberapa media. Nama tabel, kolom, relasi, dan kebijakan RLS di atas adalah rancangan, bukan klaim bahwa tabel tersebut sudah ada. Audit Supabase sebelum migrasi atau perubahan skema.

## 4. Strategi media

Jenis media yang ditargetkan:
- Gambar/foto.
- Video langsung seperti MP4/WebM dari sumber hosting yang sesuai.
- Embed/tautan eksternal, misalnya YouTube, TikTok, Instagram, dan Facebook jika embed didukung platform.
- Artikel tanpa media.

Simpan referensi dan metadata media, bukan salinan video sosial media secara otomatis. Video besar dan distribusi video tidak harus melewati Supabase Storage. Pilih storage/CDN/video hosting khusus berdasarkan kebutuhan, biaya, dan hasil pengujian.

Pisahkan sekurangnya:
- `media_type`: jenis media.
- `source_type`: sumber/penyedia.
- `source_url`: URL sumber.
- Metadata tampilan/embed yang diperlukan.

Struktur final harus mengikuti kode dan skema aktual setelah audit.

## 5. Domain dan deployment

- `news.fixweb.id`: target portal publik.
- `media.fixweb.id`: alamat pengelolaan media selama masa transisi.
- Netlify merupakan hosting/deployment yang direncanakan/digunakan sesuai konfigurasi aktual.

Jangan mengubah DNS, domain mapping, atau deployment sebelum alur aplikasi diuji dan perubahan disetujui.

## 6. Struktur repository

Struktur yang sudah teridentifikasi:
```
fixwebnews/
├── index.html
├── readme.md
├── components/
│   ├── header.html
│   └── navigation.html
├── data/
│   └── categories.json
└── assets/
    ├── css/
    │   ├── style.css
    │   ├── home.css
    │   ├── header.css
    │   ├── navigation.css
    │   └── (file lain)
    └── js/
        ├── header.js
        └── navigation.js
```

Jangan memaksakan struktur target baru sebelum audit menyeluruh. Folder dan modul tambahan dapat dibuat ketika kebutuhan implementasi sudah jelas.

## 7. Reliability, keamanan, dan skala

- Terapkan validasi input dan otorisasi di backend/RLS, bukan hanya menyembunyikan tombol.
- Pisahkan konfigurasi publik dan rahasia.
- Tangani kegagalan jaringan, embed, dan query dengan baik.
- Pantau database, storage, egress/bandwidth, ukuran file, dan kuota layanan.
- Uji backup dan pemulihan sebelum menyimpan data penting.
- Periksa ketentuan dan kuota Supabase terbaru sebelum keputusan kapasitas.
- Rancang agar provider media/storage dapat diganti tanpa menulis ulang seluruh aplikasi.

## 8. Alur data konseptual

1. Pembaca membuka portal.
2. Frontend meminta artikel dan metadata dari Data Layer.
3. Data Layer mengambil data dari Supabase.
4. Renderer membaca metadata media dan memilih tampilan yang sesuai.
5. Media ditampilkan dari sumber langsung atau embed eksternal.
6. Pengelola menggunakan Content Management untuk membuat/mengubah konten.
7. Setelah otorisasi dan validasi, data disimpan dan status publikasi diperbarui.

Alur ini adalah gambaran sasaran; implementasi aktual perlu diverifikasi.

## 9. Aturan perubahan

Sebelum mengubah modul:
1. Ambil versi terbaru repository.
2. Baca file dan seluruh dependensi terkait.
3. Buat peta file sumber, file target, import, dan dampak.
4. Pertahankan tampilan dan fungsi yang telah berjalan.
5. Lakukan perubahan kecil dan dapat di-rollback.
6. Catat commit serta hasil uji.
7. Jangan menyebut fitur selesai sebelum diuji di browser/perangkat nyata.
