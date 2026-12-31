
/* =========================================
   FIXWEB NEWS
   NAVIGATION MODULE
========================================= */

document.addEventListener("header:loaded", () => {

  initNavigation();

});


function initNavigation() {

  const menuToggle = document.getElementById("menu-toggle");
  const navigation = document.getElementById("site-navigation");
  const overlay = document.getElementById("nav-overlay");

  if (!menuToggle || !navigation || !overlay) {
    console.error("Navigation elements not found.");
    return;
  }


  /* =====================================
     OPEN NAVIGATION
  ===================================== */

  function openNavigation() {

    navigation.classList.add("active");
    overlay.classList.add("active");

    menuToggle.classList.add("active");

    menuToggle.setAttribute("aria-expanded", "true");
    navigation.setAttribute("aria-hidden", "false");

    document.body.classList.add("nav-open");

  }


  /* =====================================
     CLOSE NAVIGATION
  ===================================== */

  function closeNavigation() {

    navigation.classList.remove("active");
    overlay.classList.remove("active");

    menuToggle.classList.remove("active");

    menuToggle.setAttribute("aria-expanded", "false");
    navigation.setAttribute("aria-hidden", "true");

    document.body.classList.remove("nav-open");

  }


  /* =====================================
     TOGGLE NAVIGATION
  ===================================== */

  menuToggle.addEventListener("click", () => {

    const isOpen = navigation.classList.contains("active");

    if (isOpen) {
      closeNavigation();
    } else {
      openNavigation();
    }

  });


  /* =====================================
     OVERLAY CLICK
  ===================================== */

  overlay.addEventListener("click", closeNavigation);


  /* =====================================
     CLOSE ON ESCAPE
  ===================================== */

  document.addEventListener("keydown", (event) => {

    if (event.key === "Escape") {
      closeNavigation();
    }

  });


  /* =====================================
     CLOSE AFTER NAVIGATION
  ===================================== */

  navigation.querySelectorAll("a").forEach(link => {

    link.addEventListener("click", closeNavigation);

  });

}
