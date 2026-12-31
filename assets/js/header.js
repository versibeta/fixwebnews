
/* =========================================
   FIXWEB NEWS
   HEADER MODULE
========================================= */

document.addEventListener("DOMContentLoaded", loadHeader);


async function loadHeader() {

  const placeholder = document.getElementById("header-placeholder");

  if (!placeholder) {
    console.error("Header placeholder not found.");
    return;
  }

  try {

    // LOAD HEADER
    const headerResponse = await fetch("/components/header.html");

    if (!headerResponse.ok) {
      throw new Error(
        `Header loading failed: ${headerResponse.status}`
      );
    }

    const headerHTML = await headerResponse.text();

    placeholder.innerHTML = headerHTML;


    // LOAD NAVIGATION
    const navResponse = await fetch("/components/navigation.html");

    if (!navResponse.ok) {
      throw new Error(
        `Navigation loading failed: ${navResponse.status}`
      );
    }

    const navHTML = await navResponse.text();


    // INSERT NAVIGATION AFTER HEADER
    const header = placeholder.querySelector("#site-header");

    if (!header) {
      throw new Error("Site header element not found.");
    }

    header.insertAdjacentHTML("afterend", navHTML);


    // INITIALIZE USER DROPDOWN
    initUserDropdown();


    // NOTIFY OTHER MODULES
    document.dispatchEvent(
      new CustomEvent("header:loaded")
    );

    console.log("FixWeb News: Header loaded successfully.");

  } catch (error) {

    console.error("Header loading error:", error);

  }

}


/* =========================================
   USER DROPDOWN
========================================= */

function initUserDropdown() {

  const userToggle = document.getElementById("login-link");
  const userDropdown = document.getElementById("user-dropdown");

  if (!userToggle || !userDropdown) {
    console.error("User dropdown elements not found.");
    return;
  }


  // TOGGLE DROPDOWN
  userToggle.addEventListener("click", (event) => {

    event.stopPropagation();

    const isOpen = userDropdown.classList.toggle("show");

    userToggle.setAttribute(
      "aria-expanded",
      String(isOpen)
    );

  });


  // CLOSE WHEN CLICKING OUTSIDE
  document.addEventListener("click", (event) => {

    if (
      !userToggle.contains(event.target) &&
      !userDropdown.contains(event.target)
    ) {

      closeUserDropdown();

    }

  });


  // CLOSE WITH ESCAPE
  document.addEventListener("keydown", (event) => {

    if (event.key === "Escape") {
      closeUserDropdown();
    }

  });


  // CLOSE FUNCTION
  function closeUserDropdown() {

    userDropdown.classList.remove("show");

    userToggle.setAttribute(
      "aria-expanded",
      "false"
    );

  }

}
