// Safe, lightweight editorial Markdown. Raw HTML is always escaped.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const url = s => { try { const u = new URL(s); return ['https:','http:'].includes(u.protocol) ? u.href : ''; } catch { return ''; } };
function inline(s) {
  const tokens = [];
  const hold = html => { tokens.push(html); return '\\u0000' + (tokens.length-1) + '\\u0000'; };
  // Only allow generated markup, never raw HTML.
  // Inline editorial logo: ![Brand](https://... "logo").
  s = String(s).replace(/!\[([^\]\n]+)\]\((https:\/\/[^\s)]+)\s+"logo"\)/g, (all, label, link) => {
    const src = url(link);
    return src ? hold('<img class="editorial-inline-logo" src="'+esc(src)+'" alt="'+esc(label)+'" loading="lazy" referrerpolicy="no-referrer">') : all;
  });
  s = String(s).replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, link) => {
    const href = url(link); return href ? hold('<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>') : _;
  });
  s = esc(s).replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>').replace(/\*([^*\n]+)\*/g,'<em>$1</em>');
  s = s.replace(/&lt;u&gt;([^\n]*?)&lt;\/u&gt;/g,'<u>$1</u>')
    .replace(/&lt;big&gt;([^\n]*?)&lt;\/big&gt;/g,'<span class="editorial-larger">$1</span>')
    .replace(/&lt;small&gt;([^\n]*?)&lt;\/small&gt;/g,'<small>$1</small>')
    .replace(/~~([^~\n]+)~~/g,'<s>$1</s>');
  return s.replace(/\\u0000(\d+)\\u0000/g, (_, n) => tokens[Number(n)] || '');
}
export function renderMarkdown(value = '') {
  const lines = String(value).replace(/\r/g,'').split('\n');
  let out = [], para = [], quote = [], list = [], listType = 'ul';
  let codeLines = null, codeFence = '', codeLanguage = '';
  const flush = () => {
    if(para.length) { out.push('<p class="article-narration-paragraph">'+inline(para.join('\n')).replace(/\n/g,'<br>')+'</p>'); para=[]; }
    if(quote.length) { out.push('<blockquote class="editorial-quote">'+quote.map(x=>'<p>'+inline(x)+'</p>').join('')+'</blockquote>'); quote=[]; }
    if(list.length) { out.push('<'+listType+'>'+list.map(x=>'<li>'+inline(x)+'</li>').join('')+'</'+listType+'>'); list=[]; listType='ul'; }
  };
  const emitCode = () => {
    const lang = codeLanguage ? ' class="language-'+esc(codeLanguage)+'"' : '';
    out.push('<pre class="editorial-code-block"><code'+lang+'>'+esc(codeLines.join('\n'))+'</code></pre>');
    codeLines = null; codeFence = ''; codeLanguage = '';
  };
  for(const line of lines) {
    let m;
    if(codeLines !== null) {
      const close = line.match(/^\s{0,3}(`{3,}|~{3,})\s*$/);
      if(close && close[1][0] === codeFence[0] && close[1].length >= codeFence.length) emitCode();
      else codeLines.push(line);
      continue;
    }
    if((m=line.match(/^\s{0,3}(`{3,}|~{3,})\s*([A-Za-z0-9_+-]*)\s*$/))) {
      flush(); codeFence=m[1]; codeLanguage=m[2]||''; codeLines=[]; continue;
    }
    if(!line.trim()) { flush(); continue; }
    if((m=line.match(/^(#{1,3})\s+(.+)$/))) { flush(); const n=m[1].length===3?3:2; out.push('<h'+n+' class="editorial-heading">'+inline(m[2])+'</h'+n+'>'); }
    else if((m=line.match(/^!\[([^\]]*)\]\((https?:\/\/[^\s)]+)(?:\s+"(left|right|wide|logo)")?\)\s*$/))) { flush(); const src=url(m[2]); if(src) out.push('<figure class="editorial-figure editorial-'+(m[3]||'wide')+'"><img src="'+esc(src)+'" alt="'+esc(m[1])+'" loading="lazy" referrerpolicy="no-referrer">'+(m[1]?'<figcaption>'+esc(m[1])+'</figcaption>':'')+'</figure>'); }
    else if((m=line.match(/^>\s?(.*)$/))) { if(para.length||list.length) flush(); quote.push(m[1]); }
    else if((m=line.match(/^\d+\.\s+(.+)$/))) { if(para.length||quote.length||(list.length&&listType!=='ol')) flush(); listType='ol'; list.push(m[1]); }
    else if((m=line.match(/^[-*]\s+(.+)$/))) { if(para.length||quote.length||(list.length&&listType!=='ul')) flush(); listType='ul'; list.push(m[1]); }
    else { if(quote.length||list.length) flush(); para.push(line); }
  }
  if(codeLines !== null) emitCode();
  flush(); return out.join('');
}
export function editorialToMarkdown(item) {
  const blocks=item?.editorial_blocks;
  if(!Array.isArray(blocks)||!blocks.length) return item?.narration || item?.summary || '';
  return blocks.map(b=>{
    if(!b || typeof b!=='object') return '';
    const t=String(b.text||'');
    if(b.type==='body') return item.narration||item.summary||'';
    if(b.type==='image' && url(b.url)) return '!['+String(b.caption||t).replace(/[\]\n]/g,' ')+']('+b.url+' "'+(['left','right','wide','logo'].includes(b.layout)?b.layout:'wide')+'")';
    if(b.type==='heading') return '## '+t;
    if(b.type==='subheading') return '### '+t;
    if(b.type==='quote') return '> '+t.replace(/\n/g,'\n> ')+(b.credit?'\n> — '+b.credit:'');
    if(b.type==='highlight') return '**'+t+'**';
    return t;
  }).filter(Boolean).join('\n\n');
}
