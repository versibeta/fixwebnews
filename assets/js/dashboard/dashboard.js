import {showCategories} from './categories.js';
import {showArticles,showMediaLibrary} from './article-management.js';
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
 if(page==='berita'){showArticles(content,supabase,{role,rows,onChanged:async()=>{await init()}});return}
 if(page==='media'){showMediaLibrary(content,supabase,{role,rows});return}
 if(page==='pengguna'){showUsers();return}
 const m=available.find(m=>m.id===page);content.innerHTML='<h1>'+esc(m.label)+'</h1>';
 const p=document.createElement('section');p.className='panel';
 if(page==='berita'||page==='media')return;
 p.textContent='Modul ini belum dihubungkan ke tindakan pengelolaan.';
 content.append(p);
 }
}
async function showUsers(){
 content.innerHTML='<h1>Pengguna & Hak Akses</h1><p class="muted">Tahap 1 · melihat data pengguna (hanya baca). Belum ada perubahan peran atau status akun.</p><section class="stats"><div class="tile"><strong id="user-total">—</strong>Total pengguna terdeteksi</div><div class="tile"><strong id="user-shown">—</strong>Data ditampilkan</div></section><section class="panel"><label for="user-search"><b>Cari pengguna</b></label><input id="user-search" type="search" placeholder="Nama atau alamat email" style="display:block;width:100%;max-width:520px;padding:11px;margin:8px 0 16px;border:1px solid #bbb;border-radius:8px;font:inherit"><div id="user-list" aria-live="polite">Memuat daftar pengguna…</div><p class="muted" id="user-note">Data mengikuti izin baca Supabase untuk akun Super User.</p></section>';
 const list=$('#user-list'),search=$('#user-search');
 const {data,error,count}=await supabase.from('profiles').select('id,email,full_name,role,is_banned,created_at',{count:'exact'}).order('created_at',{ascending:false}).limit(500);
 if(error){list.innerHTML='<p role="alert">Daftar pengguna tidak dapat dibaca: '+esc(error.message)+'</p><p class="muted">Tahap ini tidak mengubah kebijakan database. Kita perlu memeriksa RLS tabel profiles sebelum membuka akses daftar pengguna.</p>';$('#user-note').textContent='Belum ada data yang ditampilkan.';return}
 const users=data||[];
 $('#user-total').textContent=Number.isFinite(count)?count:users.length;
 $('#user-shown').textContent=users.length;
 if(Number.isFinite(count)&&count>users.length)$('#user-note').textContent='Menampilkan 500 pengguna terbaru dari '+count+' akun. Pencarian saat ini berlaku pada data yang ditampilkan.';
 else $('#user-note').textContent='Jumlah mengikuti data yang dapat dibaca oleh akun ini melalui Supabase. Tidak ada data akun yang diubah.';
 const roleLabel={reader:'Pengunjung',visitor:'Pengunjung',editor:'Editor',admin:'Admin',super_user:'Super User'};
 const draw=()=>{
  const term=search.value.trim().toLocaleLowerCase();
  const filtered=users.filter(u=>[u.full_name,u.email,u.role].some(v=>String(v||'').toLocaleLowerCase().includes(term)));
  list.innerHTML=filtered.length?filtered.map(u=>'<article class="cat-row" style="align-items:flex-start"><div style="min-width:0"><b>'+esc(u.full_name||'Tanpa nama')+'</b><br><small>'+esc(u.email||'Email tidak tersedia')+'</small><br><small class="muted">Terdaftar: '+(u.created_at?esc(new Date(u.created_at).toLocaleDateString('id-ID')):'—')+'</small></div><div style="text-align:right;flex-shrink:0"><b>'+esc(roleLabel[u.role]||u.role||'Belum ditentukan')+'</b><br><small class="muted">'+(u.is_banned?'Diblokir':'Aktif')+'</small></div></article>').join(''):'<p class="muted">Tidak ada pengguna yang cocok.</p>';
 };
 search.addEventListener('input',draw);draw();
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
