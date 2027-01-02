const $=(s,r=document)=>r.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=v=>v?new Date(v).toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'}):'—';
const canManage=role=>['admin','super_user'].includes(role);
function baseView(title,description){
 return '<section class="article-management"><div class="category-admin-toolbar"><div><p class="category-admin-kicker">DASHBOARD / REDAKSI</p><h1>'+title+'</h1><p class="muted">'+description+'</p></div></div><div class="article-management-controls"><input id="article-search" type="search" placeholder="Cari judul artikel…" aria-label="Cari artikel"><select id="article-status" aria-label="Filter status"><option value="">Semua status</option><option value="published">Published</option><option value="draft">Draft</option><option value="pending">Pending</option><option value="archived">Archived</option></select></div><div id="article-management-list" class="panel" aria-live="polite">Memuat data…</div></section>';
}
export async function showArticles(container,client,{role,rows=[],userId=''}={}){
 const canEdit=canManage(role);
 container.innerHTML=baseView('Manajemen Artikel','Kelola artikel dari Dashboard. Panel Redaksi di portal tetap tersedia sebagai jalan pintas.');
 const controls=container.querySelector('.article-management-controls');
 if(canEdit){const add=document.createElement('a');add.className='action primary-action';add.href='/?newArticle=1';add.textContent='+ Artikel Baru';controls.append(add)}
 const search=$('#article-search',container),status=$('#article-status',container),list=$('#article-management-list',container);
 let records=Array.isArray(rows)?rows.slice():[];
 if(!records.length){
  let q=client.from('news').select('*').order('created_at',{ascending:false}).limit(500);
  if(role==='editor'&&userId)q=q.eq('author_id',userId);
  const result=await q;
  if(result.error){list.textContent='Artikel tidak dapat dimuat: '+result.error.message;return}
  records=result.data||[];
 }
 const draw=()=>{
  const term=search.value.trim().toLocaleLowerCase(),st=status.value;
  const found=records.filter(x=>(!st||x.status===st)&&[x.title,x.category,x.author_name].some(v=>String(v||'').toLocaleLowerCase().includes(term)));
  list.innerHTML=found.length?found.map(x=>'<article class="article-management-row"><div class="article-management-copy"><strong>'+esc(x.title||'Tanpa judul')+'</strong><small>'+esc(x.category||'Umum')+' · '+esc(x.status||'draft')+' · '+date(x.updated_at||x.created_at)+'</small></div><div class="article-management-actions">'+(x.slug&&x.status==='published'?'<a class="action" href="/share/'+encodeURIComponent(x.slug)+'" target="_blank" rel="noopener">Lihat</a>':'')+(canEdit?'<a class="action" href="/?editArticle='+encodeURIComponent(x.id)+'">Edit</a><button class="action" type="button" data-delete-article="'+esc(x.id)+'">Hapus</button>':'')+'</div></article>').join(''):'<p class="muted">Tidak ada artikel yang cocok.</p>';
 };
 list.addEventListener('click',async event=>{const button=event.target.closest('[data-delete-article]');if(!button||!canEdit)return;const item=records.find(x=>String(x.id)===button.dataset.deleteArticle);if(!item||!confirm('Hapus artikel “'+(item.title||'Tanpa judul')+'”? Tindakan ini tidak dapat dibatalkan.'))return;button.disabled=true;const {error}=await client.from('news').delete().eq('id',item.id);if(error){alert('Gagal menghapus artikel: '+error.message);button.disabled=false;return}records=records.filter(x=>String(x.id)!==String(item.id));draw();});
 search.addEventListener('input',draw);status.addEventListener('change',draw);draw();
}
export async function showMediaLibrary(container,client,{role,rows=[],userId=''}={}){
 const canEdit=canManage(role);
 container.innerHTML='<section class="article-management"><div class="category-admin-toolbar"><div><p class="category-admin-kicker">DASHBOARD / BERKAS</p><h1>Media Library</h1><p class="muted">Media yang terhubung dengan artikel FixWebNews.</p></div></div><div class="article-management-controls"><input id="media-search" type="search" placeholder="Cari artikel atau jenis media…" aria-label="Cari media"><select id="media-type" aria-label="Filter jenis media"><option value="">Semua media</option><option value="image">Gambar</option><option value="video">Video / Embed</option></select></div><div id="media-management-list" class="panel" aria-live="polite">Memuat media…</div></section>';
 const search=$('#media-search',container),type=$('#media-type',container),list=$('#media-management-list',container);
 let records=Array.isArray(rows)?rows.slice():[];
 if(!records.length){let query=client.from('news').select('*').order('created_at',{ascending:false}).limit(500);if(role==='editor'&&userId)query=query.eq('author_id',userId);const result=await query;if(result.error){list.textContent='Media tidak dapat dimuat: '+result.error.message;return}records=result.data||[]}
 const assets=records.filter(x=>x.media_url||x.poster_url);
 const draw=()=>{
  const term=search.value.trim().toLocaleLowerCase(),kind=type.value;
  const found=assets.filter(x=>{
   const detected=(String(x.source_type||'').toLowerCase()==='image'||/\.(png|jpe?g|webp|gif|avif|svg)(\?|$)/i.test(x.media_url||''))?'image':'video';
   return (!kind||kind===detected)&&[x.title,x.category,x.source_type,x.media_url,x.poster_url].some(v=>String(v||'').toLocaleLowerCase().includes(term));
  });
  list.innerHTML=found.length?found.map(x=>'<article class="article-management-row"><div class="article-management-copy"><strong>'+esc(x.title||'Tanpa judul')+'</strong><small>'+esc(x.source_type||'poster')+' · '+(x.media_url?'Media utama':'Poster saja')+'</small><small class="media-url">'+esc(x.media_url||x.poster_url)+'</small></div><div class="article-management-actions">'+(canEdit?'<a class="action" href="/?editMedia='+encodeURIComponent(x.id)+'">Edit media</a>':'')+(x.slug&&x.status==='published'?'<a class="action" href="/share/'+encodeURIComponent(x.slug)+'" target="_blank" rel="noopener">Lihat artikel</a>':'')+'</div></article>').join(''):'<p class="muted">Belum ada media yang terhubung dengan artikel.</p>';
 };
 search.addEventListener('input',draw);type.addEventListener('change',draw);draw();
}
