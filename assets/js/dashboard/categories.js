import {readCategories,categoryTree,flattenCategories,categoryDescendants} from '../categories.js';
export async function showCategories(container,client){
 let rows=[],frameStack=[],editingId=null,usedCategoryTitles=new Set();
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const tree=()=>categoryTree(rows,false),flat=()=>flattenCategories(tree()),find=id=>rows.find(r=>r.id===id);
 async function refresh(){
  rows=await readCategories(client);
  const {data:used,error}=await client.from('news').select('category');
  if(error)throw error;
  usedCategoryTitles=new Set((used||[]).map(item=>String(item.category||'').trim()).filter(Boolean));
  draw();
 }
 function canDelete(row){return !(row.children||[]).length&&!usedCategoryTitles.has(String(row.title||'').trim())}
 function draw(){
  const activeParentId=frameStack.length?frameStack[frameStack.length-1]:null;
  const parent=activeParentId?find(activeParentId):null;
  container.innerHTML='<div class="category-admin"><p class="category-admin-kicker">DASHBOARD / CONTENT</p><h1>Pengaturan Kategori</h1><p class="muted">Buka folder untuk melihat kategori di dalamnya. Semua folder tertutup saat pertama dibuka.</p><div id="cat-form"></div><div id="category-admin-view"></div></div>';
  const view=container.querySelector('#category-admin-view');
  if(!parent){
   const roots=tree();
   view.innerHTML='<div class="category-admin-toolbar"><div><h2>Kategori utama</h2><p class="muted">Hanya induk paling atas ditampilkan di sini.</p></div><button class="action primary-action" data-add-root type="button">+ Tambah kategori utama</button></div><section class="category-root-list">'+(roots.length?roots.map(r=>'<div class="category-root-item"><button type="button" class="category-open-folder" data-open-root="'+esc(r.id)+'"><span class="category-root-icon">▰</span><span class="category-root-copy"><strong>'+esc(r.title)+'</strong><small>Folder kategori utama · '+(r.active?'Aktif':'Nonaktif')+'</small></span><span class="category-root-arrow">›</span></button><button type="button" class="category-edit-icon" data-edit="'+esc(r.id)+'" aria-label="Edit '+esc(r.title)+'">✎</button>'+(canDelete(r)?'<button type="button" class="category-delete-icon" data-delete="'+esc(r.id)+'" aria-label="Hapus '+esc(r.title)+'" title="Hapus kategori kosong">🗑️</button>':'')+'</div>').join(''):'<p class="muted">Belum ada kategori utama.</p>')+'</section>';
  }else{
   const children=parent.children||[];
   view.innerHTML='<div class="category-admin-toolbar"><div class="category-admin-breadcrumb"><button class="category-back" type="button" data-back aria-label="Kembali">←</button><div><p class="category-admin-kicker">FOLDER KATEGORI</p><h2>'+esc(parent.title)+'</h2><p class="muted">Pilih folder untuk masuk ke tingkat berikutnya.</p></div></div><button class="action primary-action" type="button" data-add-child="'+esc(parent.id)+'">+ Tambah subkategori</button></div><section class="category-parent-card"><div><strong>'+esc(parent.title)+'</strong><small>Induk kategori</small></div><button class="category-edit-icon" type="button" data-edit="'+esc(parent.id)+'" aria-label="Edit '+esc(parent.title)+'">✎</button></section><section class="category-descendant-list"><h3>Isi folder</h3>'+(children.length?children.map(r=>'<div class="category-descendant-row"><button class="category-open-folder" type="button" data-open-root="'+esc(r.id)+'"><span class="category-tree-mark">'+(r.children&&r.children.length?'▰':'▱')+'</span><span class="category-root-copy"><strong>'+esc(r.title)+'</strong><small>'+(r.children&&r.children.length?'Folder':'Kategori')+'</small></span>'+(r.children&&r.children.length?'<span class="category-root-arrow">›</span>':'')+'</button><button class="category-edit-icon" type="button" data-edit="'+esc(r.id)+'" aria-label="Edit '+esc(r.title)+'">✎</button>'+(canDelete(r)?'<button class="category-delete-icon" type="button" data-delete="'+esc(r.id)+'" aria-label="Hapus '+esc(r.title)+'" title="Hapus kategori kosong">🗑️</button>':'')+'</div>').join(''):'<p class="muted category-empty">Folder ini belum memiliki subkategori.</p>')+'</section>';
  }
 }
 function showForm(row=null,parentId=null){
  const r=row||{},parentIdForForm=parentId!==null?parentId:(r.parent_id||null);editingId=r.id||null;
  const parent=parentIdForForm?find(parentIdForForm):null,box=container.querySelector('#cat-form');
  const excluded=r.id?categoryDescendants(rows,r.id):new Set();
  const options=flat().filter(x=>!excluded.has(x.id)).map(x=>'<option value="'+esc(x.id)+'">'+esc(x.path.join(' / '))+'</option>').join('');
  box.innerHTML='<form class="panel cat-form category-edit-form" id="category-edit-form"><div class="category-form-heading"><div><p class="category-admin-kicker">'+(r.id?'UBAH DATA':'BUAT KATEGORI')+'</p><h2>'+(r.id?'Edit kategori':'Tambah kategori')+'</h2></div><button class="category-form-close" type="button" data-cancel-form aria-label="Tutup">×</button></div><label>Nama kategori<input name="title" required maxlength="100" value="'+esc(r.title)+'" placeholder="Contoh: Budaya"></label><label>Slug<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" value="'+esc(r.slug)+'" '+(r.id?'readonly':'')+'></label><label>Induk kategori<select name="parent"><option value="">Kategori utama</option>'+options+'</select></label><p class="category-parent-hint">'+(parent?'Subkategori dari: <strong>'+esc(parent.title)+'</strong>':'Kategori utama tanpa induk.')+'</p><label>Deskripsi<textarea name="description" rows="3">'+esc(r.description)+'</textarea></label><label>Urutan<input type="number" name="order" value="'+(r.sort_order??0)+'"></label><div class="category-form-options"><label><input type="checkbox" name="active" '+(r.active!==false?'checked':'')+'> Aktif</label><label><input type="checkbox" name="nav" '+(r.show_in_navigation!==false?'checked':'')+'> Tampilkan di navigasi</label><label><input type="checkbox" name="home" '+(r.show_on_home!==false?'checked':'')+'> Tampilkan di halaman utama</label></div><div class="actions"><button class="action primary-action" type="submit">Simpan kategori</button><button class="action" type="button" data-cancel-form>Batal</button></div><p id="cat-status" role="status" aria-live="polite"></p></form>';
  const form=box.querySelector('form');form.elements.namedItem('parent').value=parentIdForForm||'';
  form.elements.namedItem('title').addEventListener('input',()=>{const slug=form.elements.namedItem('slug');if(!editingId&&!slug.dataset.edited)slug.value=form.elements.namedItem('title').value.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')});
  form.elements.namedItem('slug').addEventListener('input',e=>e.currentTarget.dataset.edited='1');

 }
 container.addEventListener('click',event=>{
  const open=event.target.closest('[data-open-root]'),add=event.target.closest('[data-add-child]'),edit=event.target.closest('[data-edit]'),del=event.target.closest('[data-delete]');
  if(del){const row=find(del.dataset.delete);if(!row||!canDelete(row))return alert('Kategori tidak kosong atau masih digunakan.');if(!confirm('Hapus kategori “'+row.title+'”? Kategori hanya dapat dihapus jika tidak memiliki artikel maupun subkategori.'))return;del.disabled=true;client.rpc('delete_empty_category',{p_category_id:row.id}).then(async({error})=>{if(error)throw error;await refresh();container.querySelector('#cat-form').replaceChildren()}).catch(error=>{alert('Kategori gagal dihapus: '+error.message);del.disabled=false});return}
  if(open){frameStack.push(open.dataset.openRoot);container.querySelector('#cat-form').replaceChildren();draw();return}
  if(event.target.closest('[data-back]')){frameStack.pop();container.querySelector('#cat-form').replaceChildren();draw();return}
  if(event.target.closest('[data-add-root]')){showForm(null,null);return}
  if(add){showForm(null,add.dataset.addChild);return}
  if(edit){const row=find(edit.dataset.edit);if(row)showForm(row);return}
  if(event.target.closest('[data-cancel-form]'))container.querySelector('#cat-form').replaceChildren();
 });
 container.addEventListener('submit',async event=>{
  if(event.target.id!=='category-edit-form')return;event.preventDefault();
  const form=event.target,d=new FormData(form),status=form.querySelector('#cat-status'),button=form.querySelector('[type=submit]');
  button.disabled=true;status.textContent='Menyimpan…';
  const payload={title:String(d.get('title')||'').trim(),slug:String(d.get('slug')||'').trim(),parent_id:String(d.get('parent')||'')||null,description:String(d.get('description')||''),sort_order:Number(d.get('order')||0),active:d.has('active'),show_in_navigation:d.has('nav'),show_on_home:d.has('home')};
  try{
   const query=editingId?client.from('categories').update(payload).eq('id',editingId):client.from('categories').insert(payload);
   const {data,error}=await query.select('id');if(error)throw error;if(!data?.length)throw new Error('Tidak ada data yang tersimpan. Periksa izin akun.');
   const savedId=data[0].id;await refresh();
   let ancestor=find(savedId);while(ancestor&&ancestor.parent_id)ancestor=find(ancestor.parent_id);
   frameStack=ancestor?[ancestor.id]:[];
   draw();container.querySelector('#cat-form').replaceChildren();
  }catch(error){status.textContent='Gagal menyimpan: '+error.message;button.disabled=false}
 });
 container.innerHTML='<p>Memuat kategori…</p>';
 try{await refresh();showForm(null,null)}catch(error){container.textContent='Kategori belum dapat dimuat. Periksa tabel categories dan izin Supabase. '+error.message}
}