# Current Status — FixWebNews

**Tanggal pencatatan:** 1 Januari 2027  
**Repository utama:** `versibeta/fixwebnews`  
**Branch:** `main`  
**Tahap:** Prototype / integrasi awal

## 1. Tujuan
Membangun satu portal berita digital yang sederhana, profesional, mobile-first, nyaman dibaca, dan memiliki sistem editorial serta media yang dapat dikembangkan bertahap.

## 2. Keputusan produk terbaru
- Semua material dan pengembangan final dikonsolidasikan ke `versibeta/fixwebnews`.
- Materi dari `versibeta/fixweb` dan `versibeta/media` disalin dan diadaptasi; repository sumber tidak dipindahkan atau dihapus.
- Pertahankan desain majalah tiga kolom sebagai baseline.
- Arah visual awal: putih/netral, tipografi rapi, sedikit aksen, minim ornamen.
- Header: hamburger di kiri, brand di sebelahnya, login/profil di kanan.
- Artikel dapat berisi teks, gambar, video, kombinasi, atau tanpa media.
- Supabase tetap backend prototipe; video besar tidak otomatis disimpan/disalurkan melalui Supabase.

## 3. Perubahan yang sudah diterapkan di repository utama
### UI awal
- `components/header.html`: urutan header diubah menjadi hamburger kiri, brand, lalu akses akun kanan.
- `assets/css/refined-ui.css`: tema terang minimalis ditambahkan sebagai stylesheet lapisan, tanpa menghapus CSS editorial lama.
- `index.html`: memuat stylesheet tema terang dan stylesheet renderer media.

### Media Engine yang sudah disalin
Salinan berikut berasal dari `versibeta/media`:
- `assets/js/media/media-editor.js` — editor dan resolver media, termasuk resolver URL pendek TikTok.
- `assets/js/media/media-renderer.js` — renderer video, iframe, thumbnail, dan fallback.
- `assets/css/media/media-renderer.css` — gaya komponen media.

Commit sumber media yang dipertahankan:
- `4662a7494c16f7081624d612783ca34b8cef2aa4`
- `8cf9dbc2eca4e4b6e049f719aa3e28ffe5d051b9`

Commit integrasi:
- `41dc62a5acc236f42e88534c12536b2f0f9caa77`
- `2ce55134ea2983292c559eec8541f6397b97fe6d`
- `1c2cd74223401b1ad041fbb16aa77fa8afe4239b`
- `2c60c46ff55d7af55c16aa53d4ceb228e2b6eb0a`
- `8cf3fd94772ad3b6212dd28397ea467908962b2f`
- `fe22de71d2059ad4694396cc2fed51e4eeb69631`
- `140add8ceff9e7c90b4411b37cc2f50d7e648efd` — muat stylesheet renderer media.\n- `00f6c0b4ba3123441609f7bb0cb923436a52fc90` — urutkan stylesheet agar tema terang menjadi lapisan akhir.\n- `28e602d59ade46fc7a36591e24ea315bd8693674` — dokumentasikan konsolidasi tiga repository.

## 4. Belum terintegrasi / belum diverifikasi
- Media Editor belum dihubungkan ke alur admin/CRUD FixWebNews.
- Renderer sudah dipanggil dari headline beranda melalui `assets/js/main.js`.
- Fungsi video publishing dari `versibeta/fixweb/video/` (workflow FFmpeg, generate cover, Open Graph share page, dan manifest) belum disalin.
- Belum dilakukan pengujian browser langsung atas tema baru, hamburger, dropdown akun, drawer navigasi, dan media renderer.\n- `assets/js/main.js` sudah dibuat dan dirujuk oleh `index.html`; domain live belum dapat diverifikasi dari sesi ini karena akses DNS/jaringan ke `news.fixweb.id` gagal.
- Homepage sudah memiliki integrasi baca publik Supabase melalui `assets/js/main.js` dengan konfigurasi yang sama seperti repository `media`; CRUD/admin belum diintegrasikan.

## 5. Sumber modul dan strategi konsolidasi
| Repository sumber | Materi | Status |
|---|---|---|
| `versibeta/fixweb` | Video publishing, cover otomatis, metadata sosial, share pages, manifest | Akan disalin setelah audit dependensi |
| `versibeta/media` | Media editor, resolver, renderer, CSS | Tiga file inti sudah disalin |
| `versibeta/fixwebnews` | Portal utama, desain tiga kolom, header, dokumentasi | Repository pusat |

Repository sumber tetap utuh untuk referensi dan rollback. Tidak ada penghapusan atau pemindahan sumber.

## 6. Prioritas berikutnya
1. Uji tampilan homepage di desktop dan Android; perbaiki detail berdasarkan hasil nyata.
2. Hubungkan `renderMediaIntoSlot()` ke kartu/halaman artikel.
3. Hubungkan `openEditorModal()` ke halaman administrasi.
4. Audit dan salin workflow video dari FixWeb beserta dependensinya: FFmpeg, cover, share page, metadata Open Graph, manifest.
5. Satukan metadata artikel dan media tanpa membuat backend/database ganda.
6. Uji URL TikTok, YouTube, Instagram, Facebook, MP4/WebM, foto, dan artikel tanpa media.
7. Perbarui dokumen ini setiap ada perubahan dan hasil pengujian.


## 6A. Integrasi autentikasi dan panel redaksi (1 Januari 2027)
- Homepage memakai proyek Supabase yang sama dengan repo `media`; tidak membuat proyek/database baru.
- `assets/js/main.js` kini membaca sesi Supabase Auth, memuat profil berdasarkan `profiles.id = auth.user.id`, dan hanya menampilkan akses redaksi jika `role` bernilai `admin` atau `super_user` serta `is_banned = false`.
- Login menggunakan Google OAuth seperti aplikasi `media`, dengan redirect ke origin halaman aktif.
- Panel redaksi mendukung daftar berita, tambah, edit, hapus, dan refresh. Field isi berita dipetakan ke `news.narration` (bukan `body`).
- Pemeriksaan role di browser hanya untuk pengalaman antarmuka; keamanan operasi tetap wajib ditegakkan oleh RLS Supabase. Belum dilakukan perubahan policy/database.
- Pengguna perlu memastikan URL `https://news.fixweb.id/` sudah tercantum pada Supabase Auth > URL Configuration > Redirect URLs, dan Google provider aktif. Pengaturan dashboard ini belum dapat diverifikasi dari repository.

## 6B. Penyempurnaan frame media
- Renderer headline menambahkan kelas frame khusus untuk TikTok portrait (rasio 9:16), dengan lebar maksimum 420px, tinggi minimum 360px (420px pada mobile), mengikuti aturan frame 9:16 di repo media; video landscape tetap 16:9.
- Frame TikTok kini mengubah ukuran kontainer headline agar tidak dipaksa menjadi kotak landscape 16:9.
- Loading media menampilkan spinner animasi dan teks “Memuat video”; frame menggunakan radius, border halus, dan latar gelap.
- Perubahan ini sudah dikomit ke repository, tetapi belum diuji langsung di browser Android/desktop. Rasio akhir masih dapat dipengaruhi oleh player embed TikTok dan viewport perangkat.

## 7. Aturan verifikasi
Status "disalin" tidak sama dengan "terintegrasi". Status "terintegrasi" tidak sama dengan "teruji". Jangan menyatakan fitur berfungsi sebelum diuji pada halaman FixWebNews di browser/perangkat nyata.


## 6C. Berbagi berita dan Open Graph (implementasi awal)
- Tombol WhatsApp dan salin tautan ditambahkan ke headline, daftar berita terbaru, dan artikel pilihan.
- Tautan berbagi memakai URL kanonis `/share/{slug}`.
- Halaman share dirender melalui Netlify Edge Function agar crawler WhatsApp menerima Open Graph di HTML awal, bukan menunggu JavaScript browser.
- Edge Function membaca berita berstatus published dari tabel `public.news` memakai Supabase REST API dan publishable key yang memang bersifat publik; tidak menggunakan service_role.
- Thumbnail dicari dari `poster_url`, lalu TikTok oEmbed untuk sumber TikTok. Jika sumber tidak menyediakan thumbnail dan poster_url kosong, OG image belum tersedia; isi berita dan OG title/description tetap disediakan.
- Belum diverifikasi di deployment Netlify atau WhatsApp Android. Pengujian harus memastikan Edge Functions aktif dan RLS mengizinkan SELECT publik untuk berita published.


## 6D. Manajemen artikel, Media Library, dan WWHF (2 Januari 2027)
- Pengembangan dilakukan pada branch `feature/editorial-management-wwhf`; branch `main` belum diubah.
- Dashboard menghubungkan menu Manajemen Berita dan Media Library ke modul baru `assets/js/dashboard/article-management.js`.
- Manajemen Artikel menyediakan pencarian, filter status, lihat artikel terbit, shortcut artikel baru, edit, dan hapus untuk Admin/Super User. Editor dibatasi pada data artikel miliknya sesuai filter author_id dan tetap mengikuti RLS Supabase.
- Media Library menampilkan referensi media utama dan poster yang terhubung dengan artikel. Ini belum merupakan penjelajahan langsung seluruh objek Storage; tidak dibuat backend atau database media baru.
- Shortcut Dashboard membuka halaman portal dengan parameter internal untuk memanggil editor artikel/media yang sama di `assets/js/main.js`; Panel Redaksi tetap dipertahankan.
- Editor bersama kini menyediakan pilihan Format Editorial Standar atau What · Why · How · Fix. Setiap bagian WWHF memiliki ikon bantuan kontekstual dan area penulisan tersendiri. Konten disimpan dalam format Markdown di kolom narasi yang sudah digunakan, tanpa menambah kolom database.
- Renderer artikel mengenali heading Markdown `## WHAT`, `## WHY`, `## HOW`, dan `## FIX`, lalu menampilkan tab navigasi yang menuju bagian terkait. Bagian kosong tidak ditampilkan sebagai tab.
- Field subjudul/ringkasan ditambahkan ke editor dan ditampilkan di atas navigasi tab pada halaman artikel.
- CSS dashboard, editor, dan tab publikasi ditambahkan sebagai lapisan terpisah.
- Status: implementasi awal di branch pengembangan. Belum diuji di browser Android/desktop, belum diverifikasi terhadap seluruh kebijakan RLS/Storage dan belum layak digabung ke `main` sebelum pengujian.
