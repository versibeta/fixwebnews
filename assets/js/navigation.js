import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {readCategories,categoryTree,categoryLink,categoryDescendants} from './categories.js';

const categoryClient=createClient(
  'https://ftptfbgedkmxalaarfak.supabase.co',
  'sb_publishable_MXWgT8BZUywM82IkehZmiQ_LItMKjAg',
  {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}
);

const folderIcon = () => `<svg class="category-icon folder-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H10l2 2h6.5A2.5 2.5 0 0 1 21 9.5v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/></svg>`;
const fileIcon = `<svg class="category-icon file-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.75h7l4 4v12.5H7z"/><path d="M14 3.75v4h4M10 12h5M10 15.5h5"/></svg>`;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let categoryRows=[],usedCategoryTitles=new Set(),frameStack=[],navigationElement=null,menuToggle=null,overlay=null;
let canManageCategories=false,editingId=null;

function findCategory(rows,id){
  for(const row of rows){if(String(row.id)===String(id))return row;const found=findCategory(row.children||[],id);if(found)return found;}
  return null;
}
function slugify(value){return String(value||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');}

function renderCategoryForm(row=null,parentId=null){
  editingId=row?.id||null;
  const form=document.createElement('form');form.className='category-inline-form';
  const excluded=row?.id?categoryDescendants(categoryRows,row.id):new Set();
  const flat=[];const walk=(items,depth=0)=>items.forEach(r=>{flat.push({r,depth});walk(r.children||[],depth+1)});walk(categoryTree(categoryRows,false));
  const options=flat.filter(x=>!excluded.has(x.r.id)).map(x=>'<option value="'+esc(x.r.id)+'">'+('— '.repeat(x.depth))+esc(x.r.title)+'</option>').join('');
  form.innerHTML=`<div class="category-inline-form-head"><div><small>${row?'UBAH KATEGORI':'PENGELOLAAN KATEGORI'}</small><strong>${row?'Edit kategori':'Tambah kategori'}</strong></div><button type="button" class="category-form-cancel" aria-label="Tutup form">×</button></div>
    <label>Nama kategori<input name="title" maxlength="100" required value="${esc(row?.title||'')}" placeholder="Nama kategori"></label>
    <label>Slug<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" value="${esc(row?.slug||'')}" placeholder="nama-kategori"></label>
    <label>Induk kategori<select name="parent"><option value="">Kategori utama</option>${options}</select></label>
    <label>Deskripsi<textarea name="description" rows="2" placeholder="Keterangan singkat">${esc(row?.description||'')}</textarea></label>
    <label>Urutan<input name="sort_order" type="number" value="${Number(row?.sort_order||0)}"></label>
    <div class="category-inline-options"><label><input type="checkbox" name="active" ${row?.active!==false?'checked':''}> Aktif</label><label><input type="checkbox" name="nav" ${row?.show_in_navigation!==false?'checked':''}> Navigasi</label><label><input type="checkbox" name="home" ${row?.show_on_home!==false?'checked':''}> Beranda</label></div>
    <div class="category-inline-actions"><button type="submit">Simpan kategori</button><button type="button" class="category-form-cancel secondary">Batal</button></div><p class="category-form-status" role="status"></p>`;
  form.elements.parent.value=parentId??row?.parent_id??'';
  const title=form.elements.title,slug=form.elements.slug;let slugEdited=Boolean(row);
  title.addEventListener('input',()=>{if(!slugEdited)slug.value=slugify(title.value)});
  slug.addEventListener('input',()=>{slugEdited=true});
  form.querySelectorAll('.category-form-cancel').forEach(b=>b.addEventListener('click',()=>form.remove()));
  form.addEventListener('submit',async event=>{
    event.preventDefault();const submit=form.querySelector('[type=submit]'),status=form.querySelector('.category-form-status');
    submit.disabled=true;status.textContent='Menyimpan…';
    const payload={title:title.value.trim(),slug:slug.value.trim(),parent_id:form.elements.parent.value||null,description:form.elements.description.value.trim(),sort_order:Number(form.elements.sort_order.value||0),active:form.elements.active.checked,show_in_navigation:form.elements.nav.checked,show_on_home:form.elements.home.checked};
    try{
      const query=editingId?categoryClient.from('categories').update(payload).eq('id',editingId):categoryClient.from('categories').insert(payload);
      const {data,error}=await query.select('id');if(error)throw error;if(!data?.length)throw new Error('Tidak ada data tersimpan. Periksa izin akun dan RLS.');
      const savedId=data[0].id;await loadCategoryRows();
      const saved=findCategory(categoryTree(categoryRows,false),savedId);
      frameStack=[];let chain=[];let p=saved;while(p?.parent_id){chain.unshift(p.parent_id);p=findCategory(categoryTree(categoryRows,false),p.parent_id)}frameStack=chain;
      renderFrame();
    }catch(error){status.textContent='Gagal menyimpan: '+error.message;submit.disabled=false;}
  });
  return form;
}

function makeNode(row){
  const children=row.children||[],hasChildren=children.length>0;
  const item=document.createElement('div');item.className='category-explorer-node';
  const line=document.createElement('div');line.className='category-explorer-row';
  if(hasChildren){
    const button=document.createElement('button');button.type='button';button.className='category-explorer-folder';button.dataset.openCategory=row.id;button.setAttribute('aria-label',`Buka ${row.title}`);
    button.innerHTML=folderIcon();const title=document.createElement('span');title.className='category-explorer-title';title.textContent=row.title;button.append(title);
    const arrow=document.createElement('span');arrow.className='category-explorer-arrow';arrow.textContent='›';button.append(arrow);line.append(button);
  }else if(row.show_in_navigation||canManageCategories){
    const link=document.createElement('a');link.className='category-explorer-file';link.href=categoryLink(row);link.innerHTML=fileIcon;const title=document.createElement('span');title.textContent=row.title;link.append(title);line.append(link);
  }
  if(canManageCategories){
    const tools=document.createElement('span');tools.className='category-manage-tools';
    const add=document.createElement('button');add.type='button';add.dataset.addChild=row.id;add.className='category-add-button';add.textContent='+';add.title='Tambah subkategori untuk '+row.title;add.setAttribute('aria-label',add.title);
    const edit=document.createElement('button');edit.type='button';edit.dataset.editCategory=row.id;edit.className='category-edit-button';edit.textContent='✎';edit.title='Edit '+row.title;edit.setAttribute('aria-label',edit.title);
    tools.append(add,edit);
    if(!hasChildren&&!usedCategoryTitles.has(String(row.title||'').trim())){const del=document.createElement('button');del.type='button';del.dataset.deleteCategory=row.id;del.className='category-delete-button';del.textContent='🗑️';del.title='Hapus kategori kosong';del.setAttribute('aria-label','Hapus kategori '+row.title);tools.append(del)}
    line.append(tools);
  }
  item.append(line);return item;
}

function renderFrame(){
  if(!navigationElement)return;const inner=navigationElement.querySelector('.navigation-inner');if(!inner)return;inner.replaceChildren();
  const frame=document.createElement('section');frame.className='category-explorer-frame';
  const current=frameStack.length?findCategory(categoryTree(categoryRows,false),frameStack[frameStack.length-1]):null;
  const header=document.createElement('div');header.className='category-explorer-header';
  const back=document.createElement('button');back.type='button';back.className='category-explorer-back';back.setAttribute('aria-label','Kembali');back.textContent='←';back.disabled=!current;back.addEventListener('click',()=>{frameStack.pop();renderFrame()});header.append(back);
  const heading=document.createElement('div');heading.className='category-explorer-heading';heading.innerHTML='<small>KATEGORI</small>';const title=document.createElement('strong');title.textContent=current?.title||'Jelajahi kategori';heading.append(title);header.append(heading);
  const close=document.createElement('button');close.type='button';close.className='category-explorer-close';close.setAttribute('aria-label','Tutup navigasi');close.textContent='×';close.addEventListener('click',closeNavigation);header.append(close);frame.append(header);
  if(canManageCategories&&!current){
    const addRoot=document.createElement('button');addRoot.type='button';addRoot.className='category-add-root';addRoot.textContent='+ Tambah kategori utama';addRoot.addEventListener('click',()=>{const old=frame.querySelector('.category-inline-form');old?.remove();frame.insertBefore(renderCategoryForm(),frame.querySelector('.category-frame-grid'))});frame.append(addRoot);
  }
  const rows=current?(current.children||[]):categoryTree(categoryRows,false);
  const visible=canManageCategories?rows:rows.filter(row=>row.show_in_navigation||(row.children||[]).some(child=>child.show_in_navigation||(child.children||[]).length));
  const grid=document.createElement('div');grid.className='category-frame-grid';
  if(!visible.length){const empty=document.createElement('p');empty.className='category-explorer-empty';empty.textContent='Belum ada kategori di bagian ini.';grid.append(empty)}else visible.forEach(row=>grid.append(makeNode(row)));
  frame.append(grid);
  const extra=document.createElement('div');extra.className='navigation-extra';extra.innerHTML='<a href="/pages/community/">Community</a><a href="/pages/about/">About</a>';frame.append(extra);inner.append(frame);
}

async function loadCategoryRows(){
  categoryRows=await readCategories(categoryClient);
  const {data,error}=await categoryClient.from('news').select('category');
  if(error)throw error;
  usedCategoryTitles=new Set((data||[]).map(item=>String(item.category||'').trim()).filter(Boolean));
}
async function checkManagerRole(){
  try{const {data:{session}}=await categoryClient.auth.getSession();if(!session){canManageCategories=false;return}
    const {data,error}=await categoryClient.from('profiles').select('role,is_banned').eq('id',session.user.id).maybeSingle();
    canManageCategories=!error&&data&&!data.is_banned&&['admin','super_user'].includes(data.role);
  }catch{canManageCategories=false;}
}
async function loadCategoryMenu(){try{await Promise.all([loadCategoryRows(),checkManagerRole()]);renderFrame()}catch(error){const inner=navigationElement?.querySelector('.navigation-inner');const detail=[error?.message,error?.code,error?.details,error?.hint].filter(Boolean).join(' · ');if(inner){inner.replaceChildren();const message=document.createElement('p');message.className='category-explorer-empty';message.textContent='Kategori belum tersedia. Detail: '+(detail||'Kesalahan tidak diketahui');inner.append(message)}console.error('Kategori belum tersedia:',error)}}

function openNavigation(){navigationElement.hidden=false;navigationElement.setAttribute('aria-hidden','false');document.body.classList.add('nav-open');menuToggle?.classList.add('active');menuToggle?.setAttribute('aria-expanded','true');menuToggle?.setAttribute('aria-label','Close navigation');requestAnimationFrame(()=>{navigationElement.classList.add('active');overlay?.classList.add('active')})}
function closeNavigation(){if(!navigationElement)return;frameStack=[];renderFrame();navigationElement.classList.remove('active');overlay?.classList.remove('active');menuToggle?.classList.remove('active');menuToggle?.setAttribute('aria-expanded','false');menuToggle?.setAttribute('aria-label','Open navigation');navigationElement.setAttribute('aria-hidden','true');document.body.classList.remove('nav-open');navigationElement.hidden=true}

function initNavigation(){
  // Keep the navigation flush with the actual fixed header at every viewport size.
  const siteHeader=document.querySelector('.site-header');
  if(siteHeader){
    const syncHeaderHeight=()=>document.documentElement.style.setProperty('--navigation-header-height',siteHeader.getBoundingClientRect().height+'px');
    syncHeaderHeight();
    if(typeof ResizeObserver!=='undefined')new ResizeObserver(syncHeaderHeight).observe(siteHeader);
    window.addEventListener('resize',syncHeaderHeight);
  }
  navigationElement=document.getElementById('primary-navigation');menuToggle=document.getElementById('menu-toggle');if(!navigationElement||!menuToggle)return;
  if(!navigationElement.querySelector('.navigation-inner')){const inner=document.createElement('div');inner.className='navigation-inner';navigationElement.append(inner)}
  overlay=document.getElementById('nav-overlay');if(!overlay){overlay=document.createElement('div');overlay.id='nav-overlay';overlay.className='nav-overlay';document.body.append(overlay)}
  navigationElement.hidden=true;navigationElement.setAttribute('aria-hidden','true');menuToggle.setAttribute('aria-expanded','false');
  menuToggle.addEventListener('click',event=>{event.stopPropagation();navigationElement.hidden?openNavigation():closeNavigation()});overlay.addEventListener('click',closeNavigation);
  navigationElement.addEventListener('click',event=>{
    const add=event.target.closest('[data-add-child]'),edit=event.target.closest('[data-edit-category]'),del=event.target.closest('[data-delete-category]'),button=event.target.closest('[data-open-category]');
    if(del&&canManageCategories){const row=findCategory(categoryTree(categoryRows,false),del.dataset.deleteCategory);if(!row||(row.children||[]).length||usedCategoryTitles.has(String(row.title||'').trim()))return alert('Kategori tidak kosong atau masih digunakan.');if(!confirm('Hapus kategori “'+row.title+'”? Kategori hanya dapat dihapus jika tidak memiliki artikel maupun subkategori.'))return;del.disabled=true;categoryClient.rpc('delete_empty_category',{p_category_id:row.id}).then(async({error})=>{if(error)throw error;await loadCategoryRows();frameStack=frameStack.filter(id=>findCategory(categoryTree(categoryRows,false),id));renderFrame()}).catch(error=>{alert('Kategori gagal dihapus: '+error.message);del.disabled=false});return}
    if(add&&canManageCategories){const frame=navigationElement.querySelector('.category-explorer-frame');frame.querySelector('.category-inline-form')?.remove();frame.insertBefore(renderCategoryForm(null,add.dataset.addChild),frame.querySelector('.category-frame-grid'));return}
    if(edit&&canManageCategories){const row=findCategory(categoryTree(categoryRows,false),edit.dataset.editCategory);if(row){const frame=navigationElement.querySelector('.category-explorer-frame');frame.querySelector('.category-inline-form')?.remove();frame.insertBefore(renderCategoryForm(row),frame.querySelector('.category-frame-grid'))}return}
    if(button){const row=findCategory(categoryTree(categoryRows,false),button.dataset.openCategory);if(row){frameStack.push(row.id);renderFrame()}return}
    if(event.target.closest('a'))closeNavigation();
  });
  document.addEventListener('keydown',event=>{if(event.key==='Escape')closeNavigation()});
  loadCategoryMenu();
  categoryClient.auth.onAuthStateChange(()=>{setTimeout(async()=>{await checkManagerRole();renderFrame()},0)});
}
document.addEventListener('header:loaded',initNavigation);
