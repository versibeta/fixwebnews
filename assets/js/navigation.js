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
    <path d="M7 3.75h7l4 4v12.5H7z"/>
    <path d="M14 3.75v4h4M10 12h5M10 15.5h5"/>
  </svg>`;

function makeCategoryList(rows, depth=0) {
  const list=document.createElement('ul');
  list.className='category-tree-list';
  if(depth===0) list.classList.add('category-tree-root');

  rows.forEach(row=>{
    const children=(row.children||[]).filter(child=>child.show_in_navigation || (child.children||[]).length);
    if(!row.show_in_navigation && !children.length) return;

    const item=document.createElement('li');
    item.className='category-tree-item';

    if(children.length) {
      item.classList.add('has-children');
      const line=document.createElement('div');
      line.className='category-tree-row';

      const toggle=document.createElement('button');
      toggle.type='button';
      toggle.className='category-folder-toggle';
      toggle.setAttribute('aria-expanded','false');
      toggle.setAttribute('aria-label',`Buka subkategori ${row.title}`);
      toggle.innerHTML=folderIcon(false);

      const label=document.createElement('a');
      label.className='category-tree-link';
      label.href=row.show_in_navigation ? categoryLink(row) : '#';
      label.textContent=row.title;
      if(!row.show_in_navigation) {
        label.setAttribute('aria-hidden','true');
        label.tabIndex=-1;
        label.classList.add('category-tree-label-only');
      }

      const nested=makeCategoryList(children,depth+1);
      nested.hidden=true;
      nested.classList.add('category-tree-nested');

      toggle.addEventListener('click',()=>{
        const open=toggle.getAttribute('aria-expanded')==='true';
        toggle.setAttribute('aria-expanded',String(!open));
        toggle.setAttribute('aria-label',`${open?'Buka':'Tutup'} subkategori ${row.title}`);
        toggle.innerHTML=folderIcon(!open);
        nested.hidden=open;
        item.classList.toggle('is-open',!open);
      });

      line.append(toggle,label);
      item.append(line,nested);
    } else {
      const line=document.createElement('div');
      line.className='category-tree-row category-tree-row-leaf';
      const icon=document.createElement('span');
      icon.className='category-file-symbol';
      icon.innerHTML=fileIcon;
      const link=document.createElement('a');
      link.className='category-tree-link';
      link.href=categoryLink(row);
      link.textContent=row.title;
      line.append(icon,link);
      item.append(line);
    }
    list.append(item);
  });
  return list;
}

async function loadCategoryMenu(){
  const target=document.getElementById('category-menu');
  if(!target)return;
  try{
    const rows=await readCategories(categoryClient);
    const tree=categoryTree(rows);
    target.replaceChildren(makeCategoryList(tree));
  }catch(error){
    console.warn('Kategori belum tersedia:',error.message);
    target.textContent='Kategori belum tersedia.';
  }
}

/* FIXWEB NEWS — NAVIGATION MODULE */
document.addEventListener('header:loaded',initNavigation);

function initNavigation(){
  loadCategoryMenu();

  const toggle=document.getElementById('menu-toggle');
  const navigation=document.getElementById('primary-navigation');
  if(!toggle||!navigation){
    console.error('Navigation elements not found.');
    return;
  }

  let overlay=document.getElementById('nav-overlay');
  if(!overlay){
    overlay=document.createElement('div');
    overlay.id='nav-overlay';
    overlay.className='nav-overlay';
    document.body.appendChild(overlay);
  }

  navigation.hidden=true;
  navigation.setAttribute('aria-hidden','true');
  toggle.setAttribute('aria-expanded','false');

  function openNavigation(){
    navigation.hidden=false;
    navigation.setAttribute('aria-hidden','false');
    document.body.classList.add('nav-open');
    toggle.classList.add('active');
    toggle.setAttribute('aria-expanded','true');
    toggle.setAttribute('aria-label','Close navigation');
    requestAnimationFrame(()=>{
      navigation.classList.add('active');
      overlay.classList.add('active');
    });
  }

  function closeNavigation(){
    navigation.classList.remove('active');
    overlay.classList.remove('active');
    toggle.classList.remove('active');
    toggle.setAttribute('aria-expanded','false');
    toggle.setAttribute('aria-label','Open navigation');
    navigation.setAttribute('aria-hidden','true');
    document.body.classList.remove('nav-open');
    navigation.hidden=true;
  }

  toggle.addEventListener('click',event=>{
    event.stopPropagation();
    toggle.getAttribute('aria-expanded')==='true'
      ? closeNavigation()
      : openNavigation();
  });

  overlay.addEventListener('click',closeNavigation);
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape') closeNavigation();
  });

  navigation.addEventListener('click',event=>{
    if(event.target.closest('a')) closeNavigation();
  });

  console.log('FixWeb News navigation initialized.');
}
