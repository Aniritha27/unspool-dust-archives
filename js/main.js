/**
 * G1156: Unspool Dust Archives
 * Main application entry point: screen transitions, audio, level select, and puzzle wiring.
 */
(function () {
  "use strict";

  const TRANSITION_MS = 450;
  const SVG_NS = "http://www.w3.org/2000/svg";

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

  function createSvgIcon(type) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");

    if (type === "lock") {
      const rect = document.createElementNS(SVG_NS, "rect");
      rect.setAttribute("x", "5");
      rect.setAttribute("y", "11");
      rect.setAttribute("width", "14");
      rect.setAttribute("height", "10");
      rect.setAttribute("rx", "2");
      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("d", "M8 11V7a4 4 0 0 1 8 0v4");
      svg.appendChild(rect);
      svg.appendChild(path);
    } else if (type === "check") {
      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("d", "M20 6L9 17l-5-5");
      svg.appendChild(path);
    } else {
      const circle = document.createElementNS(SVG_NS, "circle");
      circle.setAttribute("cx", "12");
      circle.setAttribute("cy", "12");
      circle.setAttribute("r", "7");
      const dot = document.createElementNS(SVG_NS, "circle");
      dot.setAttribute("cx", "12");
      dot.setAttribute("cy", "12");
      dot.setAttribute("r", "2");
      svg.appendChild(circle);
      svg.appendChild(dot);
    }

    return svg;
  }

  function renderLevelSelect(puzzle, refs, onSelectLevel) {
    if (!puzzle || !refs.gridEl) return;

    const levels = puzzle.getLevels();
    const stats = puzzle.getStats();
    const progress = puzzle.getProgress();

    if (refs.statBestEl) {
      if (stats.bestTurns === null) {
        refs.statBestEl.textContent = "—";
      } else {
        const turnWord = stats.bestTurns === 1 ? "turn" : "turns";
        refs.statBestEl.textContent = `${stats.bestTurns} ${turnWord}`;
      }
    }
    if (refs.statCompletedEl) {
      refs.statCompletedEl.textContent = String(stats.completedCount);
    }
    if (refs.statUnlockedEl) {
      refs.statUnlockedEl.textContent = `${progress.unlockedIds.length} / ${levels.length}`;
    }

    refs.gridEl.innerHTML = "";

    levels.forEach((level, idx) => {
      const unlocked = progress.unlockedIds.includes(level.id);
      const completed = progress.completedIds.includes(level.id);
      const levelBest = progress.levelBests[level.id];
      const prevLevel = idx > 0 ? levels[idx - 1] : null;

      const card = document.createElement("button");
      card.type = "button";
      card.setAttribute("role", "listitem");
      card.className = "level-card";
      card.dataset.levelId = level.id;

      if (!unlocked) {
        card.classList.add("level-card--locked");
        card.disabled = true;
        card.setAttribute(
          "aria-label",
          `${level.name} chamber, locked. Complete ${prevLevel ? prevLevel.name : "the previous level"} to unlock.`
        );
      } else if (completed) {
        card.classList.add("level-card--completed");
        const bestLabel = levelBest ? `, best ${levelBest} ${levelBest === 1 ? "turn" : "turns"}` : "";
        card.setAttribute("aria-label", `${level.name} chamber, completed${bestLabel}. Activate to play.`);
      } else {
        card.setAttribute("aria-label", `${level.name} chamber, unlocked. Activate to play.`);
      }

      const indexEl = document.createElement("span");
      indexEl.className = "level-card__index";
      indexEl.textContent = level.indexLabel;

      const iconWrap = document.createElement("span");
      iconWrap.className = "level-card__icon";
      iconWrap.appendChild(createSvgIcon(!unlocked ? "lock" : completed ? "check" : "spool"));

      const titleEl = document.createElement("span");
      titleEl.className = "level-card__title";
      titleEl.textContent = level.name;

      const metaEl = document.createElement("span");
      metaEl.className = "level-card__meta";
      metaEl.textContent = level.difficulty;

      const statusEl = document.createElement("span");
      statusEl.className = "level-card__status";
      statusEl.textContent = !unlocked ? "Locked" : completed ? "Completed" : "Unlocked";

      const bestEl = document.createElement("span");
      bestEl.className = "level-card__best";
      if (completed && levelBest) {
        bestEl.textContent = `Best: ${levelBest} ${levelBest === 1 ? "turn" : "turns"}`;
      } else if (!unlocked && prevLevel) {
        bestEl.textContent = `Finish ${prevLevel.name}`;
      } else {
        bestEl.textContent = "Not yet unsealed";
      }

      card.appendChild(indexEl);
      card.appendChild(iconWrap);
      card.appendChild(titleEl);
      card.appendChild(metaEl);
      card.appendChild(statusEl);
      card.appendChild(bestEl);

      if (unlocked) {
        card.addEventListener("click", () => onSelectLevel(level.id));
      }

      refs.gridEl.appendChild(card);
    });
  }

  function init() {
    const dustCanvas = document.getElementById("dust-canvas");
    if (dustCanvas && window.ArchiveAtmosphere) {
      const atmosphere = new window.ArchiveAtmosphere(dustCanvas);
      atmosphere.init();
    }

    const menuScreen = document.getElementById("main-menu");
    const levelSelectScreen = document.getElementById("level-select");
    const gameStage = document.getElementById("game-stage");

    const startBtn = document.getElementById("start-btn");
    const levelsBackBtn = document.getElementById("levels-back-btn");
    const stageLevelsBtn = document.getElementById("stage-levels-btn");
    const backBtn = document.getElementById("back-btn");

    const levelRefs = {
      gridEl: document.getElementById("levels-grid"),
      statBestEl: document.getElementById("levels-stat-best"),
      statCompletedEl: document.getElementById("levels-stat-completed"),
      statUnlockedEl: document.getElementById("levels-stat-unlocked"),
    };

    let audio = null;
    if (window.ArchiveAudio) {
      audio = new window.ArchiveAudio(document.getElementById("audio-toggle-btn"));
      audio.init();
      window.archiveAudio = audio;
    }

    let puzzle = null;

    function openLevel(levelId) {
      if (!puzzle) return;
      if (audio && !audio.isMuted()) {
        audio.ensureContext();
      }
      if (!puzzle.loadLevel(levelId, false)) return;
      switchScreen(levelSelectScreen, gameStage, () => {
        puzzle.focusFirstSpool();
      });
    }

    function focusFirstUnlockedLevel() {
      if (!levelRefs.gridEl) return;
      const firstUnlocked = levelRefs.gridEl.querySelector(".level-card:not(:disabled)");
      if (firstUnlocked) {
        firstUnlocked.focus();
      } else if (levelsBackBtn) {
        levelsBackBtn.focus();
      }
    }

    if (window.SpoolLockPuzzle) {
      puzzle = new window.SpoolLockPuzzle({
        panelEl: document.getElementById("puzzle-panel"),
        levelCodeEl: document.getElementById("puzzle-level-code"),
        titleEl: document.getElementById("puzzle-title"),
        instructionsEl: document.getElementById("puzzle-instructions"),
        boardEl: document.getElementById("puzzle-board"),
        bridgeEl: document.getElementById("puzzle-bridge"),
        alignedEl: document.getElementById("puzzle-aligned"),
        turnsEl: document.getElementById("puzzle-turns"),
        hintsEl: document.getElementById("puzzle-hints"),
        statBestEl: document.getElementById("stat-best"),
        statCompletedEl: document.getElementById("stat-completed"),
        statsContainerEl: document.querySelector("#game-stage .puzzle-stats"),
        statusEl: document.getElementById("puzzle-status"),
        hintBtn: document.getElementById("hint-btn"),
        hintBtnLabelEl: document.getElementById("hint-btn-label"),
        hintPanelEl: document.getElementById("hint-panel"),
        hintTextEl: document.getElementById("hint-text"),
        hintExhaustedEl: document.getElementById("hint-exhausted"),
        victoryEl: document.getElementById("puzzle-victory"),
        victoryKickerEl: document.getElementById("victory-kicker"),
        victoryMetaEl: document.getElementById("puzzle-victory-meta"),
        victoryUnlockNoteEl: document.getElementById("victory-unlock-note"),
        nextLevelBtn: document.getElementById("next-level-btn"),
        resetBtn: document.getElementById("reset-btn"),
        playAgainBtn: document.getElementById("play-again-btn"),
        audio,
        onProgressChange: () => renderLevelSelect(puzzle, levelRefs, openLevel),
      });
      puzzle.init();
      window.archivePuzzle = puzzle;
    }

    if (startBtn) {
      startBtn.addEventListener("click", () => {
        if (audio && !audio.isMuted()) {
          audio.ensureContext();
        }
        renderLevelSelect(puzzle, levelRefs, openLevel);
        switchScreen(menuScreen, levelSelectScreen, focusFirstUnlockedLevel);
      });
    }

    if (levelsBackBtn) {
      levelsBackBtn.addEventListener("click", () => {
        switchScreen(levelSelectScreen, menuScreen, () => {
          if (startBtn) startBtn.focus();
        });
      });
    }

    if (stageLevelsBtn) {
      stageLevelsBtn.addEventListener("click", () => {
        renderLevelSelect(puzzle, levelRefs, openLevel);
        switchScreen(gameStage, levelSelectScreen, focusFirstUnlockedLevel);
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
      if (event.key !== "Escape") return;

      if (gameStage && !gameStage.hidden) {
        renderLevelSelect(puzzle, levelRefs, openLevel);
        switchScreen(gameStage, levelSelectScreen, focusFirstUnlockedLevel);
      } else if (levelSelectScreen && !levelSelectScreen.hidden) {
        switchScreen(levelSelectScreen, menuScreen, () => {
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
