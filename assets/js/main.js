import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { renderMediaIntoSlot } from './media/media-renderer.js';

// Shared FixWeb Supabase project: reuses the existing media repository config.
const SUPABASE_URL = 'https://ftptfbgedkmxalaarfak.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_MXWgT8BZUywM82IkehZmiQ_LItMKjAg';
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});

const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (ch) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[ch]));

const formatDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric'
  }).format(date);
};

const textExcerpt = (value = '', max = 180) => {
  const text = String(value).trim();
  return text.length > max ? text.slice(0, max).trimEnd() + '…' : text;
};

function renderEmpty(target, message) {
  if (target) target.innerHTML = `<p class="article-summary">${escapeHtml(message)}</p>`;
}

function renderHeadline(item) {
  const article = document.querySelector('.headline-article');
  if (!article) return;
  const cover = article.querySelector('.headline-cover');
  const body = article.querySelector('.article-body');
  if (cover) {
    cover.innerHTML = '<div class="headline-media-slot"></div>';
    const slot = cover.querySelector('.headline-media-slot');
    if (item.media_url && item.source_type && item.source_type !== 'none') {
      void renderMediaIntoSlot({ slot, url: item.media_url, sourceType: item.source_type });
    } else if (item.poster_url) {
      slot.innerHTML = `<img src="${escapeHtml(item.poster_url)}" alt="" loading="lazy">`;
    } else {
      slot.innerHTML = '<div class="cover-art"><span class="cover-symbol">&lt;/&gt;</span><span class="cover-label">FIXWEB NEWS</span><strong>BEYOND NEWS</strong></div>';
    }
  }
  if (body) {
    const summary = item.summary || textExcerpt(item.narration, 220);
    body.innerHTML = `
      <span class="post-category">${escapeHtml(item.category || 'Umum')}</span>
      <h1>${escapeHtml(item.title || 'Tanpa judul')}</h1>
      <p class="article-summary">${escapeHtml(summary)}</p>
      <div class="article-meta"><span>${escapeHtml(item.author_name || 'Redaksi')}</span><span>·</span><span>${escapeHtml(formatDate(item.published_at || item.created_at))}</span></div>
      <div class="article-framework">What · Why · How · Fix</div>
    `;
  }
}

function renderLatest(items) {
  const list = document.querySelector('.latest-list');
  if (!list) return;
  if (!items.length) return renderEmpty(list, 'Belum ada berita yang diterbitkan.');
  list.innerHTML = items.slice(0, 6).map((item) => `
    <article class="latest-item">
      <span class="post-category">${escapeHtml(item.category || 'Umum')}</span>
      <h3>${escapeHtml(item.title || 'Tanpa judul')}</h3>
      <time>${escapeHtml(formatDate(item.published_at || item.created_at))}</time>
    </article>
  `).join('');
}

function renderSecondary(items) {
  const grid = document.querySelector('.article-grid');
  if (!grid) return;
  const selected = items.slice(1, 5);
  if (!selected.length) return renderEmpty(grid, 'Belum ada artikel pilihan lainnya.');
  grid.innerHTML = selected.map((item) => `
    <article class="small-article">
      <div class="article-cover"><span>${escapeHtml(item.category || 'BERITA')}</span><strong>${escapeHtml(item.source_type && item.source_type !== 'none' ? item.source_type.toUpperCase() : 'FIXWEB NEWS')}</strong></div>
      <div class="small-article-body">
        <span class="post-category">${escapeHtml(item.category || 'Umum')}</span>
        <h3>${escapeHtml(item.title || 'Tanpa judul')}</h3>
        <p>${escapeHtml(textExcerpt(item.summary || item.narration, 130))}</p>
      </div>
    </article>
  `).join('');
}

async function loadNews() {
  const headline = document.querySelector('.headline-article');
  if (headline) headline.setAttribute('aria-busy', 'true');
  try {
    const { data, error } = await supabase
      .from('news')
      .select('*')
      .eq('status', 'published')
      .order('is_pinned', { ascending: false })
      .order('published_at', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false })
      .limit(30);
    if (error) throw error;

    const items = Array.isArray(data) ? data : [];
    if (!items.length) {
      renderEmpty(document.querySelector('.latest-list'), 'Belum ada berita yang diterbitkan.');
      renderEmpty(document.querySelector('.article-body'), 'Belum ada berita utama.');
      renderEmpty(document.querySelector('.article-grid'), 'Belum ada artikel pilihan.');
      return;
    }
    renderHeadline(items[0]);
    renderLatest(items);
    renderSecondary(items);
    console.info(`FixWebNews: ${items.length} berita diterima dari Supabase.`);
  } catch (error) {
    console.error('FixWebNews gagal memuat berita dari Supabase:', error);
    const message = `Berita belum dapat dimuat dari database: ${error.message || 'periksa koneksi dan kebijakan RLS'}`;
    renderEmpty(document.querySelector('.latest-list'), message);
    renderEmpty(document.querySelector('.article-body'), message);
  } finally {
    if (headline) headline.removeAttribute('aria-busy');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const year = document.getElementById('current-year');
  if (year) year.textContent = String(new Date().getFullYear());
  loadNews();
});
