import {readCategories,categoryTree,flattenCategories,categoryDescendants} from '../categories.js';

export async function showCategories(container,client){
 let rows=[];
 let formParentId=null;
 let editingId=null;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 async function refresh(){rows=await readCategories(client);draw()}
 function draw(){
  const flat=flattenCategories(categoryTree(rows,false));
  container.innerHTML='<h1>Kategori &amp; Navigasi</h1><p>Atur kelompok dan kategori yang tampil di menu portal.</p><button class="action" id="cat-new" type="button">+ Tambah kategori</button><div id="cat-form"></div><section class="panel" id="cat-list"></section>';
  const list=container.querySelector('#cat-list');
  list.innerHTML=flat.length?flat.map(r=>'<div class="cat-row" style="padding-left:'+Math.min(r.depth,6)*12+'px"><div><b>'+esc(r.title)+'</b><br><small>'+esc(r.path.join(' / '))+' · '+(r.active?'Aktif':'Nonaktif')+' · '+(r.show_in_navigation?'Di navigasi':'Tersembunyi')+'</small></div><div class="actions"><button class="action" type="button" data-child="'+esc(r.id)+'">+ Sub</button><button class="action" type="button" data-edit="'+esc(r.id)+'">Edit</button></div></div>').join(''):'Belum ada kategori.';
 }
 function showForm(row=null,parentId=null){
  const r=row||{};
  editingId=r.id||null;
  formParentId=parentId??r.parent_id??null;
  const box=container.querySelector('#cat-form');
  const options=flattenCategories(categoryTree(rows,false))
   .filter(x=>!r.id||!categoryDescendants(rows,r.id).has(x.id))
   .map(x=>'<option value="'+esc(x.id)+'">'+esc(x.path.join(' / '))+'</option>').join('');
  box.innerHTML='<form class="panel cat-form" id="category-edit-form"><h2>'+(r.id?'Edit kategori':'Kategori baru')+'</h2><label>Nama<input name="title" required value="'+esc(r.title)+'"></label><label>Slug (identitas tetap)<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" value="'+esc(r.slug)+'" '+(r.id?'readonly':'')+'></label><label>Kelompok induk<select name="parent"><option value="">Kelompok utama</option>'+options+'</select></label><label>Deskripsi<textarea name="description">'+esc(r.description)+'</textarea></label><label>Urutan<input type="number" name="order" value="'+(r.sort_order??0)+'"></label><label><input type="checkbox" name="active" '+(r.active!==false?'checked':'')+'> Aktif</label><label><input type="checkbox" name="nav" '+(r.show_in_navigation!==false?'checked':'')+'> Tampilkan di navigasi</label><label><input type="checkbox" name="home" '+(r.show_on_home!==false?'checked':'')+'> Tampilkan di halaman utama</label><div class="actions"><button class="action" type="submit">Simpan</button><button class="action" type="button" data-cancel-form>Batal</button></div><p role="status" id="cat-status" aria-live="polite"></p></form>';
  const f=box.querySelector('form');
  f.elements.namedItem('parent').value=formParentId||'';
  f.elements.namedItem('title').addEventListener('input',()=>{
   const slug=f.elements.namedItem('slug');
   if(!editingId&&!slug.dataset.edited)slug.value=f.elements.namedItem('title').value.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  });
  f.elements.namedItem('slug').addEventListener('input',e=>e.currentTarget.dataset.edited='1');
 }
 container.addEventListener('click',event=>{
  const child=event.target.closest('[data-child]');
  const edit=event.target.closest('[data-edit]');
  if(child){const parent=rows.find(r=>r.id===child.dataset.child);if(parent)showForm(null,parent.id);return}
  if(edit){const row=rows.find(r=>r.id===edit.dataset.edit);if(row)showForm(row);return}
  if(event.target.closest('#cat-new')){showForm();return}
  if(event.target.closest('[data-cancel-form]')){container.querySelector('#cat-form').replaceChildren()}
 });
 container.addEventListener('submit',async event=>{
  if(event.target.id!=='category-edit-form')return;
  event.preventDefault();
  const f=event.target,d=new FormData(f);
  const status=f.querySelector('#cat-status'),button=f.querySelector('[type=submit]');
  button.disabled=true;status.textContent='Menyimpan…';
  const payload={
   title:String(d.get('title')||'').trim(),
   slug:String(d.get('slug')||'').trim(),
   parent_id:String(d.get('parent')||'')||null,
   description:String(d.get('description')||''),
   sort_order:Number(d.get('order')||0),
   active:d.has('active'),
   show_in_navigation:d.has('nav'),
   show_on_home:d.has('home')
  };
  try{
   const query=editingId?client.from('categories').update(payload).eq('id',editingId):client.from('categories').insert(payload);
   const {data,error}=await query.select('id');
   if(error)throw error;
   if(!data?.length)throw new Error('Tidak ada data yang tersimpan. Periksa hak akses akun.');
   await refresh();
  }catch(error){
   status.textContent='Gagal menyimpan: '+(error.message||'Periksa koneksi dan izin database.');
   button.disabled=false;
  }
 });
 container.innerHTML='<p>Memuat kategori…</p>';
 try{await refresh()}catch(e){container.textContent='Kategori belum dapat dimuat. Jalankan supabase/categories.sql terlebih dahulu. '+e.message}
}
