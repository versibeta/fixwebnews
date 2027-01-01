const SUPABASE_URL = "https://ftptfbgedkmxalaarfak.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_MXWgT8BZUywM82IkehZmiQ_LItMKjAg";
const SITE_URL = "https://news.fixweb.id";

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

async function resolveThumbnail(item) {
  if (item.poster_url) return item.poster_url;
  if (!item.media_url || (item.source_type || "").toLowerCase() !== "tiktok") return "";
  try {
    const response = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(item.media_url)}`, {
      headers: { "user-agent": "Mozilla/5.0 FixWebNewsShareBot/1.0" }
    });
    if (response.ok) {
      const data = await response.json();
      if (data.thumbnail_url) return data.thumbnail_url;
    }
  } catch (error) {
    console.warn("TikTok thumbnail unavailable", error);
  }
  try {
    const response = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(item.media_url)}`);
    if (response.ok) {
      const data = (await response.json())?.data;
      return data?.origin_cover || data?.cover || "";
    }
  } catch (error) {
    console.warn("TikTok thumbnail fallback unavailable", error);
  }
  return "";
}

export default async (request) => {
  const requestUrl = new URL(request.url);
  const slug = decodeURIComponent(requestUrl.pathname.replace(/^\/share\//, "").replace(/\/$/, ""));
  if (!slug || slug.includes("/")) return new Response("Not found", { status: 404 });

  const query = new URLSearchParams({
    select: "id,slug,title,summary,narration,source_type,media_url,poster_url,status",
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

  // Ambil homepage asli agar halaman sharing memakai seluruh layout, CSS,
  // header, navigasi, footer, dan modul pemutar video yang sama persis.
  let homepageResponse;
  try {
    homepageResponse = await fetch(SITE_URL, { headers: { "user-agent": "FixWebNewsShareRenderer/1.0" } });
  } catch {
    return new Response("Homepage unavailable", { status: 503 });
  }
  if (!homepageResponse.ok) return new Response("Homepage unavailable", { status: 502 });
  let html = await homepageResponse.text();

  const title = item.title || "FixWebNews";
  const description = String(item.summary || item.narration || "Baca laporan lengkap di FixWebNews.").replace(/\\s+/g, " ").trim().slice(0, 180);
  const canonical = `${SITE_URL}/share/${encodeURIComponent(item.slug)}`;
  const thumbnail = await resolveThumbnail(item);

  // Paksa format JPEG melalui image proxy agar OG image berupa JPG/JPEG.
  // Halaman berita tetap memakai URL cover asli dari database/media renderer.
  const ogImage = thumbnail
    ? `https://images.weserv.nl/?url=${encodeURIComponent(thumbnail)}&output=jpg&w=1200&h=630&fit=cover`
    : "";

  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)} | FixWebNews</title>`);
  html = html.replace(/<meta\s+name=["']description["'][^>]*>/i,
    `<meta name="description" content="${escapeHtml(description)}">`);
  const meta = [
    `<link rel="canonical" href="${escapeHtml(canonical)}">`,
    '<meta property="og:site_name" content="FixWebNews">',
    '<meta property="og:type" content="article">',
    `<meta property="og:title" content="${escapeHtml(title)}">`,
    `<meta property="og:description" content="${escapeHtml(description)}">`,
    `<meta property="og:url" content="${escapeHtml(canonical)}">`,
    ogImage ? `<meta property="og:image" content="${escapeHtml(ogImage)}"><meta property="og:image:secure_url" content="${escapeHtml(ogImage)}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${escapeHtml(title)}">` : "",
    `<meta name="twitter:card" content="${ogImage ? "summary_large_image" : "summary"}">`,
    `<meta name="twitter:title" content="${escapeHtml(title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(description)}">`,
    ogImage ? `<meta name="twitter:image" content="${escapeHtml(ogImage)}">` : ""
  ].filter(Boolean).join("\n");
  html = html.replace("</head>", `${meta}\n</head>`);

  return new Response(html, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=60, stale-while-revalidate=300",
      "x-content-type-options": "nosniff",
      "vary": "accept-encoding"
    }
  });
};
