
/* =========================================
   FIXWEB NEWS
   HEADER COMPONENT LOADER
========================================= */

document.addEventListener("DOMContentLoaded", loadComponents);


async function loadComponents() {

  const headerPlaceholder =
    document.getElementById("header-placeholder");

  const navigationPlaceholder =
    document.getElementById("navigation-placeholder");

  if (!headerPlaceholder || !navigationPlaceholder) {
    console.error("Component placeholders not found.");
    return;
  }

  try {

    // LOAD HEADER
    const headerResponse =
      await fetch("/components/header.html");

    if (!headerResponse.ok) {
      throw new Error(
        `Header error: ${headerResponse.status}`
      );
    }

    headerPlaceholder.innerHTML =
      await headerResponse.text();


    // LOAD NAVIGATION
    const navigationResponse =
      await fetch("/components/navigation.html");

    if (!navigationResponse.ok) {
      throw new Error(
        `Navigation error: ${navigationResponse.status}`
      );
    }

    navigationPlaceholder.innerHTML =
      await navigationResponse.text();


    // INITIALIZE USER DROPDOWN
    initUserDropdown();


    // NOTIFY NAVIGATION MODULE
    document.dispatchEvent(
      new CustomEvent("header:loaded")
    );

    console.log("FixWeb News components loaded.");

  } catch (error) {

    console.error("Component loading failed:", error);

  }

}


/* =========================================
   USER DROPDOWN
========================================= */

function initUserDropdown() {

  const toggle =
    document.getElementById("login-link");

  const dropdown =
    document.getElementById("user-dropdown");

  if (!toggle || !dropdown) {
    console.error("User dropdown elements not found.");
    return;
  }

  function closeDropdown() {

    dropdown.classList.remove("active");

    toggle.setAttribute("aria-expanded", "false");

  }


  toggle.addEventListener("click", (event) => {

    event.stopPropagation();

    const isOpen =
      dropdown.classList.toggle("active");

    toggle.setAttribute(
      "aria-expanded",
      String(isOpen)
    );

  });


  document.addEventListener("click", (event) => {

    if (
      !toggle.contains(event.target) &&
      !dropdown.contains(event.target)
    ) {
      closeDropdown();
    }

  });


  document.addEventListener("keydown", (event) => {

    if (event.key === "Escape") {
      closeDropdown();
    }

  });

}
