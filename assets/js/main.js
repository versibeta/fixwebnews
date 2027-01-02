import {readCategories, categoryDescendants, categoryTree, flattenCategories} from './categories.js';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { renderMediaIntoSlot } from './media/media-renderer.js';
import { openEditorModal, closeEditorModal, detectMediaSource } from './media/media-editor.js';

import { renderMarkdown, editorialToMarkdown } from './editorial-markdown.js';
const SUPABASE_URL = 'https://ftptfbgedkmxalaarfak.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_MXWgT8BZUywM82IkehZmiQ_LItMKjAg';
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});

const state = { session: null, profile: null, news: [] };
let categoryLabels = {};
let CATEGORIES = ['Nasional', 'Daerah', 'Ekonomi', 'Teknologi', 'Opini', 'Olahraga', 'Budaya', 'Liputan', 'Umum'];
const $ = (selector, root = document) => root.querySelector(selector);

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

function shareMarkup(item, compact = false) {
  const slug = item.slug || item.id;
  const shareUrl = `${window.location.origin}/share/${encodeURIComponent(slug)}`;
  const teaser = textExcerpt(item.summary || item.narration || 'Temukan fakta dan penjelasan selengkapnya dalam laporan FixWebNews.', 180);
  const shareText = `${item.title || 'Topik Utama FixWebNews'}\n\n${teaser}\n\nBaca selengkapnya di FixWebNews:\n${shareUrl}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  return `<div class="news-share-actions${compact ? ' is-compact' : ''}">
    <a class="news-share-whatsapp" href="${escapeHtml(whatsappUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Bagikan berita ke WhatsApp" title="Bagikan ke WhatsApp">
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 11.8a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5l1.3-4.3a8.5 8.5 0 1 1 15.7-4.4Z"/><path d="M9 8.1c-.3-.1-.6 0-.8.3-.5.6-.5 1.3-.2 2.1 1 2.5 2.9 4.4 5.4 5.4.8.3 1.5.3 2.1-.2.3-.2.4-.5.3-.8l-.4-1.1-1.9-.9-.8.8c-1.2-.5-2.1-1.4-2.6-2.6l.8-.8-.9-1.9Z"/></svg>
    </a>
    <button class="news-share-copy" type="button" data-copy-share="${escapeHtml(shareUrl)}" aria-label="Salin tautan berita" title="Salin tautan">
      <svg class="share-icon-link" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.1 0l3-3a5 5 0 0 0-7.1-7.1l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.1 0l-3 3a5 5 0 0 0 7.1 7.1l1.7-1.7"/></svg>
      <svg class="share-icon-check" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4 4L19 6"/></svg>
    </button>
    ${!compact && /^\/share\/[^/]+\/?$/.test(location.pathname) ? '<span class="discussion-action-slot"></span>' : ''}
  </div>`;
}

const isStaff = () => Boolean(state.profile && !state.profile.is_banned &&
  ['admin', 'super_user'].includes(state.profile.role));

function renderEmpty(target, message) {
  if (target) target.innerHTML = `<p class="article-summary">${escapeHtml(message)}</p>`;
}

function renderNarration(value = '') {
  return renderMarkdown(value);
}

function parseWwhfSections(value='') {
  const names=['WHAT','WHY','HOW','FIX'];
  const result=Object.fromEntries(names.map(name=>[name,'']));
  const re=/^##\s*(WHAT|WHY|HOW|FIX)\b[^\n]*\n?/gim;
  const matches=[...String(value||'').matchAll(re)];
  if(!matches.length)return null;
  matches.forEach((match,index)=>{
    const name=match[1].toUpperCase(),start=match.index+match[0].length;
    const end=index+1<matches.length?matches[index+1].index:String(value||'').length;
    result[name]=String(value||'').slice(start,end).trim();
  });
  return result;
}

function renderEditorial(item) {
  if (item.content_source === 'url' || item.content_source === 'html') {
    const frame = document.createElement('iframe');
    frame.title = item.title || 'Konten artikel';
    frame.className = 'editorial-html-frame';
    frame.setAttribute('sandbox', 'allow-scripts');
    if (item.content_source === 'html') {
      frame.srcdoc = item.content_html || '';
    } else {
      try {
        const url = new URL(item.content_url);
        if (url.origin !== location.origin || !url.pathname.startsWith('/project/') || !url.pathname.toLowerCase().endsWith('.html')) throw new Error();
        frame.src = url.href;
      } catch { return '<p>URL halaman HTML tidak valid.</p>'; }
    }
    frame.style.cssText = 'display:block;width:100%;height:calc(100dvh - 52px);border:0;background:white;';
    return `<section class="standalone-article" style="position:fixed;inset:0;z-index:9999;background:white;display:flex;flex-direction:column;">
      <div style="height:52px;flex:0 0 52px;display:flex;align-items:center;padding:0 16px;background:#fff;color:#171717;border-bottom:1px solid #ddd;">
        <button type="button" data-standalone-back style="border:1px solid #bbb;border-radius:6px;background:#fff;color:#171717;padding:8px 14px;cursor:pointer;font:inherit;">← Kembali ke FixWebNews</button>
      </div>${frame.outerHTML}</section>`;
  }
  const narration=String(item.narration||'');
  // Explicit format wins. Legacy rows without editorial_format retain heading-based detection.
  const format=item.editorial_format || null;
  const sections=format==='standard' ? null : parseWwhfSections(narration);
  if((format==='wwhf' || !format) && sections && Object.values(sections).some(value=>String(value).trim())){
    const labels={WHAT:'Apa yang sedang terjadi?',WHY:'Mengapa hal tersebut terjadi?',HOW:'Bagaimana prosesnya?',FIX:'Apa yang dapat diperbaiki?'};
    const names=['WHAT','WHY','HOW','FIX'];
    const tabs=names.map((name,index)=>'<button type="button" role="tab" aria-selected="'+(index===0?'true':'false')+'" class="editorial-tab'+(index===0?' is-active':'')+'" data-editorial-tab="'+name+'">'+name.charAt(0)+name.slice(1).toLowerCase()+'</button>').join('');
    const panels=names.map((name,index)=>'<section class="editorial-panel" role="tabpanel" data-editorial-panel="'+name+'"'+(index===0?'':' hidden')+'><h2>'+name.charAt(0)+name.slice(1).toLowerCase()+' <span class="editorial-panel-hint">— '+labels[name]+'</span></h2>'+(sections[name].trim()?renderNarration(sections[name]):'<p class="editorial-empty">Bagian ini belum diisi.</p>')+'</section>').join('');
    return '<nav class="editorial-tabs" data-editorial-tablist role="tablist" aria-label="Bagian artikel">'+tabs+'</nav><div class="editorial-tab-content">'+panels+'</div>';
  }
  const blocks = item.editorial_blocks;
  if (!Array.isArray(blocks) || !blocks.length) return renderNarration(narration);
  return blocks.map((b) => {
    if (!b || typeof b !== 'object') return '';
    const text = escapeHtml(b.text || '');
    const url = String(b.url || '');
    const safeUrl = /^https:\/\//i.test(url) ? escapeHtml(url) : '';
    if (b.type === 'image' && safeUrl) {
      const layout = ['left','right','wide','logo'].includes(b.layout) ? b.layout : 'wide';
      return `<figure class="editorial-figure editorial-${layout}"><img src="${safeUrl}" alt="${text}" loading="lazy" referrerpolicy="no-referrer">${b.caption ? `<figcaption>${escapeHtml(b.caption)}</figcaption>` : ''}</figure>`;
    }
    if (b.type === 'quote') return `<blockquote class="editorial-quote"><p>${text}</p>${b.credit ? `<cite>— ${escapeHtml(b.credit)}</cite>` : ''}</blockquote>`;
    if (b.type === 'heading') return `<h2 class="editorial-heading">${text}</h2>`;
    if (b.type === 'subheading') return `<p class="editorial-subheading">${text}</p>`;
    if (b.type === 'highlight') return `<p class="editorial-highlight">${text}</p>`;
    if (b.type === 'body') return renderNarration(item.narration || item.summary || '');
    if (b.type === 'paragraph') return renderNarration(b.text || '');
    return '';
  }).join('');
}

function renderAuthorCredit(item) {
  const name = item.author_name || 'Redaksi';
  // Email/avatar hanya ditampilkan bila disediakan sebagai metadata publik artikel.
  const email = String(item.author_email || '').trim();
  const avatarUrl = String(item.author_avatar_url || '').trim();
  const avatar = avatarUrl
    ? `<img src="${escapeHtml(avatarUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
    : '<span class="article-author-fallback" aria-hidden="true">♙</span>';
  const emailMarkup = email
    ? `<a class="article-author-email" href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>`
    : '<span class="article-author-email article-author-email-pending">Kontak redaksi</span>';
  return `<aside class="article-author-credit" aria-label="Identitas penulis">
    <div class="article-author-avatar">${avatar}</div>
    <div class="article-author-details">
      <span class="article-author-label">Ditulis oleh</span>
      <strong>${escapeHtml(name)}</strong>
      ${emailMarkup}
    </div>
  </aside>`;
}

function renderHeadline(item, isSharePage = false) {
  const article = $('.headline-article');
  if (!article) return;
  const cover = $('.headline-cover', article);
  const body = $('.article-body', article);
  if (cover) {
    cover.hidden = false;
    cover.innerHTML = '<div class="headline-media-slot"></div>';
    const slot = $('.headline-media-slot', cover);
    if (item.media_url && item.source_type && item.source_type !== 'none') {
      void renderMediaIntoSlot({ slot, url: item.media_url, sourceType: item.source_type });
    } else if (item.poster_url) {
      slot.innerHTML = `<img src="${escapeHtml(item.poster_url)}" alt="" loading="lazy">`;
    } else {
      cover.hidden = !isStaff();
    }
    if (isStaff()) {
      const edit = document.createElement('button');
      edit.type = 'button'; edit.className = 'news-media-edit';
      edit.textContent = item.media_url || item.poster_url ? '✎ Edit media' : '+ Tambah gambar / video';
      edit.setAttribute('aria-label', 'Edit media berita');
      edit.addEventListener('click', () => openMediaEditor(item));
      cover.append(edit);
    }
  }
  if (body) {
    const narration = String(item.narration || '').trim();
    const summary = item.summary || textExcerpt(narration, 220);
    const articleText = isSharePage
      ? `<p class="article-summary article-subtitle">${escapeHtml(summary)}</p>`
      : `<p class="article-summary">${escapeHtml(summary)}</p>`;
    body.innerHTML = `
      <span class="post-category">${escapeHtml(item.category || 'Umum')}</span>
      <h1>${isSharePage ? escapeHtml(item.title || 'Tanpa judul') : `<a class="news-title-link" href="/share/${encodeURIComponent(item.slug || item.id)}">${escapeHtml(item.title || 'Tanpa judul')}</a>`}</h1>
      ${articleText}
      ${isStaff() ? '<div class="article-editor-toolbar"><button type="button" class="news-body-edit" aria-label="Edit artikel">✎ Edit artikel</button></div>' : ''}
      ${isSharePage ? '<div class="article-full-narration">'+renderEditorial(item)+'</div>' : `<a class="article-read-link" href="/share/${encodeURIComponent(item.slug || item.id)}">Baca selengkapnya <span aria-hidden="true">→</span></a>`}
      <div class="article-meta"><span>${escapeHtml(item.author_name || 'Redaksi')}</span><span>·</span><span>${escapeHtml(formatDate(item.published_at || item.created_at))}</span></div>
      ${isSharePage ? renderAuthorCredit(item) : ''}
      ${shareMarkup(item)}
      ${isSharePage ? '<button type="button" class="article-back-top" aria-label="Kembali ke judul artikel" title="Kembali ke atas"><span aria-hidden="true">↑</span></button>' : ''}
    `;
    $('.news-body-edit', body)?.addEventListener('click', () => openNewsEditor(item));
    // Brand suggestions are private to the Super User; nothing is published automatically.
    if (isSharePage && state.profile?.role === 'super_user' && !state.profile?.is_banned) {
      const brands = [
        ['WhatsApp','whatsapp'], ['Google','google'], ['YouTube','youtube'],
        ['Instagram','instagram'], ['Facebook','facebook'], ['TikTok','tiktok'],
        ['Apple','apple'], ['Telegram','telegram'], ['Microsoft','microsoft']
      ];
      const original = editorialToMarkdown(item);
      const plain = String(item.narration || '').replace(/https?:\/\/[^\s)]+/g, '');
      const matches = brands.filter(([name, slug]) =>
        new RegExp('\\b' + name + '\\b', 'i').test(plain) &&
        !original.includes('/icons/' + slug + '.svg'));
      if (matches.length) {
        const box = document.createElement('div');
        box.className = 'brand-logo-suggestions';
        const heading = document.createElement('strong');
        heading.textContent = 'Saran logo merek';
        box.append(heading);
        matches.forEach(([name, slug]) => {
          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = '＋ Sematkan logo ' + name;
          button.addEventListener('click', () => {
            const logo = 'https://cdn.jsdelivr.net/npm/simple-icons@13/icons/' + slug + '.svg';
            const pattern = new RegExp('\\b' + name + '\\b', 'i');
            const proposed = original.replace(pattern, match => match + ' ![' + name + '](' + logo + ' "logo")');
            openNewsEditor(item, proposed);
          });
          box.append(button);
        });
        $('.article-editor-toolbar', body)?.after(box);
      }
    }

    if (isSharePage) {
      const discussion = document.createElement('section');
      discussion.className = 'news-discussion';
      body.append(discussion);
      import('./comments.js').then(({ mountComments }) => {
        if (discussion.isConnected) mountComments(discussion, { supabase, item, state, escapeHtml });
      }).catch(error => console.error('Diskusi gagal dimuat:', error));
    }

    const backTop=$('.article-back-top',body);
    backTop?.addEventListener('click',()=>{
      const target=body.querySelector('h1');
      target?.scrollIntoView({behavior:'smooth',block:'start'});
    });
    body.querySelectorAll('[data-editorial-tab]').forEach(tab=>tab.addEventListener('click',()=>{
      const name=tab.dataset.editorialTab;
      body.querySelectorAll('[data-editorial-tab]').forEach(button=>{
        const active=button===tab;
        button.classList.toggle('is-active',active);
        button.setAttribute('aria-selected',String(active));
      });
      body.querySelectorAll('[data-editorial-panel]').forEach(panel=>{
        panel.hidden=panel.dataset.editorialPanel!==name;
      });
    }));
  }
}

function renderLatest(items) {
  const list = $('.latest-list');
  if (!list) return;
  if (!items.length) return renderEmpty(list, 'Belum ada berita yang diterbitkan.');
  list.innerHTML = items.slice(0, 6).map((item) => `
    <article class="latest-item">
      <span class="post-category">${escapeHtml(item.category || 'Umum')}</span>
      <h3><a class="news-title-link" href="/share/${encodeURIComponent(item.slug || item.id)}">${escapeHtml(item.title || 'Tanpa judul')}</a></h3>
      <time>${escapeHtml(formatDate(item.published_at || item.created_at))}</time>
      ${shareMarkup(item, true)}
    </article>
  `).join('');
}

function renderSecondary(items, showAll = false, isSharePage = false) {
  const grid = $('.article-grid');
  if (!grid) return;
  const selected = showAll ? items : (isSharePage ? items.slice(0, 4) : items.slice(1, 5));
  if (!selected.length) return renderEmpty(grid, showAll ? 'Belum ada berita dalam kategori ini.' : 'Belum ada artikel pilihan lainnya.');
  if (showAll) {
    const mode = grid.dataset.viewMode || 'list';
    grid.className = 'article-grid category-article-list view-' + mode;
    grid.innerHTML = selected.map((item) => {
      const url = '/share/' + encodeURIComponent(item.slug || item.id);
      const hasPoster = Boolean(item.poster_url);
      const hasVideo = Boolean(item.media_url && item.source_type && item.source_type !== 'none');
      const media = hasPoster
        ? '<a class="category-thumb" href="' + url + '" aria-label="Baca artikel"><img src="' + escapeHtml(item.poster_url) + '" alt="" loading="lazy"></a>'
        : hasVideo
          ? '<a class="category-thumb category-video-thumb" href="' + url + '" aria-label="Buka video"><span aria-hidden="true">▶</span><small>VIDEO</small></a>'
          : '';
      return '<article class="category-article-row' + (!media ? ' no-media' : '') + '">' + media +
        '<div class="category-article-content"><span class="post-category">' + escapeHtml(item.category || 'Umum') + '</span>' +
        '<h3><a class="news-title-link" href="' + url + '">' + escapeHtml(item.title || 'Tanpa judul') + '</a></h3>' +
        '<p>' + escapeHtml(textExcerpt(item.summary || item.narration, 180)) + '</p>' +
        '<div class="category-article-meta"><time>' + escapeHtml(formatDate(item.published_at || item.created_at)) + '</time>' + shareMarkup(item, true) + '</div></div></article>';
    }).join('');
    return;
  }
  grid.className = 'article-grid home-view-' + (grid.dataset.viewMode || 'grid');
  grid.innerHTML = selected.map((item) => `
    <article class="small-article">
      <a class="article-cover news-cover-link" href="/share/${encodeURIComponent(item.slug || item.id)}" aria-label="Baca ${escapeHtml(item.title || 'berita')}">${item.poster_url ? `<img src="${escapeHtml(item.poster_url)}" alt="" loading="lazy">` : `<span>${escapeHtml(item.category || 'BERITA')}</span><strong>${escapeHtml(item.source_type && item.source_type !== 'none' ? item.source_type.toUpperCase() : 'FIXWEB NEWS')}</strong>`}</a>
      <div class="small-article-body"><span class="post-category">${escapeHtml(item.category || 'Umum')}</span>
        <h3><a class="news-title-link" href="/share/${encodeURIComponent(item.slug || item.id)}">${escapeHtml(item.title || 'Tanpa judul')}</a></h3>
        <p>${escapeHtml(textExcerpt(item.summary || item.narration, 130))}</p>${shareMarkup(item, true)}
      </div>
    </article>`).join('');
}

function arrangeCategoryPage(active) {
  const main = $('.main-content');
  const heading = main?.querySelector(':scope > .news-heading');
  const headline = main?.querySelector(':scope > .headline-article');
  const secondary = main?.querySelector(':scope > .secondary-section');
  if (!main || !heading || !headline || !secondary) return;
  if (active) {
    // Daftar kategori tampil lebih dahulu; Topik Utama tetap ada di bawahnya.
    main.append(secondary, heading, headline);
  } else {
    // Kembalikan urutan asli halaman utama.
    main.insertBefore(heading, secondary);
    main.insertBefore(headline, secondary);
  }
}

function setupCategoryViewControls() {
  const heading = $('.secondary-section .news-heading');
  const grid = $('.article-grid');
  if (!heading || !grid || heading.querySelector('.category-view-controls')) return;
  const controls = document.createElement('div');
  controls.className = 'category-view-controls';
  controls.setAttribute('aria-label', 'Pilihan tampilan artikel');
  controls.innerHTML = '<button type="button" data-view="list" aria-label="Tampilan daftar" title="Daftar"><span class="view-icon view-icon-list" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span></button><button type="button" data-view="grid" aria-label="Tampilan grid" title="Grid"><span class="view-icon view-icon-grid" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button><button type="button" data-view="compact" aria-label="Tampilan ringkas" title="Ringkas"><span class="view-icon view-icon-compact" aria-hidden="true"><i></i><i></i><i></i></span></button>';
  heading.append(controls);
  controls.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-view]');
    if (!button) return;
    grid.dataset.viewMode = button.dataset.view;
    controls.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    if (state.news.length) {
      const category = new URLSearchParams(location.search).has('category');
      const shared = /^\/share\/[^/]+\/?$/.test(location.pathname);
      const items = shared ? state.news.filter(item => item.slug !== decodeURIComponent(location.pathname.split('/')[2])) : state.news;
      renderSecondary(items, category, shared);
    }
    controls.querySelector('[data-view="' + button.dataset.view + '"]')?.setAttribute('aria-pressed', 'true');
  });
  const category = new URLSearchParams(location.search).has('category');
  const initial = category ? 'list' : 'grid';
  grid.dataset.viewMode = initial;
  controls.querySelector('[data-view="' + initial + '"]')?.setAttribute('aria-pressed', 'true');
}

async function loadNews() {
  const headline = $('.headline-article');
  headline?.setAttribute('aria-busy', 'true');
  try {
    const requestedCategory = new URLSearchParams(location.search).get('category');
    let categoryTitle = null;
    if (requestedCategory) {
      const categories = await readCategories(supabase);
      const category = categories.find(c => c.slug === requestedCategory && c.active);
      if (!category) throw new Error('Kategori tidak ditemukan atau nonaktif');
      categoryTitle = category.title;
      const ids = categoryDescendants(categories, category.id);
      const children = categories.filter(c => c.active && ids.has(c.id) && c.id !== category.id).map(c => c.title);
      document.title = category.title + ' | FixWebNews';
      const bar = $('.edition-bar span'); if (bar) bar.textContent = 'KATEGORI / ' + category.title;
      const home = $('.news-home');
      home?.classList.add('is-category-page');
      arrangeCategoryPage(true);
      const sectionTitle = $('.secondary-section .news-heading h2');
      if (sectionTitle) sectionTitle.textContent = category.title;
      var categoryNames = [category.title, ...children];
    } else {
      $('.news-home')?.classList.remove('is-category-page');
      arrangeCategoryPage(false);
    }
    let newsQuery = supabase.from('news').select('*').eq('status', 'published');
    if (categoryTitle) newsQuery = newsQuery.in('category', categoryNames);
    if (!categoryTitle) newsQuery = newsQuery.order('is_pinned', { ascending: false });
    const { data, error } = await newsQuery
      .order('published_at', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false }).limit(30);
    if (error) throw error;
    state.news = Array.isArray(data) ? data : [];
    if (!state.news.length) {
      if (categoryTitle) {
        renderEmpty($('.article-grid'), 'Belum ada berita dalam kategori ini.');
      } else {
        renderEmpty($('.latest-list'), 'Belum ada berita yang diterbitkan.');
        renderEmpty($('.article-body'), 'Belum ada berita utama.');
        renderEmpty($('.article-grid'), 'Belum ada artikel pilihan.');
      }
      return;
    }

    // Satu berita teratas berdasarkan is_pinned menjadi Topik Utama.
    // Urutan berikutnya ditampilkan sebagai berita terbaru dan artikel pilihan.
    const shareMatch = window.location.pathname.match(/^\/share\/([^/]+)\/?$/);
    if (shareMatch) {
      const requestedSlug = decodeURIComponent(shareMatch[1]);
      const { data: sharedItem, error: shareError } = await supabase.from('news')
        .select('*').eq('slug', requestedSlug).eq('status', 'published').maybeSingle();
      if (shareError) throw shareError;
      if (!sharedItem) {
        renderEmpty($('.article-body'), 'Berita yang dibagikan tidak ditemukan atau belum diterbitkan.');
        return;
      }
      document.title = `${sharedItem.title || 'FixWeb News'} | FixWebNews`;
      renderHeadline(sharedItem, true);
      const otherNews = state.news.filter((item) => item.id !== sharedItem.id);
      renderLatest(otherNews);
      setupCategoryViewControls();
      renderSecondary(otherNews, false, true);
    } else if (categoryTitle) {
      setupCategoryViewControls();
      renderLatest(state.news);
      renderSecondary(state.news, true);
      renderHeadline(state.news[0]);
    } else {
      setupCategoryViewControls();
      renderHeadline(state.news[0]);
      renderLatest(state.news);
      renderSecondary(state.news);
    }
  } catch (error) {
    console.error('FixWebNews gagal memuat berita:', error);
    const message = `Berita belum dapat dimuat: ${error.message || 'periksa koneksi dan RLS'}`;
    renderEmpty($('.latest-list'), message);
    renderEmpty($('.article-body'), message);
  } finally {
    headline?.removeAttribute('aria-busy');
  }
}

function ensureAdminUi() {
  if ($('#fixweb-admin-panel')) return;
  const panel = document.createElement('section');
  panel.id = 'fixweb-admin-panel';
  panel.className = 'fixweb-admin-panel';
  panel.hidden = true;
  panel.innerHTML = `
    <div class="fixweb-admin-head"><div><strong>Kelola Berita</strong><small>Panel redaksi</small></div>
      <div><button type="button" id="fixweb-add-news">+ Berita</button><button type="button" id="fixweb-close-admin" aria-label="Tutup">×</button></div>
    </div>
    <div id="fixweb-admin-list"><p>Memuat daftar berita…</p></div>`;
  document.body.append(panel);
  $('#fixweb-close-admin', panel).addEventListener('click', () => { panel.hidden = true; });
  $('#fixweb-add-news', panel).addEventListener('click', () => openNewsEditor());
  $('#fixweb-admin-list', panel).addEventListener('click', async (event) => {
    const button = event.target.closest('[data-news-action]');
    if (!button || !isStaff()) return;
    const item = state.news.find((row) => String(row.id) === button.dataset.id);
    if (!item) return;
    if (button.dataset.newsAction === 'edit') openNewsEditor(item);
    if (button.dataset.newsAction === 'delete') {
      if (!confirm('Hapus berita ini? Tindakan ini tidak dapat dibatalkan.')) return;
      const { error } = await supabase.from('news').delete().eq('id', item.id);
      if (error) return alert(`Gagal menghapus berita: ${error.message}`);
      await refreshAdmin();
      await loadNews();
    }
  });
}

async function refreshAdmin() {
  if (!isStaff()) return;
  const list = $('#fixweb-admin-list');
  if (!list) return;
  list.innerHTML = '<p>Memuat daftar berita…</p>';
  const { data, error } = await supabase.from('news').select('*')
    .order('created_at', { ascending: false }).limit(50);
  if (error) {
    list.innerHTML = `<p class="fixweb-admin-error">Tidak dapat membaca berita: ${escapeHtml(error.message)}</p>`;
    return;
  }
  state.news = Array.isArray(data) ? data : [];
  list.innerHTML = state.news.length ? state.news.map((item) => `
    <article class="fixweb-admin-row">
      <div><strong>${escapeHtml(item.title || 'Tanpa judul')}</strong><small>${escapeHtml(item.category || 'Umum')} · ${escapeHtml(item.status || 'draft')} · ${escapeHtml(formatDate(item.created_at))}</small></div>
      <div class="fixweb-admin-actions"><button type="button" data-news-action="edit" data-id="${escapeHtml(item.id)}">Edit</button><button type="button" data-news-action="delete" data-id="${escapeHtml(item.id)}">Hapus</button></div>
    </article>`).join('') : '<p>Belum ada berita.</p>';
}

// Public news media; write access is enforced by Storage RLS.
async function uploadNewsMedia(file) {
  if (!isStaff() || !state.session?.access_token) throw new Error('Silakan login sebagai admin.');
  if (file.size > 4 * 1024 * 1024) throw new Error('Ukuran maksimum 4 MB untuk upload ini.');
  const content = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(new Error('Gagal membaca file'));
    reader.readAsDataURL(file);
  });
  const res = await fetch('/.netlify/functions/upload-media', {
    method: 'POST',
    headers: {'Content-Type':'application/json', Authorization:'Bearer ' + state.session.access_token},
    body: JSON.stringify({type:file.type, content})
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.error || 'Upload GitHub gagal');
  return result;
}

async function openMediaEditor(item) {
  if (!isStaff()) return;
  openEditorModal({
    mode: 'edit-media', initialValues: item, uploadMedia: uploadNewsMedia,
    onSubmit: async (values) => {
      const mediaUrl = String(values.media_url || '').trim();
      const poster = String(values.poster_url || '').trim();
      const detected = mediaUrl ? detectMediaSource(mediaUrl, values.source_type) : { source_type: 'none' };
      const { data, error } = await supabase.from('news').update({
        media_url: mediaUrl || null, source_type: mediaUrl ? detected.source_type : 'none',
        poster_url: poster || null, updated_at: new Date().toISOString(), updated_by: state.session?.user?.id || null
      }).eq('id', item.id).select('id');
      if (error || !data?.length) return alert('Gagal menyimpan media: ' + (error?.message || 'Periksa izin Supabase.'));
      closeEditorModal(); await loadNews();
    }
  });
}

function openNewsEditor(item = null, proposedBody = null) {
  if (!isStaff()) return;
  openEditorModal({
    mode: item ? 'edit' : 'create',
    uploadMedia: uploadNewsMedia,
    categories: CATEGORIES,
    categoryLabels,
    initialValues: item ? { ...item, body: proposedBody ?? editorialToMarkdown(item) } : {
      title: '', category: 'Umum', body: '', narration: '', media_url: '',
      source_type: 'none', status: 'draft', author_name: state.profile?.full_name || 'Redaksi',
      is_pinned: false
    },
    onSubmit: async (values) => {
      const mediaUrl = String(values.media_url || '').trim();
      const detected = mediaUrl ? detectMediaSource(mediaUrl, values.source_type) : { source_type: 'none' };
      const status = values.status || 'draft';
      const payload = {
        title: String(values.title || '').trim(),
        summary: String(values.summary || '').trim(),
        category: values.category || 'Umum',
        narration: String(values.body || '').trim(),
        editorial_format: values.editorial_format === 'wwhf' ? 'wwhf' : 'standard',
        content_source: values.content_source || 'editor',
        content_html: values.content_html || null,
        content_url: values.content_url || null,
        poster_url: String(values.poster_url || '').trim() || null,
        ...(item && String(values.body || '').trim() !== editorialToMarkdown(item).trim()
          ? { editorial_blocks: [{ type: 'body' }] } : {}),
        media_url: mediaUrl || null,
        source_type: mediaUrl ? (detected.source_type || 'mp4') : 'none',
        is_pinned: Boolean(values.is_pinned),
        status,
        published_at: status === 'published' ? (item?.published_at || new Date().toISOString()) : (item?.published_at || null),
        author_name: String(values.author_name || '').trim() || state.profile?.full_name || 'Redaksi',
        author_id: item?.author_id || state.session?.user?.id || null,
        updated_at: new Date().toISOString(),
        updated_by: state.session?.user?.id || null
      };
      const request = item
        ? supabase.from('news').update(payload).eq('id', item.id)
        : supabase.from('news').insert(payload);
      const { data, error } = await request.select('id');
      if (error || !data?.length) return alert(`Gagal menyimpan berita: ${error?.message || 'Periksa izin Supabase.'}`);
      closeEditorModal();
      await refreshAdmin();
      await loadNews();
    }
  });
}

async function handleDashboardEditorLink() {
  const params = new URLSearchParams(location.search);
  const create = params.get('newArticle') === '1';
  const editId = params.get('editArticle');
  const mediaId = params.get('editMedia');
  if (!create && !editId && !mediaId) return;
  if (!isStaff()) {
    alert('Akses editor langsung hanya tersedia untuk Admin dan Super User. Silakan gunakan jalur redaksi sesuai hak akses akun.');
    return;
  }
  // Hapus parameter setelah dibaca agar refresh tidak membuka editor berulang kali.
  history.replaceState({}, '', location.pathname + location.hash);
  if (create) { openNewsEditor(); return; }
  const { data, error } = await supabase.from('news').select('*').eq('id', editId || mediaId).maybeSingle();
  if (error || !data) {
    alert('Artikel atau media tidak dapat dibuka: ' + (error?.message || 'Data tidak ditemukan atau akses ditolak.'));
    return;
  }
  if (mediaId) await openMediaEditor(data);
  else openNewsEditor(data);
}

async function loadProfile() {
  const user = state.session?.user;
  if (!user) { state.profile = null; updateAccountUi(); if (state.news.length) await loadNews(); return; }
  const { data, error } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (error) {
    console.warn('Profil Supabase tidak dapat dibaca:', error.message);
    state.profile = null;
  } else {
    state.profile = data || null;
  }
  updateAccountUi();
  // Render again after role is known, including on the shared article page.
  if (state.news.length) await loadNews();
}

function updateAccountUi() {
  const toggle = $('#login-link');
  const dropdown = $('#user-dropdown');
  if (!toggle || !dropdown) return;
  const user = state.session?.user;
  const staff = isStaff();
  if (!user) {
    toggle.innerHTML = '<span aria-hidden="true">♙</span>';
    dropdown.innerHTML = '<div class="auth-dropdown-meta"><strong>Pengunjung</strong><small>Masuk atau buat akun FixWebNews</small></div><button type="button" data-auth-action="signin">Lanjutkan dengan Google</button><a href="/pages/auth/login/">Masuk dengan email</a><a href="/pages/auth/register/">Daftar sebagai Pengunjung</a>';
  } else {
    const profile = state.profile;
    const displayName = profile?.full_name || user.email || 'Pengguna';
    const avatar = profile?.avatar_url
      ? `<img src="${escapeHtml(profile.avatar_url)}" alt="" />`
      : `<span class="auth-avatar-fallback">${escapeHtml(displayName.slice(0, 1).toUpperCase())}</span>`;
    toggle.innerHTML = avatar;
    dropdown.innerHTML = `<div class="auth-dropdown-meta"><strong>${escapeHtml(displayName)}</strong><small>${escapeHtml(user.email || '')} · ${escapeHtml(profile?.role || 'reader')}</small></div>
      ${(!profile?.is_banned && ['editor','admin','super_user'].includes(profile?.role)) ? '<a href="/dashboard/">Dashboard</a>' : ''}${staff ? '<button type="button" data-auth-action="admin">Panel Redaksi</button>' : '<p class="auth-dropdown-note">Akun pembaca</p>'}
      <button type="button" data-auth-action="signout">Keluar</button>`;
  }
  dropdown.querySelectorAll('[data-auth-action]').forEach((button) => {
    button.addEventListener('click', async () => {
      dropdown.classList.remove('active');
      if (button.dataset.authAction === 'signin') {
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'google', options: { redirectTo: window.location.origin + window.location.pathname }
        });
        if (error) alert(`Gagal memulai login: ${error.message}`);
      }
      if (button.dataset.authAction === 'signout') {
        const { error } = await supabase.auth.signOut();
        if (error) alert(`Gagal keluar: ${error.message}`);
      }
      if (button.dataset.authAction === 'admin') {
        ensureAdminUi();
        const panel = $('#fixweb-admin-panel');
        panel.hidden = !panel.hidden;
        if (!panel.hidden) await refreshAdmin();
      }
    });
  });
}

async function initAuth() {
  const { data, error } = await supabase.auth.getSession();
  if (error) console.warn('Gagal membaca sesi login:', error.message);
  state.session = data?.session || null;
  await loadProfile();
  supabase.auth.onAuthStateChange((_event, session) => {
    state.session = session;
    // Hindari operasi Supabase di dalam callback auth; jalankan setelah callback selesai.
    setTimeout(async () => { await loadProfile(); }, 0);
  });
}

document.addEventListener('click', async (event) => {
  const back = event.target.closest('[data-standalone-back]');
  if (back) {
    // Kembali ke halaman asal dan mulai dari bagian paling atas.
    let target = new URL('/', location.origin);
    try {
      const ref = new URL(document.referrer);
      if (ref.origin === location.origin && ref.pathname !== location.pathname) target = ref;
    } catch {}
    target.hash = '';
    try { sessionStorage.setItem('fixwebnews:return-to-top', target.pathname + target.search); } catch {}
    location.assign(target.href);
    return;
  }
  const readMoreButton = event.target.closest('[data-expand-narration]');
  if (readMoreButton) {
    const fullNarration = readMoreButton.parentElement.querySelector('[data-full-narration]');
    if (fullNarration) {
      fullNarration.hidden = false;
      readMoreButton.remove();
    }
    return;
  }

  const copyButton = event.target.closest('[data-copy-share]');
  if (!copyButton) return;
  const url = copyButton.dataset.copyShare;
  try {
    await navigator.clipboard.writeText(url);
    copyButton.classList.add('is-copied');
    copyButton.setAttribute('aria-label', 'Tautan tersalin');
    copyButton.title = 'Tersalin';
    window.setTimeout(() => {
      copyButton.classList.remove('is-copied');
      copyButton.setAttribute('aria-label', 'Salin tautan berita');
      copyButton.title = 'Salin tautan';
    }, 1800);
  } catch {
    window.prompt('Salin tautan berita ini:', url);
  }
});

document.addEventListener('DOMContentLoaded', async () => {
  const year = $('#current-year');
  if (year) year.textContent = String(new Date().getFullYear());
  document.addEventListener('header:loaded', updateAccountUi);
  try {
    const categories = await readCategories(supabase);
    const flat = flattenCategories(categoryTree(categories));
    categoryLabels = Object.fromEntries(flat.map(c => [c.title, c.path.join(' / ')]));
    const names = flat.map(c => c.title);
    if (names.length) CATEGORIES = [...new Set([...names, ...CATEGORIES])];
  } catch (e) { console.warn('Kategori belum tersedia:', e.message); }
  await Promise.all([initAuth(), loadNews()]);
  await handleDashboardEditorLink();
  if (new URLSearchParams(location.search).get('panel') === 'redaksi' && isStaff()) {
    ensureAdminUi(); $('#fixweb-admin-panel').hidden = false; await refreshAdmin();
  }
  // Header dapat selesai dimuat sebelum atau sesudah auth.
  updateAccountUi();
});

// Setelah kembali dari artikel mandiri, tampilkan bagian atas halaman asal.
function restoreReturnToTop() {
  try {
    if (sessionStorage.getItem('fixwebnews:return-to-top') !== location.pathname + location.search) return;
    sessionStorage.removeItem('fixwebnews:return-to-top');
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    requestAnimationFrame(() => window.scrollTo(0, 0));
  } catch {}
}
window.addEventListener('pageshow', restoreReturnToTop);
if (document.readyState === 'complete') restoreReturnToTop();
