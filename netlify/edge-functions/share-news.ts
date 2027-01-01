const SUPABASE_URL = "https://ftptfbgedkmxalaarfak.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_MXWgT8BZUywM82IkehZmiQ_LItMKjAg";
const SITE_URL = "https://news.fixweb.id";

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function paragraphHtml(value = "") {
  return String(value).split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean)
    .map((part) => `<p>${escapeHtml(part).replace(/\n/g, "<br>")}</p>`).join("\n");
}

async function resolveMedia(item) {
  const result = { thumbnail: item.poster_url || "", embedUrl: "", sourceUrl: item.media_url || "" };
  if (!item.media_url) return result;
  const url = item.media_url;
  const type = String(item.source_type || "").toLowerCase();

  if (type === "mp4" || /\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) {
    result.embedUrl = url;
    return result;
  }

  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i);
  if (yt) {
    result.embedUrl = `https://www.youtube-nocookie.com/embed/${yt[1]}`;
    return result;
  }

  const ig = url.match(/instagram\.com\/(?:reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i);
  if (ig) {
    const kind = /instagram\.com\/p\//i.test(url) ? "p" : "reel";
    result.embedUrl = `https://www.instagram.com/${kind}/${ig[1]}/embed`;
    return result;
  }

  if (type === "tiktok" || /tiktok\.com/i.test(url)) {
    try {
      const response = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`, {
        headers: { "user-agent": "Mozilla/5.0 FixWebNewsShareBot/1.0" }
      });
      if (response.ok) {
        const data = await response.json();
        if (!result.thumbnail && data.thumbnail_url) result.thumbnail = data.thumbnail_url;
        const id = String(data.html || "").match(/data-video-id="(\d+)"|player\/v1\/(\d+)/i);
        const videoId = id ? id[1] || id[2] : "";
        if (videoId) result.embedUrl = `https://www.tiktok.com/player/v1/${videoId}`;
      }
    } catch (error) {
      console.warn("TikTok oEmbed unavailable", error);
    }

    // Fallback for vm.tiktok.com short links when TikTok oEmbed does not resolve.
    if (!result.embedUrl || !result.thumbnail) {
      try {
        const response = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(url)}`, {
          headers: { "user-agent": "Mozilla/5.0 FixWebNewsShareBot/1.0" }
        });
        if (response.ok) {
          const data = (await response.json())?.data;
          const videoId = data?.id ? String(data.id) : "";
          if (!result.embedUrl && videoId) result.embedUrl = `https://www.tiktok.com/player/v1/${videoId}`;
          if (!result.thumbnail && data?.cover) result.thumbnail = data.cover;
          if (!result.thumbnail && data?.origin_cover) result.thumbnail = data.origin_cover;
        }
      } catch (error) {
        console.warn("TikTok fallback resolver unavailable", error);
      }
    }
  }

  if (type === "drive" || /drive\.google\.com/i.test(url)) {
    const drive = url.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/i);
    if (drive) result.embedUrl = `https://drive.google.com/file/d/${drive[1]}/preview`;
  }

  if (type === "facebook" || /facebook\.com|fb\.watch/i.test(url)) {
    if (!/facebook\.com\/share\//i.test(url) && !/fb\.watch/i.test(url)) {
      result.embedUrl = `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false`;
    }
  }
  return result;
}

export default async (request) => {
  const url = new URL(request.url);
  const slug = decodeURIComponent(url.pathname.replace(/^\/share\//, "").replace(/\/$/, ""));
  if (!slug || slug.includes("/")) return new Response("Not found", { status: 404 });

  const query = new URLSearchParams({
    select: "id,slug,title,category,summary,narration,source_type,media_url,poster_url,published_at,author_name",
    slug: `eq.${slug}`,
    status: "eq.published",
    limit: "1"
  });
  let response;
  try {
    response = await fetch(`${SUPABASE_URL}/rest/v1/news?${query}`, {
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
        Accept: "application/json"
      }
    });
  } catch {
    return new Response("News service unavailable", { status: 503 });
  }
  if (!response.ok) return new Response("News service unavailable", { status: 502 });
  const rows = await response.json();
  const item = rows?.[0];
  if (!item) return new Response("Berita tidak ditemukan", { status: 404 });

  const title = item.title || "FixWebNews";
  const description = item.summary || String(item.narration || "").slice(0, 220);
  const canonical = `${SITE_URL}/share/${encodeURIComponent(item.slug)}`;
  const media = await resolveMedia(item);
  const imageUrl = media.thumbnail;
  // Halaman share hanya menampilkan cover; tombol play membuka URL media asli.
  const mediaLink = item.media_url
    ? `<p class="media-link"><a href="${escapeHtml(item.media_url)}" target="_blank" rel="noopener noreferrer">Buka video asli di ${escapeHtml(item.source_type || "sumber")}</a></p>`
    : "";
  const imageTag = imageUrl
    ? `<a class="headline-cover share-cover" href="${escapeHtml(item.media_url || canonical)}" target="_blank" rel="noopener noreferrer" aria-label="Putar video sumber"><img class="cover" src="${escapeHtml(imageUrl)}" alt="${escapeHtml(title)}"><span class="play-badge" aria-hidden="true">▶</span></a>`
    : `<a class="headline-cover share-cover share-cover-placeholder" href="${escapeHtml(item.media_url || canonical)}" target="_blank" rel="noopener noreferrer"><span class="placeholder-brand">FIXWEB NEWS</span><span class="play-badge" aria-hidden="true">▶</span></a>`;
  const ogImage = imageUrl ? `<meta property="og:image" content="${escapeHtml(imageUrl)}"><meta property="og:image:secure_url" content="${escapeHtml(imageUrl)}"><meta name="twitter:image" content="${escapeHtml(imageUrl)}">` : "";
  const whatsappText = `${title}\n\n${description}\n\n${item.narration || ""}\n\nBaca selengkapnya: ${canonical}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;

  const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)} | FixWebNews</title>
<meta name="description" content="${escapeHtml(description)}">
<link rel="canonical" href="${escapeHtml(canonical)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Libre+Baskerville:wght@400;700&family=Source+Sans+3:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/css/style.css">
<link rel="stylesheet" href="/assets/css/header.css">
<link rel="stylesheet" href="/assets/css/navigation.css">
<link rel="stylesheet" href="/assets/css/home.css">
<link rel="stylesheet" href="/assets/css/refined-ui.css">
<meta property="og:site_name" content="FixWebNews">
<meta property="og:type" content="article">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:url" content="${escapeHtml(canonical)}">
${ogImage}
<meta name="twitter:card" content="${imageUrl ? "summary_large_image" : "summary"}">
<meta name="twitter:title" content="${escapeHtml(title)}">
<meta name="twitter:description" content="${escapeHtml(description)}">
<style>
:root{color-scheme:light}
.share-news-page{max-width:1400px;min-height:65vh}
.share-news-page .headline-article{max-width:980px;margin:0 auto}
.share-news-page .headline-cover{display:block;position:relative;width:100%;aspect-ratio:16/9;max-height:560px;overflow:hidden;background:#161b22}
.share-news-page .cover{display:block;width:100%;height:100%;max-height:560px;object-fit:cover;background:#161b22}
.share-news-page .play-badge{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:grid;place-items:center;width:76px;height:76px;padding-left:5px;border:2px solid rgba(255,255,255,.9);border-radius:50%;background:rgba(0,0,0,.68);color:#fff;font-size:30px;box-shadow:0 3px 18px rgba(0,0,0,.35)}
.share-news-page .share-cover:hover .play-badge{background:#0969da}
.share-news-page .share-cover-placeholder{display:grid;place-items:center;min-height:260px;background:linear-gradient(135deg,#182438,#303f55);color:#fff}
.share-news-page .placeholder-brand{font-size:24px;font-weight:800;letter-spacing:3px}
.share-news-page .article-body{padding:clamp(18px,3vw,34px)}
.share-news-page .article-body h1{font-family:"Libre Baskerville",Georgia,serif;font-size:clamp(26px,4vw,42px);line-height:1.25;margin:9px 0 14px}
.share-news-page .article-summary{font-size:18px;line-height:1.65;color:var(--news-muted);margin:0 0 20px}
.share-news-page .story{color:var(--news-text);font-size:17px;line-height:1.85;margin-top:18px}
.share-news-page .story p{margin:0 0 1.15em}
.share-news-page .article-meta{display:flex;flex-wrap:wrap;gap:8px;color:var(--news-muted);font-size:13px;border-top:1px solid var(--news-border);padding-top:14px;margin-top:22px}
.share-news-page .actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:22px}
.share-news-page .actions a{display:inline-flex;align-items:center;padding:10px 15px;border-radius:6px;background:#16803c;color:#fff;text-decoration:none;font-weight:700}
.share-news-page .actions a.secondary{background:var(--news-secondary);color:var(--news-text);border:1px solid var(--news-border)}
.share-news-page .media-link{margin-top:16px;font-size:14px}
.share-news-page .media-link a{color:var(--news-accent)}
@media(max-width:600px){.share-news-page{padding:10px 12px 24px}.share-news-page .headline-cover{aspect-ratio:9/16;max-height:520px}.share-news-page .cover{max-height:520px}.share-news-page .article-body{padding:16px}.share-news-page .story{font-size:16px;line-height:1.75}}
</style>
</head>
<body>
<a href="#main-content" class="skip-link">Skip to content</a>
<div id="header-placeholder"></div>
<div id="navigation-placeholder"></div>
<main id="main-content" class="news-home share-news-page">
<div class="edition-bar"><span>HOME / BERITA / BAGIKAN</span><span>FIXWEB NEWS</span></div>
<article class="headline-article">
${imageTag}
<div class="article-body">
<div class="post-category">${escapeHtml(item.category || "Berita")}</div>
<h1>${escapeHtml(title)}</h1>
<p class="article-summary">${escapeHtml(description)}</p>
<div class="story">${paragraphHtml(item.narration || description)}</div>
<div class="article-meta">Redaksi: ${escapeHtml(item.author_name || "FixWebNews")} · ${escapeHtml(item.published_at || "")}</div>
<div class="actions"><a href="${escapeHtml(whatsappUrl)}">Bagikan ke WhatsApp</a><a class="secondary" href="/">Kunjungi FixWebNews</a></div>
${mediaLink}
</div>
</article>
</main>
<footer class="news-footer"><strong>FIXWEB NEWS</strong><p>Beyond News, Towards Solutions.</p><small>© 2027 FixWeb News</small></footer>
<script src="/assets/js/header.js" defer></script>
<script src="/assets/js/navigation.js" defer></script>
</body>
</html>`;
  return new Response(html, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=60, stale-while-revalidate=300",
      "x-content-type-options": "nosniff"
    }
  });
};
