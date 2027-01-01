import {showCategories} from './categories.js';
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {modules} from './dashboard-navigation.js';
const supabase=createClient('https://ftptfbgedkmxalaarfak.supabase.co','sb_publishable_MXWgT8BZUywM82IkehZmiQ_LItMKjAg',{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let role='',page='dashboard',rows=[];
const nav=$('#nav'),content=$('#content'),side=$('#side');
function closeMenu(){side.classList.remove('open');$('#overlay').hidden=true;$('#menu').setAttribute('aria-expanded','false')}
function render(){
 const available=modules.filter(m=>m.roles.includes(role));
 if(!available.some(m=>m.id===page))page='dashboard';
 nav.replaceChildren();
 for(const m of available){const b=document.createElement('button');b.textContent=m.label;b.className=m.id===page?'active':'';b.onclick=()=>{page=m.id;render();closeMenu()};nav.append(b)}
 if(page==='dashboard'){
 const count=s=>rows.filter(x=>x.status===s).length;
 content.innerHTML='<h1>Dashboard</h1><p class="muted">Ringkasan editorial · berita yang dapat dibaca akun ini</p><div class="stats">'+[['Total berita',rows.length],['Published',count('published')],['Draft',count('draft')],['Menunggu review',count('pending')+count('review')+count('pending_review')]].map(([n,v])=>'<div class="tile"><strong>'+v+'</strong>'+n+'</div>').join('')+'</div><section class="panel"><h2>Berita terbaru</h2>'+(rows.length?rows.slice(0,8).map(x=>'<p><b>'+esc(x.title)+'</b><br><span class="muted">'+esc(x.category)+' · '+esc(x.status)+'</span></p>').join(''):'<p>Belum ada berita yang dapat dibaca.</p>')+'</section><section class="panel"><h2>Akses cepat</h2><div class="actions" id="quick"></div></section>';
 for(const m of available.filter(m=>m.id!=='dashboard')){const b=document.createElement('button');b.className='action';b.textContent=m.label;b.onclick=()=>{page=m.id;render()};$('#quick').append(b)}
 }else{
 if(page==='kategori'){showCategories(content,supabase);return}
 const m=available.find(m=>m.id===page);content.innerHTML='<h1>'+esc(m.label)+'</h1>';
 const p=document.createElement('section');p.className='panel';
 if(page==='berita'&&['admin','super_user'].includes(role)){p.innerHTML='<p>Gunakan panel redaksi yang sudah tersedia untuk mengelola berita.</p><a class="action" href="/?panel=redaksi">Buka Panel Redaksi</a>'}
 else p.textContent='Modul ini belum dihubungkan ke tindakan pengelolaan.';
 content.append(p);
 }
}
async function init(){
 const account=$('#account'); const {data,error}=await supabase.auth.getSession();
 if(error||!data.session){account.innerHTML='Silakan <a href="/">kembali ke portal dan masuk</a> untuk membuka dashboard.';return}
 const {data:profile,error:pe}=await supabase.from('profiles').select('*').eq('id',data.session.user.id).maybeSingle();
 if(pe||!profile||profile.is_banned||!['editor','admin','super_user'].includes(profile.role)){account.innerHTML='Dashboard tidak tersedia untuk akun ini. <a href="/">Kembali ke portal</a>';return}
 role=profile.role;account.textContent=(profile.full_name||data.session.user.email||'Pengguna')+' · '+role;
 let query=supabase.from('news').select('id,title,category,status,created_at,author_id').order('created_at',{ascending:false});
 if(role==='editor')query=query.eq('author_id',data.session.user.id);
 const result=await query;
 if(result.error){content.innerHTML='<p>Gagal memuat berita: '+esc(result.error.message)+'</p>';return}
 rows=result.data||[];render();
}
$('#menu').onclick=()=>{side.classList.add('open');$('#overlay').hidden=false;$('#menu').setAttribute('aria-expanded','true')};
$('#close').onclick=closeMenu;$('#overlay').onclick=closeMenu;document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()});
init().catch(e=>{$('#account').textContent='Gagal memuat dashboard: '+e.message});
