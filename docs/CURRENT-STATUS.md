# Current Status — FixWebNews

**Tanggal pencatatan:** 1 Januari 2027  
**Repository utama:** `versibeta/fixwebnews`  
**Branch yang diperiksa:** `main`  
**Tahap:** Prototype / perintisan kelayakan

## 1. Tujuan produk

Membangun portal berita/majalah digital Indonesia yang sederhana, profesional, modern, nyaman dibaca, dan mudah digunakan. Fokus pada kualitas pengalaman pembaca, bukan banyaknya menu atau fitur.

Desain tiga kolom yang sudah dirintis menjadi baseline. Jangan melakukan redesign besar tanpa alasan dan persetujuan.

## 2. Struktur yang teridentifikasi saat pemeriksaan

- `index.html`
- `readme.md`
- `components/header.html`
- `components/navigation.html`
- `data/categories.json`
- `assets/css/style.css`
- `assets/css/home.css`
- `assets/css/header.css`
- `assets/css/navigation.css`
- `assets/css/header.-1 css` (nama file perlu ditinjau; jangan dihapus sebelum diketahui apakah masih digunakan)
- `assets/js/header.js`
- `assets/js/navigation.js`

Daftar ini adalah struktur yang teridentifikasi pada pemeriksaan 1 Januari 2027, bukan inventaris lengkap atau audit seluruh dependensi.

## 3. Kondisi yang diketahui

### Terdokumentasi
- Repository `versibeta/fixwebnews` ditetapkan sebagai pusat pengembangan utama.
- `versibeta/media` dipertahankan sebagai sumber modul media dan rollback sementara.
- `versibeta/fixweb-media` merupakan referensi historis, bukan pusat pengembangan aktif.
- Supabase adalah backend awal yang direncanakan/dipilih; skema aktual tetap harus diperiksa.
- Desain sederhana, profesional, mobile-first, dan baseline tiga kolom telah disepakati.
- Artikel ditargetkan mendukung teks saja, gambar, video, atau kombinasi.
- README sudah memuat visi, prinsip desain, arsitektur sasaran, tahapan, dan aturan kesinambungan.

### Dikonfirmasi pengguna pada repository sumber media
Pada `versibeta/media`, preview TikTok pada beranda dan formulir edit media telah dikonfirmasi pengguna berfungsi setelah perbaikan:
- `4662a7494c16f7081624d612783ca34b8cef2aa4` — restore async media preview menggunakan resolver bersama.
- `8cf9dbc2eca4e4b6e049f719aa3e28ffe5d051b9` — mencegah preview lama tampil saat URL sedang diubah.

Konfirmasi ini berlaku untuk repository sumber `media`, bukan bukti bahwa Media Engine sudah terintegrasi ke FixWebNews.

## 4. Belum diverifikasi / belum boleh dianggap selesai

- Audit lengkap seluruh file dan dependensi FixWebNews.
- Pemeriksaan tampilan aktual tiga kolom pada desktop dan Android.
- Integrasi Media Engine ke repository utama.
- Kesesuaian Supabase project, tabel, relasi, Auth, dan RLS.
- CRUD artikel dan kategori.
- Preview/publish workflow.
- Pengujian URL TikTok, YouTube, Instagram, Facebook, MP4/WebM, gambar, dan artikel tanpa media di FixWebNews.
- Status domain mapping dan deployment terbaru.
- Uji keamanan, performa, backup, dan kuota.

Jangan menyimpulkan hal-hal tersebut sudah berjalan hanya berdasarkan rencana atau isi README.

## 5. Keputusan yang tidak boleh hilang

1. Satu produk terintegrasi: FixWebNews.
2. Repository utama: `versibeta/fixwebnews`.
3. Jangan mengembangkan FixWebNews dan Media sebagai dua produk terpisah.
4. Jangan menghapus repository `versibeta/media` sampai migrasi dan pengujian terverifikasi.
5. Gunakan satu backend Supabase sebagai sumber data/auth tahap awal; hindari database ganda.
6. Pertahankan desain tiga kolom yang sudah dirintis.
7. UI harus sederhana, profesional, modern, dan nyaman terutama di ponsel.
8. Media opsional: tidak ada media berarti tidak ada kotak media kosong.
9. Prototype harus hemat biaya, reliable, dan tidak buntu untuk ditingkatkan.
10. Sponsor/pendanaan dipertimbangkan setelah kelayakan produk dan kebutuhan infrastruktur dapat dibuktikan.

## 6. Prioritas kerja berikutnya

### Prioritas 1 — Audit sebelum integrasi
- Periksa `index.html`, semua CSS, semua JS, komponen, dan konfigurasi deployment.
- Petakan pemanggilan file, import, selector DOM, event, dan dependensi.
- Ambil versi terbaru repository `versibeta/media`; periksa editor, renderer, CSS, HTML, dan konfigurasi terkait.
- Susun tabel migrasi: sumber → target → dependensi → perubahan → risiko.

### Prioritas 2 — Integrasi Media Engine
- Integrasikan secara bertahap tanpa merusak desain yang ada.
- Pertahankan resolver TikTok dan preview editor yang sudah berfungsi di repository sumber.
- Pastikan artikel mendukung gambar, video, kombinasi, dan tanpa media.

### Prioritas 3 — Data dan Content Management
- Audit Supabase yang benar-benar digunakan.
- Dokumentasikan skema aktual sebelum mengubah tabel.
- Implementasikan autentikasi, peran, CRUD, draft, preview, dan publish secara bertahap.

### Prioritas 4 — Reliability
- Uji Android dan desktop.
- Uji semua variasi media dan kondisi error.
- Catat hasil uji, masalah terbuka, dan commit.

## 7. Aturan memperbarui dokumen ini

Setiap sesi kerja yang menghasilkan perubahan harus memperbarui:
- Status fitur: belum dimulai / dikerjakan / diterapkan / diuji / terverifikasi.
- File yang berubah dan alasan perubahan.
- Commit GitHub.
- Hasil pengujian dan perangkat/browser yang digunakan.
- Masalah terbuka dan satu langkah kerja berikutnya.

**Sumber kebenaran:** kode dan dokumen di repository. Percakapan baru harus memulai dari pemeriksaan status repository terbaru, bukan membuat ulang proyek dari asumsi.
