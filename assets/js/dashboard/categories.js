import {readCategories,categoryTree,flattenCategories,categoryDescendants} from '../categories.js';
export async function showCategories(container,client){
 let rows=[];
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 async function refresh(){rows=await readCategories(client);draw()}
 function draw(){
 container.innerHTML='<h1>Kategori &amp; Navigasi</h1><p>Atur kelompok dan kategori yang tampil di menu portal.</p><button class="action" id="cat-new">+ Tambah kategori</button><div id="cat-form"></div><section class="panel" id="cat-list"></section>';
 const list=container.querySelector('#cat-list');
 const flat=flattenCategories(categoryTree(rows,false));
 list.innerHTML=flat.length?flat.map(r=>'<div class="cat-row" style="padding-left:'+Math.min(r.depth,6)*12+'px"><div><b>'+esc(r.title)+'</b><br><small>'+esc(r.path.join(' / '))+' · '+(r.active?'Aktif':'Nonaktif')+' · '+(r.show_in_navigation?'Di navigasi':'Tersembunyi')+'</small></div><div class="actions"><button class="action" data-child="'+esc(r.id)+'">+ Sub</button><button class="action" data-edit="'+esc(r.id)+'">Edit</button></div></div>').join(''):'Belum ada kategori.';
 list.querySelectorAll('[data-child]').forEach(b=>b.onclick=()=>form({parent_id:b.dataset.child}));

 container.querySelector('#cat-new').onclick=()=>form(null);
 list.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>form(rows.find(r=>r.id===b.dataset.edit)));
 }
 function form(r){
 const box=container.querySelector('#cat-form');r=r||{};
 box.innerHTML='<form class="panel cat-form"><h2>'+(r.id?'Edit kategori':'Kategori baru')+'</h2><label>Nama<input name="title" required value="'+esc(r.title)+'"></label><label>Slug (identitas tetap)<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" value="'+esc(r.slug)+'" '+(r.id?'readonly':'')+'></label><label>Kelompok induk<select name="parent"><option value="">Kelompok utama</option>'+flattenCategories(categoryTree(rows,false)).filter(x=>!r.id||!categoryDescendants(rows,r.id).has(x.id)).map(x=>'<option value="'+esc(x.id)+'" '+(x.id===r.parent_id?'selected':'')+'>'+esc(x.path.join(' / '))+'</option>').join('')+'</select></label><label>Deskripsi<textarea name="description">'+esc(r.description)+'</textarea></label><label>Urutan<input type="number" name="order" value="'+(r.sort_order??0)+'"></label><label><input type="checkbox" name="active" '+(r.active!==false?'checked':'')+'> Aktif</label><label><input type="checkbox" name="nav" '+(r.show_in_navigation!==false?'checked':'')+'> Tampilkan di navigasi</label><label><input type="checkbox" name="home" '+(r.show_on_home!==false?'checked':'')+'> Tampilkan di halaman utama</label><div class="actions"><button class="action" type="submit">Simpan</button><button class="action" type="button" id="cat-cancel">Batal</button></div><p role="status" id="cat-status"></p></form>';
 const f=box.querySelector('form');
 f.elements.title.oninput=()=>{if(!r.id&&!f.elements.slug.dataset.edited)f.elements.slug.value=f.elements.title.value.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')};
 f.elements.slug.oninput=()=>f.elements.slug.dataset.edited='1';
 box.querySelector('#cat-cancel').onclick=()=>box.replaceChildren();
 f.onsubmit=async e=>{e.preventDefault();const d=new FormData(f);const status=box.querySelector('#cat-status');const button=f.querySelector('[type=submit]');button.disabled=true;status.textContent='Menyimpan…';
 const payload={title:String(d.get('title')).trim(),slug:String(d.get('slug')).trim(),parent_id:f.elements.parent.disabled?(r.parent_id||null):(d.get('parent')||null),description:String(d.get('description')||''),sort_order:Number(d.get('order')||0),active:d.has('active'),show_in_navigation:d.has('nav'),show_on_home:d.has('home')};
 const q=r.id?client.from('categories').update(payload).eq('id',r.id):client.from('categories').insert(payload);
 const {data,error}=await q.select('id');if(error||!data?.length){status.textContent='Gagal: '+(error?.message||'Periksa izin');button.disabled=false;return}
 try{await refresh()}catch(err){status.textContent='Tersimpan, tetapi gagal memuat ulang: '+err.message;button.disabled=false}
 };
 }
 container.innerHTML='<p>Memuat kategori…</p>';
 try{await refresh()}catch(e){container.textContent='Kategori belum dapat dimuat. Jalankan supabase/categories.sql terlebih dahulu. '+e.message}
}
