import { resolveMediaSource } from './media-editor.js';

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
}

function renderFallback(slot, info, rawUrl, preferredType) {
  const url = info?.url || rawUrl;
  const label = String(info?.source_type || preferredType || 'media').toUpperCase();
  slot.innerHTML = `
    <div class="media-link-fallback">
      <span>Pratinjau ${escapeHtml(label)} tidak tersedia.</span>
      <a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">Buka media (${escapeHtml(label)})</a>
    </div>`;
}

export async function renderMediaIntoSlot(options = {}) {
  const slot = options.slot;
  if (!slot) return;
  const rawUrl = String(options.url || '').trim();
  const preferredType = String(options.sourceType || '').trim().toLowerCase();
  if (!rawUrl || preferredType === 'none') { slot.innerHTML = ''; return; }

  slot.innerHTML = '<div class="media-loading" role="status" aria-live="polite"><span class="media-spinner" aria-hidden="true"></span><span>Memuat video</span></div>';
  slot.classList.add('media-frame');
  slot.classList.remove('media-frame-tiktok', 'media-frame-landscape');
  const headlineCover = slot.closest('.headline-cover');
  headlineCover?.classList.remove('is-tiktok');
  // Set portrait geometry before resolving short TikTok URLs, so the loader
  // already occupies the same 9:16 frame as the original media application.
  if (preferredType === 'tiktok') {
    slot.classList.add('media-frame-tiktok');
    headlineCover?.classList.add('is-tiktok');
  }

  let info;
  try {
    info = await resolveMediaSource(rawUrl, null, preferredType);
  } catch (error) {
    console.warn('Resolusi sumber media gagal:', error);
    if (slot.isConnected) renderFallback(slot, { source_type: preferredType }, rawUrl, preferredType);
    return;
  }
  if (!slot.isConnected) return;

  if (info.source_type === 'tiktok') {
    slot.classList.add('media-frame-tiktok');
    slot.closest('.headline-cover')?.classList.add('is-tiktok');
  } else {
    slot.classList.add('media-frame-landscape');
  }

  if (info.kind === 'image' && info.embedUrl) {
    slot.innerHTML = `<img src="${escapeHtml(info.embedUrl)}" alt="Gambar berita" loading="lazy" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover">`;
    return;
  }
  if (info.kind === 'video' && info.embedUrl) {
    slot.innerHTML = `<video src="${escapeHtml(info.embedUrl)}" controls playsinline preload="metadata"></video>`;
    return;
  }
  if (info.kind === 'iframe' && info.embedUrl) {
    slot.innerHTML = `<iframe src="${escapeHtml(info.embedUrl)}" title="${escapeHtml(info.source_type || 'Media')}" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
    return;
  }
  if (info.kind === 'card' && info.thumbnail) {
    slot.innerHTML = `<a class="media-thumbnail-link" href="${escapeHtml(info.url || rawUrl)}" target="_blank" rel="noopener noreferrer"><img src="${escapeHtml(info.thumbnail)}" alt="${escapeHtml(info.title || 'Pratinjau Media')}" loading="lazy" referrerpolicy="no-referrer"></a>`;
    return;
  }
  renderFallback(slot, info, rawUrl, preferredType);
}
