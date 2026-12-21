/**
 * G1156: Unspool Dust Archives
 * Commit 10: Interactive Tutorial System.
 *
 * Provides a beginner-friendly, step-by-step guided walkthrough running on top
 * of the existing SpoolLockPuzzle board without mutating campaign stats,
 * level unlocks, lore folios, achievements, or daily challenge records.
 */
(function () {
  "use strict";

  const TUTORIAL_STORAGE_KEY = "unspool-dust-archives:tutorial";

  const TUTORIAL_CHALLENGE = {
    id: "tutorial-practice",
    code: "TRAINING // INTERACTIVE TUTORIAL",
    name: "Tutorial",
    title: "Practice Brass Lock",
    instructions:
      "Follow the guided steps below to learn rotation, progress counters, and hints.",
    maxHints: 3,
    spools: [
      { id: "I", title: "Spool I", target: 1, start: 0, links: [] },   // East, starts North (1 turn)
      { id: "II", title: "Spool II", target: 2, start: 0, links: [] }, // South, starts North (2 turns)
      { id: "III", title: "Spool III", target: 0, start: 3, links: [] }, // North, starts West (1 turn)
    ],
  };

  const TUTORIAL_STEPS = [
    {
      id: "objective",
      label: "Objective",
      title: "Unseal the Brass Mechanism",
      body:
        "Each spool holds a silk thread with a round tip and a glowing diamond clasp on the outer ring. Your goal is to align every spool's thread tip directly onto its clasp.",
      actionHint: "Click Next when you are ready to turn your first spool.",
      target: "board",
      highlightSpoolIndex: null,
    },
    {
      id: "rotate-spool-1",
      label: "Rotation",
      title: "90° Clockwise Turns",
      body:
        "Click Spool I (or press Enter / Space when focused) to rotate it 90° clockwise. Each click advances one cardinal notch: North → East → South → West. Spool I points North and its clasp sits East.",
      actionHint: "Try clicking the highlighted Spool I once to lock it onto East.",
      target: "spool",
      highlightSpoolIndex: 0,
    },
    {
      id: "counters",
      label: "Counters",
      title: "Aligned & Turns Counters",
      body:
        "The Aligned counter shows how many spools are locked onto their clasps (for example, 1 / 3). The Turns counter records every rotation you make — solving in fewer turns earns a better Personal Best.",
      actionHint: "Watch both counters update after every spool turn.",
      target: "hud",
      highlightSpoolIndex: null,
    },
    {
      id: "hints",
      label: "Hints",
      title: "Getting a Helpful Hint",
      body:
        "If you are ever unsure which spool to turn next, press Get Hint. You have 3 hints per attempt. Each hint highlights a misaligned spool and gives a clue without spoiling the whole solution.",
      actionHint: "Try clicking Get Hint (3), or press Next to continue.",
      target: "hint",
      highlightSpoolIndex: null,
    },
    {
      id: "practice-spool-2",
      label: "Practice",
      title: "Multi-Step Alignment",
      body:
        "Some spools need more than one clockwise turn. Spool II points North while its clasp sits South — two 90° clockwise turns (North → East → South) will align it cleanly.",
      actionHint: "Rotate highlighted Spool II clockwise until it glows Aligned.",
      target: "spool",
      highlightSpoolIndex: 1,
    },
    {
      id: "finish",
      label: "Finish",
      title: "Complete the Practice Seal",
      body:
        "Turn the final loose spool (Spool III) so all three threads lock and light the brass bridge. When you are ready, press Finish to return to the menu — you can replay this tutorial anytime.",
      actionHint: "Align all spools for the unlock chime, or click Finish.",
      target: "spool",
      highlightSpoolIndex: 2,
    },
  ];

  function loadTutorialCompleted() {
    try {
      const raw = window.localStorage.getItem(TUTORIAL_STORAGE_KEY);
      if (!raw) return false;

      const parsed = JSON.parse(raw);
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        return false;
      }

      return parsed.completed === true;
    } catch (_) {
      return false;
    }
  }

  function saveTutorialCompleted(completed) {
    try {
      window.localStorage.setItem(
        TUTORIAL_STORAGE_KEY,
        JSON.stringify({ completed: Boolean(completed) })
      );
    } catch (_) {
      // Ignore storage errors (private mode / quota / blocked storage).
    }
  }

  class ArchiveTutorial {
    constructor(options) {
      const opts = options || {};
      this.barEl = opts.barEl || null;
      this.stepCounterEl = opts.stepCounterEl || null;
      this.progressBarEl = opts.progressBarEl || null;
      this.stepTitleEl = opts.stepTitleEl || null;
      this.stepBodyEl = opts.stepBodyEl || null;
      this.stepActionEl = opts.stepActionEl || null;
      this.backBtn = opts.backBtn || null;
      this.nextBtn = opts.nextBtn || null;
      this.skipBtn = opts.skipBtn || null;
      this.finishBtn = opts.finishBtn || null;
      this.hudEl = opts.hudEl || null;
      this.boardEl = opts.boardEl || null;
      this.hintBtnEl = opts.hintBtnEl || null;
      this.menuBtnEl = opts.menuBtnEl || null;
      this.menuLabelEl = opts.menuLabelEl || null;
      this.levelsBtnLabelEl = opts.levelsBtnLabelEl || null;
      this.onExit = typeof opts.onExit === "function" ? opts.onExit : null;
      this.onStatusChange = typeof opts.onStatusChange === "function" ? opts.onStatusChange : null;

      this.completed = loadTutorialCompleted();
      this.active = false;
      this.currentStepIndex = 0;

      this.handleBack = this.handleBack.bind(this);
      this.handleNext = this.handleNext.bind(this);
      this.handleSkip = this.handleSkip.bind(this);
      this.handleFinish = this.handleFinish.bind(this);
    }

    init() {
      if (this.backBtn) {
        this.backBtn.addEventListener("click", this.handleBack);
      }
      if (this.nextBtn) {
        this.nextBtn.addEventListener("click", this.handleNext);
      }
      if (this.skipBtn) {
        this.skipBtn.addEventListener("click", this.handleSkip);
      }
      if (this.finishBtn) {
        this.finishBtn.addEventListener("click", this.handleFinish);
      }

      this.updateEntryButtons();
    }

    getChallenge() {
      return TUTORIAL_CHALLENGE;
    }

    getSteps() {
      return TUTORIAL_STEPS;
    }

    getStepCount() {
      return TUTORIAL_STEPS.length;
    }

    getCurrentStepIndex() {
      return this.currentStepIndex;
    }

    getCurrentStep() {
      return TUTORIAL_STEPS[this.currentStepIndex] || TUTORIAL_STEPS[0];
    }

    isActive() {
      return this.active;
    }

    isCompleted() {
      return this.completed;
    }

    start() {
      this.active = true;
      this.currentStepIndex = 0;
      if (this.barEl) {
        this.barEl.hidden = false;
      }
      this.renderStep();
    }

    stop() {
      this.active = false;
      this.clearHighlights();
      if (this.barEl) {
        this.barEl.hidden = true;
      }
    }

    setStep(index) {
      if (index < 0 || index >= TUTORIAL_STEPS.length) return false;
      this.currentStepIndex = index;
      if (this.active) {
        this.renderStep();
      }
      return true;
    }

    handleBack() {
      if (!this.active) return;
      if (this.currentStepIndex > 0) {
        this.currentStepIndex -= 1;
        this.renderStep();
      }
    }

    handleNext() {
      if (!this.active) return;
      if (this.currentStepIndex < TUTORIAL_STEPS.length - 1) {
        this.currentStepIndex += 1;
        this.renderStep();
      }
    }

    handleSkip() {
      this.stop();
      if (this.onExit) {
        this.onExit({ skipped: true, completed: this.completed });
      }
    }

    handleFinish() {
      this.markCompleted();
      this.stop();
      if (this.onExit) {
        this.onExit({ skipped: false, completed: true });
      }
    }

    markCompleted() {
      this.completed = true;
      saveTutorialCompleted(true);
      this.updateEntryButtons();
      if (this.onStatusChange) {
        this.onStatusChange(true);
      }
    }

    resetCompletion() {
      this.completed = false;
      saveTutorialCompleted(false);
      this.updateEntryButtons();
      if (this.onStatusChange) {
        this.onStatusChange(false);
      }
    }

    updateEntryButtons() {
      if (this.menuLabelEl) {
        this.menuLabelEl.textContent = this.completed ? "Replay Tutorial" : "Tutorial";
      }
      if (this.menuBtnEl) {
        this.menuBtnEl.classList.toggle("btn-menu-tutorial--done", this.completed);
        this.menuBtnEl.setAttribute(
          "aria-label",
          this.completed
            ? "Replay the interactive tutorial"
            : "Start the interactive tutorial"
        );
      }
      if (this.levelsBtnLabelEl) {
        this.levelsBtnLabelEl.textContent = this.completed ? "Replay Tutorial" : "Tutorial";
      }
    }

    clearHighlights() {
      if (this.hudEl) {
        this.hudEl.classList.remove("tutorial-highlight");
      }
      if (this.boardEl) {
        this.boardEl.classList.remove("tutorial-highlight");
        const spoolCards = this.boardEl.querySelectorAll(".spool-slot--tutorial-target");
        spoolCards.forEach((card) => card.classList.remove("spool-slot--tutorial-target"));
      }
      if (this.hintBtnEl) {
        this.hintBtnEl.classList.remove("tutorial-highlight");
      }
    }

    applyHighlights(step) {
      this.clearHighlights();
      if (!step) return;

      if (step.target === "board" && this.boardEl) {
        this.boardEl.classList.add("tutorial-highlight");
      } else if (step.target === "hud" && this.hudEl) {
        this.hudEl.classList.add("tutorial-highlight");
      } else if (step.target === "hint" && this.hintBtnEl) {
        this.hintBtnEl.classList.add("tutorial-highlight");
      } else if (step.target === "spool" && step.highlightSpoolIndex !== null && this.boardEl) {
        const targetBtn = this.boardEl.querySelector(
          `[data-spool-index="${step.highlightSpoolIndex}"]`
        );
        if (targetBtn && targetBtn.parentElement) {
          targetBtn.parentElement.classList.add("spool-slot--tutorial-target");
        }
      }
    }

    renderStep() {
      const step = this.getCurrentStep();
      const total = TUTORIAL_STEPS.length;
      const num = this.currentStepIndex + 1;
      const isFirst = this.currentStepIndex === 0;
      const isLast = this.currentStepIndex === total - 1;

      if (this.stepCounterEl) {
        this.stepCounterEl.textContent = `Step ${num} of ${total} · ${step.label}`;
      }
      if (this.progressBarEl) {
        const pct = Math.round((num / total) * 100);
        this.progressBarEl.style.width = `${pct}%`;
      }
      if (this.stepTitleEl) {
        this.stepTitleEl.textContent = step.title;
      }
      if (this.stepBodyEl) {
        this.stepBodyEl.textContent = step.body;
      }
      if (this.stepActionEl) {
        this.stepActionEl.textContent = step.actionHint;
      }
      if (this.backBtn) {
        this.backBtn.disabled = isFirst;
      }
      if (this.nextBtn) {
        this.nextBtn.hidden = isLast;
      }
      if (this.finishBtn) {
        this.finishBtn.hidden = !isLast;
      }

      this.applyHighlights(step);
    }

    /**
     * Optional helper called after the player rotates a spool during tutorial
     * mode so the target highlight stays synchronized with the active step.
     */
    syncHighlights() {
      if (!this.active) return;
      this.applyHighlights(this.getCurrentStep());
    }
  }

  ArchiveTutorial.TUTORIAL_STORAGE_KEY = TUTORIAL_STORAGE_KEY;
  ArchiveTutorial.TUTORIAL_CHALLENGE = TUTORIAL_CHALLENGE;
  ArchiveTutorial.TUTORIAL_STEPS = TUTORIAL_STEPS;

  window.ArchiveTutorial = ArchiveTutorial;
})();
