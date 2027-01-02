import { attachWritingTools } from '../writing-tools.js';
const ALLOWED_TYPES = new Set(['youtube', 'drive', 'tiktok', 'instagram', 'facebook', 'mp4', 'image']);

export function extractFirstUrl(raw = '') {
  const match = String(raw || '').match(/https?:\/\/[^\s<>"']+/i);
  if (!match) return '';
  const cleaned = match[0].replace(/[),.;!?]+$/, '');
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function safeParseUrl(url) {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

function normalizeTikTokUrl(url) {
  const parsed = safeParseUrl(url);
  if (!parsed) return url;
  if (/^(?:vm|vt)\.tiktok\.com$/i.test(parsed.hostname)) {
    return `https://${parsed.hostname}${parsed.pathname}`;
  }
  return parsed.toString();
}

function normalizeFacebookWatchUrl(url) {
  const parsed = safeParseUrl(url);
  if (!parsed) return url;
  if (/facebook\.com$/i.test(parsed.hostname) && /\/share\//i.test(parsed.pathname)) {
    return `https://www.facebook.com${parsed.pathname}`;
  }
  return parsed.toString();
}

export function detectMediaSource(rawUrl = '', preferredType = '') {
  const url = extractFirstUrl(rawUrl);
  const hint = ALLOWED_TYPES.has(String(preferredType || '').toLowerCase())
    ? String(preferredType).toLowerCase()
    : '';

  if (!url) {
    return { source_type: hint || 'none', kind: 'empty', embedUrl: null, url: '', videoId: null };
  }

  const parsed = safeParseUrl(url);
  const host = (parsed?.hostname || '').toLowerCase();

  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i
  );
  if (ytMatch) {
    const videoId = ytMatch[1];
    return {
      source_type: 'youtube',
      kind: 'iframe',
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
      url,
      videoId,
    };
  }

  const drivePathMatch = url.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/i);
  const driveId =
    drivePathMatch?.[1] || (host.includes('drive.google.com') ? parsed?.searchParams.get('id') : null);
  if (driveId) {
    return {
      source_type: 'drive',
      kind: 'iframe',
      embedUrl: `https://drive.google.com/file/d/${driveId}/preview`,
      url,
      videoId: driveId,
    };
  }

  if (/\.(png|jpe?g|webp|gif|avif|svg)$/i.test(parsed?.pathname || url)) {
    return { source_type: 'image', kind: 'image', embedUrl: url, url, videoId: null };
  }

  if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(parsed?.pathname || url)) {
    return { source_type: 'mp4', kind: 'video', embedUrl: url, url, videoId: null };
  }

  if (/(?:^|\.)tiktok\.com$/i.test(host) || /^(?:vm|vt)\.tiktok\.com$/i.test(host)) {
    const ttMatch = url.match(/(?:video|photo)\/(\d+)/i);
    const videoId = ttMatch ? ttMatch[1] : null;
    return {
      source_type: 'tiktok',
      kind: videoId ? 'iframe' : 'link',
      embedUrl: videoId ? `https://www.tiktok.com/player/v1/${videoId}` : null,
      url: normalizeTikTokUrl(url),
      videoId,
    };
  }

  const igMatch = url.match(/instagram\.com\/(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i);
  if (igMatch) {
    const igKind = igMatch[1].toLowerCase() === 'p' ? 'p' : 'reel';
    const igCode = igMatch[2];
    return {
      source_type: 'instagram',
      kind: 'iframe',
      embedUrl: `https://www.instagram.com/${igKind}/${igCode}/embed`,
      url,
      videoId: igCode,
    };
  }

  if (host.includes('facebook.com') || host.includes('fb.watch')) {
    const cleanFb = normalizeFacebookWatchUrl(url);
    const isShortShare = host.includes('fb.watch') || /facebook\.com\/share\//i.test(cleanFb);
    return {
      source_type: 'facebook',
      kind: isShortShare ? 'link' : 'iframe',
      embedUrl: isShortShare
        ? null
        : `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(cleanFb)}&show_text=false`,
      url: cleanFb,
      videoId: null,
    };
  }

  return { source_type: hint || 'mp4', kind: 'link', embedUrl: null, url, videoId: null };
}

export async function resolveMediaSource(rawUrl = '', signal = null, preferredType = '') {
  const base = detectMediaSource(rawUrl, preferredType);
  if (base.source_type !== 'tiktok' || base.videoId || !base.url) return base;

  for (const fetcher of [
    async () => {
      const res = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(base.url)}`, {
        signal,
      });
      if (!res.ok) return null;
      const data = await res.json();
      const match = String(data?.html || '').match(/data-video-id="(\d+)"|video\/(\d+)/i);
      const vid = match ? match[1] || match[2] : null;
      if (vid) {
        return {
          ...base,
          kind: 'iframe',
          videoId: vid,
          embedUrl: `https://www.tiktok.com/player/v1/${vid}`,
          title: data?.title || '',
          author: data?.author_name || '',
          thumbnail: data?.thumbnail_url || '',
        };
      }
      return data?.thumbnail_url
        ? {
            ...base,
            kind: 'card',
            title: data?.title || '',
            author: data?.author_name || '',
            thumbnail: data.thumbnail_url,
          }
        : null;
    },
    async () => {
      const res = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(base.url)}`, {
        signal,
      });
      if (!res.ok) return null;
      const info = (await res.json())?.data;
      const vid = info?.id ? String(info.id) : null;
      return vid
        ? {
            ...base,
            kind: 'iframe',
            videoId: vid,
            embedUrl: `https://www.tiktok.com/player/v1/${vid}`,
            title: info?.title || '',
            author: info?.author?.nickname || info?.author?.unique_id || '',
            thumbnail: info?.cover || '',
          }
        : null;
    },
  ]) {
    try {
      const resolved = await fetcher();
      if (resolved) return resolved;
    } catch {
      // Lanjut fallback berikutnya
    }
  }

  return base;
}

function escapeHtmlFallback(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildMediaPreviewHtml(info, escapeHtml = escapeHtmlFallback) {
  if (!info || info.kind === 'empty') {
    return `<div class="preview-meta"><span>Opsional: kosongkan jika berita tanpa video, atau tempel tautan video.</span></div>`;
  }

  if (info.kind === 'image' && info.embedUrl) return `<img src="${escapeHtml(info.embedUrl)}" alt="Pratinjau gambar" style="max-width:100%;max-height:240px;object-fit:contain">`;

  if (info.kind === 'video' && info.embedUrl) {
    return `
      <video src="${escapeHtml(info.embedUrl)}" controls playsinline preload="metadata"></video>
      <div class="preview-meta"><span><strong>${escapeHtml(info.source_type.toUpperCase())}</strong></span><a href="${escapeHtml(info.url)}" target="_blank" rel="noopener noreferrer">Buka</a></div>
    `;
  }

  if (info.kind === 'iframe' && info.embedUrl) {
    return `
      <iframe src="${escapeHtml(info.embedUrl)}" loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
      <div class="preview-meta"><span><strong>${escapeHtml(info.source_type.toUpperCase())}</strong>${info.author ? ` • ${escapeHtml(info.author)}` : ''}</span><a href="${escapeHtml(info.url)}" target="_blank" rel="noopener noreferrer">Buka</a></div>
    `;
  }

  if (info.kind === 'card' && info.thumbnail) {
    return `
      <img src="${escapeHtml(info.thumbnail)}" alt="${escapeHtml(info.title || 'Pratinjau Media')}" style="width:100%;aspect-ratio:16/9;object-fit:cover;display:block;border-radius:10px;" referrerpolicy="no-referrer" />
      <div class="preview-meta"><span><strong>${escapeHtml(info.source_type.toUpperCase())}</strong>${info.title ? ` — ${escapeHtml(info.title)}` : ''}</span><a href="${escapeHtml(info.url)}" target="_blank" rel="noopener noreferrer">Buka</a></div>
    `;
  }

  return `
    <div class="preview-meta"><span><strong>${escapeHtml(info.source_type.toUpperCase())}</strong> (short link / embed dibatasi, tetap bisa di-Save)</span><a href="${escapeHtml(info.url)}" target="_blank" rel="noopener noreferrer">Buka</a></div>
  `;
}

export function renderMediaPreview(previewEl, info, escapeHtml = escapeHtmlFallback) {
  if (!previewEl) return;
  previewEl.innerHTML = buildMediaPreviewHtml(info, escapeHtml);
}

let activeModalState = null;

function cleanupModalListeners() {
  if (!activeModalState) return;
  const { form, btnCancel, btnClose, onSubmitHandler, onCancelHandler, onCloseHandler } =
    activeModalState;
  form?.removeEventListener('submit', onSubmitHandler);
  btnCancel?.removeEventListener('click', onCancelHandler);
  btnClose?.removeEventListener('click', onCloseHandler);
  activeModalState = null;
}

export function closeEditorModal() {
  const modal = document.getElementById('editorModal');
  const backdrop = document.getElementById('editorBackdrop');
  cleanupModalListeners();
  modal?.classList.add('hidden');
  backdrop?.classList.add('hidden');
}

export function openEditorModal({
  mode = 'create',
  categories = ['Nasional', 'Daerah', 'Ekonomi', 'Teknologi', 'Opini', 'Olahraga', 'Budaya'],
  categoryLabels = {},
  initialValues = {},
  onSubmit,
  uploadMedia,
} = {}) {
  const modal = document.getElementById('editorModal');
  const backdrop = document.getElementById('editorBackdrop');
  const titleEl = document.getElementById('editorModalTitle');
  const fieldsEl = document.getElementById('editorModalFields');
  const form = document.getElementById('editorModalForm');
  const btnCancel = document.getElementById('btnCancelEditorModal');
  const btnClose = document.getElementById('btnCloseEditorModal');

  if (!modal || !form || !fieldsEl) return;

  cleanupModalListeners();

  const isMediaOnly = mode === 'edit-media';
  if (titleEl) {
    titleEl.textContent =
      mode === 'create'
        ? 'Tambah Berita'
        : isMediaOnly
          ? 'Edit Media Berita'
          : 'Edit Berita';
  }

  const currentCat = initialValues.category || categories[0] || 'Nasional';
  const currentStatus = initialValues.status || 'published';
  const currentUrl = initialValues.media_url || '';
  const detectedInfo = detectMediaSource(currentUrl, initialValues.source_type);

  fieldsEl.innerHTML = `
    ${
      isMediaOnly
        ? ''
        : `
          <div class="field-row">
            <label for="editorTitle">Judul</label>
            <input id="editorTitle" name="title" type="text" required value="${escapeHtmlFallback(initialValues.title || '')}" />
          </div>
          <div class="field-row">
            <label for="editorSummary">Subjudul / Ringkasan</label>
            <textarea id="editorSummary" name="summary" rows="3" maxlength="300" placeholder="Penjelasan singkat di bawah judul">${escapeHtmlFallback(initialValues.summary || '')}</textarea>
          </div>
          <div class="field-row">
            <label for="editorCategory">Kategori</label>
            <select id="editorCategory" name="category">
              ${categories
                .map(
                  (c) =>
                    `<option value="${escapeHtmlFallback(c)}" ${c === currentCat ? 'selected' : ''}>${escapeHtmlFallback(categoryLabels[c] || c)}</option>`
                )
                .join('')}
            </select>
          </div>
          <div class="field-row">
            <label for="editorStatus">Status</label>
            <select id="editorStatus" name="status">
              <option value="published" ${currentStatus === 'published' ? 'selected' : ''}>Published</option>
              <option value="draft" ${currentStatus === 'draft' ? 'selected' : ''}>Draft</option>
              <option value="archived" ${currentStatus === 'archived' ? 'selected' : ''}>Archived</option>
            </select>
          </div>
          <div class="field-row">
            <label for="editorAuthor">Nama Penulis / Redaksi</label>
            <input id="editorAuthor" name="author_name" type="text" value="${escapeHtmlFallback(initialValues.author_name || '')}" />
          </div>
          <div class="field-row">
            <label for="editorFormat">Format Editorial</label>
            <select id="editorFormat" name="editorial_format">
              <option value="standard">Standar — artikel bebas</option>
              <option value="wwhf">What · Why · How · Fix</option>
            </select>
          </div>
          <div class="field-row">
            <label for="editorContentSource">Sumber Konten</label>
            <select id="editorContentSource"><option value="editor">Editor artikel</option><option value="html">HTML langsung</option><option value="url">URL halaman HTML</option></select>
          </div>
          <div class="field-row" id="editorHtmlFields" hidden>
            <label for="editorHtml">Kode HTML</label>
            <textarea id="editorHtml" rows="12" spellcheck="false" placeholder="Tempel kode HTML di sini">${escapeHtmlFallback(initialValues.content_html || '')}</textarea>
          </div>
          <div class="field-row" id="editorUrlFields" hidden>
            <label for="editorContentUrl">URL halaman HTML</label>
            <input id="editorContentUrl" type="url" placeholder="https://news.fixweb.id/project/..." value="${escapeHtmlFallback(initialValues.content_url || '')}" />
            <small>Gunakan halaman HTML pada domain FixWebNews di folder /project/.</small>
          </div>
          <div class="field-row" id="editorBodyFields">
            <label for="editorBody">Isi Berita</label>
            <div class="markdown-tools" id="editorStandardTools" aria-label="Format Markdown">
              <button type="button" data-md="bold"><b>B</b></button>
              <button type="button" data-md="italic"><i>I</i></button>
              <button type="button" data-md="heading">H2</button>
              <button type="button" data-md="quote">❝</button>
              <button type="button" data-md="image">Gambar</button>
              <button type="button" data-md="link">Link</button>
              
            </div>
            <textarea id="editorBody" name="body" rows="12" required>${escapeHtmlFallback(initialValues.body || initialValues.narration || '')}</textarea>
            <div id="editorWwhfFields" class="wwhf-editor" hidden></div><button type="button" id="editorTogglePreview" class="editor-preview-toggle">Pratinjau</button>
          </div>
          <div class="field-row">
            <label style="display:flex;align-items:center;gap:8px;">
              <input id="editorPinned" name="is_pinned" type="checkbox" ${initialValues.is_pinned ? 'checked' : ''} />
              Sematkan di atas (PIN)
            </label>
          </div>
        `
    }
    <div class="field-row">
      <label for="editorMediaUrl">Tautan Media (opsional)</label>
      <input id="editorMediaUrl" name="media_url" type="url" placeholder="https://..." value="${escapeHtmlFallback(currentUrl)}" />
    </div>
    <div class="field-row"><label for="editorPosterUrl">URL gambar utama / poster (opsional)</label><input id="editorPosterUrl" type="url" placeholder="https://.../gambar.jpg" value="${escapeHtmlFallback(initialValues.poster_url || '')}" /></div>
    ${typeof uploadMedia === 'function' ? `<div class="field-row">
      <label for="editorUpload">Upload gambar atau video dari perangkat</label>
      <input id="editorUpload" type="file" accept="image/*,video/*" />
      <small>Pilih gambar atau video untuk pratinjau. Upload dilakukan saat Simpan.</small>
      <div id="editorUploadStatus" role="status" aria-live="polite"></div>
    </div>` : ''}
    <div id="editorMediaPreview" class="media-preview-box">${buildMediaPreviewHtml(detectedInfo)}</div>
  `;

  const sourceSelect = fieldsEl.querySelector('#editorContentSource');
  const htmlFields = fieldsEl.querySelector('#editorHtmlFields');
  const urlFields = fieldsEl.querySelector('#editorUrlFields');
  const bodyFields = fieldsEl.querySelector('#editorBodyFields');
  const htmlInput = fieldsEl.querySelector('#editorHtml');
  const contentUrl = fieldsEl.querySelector('#editorContentUrl');
  const syncSource = () => {
    const mode = sourceSelect?.value || 'editor';
    if (htmlFields) { htmlFields.hidden = mode !== 'html'; htmlFields.style.display = mode === 'html' ? '' : 'none'; }
    if (urlFields) { urlFields.hidden = mode !== 'url'; urlFields.style.display = mode === 'url' ? '' : 'none'; }
    if (bodyFields) { bodyFields.hidden = mode !== 'editor'; bodyFields.style.display = mode === 'editor' ? '' : 'none'; }
    if (htmlInput) { htmlInput.disabled = mode !== 'html'; htmlInput.required = mode === 'html'; }
    if (contentUrl) { contentUrl.disabled = mode !== 'url'; contentUrl.required = mode === 'url'; }
    const title = fieldsEl.querySelector('#editorTitle');
    if (title) {
      title.required = mode === 'editor';
      title.placeholder = mode === 'editor' ? 'Judul artikel' : 'Opsional — ambil dari HTML';
    }
    const body = fieldsEl.querySelector('#editorBody');
    if (body) { body.disabled = mode !== 'editor'; body.required = mode === 'editor' && fieldsEl.querySelector('#editorFormat')?.value !== 'wwhf'; }
    fieldsEl.querySelectorAll('[data-wwhf]').forEach(x => { x.disabled = mode !== 'editor'; });
  };
  if (sourceSelect) {
    sourceSelect.value = ['html','url'].includes(initialValues.content_source) ? initialValues.content_source : 'editor';
    sourceSelect.addEventListener('change', syncSource);
    syncSource();
  }
  const bodyInput = fieldsEl.querySelector('#editorBody');
  const previewToggle = fieldsEl.querySelector('#editorTogglePreview');
  const formatSelect = fieldsEl.querySelector('#editorFormat');
  let standardTools = fieldsEl.querySelector('#editorStandardTools');
  const wwhfFields = fieldsEl.querySelector('#editorWwhfFields');
  const sectionNames = ['WHAT','WHY','HOW','FIX'];
  const sectionHelp = {
    WHAT:{hint:'Apa yang terjadi?',desc:'Jelaskan fakta, peristiwa, atau persoalan utama.',tips:['Apa yang sebenarnya terjadi?','Siapa atau apa yang terlibat?','Di mana dan kapan?','Data atau fakta apa yang mendukung?']},
    WHY:{hint:'Mengapa hal tersebut terjadi?',desc:'Uraikan alasan, latar belakang, dan faktor penyebab.',tips:['Mengapa persoalan muncul?','Apa latar belakangnya?','Faktor apa yang memengaruhi?','Apa sumber pendukungnya?']},
    HOW:{hint:'Bagaimana prosesnya?',desc:'Terangkan proses, mekanisme, pihak yang terlibat, dan dampaknya.',tips:['Bagaimana proses berlangsung?','Siapa yang terlibat?','Apa dampaknya?','Apa bukti atau hasil pengamatannya?']},
    FIX:{hint:'Apa yang dapat diperbaiki?',desc:'Sampaikan solusi, alternatif, atau langkah perbaikan yang realistis.',tips:['Apa yang dapat dilakukan?','Siapa yang dapat berperan?','Bagaimana pelaksanaannya?','Apa manfaat yang diharapkan?']}
  };
  const parseWwhf = value => {
    const result = Object.fromEntries(sectionNames.map(name=>[name,'']));
    const re = /^##\s*(WHAT|WHY|HOW|FIX)\b[^\n]*\n?/gim;
    const matches = [...String(value||'').matchAll(re)];
    if (!matches.length) return null;
    matches.forEach((match,index)=>{
      const name=match[1].toUpperCase(), start=match.index+match[0].length;
      const end=index+1<matches.length?matches[index+1].index:String(value||'').length;
      result[name]=String(value||'').slice(start,end).trim();
    });
    return result;
  };
  const serializeWwhf = () => sectionNames.map(name=>'## '+name+' — '+sectionHelp[name].hint+'\n\n'+(wwhfFields.querySelector('[data-wwhf="'+name+'"]')?.value||'').trim()).join('\n\n');
  const initialBody=bodyInput?.value||'';
  const initialSections=parseWwhf(initialBody);
  if(formatSelect&&wwhfFields&&bodyInput){
    wwhfFields.innerHTML=sectionNames.map(name=>{
      const h=sectionHelp[name];
      return '<section class="wwhf-editor-section"><div class="wwhf-editor-heading"><label for="wwhf-'+name+'">'+name+'</label><button type="button" class="wwhf-help-trigger" data-wwhf-help="'+name+'" aria-expanded="false" aria-label="Panduan '+name+'">?</button><span>'+h.hint+'</span></div><div class="wwhf-help-popover" data-wwhf-popover="'+name+'" hidden><strong>'+h.desc+'</strong><ul>'+h.tips.map(t=>'<li>'+t+'</li>').join('')+'</ul></div><textarea id="wwhf-'+name+'" data-wwhf="'+name+'" rows="5" placeholder="Tuliskan bagian '+name+'...">'+escapeHtmlFallback(initialSections?.[name]||'')+'</textarea></section>';
    }).join('');
    formatSelect.value=initialValues.editorial_format==='wwhf' || (!initialValues.editorial_format && initialSections) ? 'wwhf' : 'standard';
    const syncMode=()=>{
      const structured=formatSelect.value==='wwhf';
      bodyInput.hidden=structured;
      bodyInput.required=!structured;
      wwhfFields.hidden=!structured;
      standardTools.hidden=structured;
      if(structured)bodyInput.value=serializeWwhf();
    };
    formatSelect.addEventListener('change',syncMode);
    wwhfFields.addEventListener('input',()=>{bodyInput.value=serializeWwhf()});
    wwhfFields.addEventListener('click',event=>{
      const trigger=event.target.closest('[data-wwhf-help]');
      if(!trigger)return;
      const name=trigger.dataset.wwhfHelp,pop=wwhfFields.querySelector('[data-wwhf-popover="'+name+'"]');
      const opening=pop.hidden;
      wwhfFields.querySelectorAll('.wwhf-help-popover').forEach(x=>x.hidden=true);
      wwhfFields.querySelectorAll('[data-wwhf-help]').forEach(x=>x.setAttribute('aria-expanded','false'));
      pop.hidden=!opening;trigger.setAttribute('aria-expanded',String(opening));
    });
    syncMode();
    // Keep inactive content fields out of browser validation.
    formatSelect.addEventListener('change', syncSource);
    syncSource();
  }
  let markdownPreview = null;
  if (bodyInput) {
    markdownPreview = document.createElement('div');
    markdownPreview.className = 'article-full-narration markdown-preview';
    markdownPreview.hidden = true;
    bodyInput.after(markdownPreview);
    previewToggle?.addEventListener('click', async () => {
      if (formatSelect?.value==='wwhf') bodyInput.value=serializeWwhf();
      if (markdownPreview.hidden) {
        const { renderMarkdown } = await import('../editorial-markdown.js');
        markdownPreview.innerHTML = renderMarkdown(bodyInput.value);
        markdownPreview.hidden = false; bodyInput.hidden = true;
        if(wwhfFields)wwhfFields.hidden=true;
        if(standardTools)standardTools.hidden=true;
        previewToggle.textContent = 'Tulis';
        if(standardTools)standardTools.hidden=true;
        const count=bodyInput.nextElementSibling;
        if(count?.classList.contains('writing-count'))count.hidden=true;
      } else {
        markdownPreview.hidden = true;
        const structured=formatSelect?.value==='wwhf';
        bodyInput.hidden=structured;
        if(wwhfFields)wwhfFields.hidden=!structured;
        if(standardTools)standardTools.hidden=structured;
        previewToggle.textContent = 'Pratinjau';
        const count=bodyInput.nextElementSibling;
        if(count?.classList.contains('writing-count'))count.hidden=structured;
      }
    });
    // Replace the legacy standard toolbar with the shared toolbar.
    standardTools?.remove();
    const standardBar=attachWritingTools(bodyInput);
    standardBar.id='editorStandardTools'; standardTools=standardBar;
    // Keep the existing mode switch targeting the new toolbar.
    const syncTools=()=>{
      const structured=formatSelect?.value==='wwhf';
      standardBar.hidden=structured || !markdownPreview.hidden;
      const count=bodyInput.nextElementSibling;
      if(count?.classList.contains('writing-count'))count.hidden=standardBar.hidden;
    };
    wwhfFields.querySelectorAll('[data-wwhf]').forEach(field=>attachWritingTools(field));
    formatSelect?.addEventListener('change',syncTools);
    previewToggle?.addEventListener('click',()=>{ if(!markdownPreview.hidden) syncTools(); });
    syncTools();
  }
  const mediaInput = fieldsEl.querySelector('#editorMediaUrl');
  const previewBox = fieldsEl.querySelector('#editorMediaPreview');
  const uploadInput = fieldsEl.querySelector('#editorUpload');
  const uploadStatus = fieldsEl.querySelector('#editorUploadStatus');
  const posterInput = fieldsEl.querySelector('#editorPosterUrl');
  let pendingFile = null;
  let localPreviewUrl = '';
  let uploading = false;
  const releasePreview = () => {
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    localPreviewUrl = '';
  };
  const showPoster = (url) => {
    previewBox.innerHTML = url
      ? `<img src="${escapeHtmlFallback(url)}" alt="Pratinjau gambar" style="max-width:100%;max-height:240px;object-fit:contain">`
      : '';
  };
  uploadInput?.addEventListener('change', () => {
    const file = uploadInput.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
      uploadStatus.textContent = 'Pilih gambar atau video.';
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      uploadStatus.textContent = 'Ukuran maksimum 50 MB.';
      uploadInput.value = '';
      return;
    }
    releasePreview();
    pendingFile = file;
    localPreviewUrl = URL.createObjectURL(file);
    mediaInput.value = '';
    posterInput.value = '';
    previewBox.innerHTML = file.type.startsWith('image/')
      ? `<img src="${localPreviewUrl}" alt="Pratinjau gambar" style="max-width:100%;max-height:240px;object-fit:contain">`
      : `<video src="${localPreviewUrl}" controls playsinline style="width:100%;max-height:240px"></video>`;
    uploadStatus.textContent = 'Pratinjau lokal — file akan diunggah saat Simpan.';
  });
  posterInput?.addEventListener('input', () => {
    releasePreview(); pendingFile = null;
    if (uploadInput) uploadInput.value = '';
    if (posterInput.value.trim()) mediaInput.value = '';
    showPoster(posterInput.value.trim());
    if (uploadStatus) uploadStatus.textContent = '';
  });
  if (posterInput?.value && !currentUrl) showPoster(posterInput.value);
  let latestSourceType = currentUrl ? detectedInfo.source_type : 'none';
  let previewTimer = null;
  let previewRequestId = 0;
  let previewAbortController = null;

  // Preview editor memakai resolver yang sama dengan halaman utama.
  // Ini penting untuk URL pendek TikTok (vm.tiktok.com / vt.tiktok.com).
  const updateEditorPreview = async (rawUrl) => {
    const requestId = ++previewRequestId;
    previewAbortController?.abort();
    previewAbortController = new AbortController();

    const cleanUrl = String(rawUrl || '').trim();
    if (!cleanUrl) {
      latestSourceType = 'none';
      renderMediaPreview(previewBox, detectMediaSource(''));
      return;
    }

    const basicInfo = detectMediaSource(cleanUrl);
    latestSourceType = basicInfo.source_type;
    previewBox.innerHTML = '<div class="preview-meta">Memuat pratinjau media…</div>';

    try {
      const resolvedInfo = await resolveMediaSource(
        cleanUrl,
        previewAbortController.signal
      );
      if (requestId !== previewRequestId || !previewBox?.isConnected) return;
      latestSourceType = resolvedInfo.source_type || basicInfo.source_type;
      renderMediaPreview(previewBox, resolvedInfo);
    } catch (error) {
      if (error?.name === 'AbortError' || requestId !== previewRequestId) return;
      renderMediaPreview(previewBox, basicInfo);
    }
  };

  mediaInput?.addEventListener('input', () => {
    const val = String(mediaInput.value || '').trim();
    releasePreview(); pendingFile = null;
    if (uploadInput) uploadInput.value = '';
    if (val) posterInput.value = '';
    // Batalkan preview lama segera saat pengguna mulai mengganti URL.
    previewRequestId++;
    previewAbortController?.abort();
    clearTimeout(previewTimer);

    if (!val) {
      updateEditorPreview('');
      return;
    }

    const info = detectMediaSource(val);
    latestSourceType = info.source_type;
    if (!extractFirstUrl(val)) {
      renderMediaPreview(previewBox, info);
      return;
    }

    // Tunggu sebentar agar tidak mengirim permintaan untuk setiap karakter.
    previewTimer = setTimeout(() => updateEditorPreview(val), 400);
  });

  // Saat mengedit media yang sudah tersimpan, muat juga preview awalnya.
  if (currentUrl) updateEditorPreview(currentUrl);

  const onSubmitHandler = async (e) => {
    e.preventDefault();
    if (uploading) return;
    if (pendingFile) {
      uploading = true;
      const submit = form.querySelector('[type="submit"]');
      if (submit) submit.disabled = true;
      uploadStatus.textContent = 'Mengunggah file…';
      try {
        const result = await uploadMedia(pendingFile);
        if (!result?.url) throw new Error('URL file tidak tersedia');
        if (result.type === 'image') {
          posterInput.value = result.url;
          mediaInput.value = '';
        } else {
          mediaInput.value = result.url;
          posterInput.value = '';
        }
        pendingFile = null;
        releasePreview();
        uploadStatus.textContent = 'Upload selesai. Menyimpan berita…';
      } catch (error) {
        uploadStatus.textContent = 'Upload gagal: ' + (error.message || error);
        return;
      } finally {
        uploading = false;
        if (submit) submit.disabled = false;
      }
    }
    const mediaUrl = String(mediaInput?.value || '').trim();
    const info = detectMediaSource(mediaUrl, latestSourceType);

    // HTML articles can supply their own title and description.
    const sourceMode = sourceSelect?.value || 'editor';
    if (!isMediaOnly && sourceMode !== 'editor') {
      const titleField = fieldsEl.querySelector('#editorTitle');
      const summaryField = fieldsEl.querySelector('#editorSummary');
      if (!titleField.value.trim() || !summaryField.value.trim()) {
        try {
          let markup = htmlInput?.value || '';
          if (sourceMode === 'url') {
            const url = new URL(contentUrl.value.trim());
            if (url.origin !== location.origin || !url.pathname.startsWith('/project/') || !url.pathname.toLowerCase().endsWith('.html')) throw new Error('URL tidak valid');
            const response = await fetch(url.href, { credentials: 'same-origin' });
            if (!response.ok) throw new Error('Halaman tidak ditemukan');
            markup = await response.text();
          }
          const doc = new DOMParser().parseFromString(markup, 'text/html');
          if (!titleField.value.trim()) titleField.value = (doc.querySelector('h1')?.textContent || doc.title || '').trim();
          if (!summaryField.value.trim()) summaryField.value = (doc.querySelector('meta[name="description"]')?.content || doc.querySelector('h1 + p')?.textContent || '').trim().slice(0, 300);
        } catch (error) {
          alert('Tidak dapat membaca HTML: ' + error.message);
          return;
        }
      }
      if (!titleField.value.trim()) { alert('Judul tidak ditemukan di HTML. Isi judul artikel terlebih dahulu.'); titleField.focus(); return; }
    }
    const values = isMediaOnly
      ? {
          ...initialValues,
          media_url: mediaUrl,
          source_type: mediaUrl ? info.source_type : 'none',
        }
      : {
          title: fieldsEl.querySelector('#editorTitle')?.value || '',
          summary: fieldsEl.querySelector('#editorSummary')?.value || '',
          category: fieldsEl.querySelector('#editorCategory')?.value || currentCat,
          status: fieldsEl.querySelector('#editorStatus')?.value || currentStatus,
          author_name: fieldsEl.querySelector('#editorAuthor')?.value || '',
          body: formatSelect?.value==='wwhf' ? serializeWwhf() : (fieldsEl.querySelector('#editorBody')?.value || ''),
          editorial_format: formatSelect?.value || 'standard',
          is_pinned: Boolean(fieldsEl.querySelector('#editorPinned')?.checked),
          media_url: mediaUrl,
          source_type: mediaUrl ? info.source_type : 'none',
        };

    values.content_source = sourceSelect?.value || 'editor';
    values.content_html = values.content_source === 'html' ? (htmlInput?.value || '') : null;
    values.content_url = values.content_source === 'url' ? String(contentUrl?.value || '').trim() : null;
    if (values.content_source === 'url') {
      try {
        const u = new URL(values.content_url);
        if (u.origin !== location.origin || !u.pathname.startsWith('/project/') || !u.pathname.toLowerCase().endsWith('.html')) throw new Error();
      } catch { alert('Gunakan URL HTML pada domain ini di folder /project/.'); return; }
    }
    values.poster_url = String(fieldsEl.querySelector('#editorPosterUrl')?.value || '').trim();
    if (typeof onSubmit === 'function') {
      await onSubmit(values);
    }
  };

  const onCancelHandler = () => { releasePreview(); closeEditorModal(); };
  const onCloseHandler = () => { releasePreview(); closeEditorModal(); };

  form.addEventListener('submit', onSubmitHandler);
  btnCancel?.addEventListener('click', onCancelHandler);
  btnClose?.addEventListener('click', onCloseHandler);

  activeModalState = {
    form,
    btnCancel,
    btnClose,
    onSubmitHandler,
    onCancelHandler,
    onCloseHandler,
  };

  backdrop?.classList.remove('hidden');
  modal.classList.remove('hidden');
}
