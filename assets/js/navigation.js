import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {readCategories,categoryTree,categoryLink} from './categories.js';

const categoryClient=createClient(
  'https://ftptfbgedkmxalaarfak.supabase.co',
  'sb_publishable_MXWgT8BZUywM82IkehZmiQ_LItMKjAg'
);

const folderIcon = (open=false) => `
  <svg class="category-icon folder-icon" viewBox="0 0 24 24" aria-hidden="true">
    ${open
      ? '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H10l2 2h6.5A2.5 2.5 0 0 1 21 9.5v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/><path d="M3.5 10h17l-2 8H5z"/>'
      : '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H10l2 2h6.5A2.5 2.5 0 0 1 21 9.5v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/>'}
  </svg>`;

const fileIcon = `
  <svg class="category-icon file-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 3.75h7l4 4v12.5H7z"/><path d="M14 3.75v4h4M10 12h5M10 15.5h5"/>
  </svg>`;

let categoryRows=[];
let frameStack=[];
let navigationElement=null;
let menuToggle=null;
let overlay=null;

function makeNode(row,depth=0){
  const children=row.children||[];
  const hasChildren=children.length>0;
  const item=document.createElement('div');
  item.className='category-explorer-node';
  item.style.setProperty('--node-depth',depth);

  const line=document.createElement('div');
  line.className='category-explorer-row';

  if(hasChildren){
    const button=document.createElement('button');
    button.type='button';
    button.className='category-explorer-folder';
    button.dataset.openCategory=row.id;
    button.setAttribute('aria-label',`Apri ${row.title}`);
    button.innerHTML=folderIcon(false);
    const title=document.createElement('span');
    title.className='category-explorer-title';
    title.textContent=row.title;
    button.append(title);
    const arrow=document.createElement('span');
    arrow.className='category-explorer-arrow';
    arrow.innerHTML='›';
    button.append(arrow);
    line.append(button);
    item.append(line);

    const descendants=children.filter(child=>child.show_in_navigation || (child.children||[]).some(grand=>grand.show_in_navigation));
    if(descendants.length){
      const nested=document.createElement('div');
      nested.className='category-explorer-descendants';
      descendants.forEach(child=>nested.append(makeNode(child,depth+1)));
      item.append(nested);
    }
  }else if(row.show_in_navigation){
    const link=document.createElement('a');
    link.className='category-explorer-file';
    link.href=categoryLink(row);
    link.innerHTML=fileIcon;
    const title=document.createElement('span');
    title.textContent=row.title;
    link.append(title);
    line.append(link);
    item.append(line);
  }
  return item;
}

function renderFrame(){
  if(!navigationElement)return;
  const inner=navigationElement.querySelector('.navigation-inner');
  if(!inner)return;
  inner.replaceChildren();

  const frame=document.createElement('section');
  frame.className='category-explorer-frame';

  const header=document.createElement('div');
  header.className='category-explorer-header';

  const current=frameStack[frameStack.length-1]||null;
  if(current){
    const back=document.createElement('button');
    back.type='button';
    back.className='category-explorer-back';
    back.setAttribute('aria-label','Kembali ke kategori sebelumnya');
    back.innerHTML='<span aria-hidden="true">←</span>';
    back.addEventListener('click',()=>{frameStack.pop();renderFrame()});
    header.append(back);
  }else{
    const spacer=document.createElement('span');
    spacer.className='category-explorer-back-spacer';
    header.append(spacer);
  }

  const heading=document.createElement('div');
  heading.className='category-explorer-heading';
  heading.innerHTML='<small>KATEGORI</small>';
  const title=document.createElement('strong');
  title.textContent=current?current.title:'Jelajahi kategori';
  heading.append(title);
  header.append(heading);

  const close=document.createElement('button');
  close.type='button';
  close.className='category-explorer-close';
  close.setAttribute('aria-label','Tutup bingkai navigasi');
  close.innerHTML='×';
  close.addEventListener('click',closeNavigation);
  header.append(close);
  frame.append(header);

  const rows=current?(current.children||[]):categoryTree(categoryRows);
  const visible=rows.filter(row=>row.show_in_navigation || (row.children||[]).some(child=>child.show_in_navigation || (child.children||[]).length));
  const grid=document.createElement('div');
  grid.className='category-frame-grid';
  if(!visible.length){
    const empty=document.createElement('p');
    empty.className='category-explorer-empty';
    empty.textContent='Belum ada kategori di bagian ini.';
    grid.append(empty);
  }else{
    visible.forEach(row=>grid.append(makeNode(row)));
  }
  frame.append(grid);

  const extra=document.createElement('div');
  extra.className='navigation-extra';
  extra.innerHTML='<a href="/pages/community/">Community</a><a href="/pages/about/">About</a>';
  frame.append(extra);
  inner.append(frame);
}

async function loadCategoryMenu(){
  try{
    categoryRows=await readCategories(categoryClient);
    renderFrame();
  }catch(error){
    const inner=navigationElement?.querySelector('.navigation-inner');
    if(inner)inner.textContent='Kategori belum tersedia.';
    console.warn('Kategori belum tersedia:',error.message);
  }
}

function openNavigation(){
  navigationElement.hidden=false;
  navigationElement.setAttribute('aria-hidden','false');
  document.body.classList.add('nav-open');
  menuToggle?.classList.add('active');
  menuToggle?.setAttribute('aria-expanded','true');
  menuToggle?.setAttribute('aria-label','Close navigation');
  requestAnimationFrame(()=>{
    navigationElement.classList.add('active');
    overlay?.classList.add('active');
  });
}
function closeNavigation(){
  if(!navigationElement)return;
  navigationElement.classList.remove('active');
  overlay?.classList.remove('active');
  menuToggle?.classList.remove('active');
  menuToggle?.setAttribute('aria-expanded','false');
  menuToggle?.setAttribute('aria-label','Open navigation');
  navigationElement.setAttribute('aria-hidden','true');
  document.body.classList.remove('nav-open');
  navigationElement.hidden=true;
}

function initNavigation(){
  navigationElement=document.getElementById('primary-navigation');
  menuToggle=document.getElementById('menu-toggle');
  if(!navigationElement||!menuToggle)return;
  if(!navigationElement.querySelector('.navigation-inner')){
    const inner=document.createElement('div');
    inner.className='navigation-inner';
    navigationElement.append(inner);
  }
  overlay=document.getElementById('nav-overlay');
  if(!overlay){
    overlay=document.createElement('div');
    overlay.id='nav-overlay';
    overlay.className='nav-overlay';
    document.body.append(overlay);
  }
  navigationElement.hidden=true;
  navigationElement.setAttribute('aria-hidden','true');
  menuToggle.setAttribute('aria-expanded','false');

  menuToggle.addEventListener('click',event=>{
    event.stopPropagation();
    navigationElement.hidden?openNavigation():closeNavigation();
  });
  overlay.addEventListener('click',closeNavigation);
  navigationElement.addEventListener('click',event=>{
    const button=event.target.closest('[data-open-category]');
    if(button){
      const row=findCategory(categoryTree(categoryRows,false),button.dataset.openCategory);
      if(row){frameStack.push(row);renderFrame()}
      return;
    }
    if(event.target.closest('a'))closeNavigation();
  });
  document.addEventListener('keydown',event=>{if(event.key==='Escape')closeNavigation()});
  loadCategoryMenu();
}
function findCategory(rows,id){
  for(const row of rows){
    if(row.id===id)return row;
    const found=findCategory(row.children||[],id);
    if(found)return found;
  }
  return null;
}
document.addEventListener('header:loaded',initNavigation);
