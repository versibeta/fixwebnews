
/* =========================================
   FIXWEB NEWS
   NAVIGATION MODULE
========================================= */

document.addEventListener("header:loaded", initNavigation);


function initNavigation() {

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
  navigation.querySelectorAll("a").forEach(link => {

    link.addEventListener("click", closeNavigation);

  });


  console.log("FixWeb News navigation initialized.");

}
