import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {readCategories,categoryTree,categoryLink} from './categories.js';
const categoryClient=createClient('https://ftptfbgedkmxalaarfak.supabase.co','sb_publishable_MXWgT8BZUywM82IkehZmiQ_LItMKjAg');
async function loadCategoryMenu(){
 const target=document.getElementById('category-menu'); if(!target)return;
 try{
 const rows=await readCategories(categoryClient);
 target.replaceChildren();
 const render=(row,depth)=>{
  const children=row.children.map(c=>render(c,depth+1)).filter(Boolean);
  if(!row.show_in_navigation&&!children.length)return null;
  const group=document.createElement('div');group.className='category-nav-group';
  const link=document.createElement('a');link.className=depth?'category-nav-child':'category-nav-title';link.href=categoryLink(row);link.textContent=row.title;
  if(row.show_in_navigation)group.append(link);
  if(children.length){const details=document.createElement('details');const summary=document.createElement('summary');summary.textContent=row.show_in_navigation?'Subkategori':row.title;details.append(summary,...children);group.append(details);}
  return group;
 };
 for(const root of categoryTree(rows)){const el=render(root,0);if(el)target.append(el);}

 }catch(e){console.warn('Kategori belum tersedia:',e.message);target.textContent='Kategori belum tersedia.'}
}

/* =========================================
   FIXWEB NEWS
   NAVIGATION MODULE
========================================= */

document.addEventListener("header:loaded", initNavigation);


function initNavigation() {
  loadCategoryMenu();

  const toggle =
    document.getElementById("menu-toggle");

  const navigation =
    document.getElementById("primary-navigation");

  if (!toggle || !navigation) {
    console.error("Navigation elements not found.");
    return;
  }


  // CREATE OVERLAY
  let overlay =
    document.getElementById("nav-overlay");

  if (!overlay) {

    overlay = document.createElement("div");

    overlay.id = "nav-overlay";
    overlay.className = "nav-overlay";

    document.body.appendChild(overlay);

  }


  // INITIAL STATE
  navigation.hidden = true;

  navigation.setAttribute("aria-hidden", "true");

  toggle.setAttribute("aria-expanded", "false");


  // OPEN
  function openNavigation() {

    navigation.hidden = false;

    navigation.setAttribute("aria-hidden", "false");

    document.body.classList.add("nav-open");

    toggle.classList.add("active");

    toggle.setAttribute("aria-expanded", "true");

    toggle.setAttribute("aria-label", "Close navigation");

    requestAnimationFrame(() => {

      navigation.classList.add("active");

      overlay.classList.add("active");

    });

  }


  // CLOSE
  function closeNavigation() {

    navigation.classList.remove("active");

    overlay.classList.remove("active");

    toggle.classList.remove("active");

    toggle.setAttribute("aria-expanded", "false");

    toggle.setAttribute("aria-label", "Open navigation");

    navigation.setAttribute("aria-hidden", "true");

    document.body.classList.remove("nav-open");

    navigation.hidden = true;

  }


  // HAMBURGER
  toggle.addEventListener("click", (event) => {

    event.stopPropagation();

    const isOpen =
      toggle.getAttribute("aria-expanded") === "true";

    if (isOpen) {
      closeNavigation();
    } else {
      openNavigation();
    }

  });


  // OVERLAY
  overlay.addEventListener("click", closeNavigation);


  // ESCAPE
  document.addEventListener("keydown", (event) => {

    if (event.key === "Escape") {
      closeNavigation();
    }

  });


  // NAVIGATION LINKS
  navigation.addEventListener("click", event => {
    if (event.target.closest("a")) closeNavigation();
  });
  navigation.querySelectorAll("a").forEach(link => {

    link.addEventListener("click", closeNavigation);

  });


  console.log("FixWeb News navigation initialized.");

}
