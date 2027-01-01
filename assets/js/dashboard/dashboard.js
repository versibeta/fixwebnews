import {modules} from './dashboard-navigation.js';
const $=s=>document.querySelector(s);
let role='super_user',page='dashboard';
const nav=$('#nav'),content=$('#content'),side=$('#side');
function closeMenu(){side.classList.remove('open');$('#overlay').hidden=true;$('#menu').setAttribute('aria-expanded','false')}
function render(){
 const available=modules.filter(m=>m.roles.includes(role));
 if(!available.some(m=>m.id===page))page='dashboard';
 nav.replaceChildren();
 for(const m of available){const b=document.createElement('button');b.textContent=m.label;b.className=m.id===page?'active':'';b.onclick=()=>{page=m.id;render();closeMenu()};nav.append(b)}
 if(page==='dashboard'){
 content.innerHTML='<h1>Dashboard</h1><p class="muted">Ringkasan editorial</p><div class="stats">'+['Total berita','Published','Draft','Menunggu review'].map(x=>'<div class="tile"><strong>—</strong>'+x+'</div>').join('')+'</div><section class="panel"><h2>Berita terbaru</h2><p class="muted">Data berita belum dihubungkan.</p></section><section class="panel"><h2>Akses cepat</h2><div class="actions" id="quick"></div></section>';
 for(const m of available.filter(m=>m.id!=='dashboard')){const b=document.createElement('button');b.className='action';b.textContent=m.label;b.onclick=()=>{page=m.id;render()};$('#quick').append(b)}
 }else{const m=available.find(m=>m.id===page);content.replaceChildren();const h=document.createElement('h1');h.textContent=m.label;content.append(h);const p=document.createElement('p');p.className='panel';p.textContent='Modul ini masih berupa pratinjau. Integrasi data dan tindakan belum diaktifkan.';content.append(p)}
}
$('#role').onchange=e=>{role=e.target.value;render();closeMenu()};
$('#menu').onclick=()=>{side.classList.add('open');$('#overlay').hidden=false;$('#menu').setAttribute('aria-expanded','true')};
$('#close').onclick=closeMenu;$('#overlay').onclick=closeMenu;document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()});render();