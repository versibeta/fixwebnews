# Architecture — FixWebNews

**Status:** arsitektur prototipe dan integrasi bertahap  
**Repository utama:** `versibeta/fixwebnews`

## 1. Prinsip
- Satu produk portal berita: FixWebNews.
- Satu repository pusat: `versibeta/fixwebnews`.
- Materi dari FixWeb dan Media disalin dan diadaptasi, bukan dipindahkan.
- Repository sumber tetap utuh sebagai referensi dan rollback.
- Pertahankan baseline desain majalah tiga kolom.
- UI bersih: putih/netral, tipografi nyaman, aksen terbatas.
- Header konsisten: hamburger kiri, brand, akun kanan.
- Satu backend Supabase untuk data dan autentikasi tahap awal.

## 2. Lapisan sistem
### Public News Frontend
Beranda, kategori, detail artikel, dan penyajian konten teks, foto, video, atau kombinasi. Desain tiga kolom menjadi baseline desktop; layar kecil menggunakan susunan satu kolom.

### Content Management
Editor artikel, kategori, draft, preview, publish, dan hak akses admin/editor. Integrasi ke UI admin belum selesai.

### Media Engine
Modul yang disalin ke:
- `assets/js/media/media-editor.js`
- `assets/js/media/media-renderer.js`
- `assets/css/media/media-renderer.css`

Editor memakai resolver sumber media dan preview. Renderer menangani video HTML5, iframe embed, thumbnail, dan fallback. File telah disalin, tetapi pemanggilan renderer dari artikel dan editor dari halaman admin masih perlu dihubungkan dan diuji.

### Video Publishing & Social Sharing
Modul sumber berada di `versibeta/fixweb/video/` dan workflow `.github/workflows/share-pages.yml`. Kemampuan sumber yang perlu dipertahankan:
- Sinkronisasi/manifest video.
- Generate cover video dengan FFmpeg.
- Generate halaman share HTML.
- Metadata Open Graph untuk thumbnail, judul, dan deskripsi saat tautan dibagikan.
Integrasi awal sudah ditambahkan ke FixWebNews melalui `netlify/edge-functions/share-news.ts` dan `netlify.toml`. Halaman `/share/{slug}` mengambil berita published dari Supabase, menyajikan metadata Open Graph di HTML awal, dan menampilkan narasi lengkap. Thumbnail memakai `poster_url`, dengan fallback TikTok oEmbed untuk sumber TikTok. Tombol WhatsApp dan salin tautan tersedia pada headline, daftar terbaru, dan artikel pilihan. Deployment dan preview WhatsApp masih harus diuji.

### Data Layer
Akses terpusat ke Supabase untuk artikel, kategori, profil, dan metadata media. Skema aktual dan RLS harus diperiksa sebelum implementasi.

## 3. Strategi media
Artikel boleh memiliki nol, satu, atau beberapa media:
- Gambar.
- MP4/WebM dari sumber hosting yang sesuai.
- Embed platform eksternal jika tersedia.
- Tanpa media.

Pisahkan metadata (jenis, penyedia, URL, judul, cover, alt/caption) dari lokasi file agar provider dapat diganti. Jangan menjadikan Supabase sebagai distribusi video besar tanpa analisis biaya/egress.

## 4. Struktur inti yang sudah ditambahkan
```text
fixwebnews/
├── components/
│   └── header.html
├── assets/
│   ├── css/
│   │   ├── refined-ui.css
│   │   └── media/
│   │       └── media-renderer.css
│   └── js/
│       └── media/
│           ├── media-editor.js
│           └── media-renderer.js
└── docs/
```

Struktur ini hanya menunjukkan file integrasi baru, bukan keseluruhan repository.

## 5. Domain dan deployment
- `news.fixweb.id`: portal publik.
- `media.fixweb.id`: dapat dipertahankan selama transisi.
- Jangan ubah DNS atau konfigurasi deployment sebelum pengujian dan persetujuan.

## 6. Tahapan integrasi
1. Audit dan pertahankan tampilan serta fungsi yang sudah ada.
2. Hubungkan Media Engine ke kartu/detail artikel dan halaman admin.
3. Salin Video Publishing & Social Sharing beserta workflow dan dependensinya.
4. Hubungkan data konten ke Supabase setelah audit skema.
5. Uji semua tipe media dan alur share pada perangkat nyata.
6. Dokumentasikan hasil dan commit.

## 7. Status
Kode baru sudah masuk repository utama. Belum ada klaim bahwa deployment atau browser runtime sudah teruji. Setiap tahap harus dibuktikan secara terpisah.
