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

async function findThumbnail(item) {
  if (item.poster_url) return item.poster_url;
  if (item.source_type === "tiktok" && item.media_url) {
    try {
      const response = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(item.media_url)}`, {
        headers: { "user-agent": "Mozilla/5.0 FixWebNewsShareBot/1.0" }
      });
      if (response.ok) {
        const data = await response.json();
        if (data.thumbnail_url) return data.thumbnail_url;
      }
    } catch (error) {
      console.warn("TikTok oEmbed thumbnail unavailable", error);
    }
  }
  return "";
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
  const imageUrl = await findThumbnail(item);
  const mediaLink = item.media_url
    ? `<p class="media-link"><a href="${escapeHtml(item.media_url)}" rel="noopener noreferrer">Tonton sumber video ${escapeHtml(item.source_type || "")}</a></p>`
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
:root{color-scheme:light}*{box-sizing:border-box}body{margin:0;background:#f6f8fa;color:#24292f;font:16px/1.7 system-ui,-apple-system,Segoe UI,sans-serif}.wrap{max-width:820px;margin:32px auto;padding:0 16px}.brand{font-size:12px;font-weight:800;letter-spacing:2px;color:#57606a}.card{margin-top:14px;background:#fff;border:1px solid #d0d7de;border-radius:12px;overflow:hidden}.cover{display:block;width:100%;max-height:460px;object-fit:cover;background:#161b22}.content{padding:24px}.category{font-size:12px;font-weight:700;letter-spacing:1px;color:#57606a;text-transform:uppercase}.content h1{font:700 clamp(25px,5vw,38px)/1.25 Georgia,serif;margin:8px 0 14px}.summary{font-size:18px;color:#57606a}.story p{margin:0 0 1em}.actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:22px}.actions a{display:inline-block;padding:10px 15px;border-radius:7px;background:#16803c;color:white;text-decoration:none;font-weight:700}.actions a.secondary{background:#24292f}.media-link a{color:#0969da}.meta{color:#6e7781;font-size:13px;border-top:1px solid #d8dee4;padding-top:14px;margin-top:18px}
</style>
</head>
<body>
<main class="wrap">
<div class="brand">FIXWEB NEWS · BEYOND NEWS, TOWARDS SOLUTIONS</div>
<article class="card">
${imageTag}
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
