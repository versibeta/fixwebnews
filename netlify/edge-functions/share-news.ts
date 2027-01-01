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

  if (type === "mp4" || /\\.(mp4|webm|ogg)(\\?.*)?$/i.test(url)) {
    result.embedUrl = url;
    return result;
  }

  const yt = url.match(/(?:youtube\\.com\\/(?:watch\\?v=|shorts\\/|embed\\/|live\\/)|youtu\\.be\\/)([A-Za-z0-9_-]{6,})/i);
  if (yt) {
    result.embedUrl = `https://www.youtube-nocookie.com/embed/${yt[1]}`;
    return result;
  }

  const ig = url.match(/instagram\\.com\\/(?:reel|reels|p|tv)\\/([A-Za-z0-9_-]+)/i);
  if (ig) {
    const kind = /instagram\\.com\\/p\\//i.test(url) ? "p" : "reel";
    result.embedUrl = `https://www.instagram.com/${kind}/${ig[1]}/embed`;
    return result;
  }

  if (type === "tiktok" || /tiktok\\.com/i.test(url)) {
    try {
      const response = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`, {
        headers: { "user-agent": "Mozilla/5.0 FixWebNewsShareBot/1.0" }
      });
      if (response.ok) {
        const data = await response.json();
        if (!result.thumbnail && data.thumbnail_url) result.thumbnail = data.thumbnail_url;
        const id = String(data.html || "").match(/data-video-id="(\\d+)"|player\\/v1\\/(\\d+)/i);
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

  if (type === "drive" || /drive\\.google\\.com/i.test(url)) {
    const drive = url.match(/drive\\.google\\.com\\/file\\/d\\/([A-Za-z0-9_-]+)/i);
    if (drive) result.embedUrl = `https://drive.google.com/file/d/${drive[1]}/preview`;
  }

  if (type === "facebook" || /facebook\\.com|fb\\.watch/i.test(url)) {
    if (!/facebook\\.com\\/share\\//i.test(url) && !/fb\\.watch/i.test(url)) {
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
  const videoHtml = media.embedUrl
    ? (String(item.source_type).toLowerCase() === "mp4"
      ? `<div class="video-wrap"><video src="${escapeHtml(media.embedUrl)}" controls playsinline preload="metadata"></video></div>`
      : `<div class="video-wrap"><iframe src="${escapeHtml(media.embedUrl)}" title="Video berita ${escapeHtml(item.source_type || "")}" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>`)
    : "";
  const mediaLink = item.media_url
    ? `<p class="media-link"><a href="${escapeHtml(item.media_url)}" target="_blank" rel="noopener noreferrer">Buka video asli di ${escapeHtml(item.source_type || "sumber")}</a></p>`
    : "";
  const imageTag = imageUrl ? `<img class="cover" src="${escapeHtml(imageUrl)}" alt="${escapeHtml(title)}">` : "";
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
:root{color-scheme:light}*{box-sizing:border-box}body{margin:0;background:#f6f8fa;color:#24292f;font:16px/1.7 system-ui,-apple-system,Segoe UI,sans-serif}.wrap{max-width:820px;margin:32px auto;padding:0 16px}.brand{font-size:12px;font-weight:800;letter-spacing:2px;color:#57606a}.card{margin-top:14px;background:#fff;border:1px solid #d0d7de;border-radius:12px;overflow:hidden}.cover{display:block;width:100%;max-height:460px;object-fit:cover;background:#161b22}.video-wrap{position:relative;width:100%;aspect-ratio:9/16;max-width:460px;margin:0 auto;background:#000;overflow:hidden}.video-wrap iframe,.video-wrap video{display:block;width:100%;height:100%;min-height:460px;border:0;object-fit:contain;background:#000}.content{padding:24px}.category{font-size:12px;font-weight:700;letter-spacing:1px;color:#57606a;text-transform:uppercase}.content h1{font:700 clamp(25px,5vw,38px)/1.25 Georgia,serif;margin:8px 0 14px}.summary{font-size:18px;color:#57606a}.story p{margin:0 0 1em}.actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:22px}.actions a{display:inline-block;padding:10px 15px;border-radius:7px;background:#16803c;color:white;text-decoration:none;font-weight:700}.actions a.secondary{background:#24292f}.media-link a{color:#0969da}.meta{color:#6e7781;font-size:13px;border-top:1px solid #d8dee4;padding-top:14px;margin-top:18px}
</style>
</head>
<body>
<main class="wrap">
<div class="brand">FIXWEB NEWS · BEYOND NEWS, TOWARDS SOLUTIONS</div>
<article class="card">
${imageTag}
${videoHtml}
<div class="content">
<div class="category">${escapeHtml(item.category || "Berita")}</div>
<h1>${escapeHtml(title)}</h1>
<p class="summary">${escapeHtml(description)}</p>
<div class="story">${paragraphHtml(item.narration || description)}</div>
<div class="meta">Redaksi: ${escapeHtml(item.author_name || "FixWebNews")} · ${escapeHtml(item.published_at || "")}</div>
<div class="actions"><a href="${escapeHtml(whatsappUrl)}">Bagikan ke WhatsApp</a><a class="secondary" href="/">Kunjungi FixWebNews</a></div>
${mediaLink}
</div>
</article>
</main>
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
