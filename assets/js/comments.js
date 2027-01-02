const link = document.createElement('link');
link.rel='stylesheet'; link.href='/assets/css/comments.css'; document.head.append(link);
export function mountComments(root,{supabase,item,state,escapeHtml:esc}) {
 const slug=item.slug; if(!slug) return;
 const slot=root.parentElement.querySelector('.discussion-action-slot');
 if(!slot) return;
 const toggle=document.createElement('button');
 toggle.type='button'; toggle.className='discussion-toggle';
 slot.replaceChildren(toggle);
 toggle.addEventListener('click',()=>{if(busy)return;open=!open;draw();if(open)void load();});
 let open=false, rows=[], reply=null, editing=null, busy=false, errorText='';
 const user=()=>state.session?.user;
 const staff=()=>!state.profile?.is_banned && ['editor','admin','super_user'].includes(state.profile?.role);
 const date=v=>new Date(v).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'});
 function draw(){
 toggle.setAttribute('aria-expanded',String(open));
 toggle.setAttribute('aria-label','Diskusi ('+rows.length+')');
 toggle.title='Diskusi ('+rows.length+')';
 toggle.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.8-4A8.5 8.5 0 1 1 21 11.5Z"/></svg>';
 root.innerHTML='<div class="discussion-content" '+(open?'':'hidden')+'></div>';
 if(!open)return;
 const content=root.querySelector('.discussion-content');
 const entry=c=>`<div class="discussion-entry"><div class="discussion-meta"><strong>${esc(c.author_name)}</strong> <small>${esc(date(c.created_at))}</small></div><p class="discussion-body">${esc(c.body)}</p><div class="discussion-actions">
 ${user()&&!c.parent_id?`<button data-action="reply" data-id="${esc(c.id)}">Balas</button>`:''}
 ${user()?.id===c.user_id?`<button data-action="edit" data-id="${esc(c.id)}">Edit</button>`:''}
 ${user()?.id===c.user_id||staff()?`<button data-action="delete" data-id="${esc(c.id)}">Hapus</button>`:''}</div></div>`;
 content.innerHTML=`<h2>Diskusi pembaca</h2>${user()?`<form class="discussion-form"><label for="discussion-text">${editing?'Edit komentar':reply?'Balas komentar':'Tulis komentar'}</label><textarea id="discussion-text" maxlength="2000" required rows="3" placeholder="Tulis tanggapan Anda…"></textarea><div class="discussion-actions"><button type="submit">Kirim</button>${reply||editing?'<button type="button" data-action="cancel">Batal</button>':''}</div></form>`:'<p>Masuk untuk ikut berdiskusi. <button data-action="login">Masuk dengan Google</button></p>'}
 <p class="discussion-message" role="status">${esc(errorText)}</p><div class="discussion-list">${rows.some(c=>!c.parent_id)?rows.filter(c=>!c.parent_id).map(c=>`<div class="discussion-thread">${entry(c)}<div class="discussion-replies">${rows.filter(r=>r.parent_id===c.id).map(entry).join('')}</div></div>`).join(''):'<p>Belum ada komentar.</p>'}</div>`;
 if(editing)root.querySelector('textarea').value=editing.body;
 }
 async function load(){
 const {data,error}=await supabase.from('news_comments').select('*').eq('news_slug',slug).order('created_at',{ascending:true});
 if(error){errorText='Diskusi belum tersedia: '+error.message;draw();return;}
 rows=data||[];errorText='';draw();
 }
 root.addEventListener('click',async e=>{
 const b=e.target.closest('[data-action]');if(!b||busy)return;
 const c=rows.find(x=>x.id===b.dataset.id);
 if(b.dataset.action==='login'){
 const {error}=await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}});
 if(error){errorText=error.message;draw();}
 }else if(b.dataset.action==='reply'&&c){reply=c.id;editing=null;errorText='';draw();root.querySelector('textarea')?.focus();}
 else if(b.dataset.action==='edit'&&c){editing=c;reply=null;errorText='';draw();root.querySelector('textarea')?.focus();}
 else if(b.dataset.action==='cancel'){reply=null;editing=null;errorText='';draw();}
 else if(b.dataset.action==='delete'&&c&&confirm('Hapus komentar ini beserta balasannya?')){
 busy=true;const {error}=await supabase.from('news_comments').delete().eq('id',c.id);busy=false;
 if(error){errorText=error.message;draw();}else{reply=null;editing=null;await load();}
 }
 });
 root.addEventListener('submit',async e=>{
 if(!e.target.matches('.discussion-form'))return;e.preventDefault();if(busy||!user())return;
 const body=root.querySelector('textarea').value.trim();if(!body)return;
 busy=true;const btn=e.target.querySelector('[type=submit]');btn.disabled=true;
 const result=editing?await supabase.from('news_comments').update({body}).eq('id',editing.id).select('id'):await supabase.from('news_comments').insert({news_slug:slug,user_id:user().id,parent_id:reply,body}).select('id');
 busy=false;btn.disabled=false;
 if(result.error||!result.data?.length){errorText=result.error?.message||'Komentar tidak tersimpan. Periksa izin akun.';root.querySelector('.discussion-message').textContent=errorText;return;}
 reply=null;editing=null;await load();
 });
 draw();void load();
}
