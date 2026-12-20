/**
 * G1156: Unspool Dust Archives
 * Main application entry point (Commit 1: project structure & main menu).
 */
(function () {
  "use strict";

  const TRANSITION_MS = 450;

  function switchScreen(fromEl, toEl, onShown) {
    if (!fromEl || !toEl) return;

    fromEl.classList.remove("screen--active");

    window.setTimeout(() => {
      fromEl.hidden = true;
      toEl.hidden = false;

      // Force reflow so the entrance transition triggers reliably.
      void toEl.offsetWidth;
      toEl.classList.add("screen--active");

      if (typeof onShown === "function") {
        onShown();
      }
    }, TRANSITION_MS);
  }

  function init() {
    const dustCanvas = document.getElementById("dust-canvas");
    if (dustCanvas && window.ArchiveAtmosphere) {
      const atmosphere = new window.ArchiveAtmosphere(dustCanvas);
      atmosphere.init();
    }

    const menuScreen = document.getElementById("main-menu");
    const placeholderScreen = document.getElementById("stage-placeholder");
    const startBtn = document.getElementById("start-btn");
    const backBtn = document.getElementById("back-btn");

    if (startBtn) {
      startBtn.addEventListener("click", () => {
        switchScreen(menuScreen, placeholderScreen, () => {
          if (backBtn) backBtn.focus();
        });
      });
    }

    if (backBtn) {
      backBtn.addEventListener("click", () => {
        switchScreen(placeholderScreen, menuScreen, () => {
          if (startBtn) startBtn.focus();
        });
      });
    }

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && placeholderScreen && !placeholderScreen.hidden) {
        switchScreen(placeholderScreen, menuScreen, () => {
          if (startBtn) startBtn.focus();
        });
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
