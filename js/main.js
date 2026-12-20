/**
 * G1156: Unspool Dust Archives
 * Main application entry point (Commit 2: menu transitions & spool puzzle chamber).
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
    const gameStage = document.getElementById("game-stage");
    const startBtn = document.getElementById("start-btn");
    const backBtn = document.getElementById("back-btn");

    let audio = null;
    if (window.ArchiveAudio) {
      audio = new window.ArchiveAudio(document.getElementById("audio-toggle-btn"));
      audio.init();
      window.archiveAudio = audio;
    }

    let puzzle = null;
    if (window.SpoolLockPuzzle) {
      puzzle = new window.SpoolLockPuzzle({
        boardEl: document.getElementById("puzzle-board"),
        bridgeEl: document.getElementById("puzzle-bridge"),
        alignedEl: document.getElementById("puzzle-aligned"),
        turnsEl: document.getElementById("puzzle-turns"),
        hintsEl: document.getElementById("puzzle-hints"),
        statBestEl: document.getElementById("stat-best"),
        statCompletedEl: document.getElementById("stat-completed"),
        statsContainerEl: document.querySelector(".puzzle-stats"),
        statusEl: document.getElementById("puzzle-status"),
        hintBtn: document.getElementById("hint-btn"),
        hintBtnLabelEl: document.getElementById("hint-btn-label"),
        hintPanelEl: document.getElementById("hint-panel"),
        hintTextEl: document.getElementById("hint-text"),
        hintExhaustedEl: document.getElementById("hint-exhausted"),
        victoryEl: document.getElementById("puzzle-victory"),
        victoryMetaEl: document.getElementById("puzzle-victory-meta"),
        resetBtn: document.getElementById("reset-btn"),
        playAgainBtn: document.getElementById("play-again-btn"),
        audio,
      });
      puzzle.init();
    }

    if (startBtn) {
      startBtn.addEventListener("click", () => {
        if (audio && !audio.isMuted()) {
          audio.ensureContext();
        }
        switchScreen(menuScreen, gameStage, () => {
          if (puzzle) {
            puzzle.focusFirstSpool();
          } else if (backBtn) {
            backBtn.focus();
          }
        });
      });
    }

    if (backBtn) {
      backBtn.addEventListener("click", () => {
        switchScreen(gameStage, menuScreen, () => {
          if (startBtn) startBtn.focus();
        });
      });
    }

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && gameStage && !gameStage.hidden) {
        switchScreen(gameStage, menuScreen, () => {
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
