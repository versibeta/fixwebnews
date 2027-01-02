// Shared article writing toolbar. Markdown remains the stored format.
export function attachWritingTools(field) {
  const bar = document.createElement('div');
  bar.className = 'markdown-tools writing-tools';
  bar.setAttribute('role','toolbar');
  bar.setAttribute('aria-label','Format tulisan');
  const tools = [
    ['undo','↶','Urungkan'],['redo','↷','Ulangi'],
    ['bold','B','Tebal'],['italic','I','Miring'],['underline','U','Garis bawah'],
    ['strike','S','Coret'],['heading','H2','Subjudul'],['subheading','H3','Subjudul kecil'],
    ['larger','A+','Teks lebih besar'],['smaller','A−','Teks lebih kecil'],
    ['bullet','• List','Daftar poin'],['number','1. List','Daftar nomor'],
    ['quote','❝','Kutipan'],['code','</>','Blok kode'],['link','Link','Sisipkan tautan'],['image','Gambar','Sisipkan gambar']
  ];
  for (const [key,label,tip] of tools) {
    const b=document.createElement('button'); b.type='button'; b.textContent=label;
    b.title=tip; b.setAttribute('aria-label',tip); b.dataset.tool=key;
    b.addEventListener('mousedown',e=>e.preventDefault());
    b.addEventListener('click',()=>apply(key)); bar.append(b);
  }
  field.before(bar);
  const count=document.createElement('small'); count.className='writing-count'; field.after(count);
  const update=()=>{const v=field.value.trim();count.textContent=(v?v.split(/\s+/).length:0)+' kata · '+field.value.length+' karakter';};
  field.addEventListener('input',update); update();
  function apply(key) {
    field.focus();
    if(key==='undo'||key==='redo'){document.execCommand(key);update();return;}
    const a=field.selectionStart,b=field.selectionEnd,selected=field.value.slice(a,b);
    let before='',after='',sample='teks',line=false;
    switch(key){
      case 'bold': before='**';after='**';break;
      case 'italic': before='*';after='*';break;
      case 'underline': before='<u>';after='</u>';break;
      case 'strike': before='~~';after='~~';break;
      case 'larger': before='<big>';after='</big>';break;
      case 'smaller': before='<small>';after='</small>';break;
      case 'heading': before='## ';sample='Subjudul';line=true;break;
      case 'subheading': before='### ';sample='Subjudul kecil';line=true;break;
      case 'quote': before='> ';sample='Kutipan narasumber';line=true;break;
      case 'code': {
        const language=prompt('Bahasa kode (contoh: markdown, html, css, javascript, json). Kosongkan jika teks biasa:','text');
        if(language===null)return;
        const lang=language.trim().toLowerCase().replace(/[^a-z0-9_+-]/g,'');
        const fence=(selected.includes('```')?'\`\`\`\`':'\`\`\`');
        before=fence+lang+'\\n';after='\\n'+fence;sample='Tulis kode di sini';line=true;
        break;
      }
      case 'bullet': before='- ';sample='Poin';line=true;break;
      case 'number': before='1. ';sample='Poin';line=true;break;
      case 'link': case 'image': {
        const link=prompt(key==='image'?'URL gambar (https://...)':'URL tautan (https://...)');
        if(!link)return;
        try{const u=new URL(link);if(!['https:','http:'].includes(u.protocol))return;}catch{return;}
        const label=selected||prompt(key==='image'?'Keterangan gambar':'Teks tautan',key==='image'?'Keterangan gambar':'Sumber')||'';
        const safe=label.replace(/[\]\n\r]/g,' ');
        before=(key==='image'?'!':'')+'[';after=']('+link.trim()+(key==='image'?' "wide"':'')+')';sample=safe;
        if(key==='image')line=true;
        break;
      }
    }
    const value=(key==='link'||key==='image')?sample:(selected||sample);
    const prefix=line&&a>0&&field.value[a-1]!=='\n'?'\n':'';
    const suffix=line&&b<field.value.length&&field.value[b]!=='\n'?'\n':'';
    const insert=prefix+before+value+after+suffix;
    // insertText preserves the browser's undo history where supported.
    field.setSelectionRange(a,b);
    if(!document.execCommand('insertText',false,insert))field.setRangeText(insert,a,b,'end');
    field.setSelectionRange(a+prefix.length+before.length,a+prefix.length+before.length+value.length);
    field.dispatchEvent(new Event('input',{bubbles:true}));update();
  }
  field.addEventListener('keydown',e=>{
    if(!(e.ctrlKey||e.metaKey)||e.altKey)return;
    const k=e.key.toLowerCase();if(k==='b'||k==='i'||k==='u'){e.preventDefault();apply({b:'bold',i:'italic',u:'underline'}[k]);}
  });
  return bar;
}
