
/* =========================================
   FIXWEB NEWS
   HEADER MODULE
========================================= */

document.addEventListener("DOMContentLoaded", async () => {

  const placeholder = document.getElementById("header-placeholder");

  if (!placeholder) {
    console.error("Header placeholder not found.");
    return;
  }

  try {

    // Load header component
    const response = await fetch("/components/header.html");

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    placeholder.innerHTML = await response.text();

    // Initialize header interactions
    initUserDropdown();

    // Notify other modules
    document.dispatchEvent(
      new CustomEvent("header:loaded")
    );

  } catch (error) {

    console.error("Failed to load header:", error);

  }

});


/* =========================================
   USER DROPDOWN
========================================= */

function initUserDropdown() {

  const userToggle = document.getElementById("login-link");
  const userDropdown = document.getElementById("user-dropdown");

  if (!userToggle || !userDropdown) {
    return;
  }

  // Toggle dropdown
  userToggle.addEventListener("click", (event) => {

    event.preventDefault();

    const isOpen = userDropdown.classList.toggle("show");

    userToggle.setAttribute(
      "aria-expanded",
      String(isOpen)
    );

  });


  // Close when clicking outside
  document.addEventListener("click", (event) => {

    if (
      !userToggle.contains(event.target) &&
      !userDropdown.contains(event.target)
    ) {

      closeUserDropdown();

    }

  });


  // Close with Escape
  document.addEventListener("keydown", (event) => {

    if (event.key === "Escape") {
      closeUserDropdown();
    }

  });


  function closeUserDropdown() {

    userDropdown.classList.remove("show");

    userToggle.setAttribute(
      "aria-expanded",
      "false"
    );

  }

}
