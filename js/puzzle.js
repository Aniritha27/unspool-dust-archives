/**
 * G1156: Unspool Dust Archives
 * Brass Spool Alignment Lock with three-level progression, hints, Web Audio,
 * and persistent localStorage statistics & unlocks.
 */
(function () {
  "use strict";

  const DIRECTIONS = ["North", "East", "South", "West"];
  const STEP_DEG = 90;
  const MAX_HINTS = 3;
  const STATS_STORAGE_KEY = "unspool-dust-archives:stats";
  const PROGRESS_STORAGE_KEY = "unspool-dust-archives:progress";
  const SAVED_GAME_STORAGE_KEY = "unspool-dust-archives:saved-game";
  const SVG_NS = "http://www.w3.org/2000/svg";

  // Target clasp coordinates on the 140x140 spool viewBox (0=N, 1=E, 2=S, 3=W)
  const CLASP_POINTS = [
    { x: 70, y: 12 },
    { x: 128, y: 70 },
    { x: 70, y: 128 },
    { x: 12, y: 70 },
  ];

  // Three distinct, mathematically verified levels (upper-triangular link graph => always solvable)
  const LEVELS = [
    {
      id: "beginner",
      indexLabel: "Chamber I",
      code: "CHAMBER I // BEGINNER",
      name: "Beginner",
      title: "Align the Brass Spools",
      difficulty: "3 independent spools",
      instructions:
        "Click each spool to turn it clockwise until its thread meets the glowing target clasp. Align all three spools to unseal this chamber.",
      maxHints: 3,
      spools: [
        { id: "I", title: "Spool I", target: 1, start: 0, links: [] },   // East, starts North (1 turn)
        { id: "II", title: "Spool II", target: 2, start: 0, links: [] }, // South, starts North (2 turns)
        { id: "III", title: "Spool III", target: 0, start: 3, links: [] }, // North, starts West (1 turn)
      ],
    },
    {
      id: "intermediate",
      indexLabel: "Chamber II",
      code: "CHAMBER II // INTERMEDIATE",
      name: "Intermediate",
      title: "Twin Tension Lock",
      difficulty: "4 spools · linked pair",
      instructions:
        "Turning Spool I also advances Spool II clockwise. Balance the coupled pair and align all four threads to break the seal.",
      maxHints: 3,
      spools: [
        { id: "I", title: "Spool I", target: 2, start: 0, links: [1] },  // South, starts North; links II
        { id: "II", title: "Spool II", target: 3, start: 3, links: [] }, // West, starts aligned (pulled off by I)
        { id: "III", title: "Spool III", target: 0, start: 1, links: [] }, // North, starts East
        { id: "IV", title: "Spool IV", target: 1, start: 3, links: [] }, // East, starts West
      ],
    },
    {
      id: "expert",
      indexLabel: "Chamber III",
      code: "CHAMBER III // EXPERT",
      name: "Expert",
      title: "Vault Weaver Seal",
      difficulty: "4 spools · cascading links",
      instructions:
        "Spool I drives II and III, while both II and III drive IV. Unwind the upper gears first so every thread locks in harmony.",
      maxHints: 3,
      spools: [
        { id: "I", title: "Spool I", target: 1, start: 0, links: [1, 2] }, // East, starts North; links II, III
        { id: "II", title: "Spool II", target: 2, start: 3, links: [3] },  // South, starts West; links IV
        { id: "III", title: "Spool III", target: 3, start: 0, links: [3] }, // West, starts North; links IV
        { id: "IV", title: "Spool IV", target: 0, start: 3, links: [] },   // North, starts West
      ],
    },
  ];

  const LEVEL_IDS = LEVELS.map((level) => level.id);

  function getLevelIndex(levelId) {
    return LEVELS.findIndex((level) => level.id === levelId);
  }

  function createSvgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.entries(attrs).forEach(([key, value]) => {
        el.setAttribute(key, String(value));
      });
    }
    return el;
  }

  function randomInt(max) {
    return Math.floor(Math.random() * max);
  }

  function isPositiveInt(value) {
    return typeof value === "number" && Number.isInteger(value) && value >= 1;
  }

  function isNonNegativeInt(value) {
    return typeof value === "number" && Number.isInteger(value) && value >= 0;
  }

  function loadStats() {
    const fallback = { bestTurns: null, completedCount: 0 };
    try {
      const raw = window.localStorage.getItem(STATS_STORAGE_KEY);
      if (!raw) return fallback;

      const parsed = JSON.parse(raw);
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        return fallback;
      }

      return {
        bestTurns: isPositiveInt(parsed.bestTurns) ? parsed.bestTurns : null,
        completedCount: isNonNegativeInt(parsed.completedCount) ? parsed.completedCount : 0,
      };
    } catch (_) {
      return fallback;
    }
  }

  function saveStats(stats) {
    try {
      window.localStorage.setItem(
        STATS_STORAGE_KEY,
        JSON.stringify({
          bestTurns: stats.bestTurns,
          completedCount: stats.completedCount,
        })
      );
    } catch (_) {
      // Ignore storage errors (private mode / quota / blocked storage).
    }
  }

  function defaultProgress() {
    return {
      unlockedIds: ["beginner"],
      completedIds: [],
      levelBests: {},
    };
  }

  function loadProgress() {
    const fallback = defaultProgress();
    try {
      const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
      if (!raw) return fallback;

      const parsed = JSON.parse(raw);
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        return fallback;
      }

      const unlockedSet = new Set(["beginner"]);
      if (Array.isArray(parsed.unlockedIds)) {
        parsed.unlockedIds.forEach((id) => {
          if (LEVEL_IDS.includes(id)) unlockedSet.add(id);
        });
      }

      const completedSet = new Set();
      if (Array.isArray(parsed.completedIds)) {
        parsed.completedIds.forEach((id) => {
          if (LEVEL_IDS.includes(id)) completedSet.add(id);
        });
      }

      // Ensure logical progression integrity: completing a level unlocks the next one
      LEVELS.forEach((level, idx) => {
        if (completedSet.has(level.id)) {
          unlockedSet.add(level.id);
          if (idx + 1 < LEVELS.length) {
            unlockedSet.add(LEVELS[idx + 1].id);
          }
        }
      });

      const levelBests = {};
      if (parsed.levelBests && typeof parsed.levelBests === "object" && !Array.isArray(parsed.levelBests)) {
        LEVEL_IDS.forEach((id) => {
          if (isPositiveInt(parsed.levelBests[id])) {
            levelBests[id] = parsed.levelBests[id];
          }
        });
      }

      return {
        unlockedIds: LEVEL_IDS.filter((id) => unlockedSet.has(id)),
        completedIds: LEVEL_IDS.filter((id) => completedSet.has(id)),
        levelBests,
      };
    } catch (_) {
      return fallback;
    }
  }

  function saveProgress(progress) {
    try {
      window.localStorage.setItem(
        PROGRESS_STORAGE_KEY,
        JSON.stringify({
          unlockedIds: progress.unlockedIds,
          completedIds: progress.completedIds,
          levelBests: progress.levelBests,
        })
      );
    } catch (_) {
      // Ignore storage errors (private mode / quota / blocked storage).
    }
  }

  class SpoolLockPuzzle {
    constructor(options) {
      this.panelEl = options.panelEl || null;
      this.levelCodeEl = options.levelCodeEl || null;
      this.titleEl = options.titleEl || null;
      this.instructionsEl = options.instructionsEl || null;
      this.boardEl = options.boardEl;
      this.bridgeEl = options.bridgeEl;
      this.alignedEl = options.alignedEl;
      this.turnsEl = options.turnsEl;
      this.hintsEl = options.hintsEl || null;
      this.statBestEl = options.statBestEl || null;
      this.statCompletedEl = options.statCompletedEl || null;
      this.statsContainerEl = options.statsContainerEl || null;
      this.statusEl = options.statusEl;
      this.hintBtn = options.hintBtn || null;
      this.hintBtnLabelEl = options.hintBtnLabelEl || null;
      this.hintPanelEl = options.hintPanelEl || null;
      this.hintTextEl = options.hintTextEl || null;
      this.hintExhaustedEl = options.hintExhaustedEl || null;
      this.victoryEl = options.victoryEl;
      this.victoryKickerEl = options.victoryKickerEl || null;
      this.victoryMetaEl = options.victoryMetaEl;
      this.victorySummaryEl = options.victorySummaryEl || null;
      this.summaryLevelEl = options.summaryLevelEl || null;
      this.summaryDifficultyEl = options.summaryDifficultyEl || null;
      this.summaryTurnsEl = options.summaryTurnsEl || null;
      this.summaryTurnsSubEl = options.summaryTurnsSubEl || null;
      this.summaryHintsEl = options.summaryHintsEl || null;
      this.summaryBestEl = options.summaryBestEl || null;
      this.summaryBestSubEl = options.summaryBestSubEl || null;
      this.victoryUnlockNoteEl = options.victoryUnlockNoteEl || null;
      this.shareResultsBtn = options.shareResultsBtn || null;
      this.copyResultsBtn = options.copyResultsBtn || null;
      this.shareStatusEl = options.shareStatusEl || null;
      this.shareFallbackEl = options.shareFallbackEl || null;
      this.nextLevelBtn = options.nextLevelBtn || null;
      this.resetBtn = options.resetBtn;
      this.undoBtn = options.undoBtn || null;
      this.pauseBtn = options.pauseBtn || null;
      this.playAgainBtn = options.playAgainBtn;
      this.audio = options.audio || null;
      this.onProgressChange = typeof options.onProgressChange === "function" ? options.onProgressChange : null;
      this.onDailySolved = typeof options.onDailySolved === "function" ? options.onDailySolved : null;
      this.onTutorialSolved = typeof options.onTutorialSolved === "function" ? options.onTutorialSolved : null;
      this.onRotate = typeof options.onRotate === "function" ? options.onRotate : null;
      this.confirmAction = typeof options.confirmAction === "function" ? options.confirmAction : null;
      this.onSavedGameChange = typeof options.onSavedGameChange === "function" ? options.onSavedGameChange : null;

      this.currentLevelIndex = 0;
      this.activeMode = "campaign";
      this.activeDaily = null;
      this.activeTutorialChallenge = null;
      this.maxHints = MAX_HINTS;
      this.spools = [];
      this.spoolElements = [];
      this.undoHistory = [];
      this.turns = 0;
      this.hintsRemaining = MAX_HINTS;
      this.hintCycle = 0;
      this.activeHintSpoolIndex = null;
      this.solved = false;
      this.paused = false;
      this.victoryResultsText = "";

      // Preserve existing global stats key and add separate progression record
      this.stats = loadStats();
      this.progress = loadProgress();

      this.handleReset = this.handleReset.bind(this);
      this.handleUndo = this.handleUndo.bind(this);
      this.handlePlayAgain = this.handlePlayAgain.bind(this);
      this.handleNextLevel = this.handleNextLevel.bind(this);
      this.handleHint = this.handleHint.bind(this);
      this.handleShareResults = this.handleShareResults.bind(this);
      this.handleCopyResults = this.handleCopyResults.bind(this);
    }

    init() {
      if (!this.boardEl) return;

      if (this.hintBtn) {
        this.hintBtn.addEventListener("click", this.handleHint);
      }
      if (this.resetBtn) {
        this.resetBtn.addEventListener("click", () => {
          if (this.solved) return;
          if (!this.confirmAction) {
            this.handleReset();
            return;
          }
          const turnWord = this.turns === 1 ? "turn" : "turns";
          const message =
            this.turns > 0
              ? `You have made ${this.turns} ${turnWord} in this attempt. Resetting will return all spools to their starting positions and clear your turn counter. Spent hints will stay used.`
              : "Return all spools to their starting positions? Spent hints will stay used.";
          this.confirmAction({
            kicker: "Archive Chamber // Reset",
            title: "Reset Current Puzzle?",
            message,
            confirmLabel: "Reset Spools",
            onConfirm: () => this.handleReset(),
          });
        });
      }
      if (this.undoBtn) {
        this.undoBtn.addEventListener("click", this.handleUndo);
      }
      if (this.playAgainBtn) {
        this.playAgainBtn.addEventListener("click", this.handlePlayAgain);
      }
      if (this.nextLevelBtn) {
        this.nextLevelBtn.addEventListener("click", this.handleNextLevel);
      }
      if (this.shareResultsBtn) {
        this.shareResultsBtn.addEventListener("click", this.handleShareResults);
      }
      if (this.copyResultsBtn) {
        this.copyResultsBtn.addEventListener("click", this.handleCopyResults);
      }

      this.loadLevel("beginner", false, { preserveSavedGame: true, suppressAutosave: true });
      this.notifyProgressChange();
      this.notifySavedGameChange();
    }

    getLevels() {
      return LEVELS;
    }

    getCurrentLevel() {
      return LEVELS[this.currentLevelIndex] || LEVELS[0];
    }

    getStats() {
      return {
        bestTurns: this.stats.bestTurns,
        completedCount: this.stats.completedCount,
      };
    }

    getProgress() {
      return {
        unlockedIds: [...this.progress.unlockedIds],
        completedIds: [...this.progress.completedIds],
        levelBests: { ...this.progress.levelBests },
      };
    }

    isLevelUnlocked(levelId) {
      return this.progress.unlockedIds.includes(levelId);
    }

    isLevelCompleted(levelId) {
      return this.progress.completedIds.includes(levelId);
    }

    loadLevel(levelId, shuffled, options) {
      const idx = getLevelIndex(levelId);
      if (idx === -1) return false;
      if (!this.isLevelUnlocked(levelId)) return false;

      const opts = options || {};
      if (!opts.preserveSavedGame) this.clearSavedGame();

      this.activeMode = "campaign";
      this.activeDaily = null;
      this.activeTutorialChallenge = null;
      this.currentLevelIndex = idx;
      const level = LEVELS[idx];
      this.maxHints = level.maxHints || MAX_HINTS;

      this.updateLevelHeader(level);
      const spoolConfig = shuffled ? this.buildShuffledConfig(level) : level.spools;
      this.loadConfig(spoolConfig, level);
      if (!opts.suppressAutosave) this.saveCurrentGame();
      return true;
    }

    loadCustomChallenge(challenge, mode, options) {
      if (!challenge || !Array.isArray(challenge.spools) || challenge.spools.length === 0) {
        return false;
      }

      const resolvedMode = mode === "tutorial" ? "tutorial" : "daily";
      const opts = options || {};
      if (resolvedMode === "daily" && !opts.preserveSavedGame) this.clearSavedGame();
      this.activeMode = resolvedMode;
      this.activeDaily = resolvedMode === "daily" ? challenge : null;
      this.activeTutorialChallenge = resolvedMode === "tutorial" ? challenge : null;
      this.maxHints = challenge.maxHints || MAX_HINTS;

      this.updateLevelHeader(challenge);
      this.loadConfig(challenge.spools, challenge);
      if (resolvedMode === "daily" && !opts.suppressAutosave) this.saveCurrentGame();
      return true;
    }

    getActiveMode() {
      return this.activeMode;
    }

    hasSavedGame() {
      try {
        return Boolean(window.localStorage.getItem(SAVED_GAME_STORAGE_KEY));
      } catch (_) {
        return false;
      }
    }

    notifySavedGameChange() {
      if (this.onSavedGameChange) {
        this.onSavedGameChange(this.hasSavedGame());
      }
    }

    clearSavedGame() {
      try {
        window.localStorage.removeItem(SAVED_GAME_STORAGE_KEY);
      } catch (_) {
        // Ignore storage errors (private mode / blocked storage).
      }
      this.notifySavedGameChange();
    }

    saveCurrentGame() {
      if (this.solved || !["campaign", "daily"].includes(this.activeMode) || this.spools.length === 0) {
        return false;
      }

      const savedGame = {
        version: 1,
        mode: this.activeMode,
        levelId: this.activeMode === "campaign" ? this.getCurrentLevel().id : null,
        challenge: this.activeMode === "daily" ? this.activeDaily : null,
        spools: this.spools.map((spool) => ({
          id: spool.id,
          title: spool.title,
          target: spool.target,
          start: spool.start,
          current: spool.current,
          links: [...spool.links],
        })),
        undoHistory: this.undoHistory.map((entry) => ({
          turns: entry.turns,
          positions: [...entry.positions],
        })),
        turns: this.turns,
        hintsRemaining: this.hintsRemaining,
        hintsUsed: Math.max(0, this.maxHints - this.hintsRemaining),
        hintCycle: this.hintCycle,
        activeHintSpoolIndex: this.activeHintSpoolIndex,
        hintText: this.hintTextEl ? this.hintTextEl.textContent : "",
        hintPanelVisible: Boolean(this.hintPanelEl && !this.hintPanelEl.hidden),
        hintsExhaustedVisible: Boolean(this.hintExhaustedEl && !this.hintExhaustedEl.hidden),
      };

      try {
        window.localStorage.setItem(SAVED_GAME_STORAGE_KEY, JSON.stringify(savedGame));
      } catch (_) {
        // Keep gameplay available if storage is blocked or full.
        return false;
      }
      this.notifySavedGameChange();
      return true;
    }

    restoreSavedGame() {
      let savedGame;
      try {
        const raw = window.localStorage.getItem(SAVED_GAME_STORAGE_KEY);
        if (!raw) return false;
        savedGame = JSON.parse(raw);
      } catch (_) {
        this.clearSavedGame();
        return false;
      }

      const isObject = savedGame && typeof savedGame === "object" && !Array.isArray(savedGame);
      const validSpools = isObject && Array.isArray(savedGame.spools) &&
        savedGame.spools.length >= 3 && savedGame.spools.length <= 4 &&
        savedGame.spools.every((spool) =>
          spool && typeof spool === "object" &&
          typeof spool.id === "string" && typeof spool.title === "string" &&
          [spool.target, spool.start, spool.current].every((position) =>
            Number.isInteger(position) && position >= 0 && position < 4
          ) && Array.isArray(spool.links) &&
          spool.links.every((index) => Number.isInteger(index) && index >= 0 && index < savedGame.spools.length)
        );
      const validCommon = isObject && savedGame.version === 1 && validSpools &&
        isNonNegativeInt(savedGame.turns) && isNonNegativeInt(savedGame.hintsRemaining) &&
        savedGame.hintsRemaining <= MAX_HINTS && isNonNegativeInt(savedGame.hintsUsed) &&
        savedGame.hintsUsed + savedGame.hintsRemaining === MAX_HINTS &&
        isNonNegativeInt(savedGame.hintCycle) &&
        (savedGame.activeHintSpoolIndex === null ||
          (Number.isInteger(savedGame.activeHintSpoolIndex) &&
            savedGame.activeHintSpoolIndex >= 0 && savedGame.activeHintSpoolIndex < savedGame.spools.length));

      const validUndoHistory = !Array.isArray(savedGame && savedGame.undoHistory) ||
        (validSpools && savedGame.undoHistory.every((entry) =>
          entry && typeof entry === "object" &&
          isNonNegativeInt(entry.turns) && entry.turns < savedGame.turns &&
          Array.isArray(entry.positions) && entry.positions.length === savedGame.spools.length &&
          entry.positions.every((position) => Number.isInteger(position) && position >= 0 && position < 4)
        ));

      if (!validCommon || !validUndoHistory) {
        this.clearSavedGame();
        return false;
      }

      let level;
      let challenge = null;
      if (savedGame.mode === "campaign") {
        const index = getLevelIndex(savedGame.levelId);
        if (index < 0 || !this.isLevelUnlocked(savedGame.levelId)) {
          this.clearSavedGame();
          return false;
        }
        this.currentLevelIndex = index;
        level = LEVELS[index];
        this.activeMode = "campaign";
        this.activeDaily = null;
        this.activeTutorialChallenge = null;
        this.maxHints = level.maxHints || MAX_HINTS;
      } else if (savedGame.mode === "daily" && savedGame.challenge &&
        typeof savedGame.challenge.dateKey === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(savedGame.challenge.dateKey) &&
        isPositiveInt(savedGame.challenge.challengeNumber) &&
        window.DailyChallengeManager &&
        typeof window.DailyChallengeManager.generateDailyChallenge === "function") {
        challenge = window.DailyChallengeManager.generateDailyChallenge(savedGame.challenge.dateKey);
        if (challenge.dateKey !== savedGame.challenge.dateKey ||
          challenge.challengeNumber !== savedGame.challenge.challengeNumber ||
          savedGame.spools.length !== challenge.spools.length) {
          this.clearSavedGame();
          return false;
        }
        this.activeMode = "daily";
        this.activeDaily = challenge;
        this.activeTutorialChallenge = null;
        this.maxHints = challenge.maxHints || MAX_HINTS;
        level = challenge;
      } else {
        this.clearSavedGame();
        return false;
      }

      if (savedGame.spools.length !== level.spools.length ||
        savedGame.spools.some((spool, index) => spool.id !== level.spools[index].id)) {
        this.clearSavedGame();
        return false;
      }

      if (savedGame.hintsRemaining > this.maxHints) {
        this.clearSavedGame();
        return false;
      }

      this.updateLevelHeader(level);
      this.loadConfig(savedGame.spools, level);
      this.spools.forEach((spool, index) => {
        spool.current = savedGame.spools[index].current;
        spool.visualDeg = spool.current * STEP_DEG;
        const refs = this.spoolElements[index];
        if (refs && refs.rotor) refs.rotor.style.transform = `rotate(${spool.visualDeg}deg)`;
      });
      this.turns = savedGame.turns;
      this.undoHistory = Array.isArray(savedGame.undoHistory)
        ? savedGame.undoHistory.map((entry) => ({ turns: entry.turns, positions: [...entry.positions] }))
        : [];
      this.hintsRemaining = savedGame.hintsRemaining;
      this.hintCycle = savedGame.hintCycle;
      this.activeHintSpoolIndex = savedGame.activeHintSpoolIndex;
      if (savedGame.hintPanelVisible) {
        this.showHintMessage(
          typeof savedGame.hintText === "string" ? savedGame.hintText : "",
          Boolean(savedGame.hintsExhaustedVisible)
        );
      }
      this.updateUI();
      this.notifySavedGameChange();
      return true;
    }

    setPaused(paused) {
      this.paused = Boolean(paused) && !this.solved;
      if (this.panelEl) {
        this.panelEl.inert = this.paused;
        if (this.paused) {
          this.panelEl.setAttribute("aria-hidden", "true");
        } else {
          this.panelEl.removeAttribute("aria-hidden");
        }
      }
      this.updateUI();
      return this.paused;
    }

    buildVictoryResultsText() {
      const hintsUsed = Math.max(0, this.maxHints - this.hintsRemaining);
      const level = this.getCurrentLevel();
      const puzzleLabel = this.activeMode === "daily" && this.activeDaily
        ? `Daily Challenge #${this.activeDaily.challengeNumber} (${this.activeDaily.dateKey})`
        : `Campaign Level: ${level.indexLabel} — ${level.name}`;

      return [
        "Unspool Dust Archives — Puzzle Results",
        puzzleLabel,
        "Result: Completed",
        `Turns taken: ${this.turns}`,
        `Hints used: ${hintsUsed} of ${this.maxHints}`,
      ].join("\n");
    }

    setShareFeedback(message, isError) {
      if (!this.shareStatusEl) return;
      this.shareStatusEl.textContent = message;
      this.shareStatusEl.classList.toggle("victory-share-status--error", Boolean(isError));
      this.shareStatusEl.hidden = !message;
    }

    async copyVictoryResults() {
      if (!this.victoryResultsText) return false;

      try {
        if (window.navigator.clipboard && typeof window.navigator.clipboard.writeText === "function") {
          await window.navigator.clipboard.writeText(this.victoryResultsText);
          return true;
        }
      } catch (_) {
        // Continue with the legacy clipboard API for non-secure or restricted contexts.
      }

      try {
        const temporaryInput = document.createElement("textarea");
        temporaryInput.value = this.victoryResultsText;
        temporaryInput.setAttribute("readonly", "");
        temporaryInput.style.position = "fixed";
        temporaryInput.style.left = "-9999px";
        document.body.appendChild(temporaryInput);
        temporaryInput.select();
        const copied = typeof document.execCommand === "function" && document.execCommand("copy");
        document.body.removeChild(temporaryInput);
        if (copied) return true;
      } catch (_) {
        // Show a selectable text field below when neither clipboard method is available.
      }

      if (this.shareFallbackEl) {
        this.shareFallbackEl.value = this.victoryResultsText;
        this.shareFallbackEl.hidden = false;
        this.shareFallbackEl.focus();
        this.shareFallbackEl.select();
      }
      this.setShareFeedback("Copy unavailable. Select the results below and copy them manually.", true);
      return false;
    }

    async handleCopyResults() {
      const copied = await this.copyVictoryResults();
      if (copied) {
        if (this.shareFallbackEl) this.shareFallbackEl.hidden = true;
        this.setShareFeedback("Results copied to clipboard.", false);
      }
    }

    async handleShareResults() {
      if (!this.victoryResultsText) return;
      if (typeof window.navigator.share === "function") {
        try {
          await window.navigator.share({
            title: "Unspool Dust Archives — Puzzle Results",
            text: this.victoryResultsText,
          });
          this.setShareFeedback("Results ready to share.", false);
          return;
        } catch (error) {
          if (error && error.name === "AbortError") return;
        }
      }

      const copied = await this.copyVictoryResults();
      if (copied) {
        if (this.shareFallbackEl) this.shareFallbackEl.hidden = true;
        this.setShareFeedback("Sharing is unavailable; results copied to clipboard.", false);
      }
    }

    updateLevelHeader(level) {
      if (this.levelCodeEl) {
        this.levelCodeEl.textContent = level.code;
      }
      if (this.titleEl) {
        this.titleEl.textContent = level.title;
      }
      if (this.instructionsEl) {
        this.instructionsEl.textContent = level.instructions;
      }
      if (this.panelEl) {
        this.panelEl.classList.toggle("puzzle-panel--wide", level.spools.length >= 4);
      }
      if (this.boardEl) {
        this.boardEl.classList.toggle("puzzle-board--4", level.spools.length >= 4);
      }
    }

    loadConfig(config, level) {
      this.spools = config.map((item) => ({
        id: item.id,
        title: item.title,
        target: item.target,
        start: item.start,
        current: item.start,
        links: Array.isArray(item.links) ? [...item.links] : [],
        visualDeg: item.start * STEP_DEG,
      }));
      this.turns = 0;
      this.hintsRemaining = this.maxHints;
      this.hintCycle = 0;
      this.activeHintSpoolIndex = null;
      this.solved = false;
      this.undoHistory = [];
      this.paused = false;
      if (this.panelEl) {
        this.panelEl.inert = false;
        this.panelEl.removeAttribute("aria-hidden");
      }

      this.renderBoard();
      this.renderBridge();
      this.clearHintPanel();
      if (this.statsContainerEl) {
        this.statsContainerEl.classList.remove("puzzle-stats--highlight");
      }
      this.updateStatsUI();
      this.updateUI();

      if (this.victoryEl) {
        this.victoryEl.hidden = true;
        this.victoryEl.classList.remove("puzzle-victory--visible");
      }
      this.victoryResultsText = "";
      if (this.shareResultsBtn) this.shareResultsBtn.hidden = true;
      if (this.copyResultsBtn) this.copyResultsBtn.hidden = true;
      if (this.shareStatusEl) {
        this.shareStatusEl.hidden = true;
        this.shareStatusEl.textContent = "";
        this.shareStatusEl.classList.remove("victory-share-status--error");
      }
      if (this.shareFallbackEl) {
        this.shareFallbackEl.hidden = true;
        this.shareFallbackEl.value = "";
      }
      if (this.victorySummaryEl) {
        this.victorySummaryEl.hidden = true;
      }
      if (this.summaryBestEl && this.summaryBestEl.parentElement) {
        this.summaryBestEl.parentElement.classList.remove("summary-cell--record");
      }
      if (this.victoryUnlockNoteEl) {
        this.victoryUnlockNoteEl.hidden = true;
        this.victoryUnlockNoteEl.textContent = "";
      }
      if (this.nextLevelBtn) {
        this.nextLevelBtn.hidden = true;
      }
      if (this.playAgainBtn) {
        this.playAgainBtn.classList.remove("btn-primary-sm--secondary");
      }
      if (this.boardEl) {
        this.boardEl.classList.remove("puzzle-board--solved");
      }
      if (this.resetBtn) {
        this.resetBtn.disabled = false;
      }

      const activeLevel = level || this.getCurrentLevel();
      this.announce(`${activeLevel.name} chamber ready. ${this.spools.length} brass spools await alignment.`);
    }

    buildShuffledConfig(level) {
      const targetLevel = level || this.getCurrentLevel();
      const base = targetLevel.spools;

      // Try until at least half the spools (min 2) begin misaligned
      for (let attempt = 0; attempt < 16; attempt += 1) {
        const candidate = base.map((item) => {
          const target = randomInt(4);
          const offset = 1 + randomInt(3);
          const start = (target + offset) % 4;
          return {
            id: item.id,
            title: item.title,
            target,
            start,
            links: Array.isArray(item.links) ? [...item.links] : [],
          };
        });
        const misaligned = candidate.filter((s) => s.start !== s.target).length;
        if (misaligned >= Math.min(2, candidate.length)) {
          return candidate;
        }
      }

      return base.map((item) => ({
        id: item.id,
        title: item.title,
        target: item.target,
        start: (item.target + 2) % 4,
        links: Array.isArray(item.links) ? [...item.links] : [],
      }));
    }

    renderBoard() {
      this.boardEl.innerHTML = "";
      this.spoolElements = [];

      this.spools.forEach((spool, index) => {
        const card = document.createElement("div");
        card.className = "spool-slot";

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "spool-btn";
        btn.dataset.spoolIndex = String(index);
        btn.addEventListener("click", () => this.rotateSpool(index));

        if (spool.links.length > 0) {
          btn.addEventListener("pointerenter", () => this.setLinkPreview(index, true));
          btn.addEventListener("pointerleave", () => this.setLinkPreview(index, false));
          btn.addEventListener("focus", () => this.setLinkPreview(index, true));
          btn.addEventListener("blur", () => this.setLinkPreview(index, false));
        }

        const dial = this.buildSpoolSvg(spool);
        btn.appendChild(dial);

        const caption = document.createElement("div");
        caption.className = "spool-meta";

        const nameEl = document.createElement("span");
        nameEl.className = "spool-name";
        nameEl.textContent = spool.title;

        const targetEl = document.createElement("span");
        targetEl.className = "spool-target-label";
        targetEl.textContent = `Target: ${DIRECTIONS[spool.target]}`;

        caption.appendChild(nameEl);
        caption.appendChild(targetEl);

        if (spool.links.length > 0) {
          const linkEl = document.createElement("span");
          linkEl.className = "spool-link-label";
          const linkedNumerals = spool.links.map((i) => this.spools[i].id).join(", ");
          linkEl.textContent = `Links: ${linkedNumerals}`;
          caption.appendChild(linkEl);
        }

        const stateEl = document.createElement("span");
        stateEl.className = "spool-state";
        caption.appendChild(stateEl);

        card.appendChild(btn);
        card.appendChild(caption);
        this.boardEl.appendChild(card);

        this.spoolElements.push({
          card,
          btn,
          rotor: dial.querySelector(".spool-rotor"),
          clasp: dial.querySelector(".spool-clasp"),
          stateEl,
        });
      });
    }

    setLinkPreview(sourceIndex, active) {
      if (this.solved || this.paused) return;
      const source = this.spools[sourceIndex];
      if (!source || source.links.length === 0) return;

      source.links.forEach((targetIdx) => {
        const refs = this.spoolElements[targetIdx];
        if (refs && refs.card) {
          refs.card.classList.toggle("spool-slot--linked-preview", active);
        }
      });
    }

    clearAllLinkPreviews() {
      this.spoolElements.forEach((refs) => {
        if (refs && refs.card) {
          refs.card.classList.remove("spool-slot--linked-preview");
        }
      });
    }

    buildSpoolSvg(spool) {
      const svg = createSvgEl("svg", {
        viewBox: "0 0 140 140",
        class: "spool-svg",
        "aria-hidden": "true",
      });

      // Outer recessed housing ring
      svg.appendChild(
        createSvgEl("circle", {
          cx: 70,
          cy: 70,
          r: 58,
          class: "spool-housing",
        })
      );

      // Cardinal guide ticks
      const ticks = [
        [70, 20, 70, 27],
        [120, 70, 113, 70],
        [70, 120, 70, 113],
        [20, 70, 27, 70],
      ];
      ticks.forEach(([x1, y1, x2, y2], idx) => {
        svg.appendChild(
          createSvgEl("line", {
            x1,
            y1,
            x2,
            y2,
            class: idx === spool.target ? "spool-tick spool-tick--target" : "spool-tick",
          })
        );
      });

      // Target brass clasp (fixed at target cardinal notch)
      const pt = CLASP_POINTS[spool.target];
      const clasp = createSvgEl("g", {
        class: "spool-clasp",
        transform: `translate(${pt.x}, ${pt.y})`,
      });
      clasp.appendChild(
        createSvgEl("circle", {
          cx: 0,
          cy: 0,
          r: 9,
          class: "spool-clasp__halo",
        })
      );
      clasp.appendChild(
        createSvgEl("polygon", {
          points: "0,-6.5 6.5,0 0,6.5 -6.5,0",
          class: "spool-clasp__diamond",
        })
      );
      svg.appendChild(clasp);

      // Rotating spool drum + unwound thread pointer (starts facing North)
      const rotor = createSvgEl("g", {
        class: "spool-rotor",
      });
      rotor.style.transform = `rotate(${spool.visualDeg}deg)`;

      rotor.appendChild(
        createSvgEl("circle", {
          cx: 70,
          cy: 70,
          r: 36,
          class: "spool-drum",
        })
      );

      [30, 25, 20].forEach((r) => {
        rotor.appendChild(
          createSvgEl("circle", {
            cx: 70,
            cy: 70,
            r,
            class: "spool-groove",
          })
        );
      });

      [
        [70, 50, 70, 56],
        [70, 84, 70, 90],
        [50, 70, 56, 70],
        [84, 70, 90, 70],
      ].forEach(([x1, y1, x2, y2]) => {
        rotor.appendChild(
          createSvgEl("line", {
            x1,
            y1,
            x2,
            y2,
            class: "spool-spoke",
          })
        );
      });

      rotor.appendChild(
        createSvgEl("line", {
          x1: 70,
          y1: 52,
          x2: 70,
          y2: 19,
          class: "spool-thread",
        })
      );
      rotor.appendChild(
        createSvgEl("circle", {
          cx: 70,
          cy: 19,
          r: 4,
          class: "spool-tip",
        })
      );

      svg.appendChild(rotor);

      svg.appendChild(
        createSvgEl("circle", {
          cx: 70,
          cy: 70,
          r: 14,
          class: "spool-hub",
        })
      );

      const label = createSvgEl("text", {
        x: 70,
        y: 74,
        "text-anchor": "middle",
        class: "spool-numeral",
      });
      label.textContent = spool.id;
      svg.appendChild(label);

      return svg;
    }

    renderBridge() {
      if (!this.bridgeEl) return;
      this.bridgeEl.innerHTML = "";
      this.spools.forEach((_, idx) => {
        const node = document.createElement("span");
        node.className = "bridge-node";
        node.dataset.bridgeIndex = String(idx);
        this.bridgeEl.appendChild(node);

        if (idx < this.spools.length - 1) {
          const line = document.createElement("span");
          line.className = "bridge-line";
          line.dataset.bridgeLine = String(idx);
          this.bridgeEl.appendChild(line);
        }
      });
    }

    rotateSpool(index) {
      if (this.solved || this.paused) return;
      const primary = this.spools[index];
      if (!primary) return;

      this.undoHistory.push({
        turns: this.turns,
        positions: this.spools.map((spool) => spool.current),
      });
      const affectedIndices = [index, ...primary.links.filter((i) => i !== index && this.spools[i])];
      let anyNewlyAligned = false;

      affectedIndices.forEach((spoolIdx) => {
        const spool = this.spools[spoolIdx];
        spool.current = (spool.current + 1) % 4;
        spool.visualDeg += STEP_DEG;

        if (spool.current === spool.target) {
          anyNewlyAligned = true;
        }

        const refs = this.spoolElements[spoolIdx];
        if (refs && refs.rotor) {
          refs.rotor.style.transform = `rotate(${spool.visualDeg}deg)`;
        }
      });

      this.turns += 1;

      if (this.activeHintSpoolIndex !== null && affectedIndices.includes(this.activeHintSpoolIndex)) {
        this.activeHintSpoolIndex = null;
        if (this.hintsRemaining <= 0) {
          this.showHintMessage("", true);
        } else {
          this.clearHintPanel();
        }
      }

      this.updateUI();
      if (!this.solved) this.saveCurrentGame();

      if (this.onRotate) {
        this.onRotate({
          index,
          affectedIndices,
          mode: this.activeMode,
          solved: this.solved,
          turns: this.turns,
        });
      }

      if (this.audio) {
        this.audio.playSpoolTurn();
        if (this.solved) {
          this.audio.playUnlockSeal();
        } else if (anyNewlyAligned) {
          this.audio.playSpoolAlign();
        }
      }

      if (this.solved) {
        this.handleSolved();
      } else if (affectedIndices.length > 1) {
        const movedNames = affectedIndices.map((i) => this.spools[i].id).join(", ");
        this.announce(`${primary.title} turned with linked spools (${movedNames}).`);
      } else if (primary.current === primary.target) {
        this.announce(`${primary.title} aligned to ${DIRECTIONS[primary.target]}.`);
      } else {
        this.announce(`${primary.title} turned to ${DIRECTIONS[primary.current]}.`);
      }
    }

    getAlignedCount() {
      return this.spools.filter((s) => s.current === s.target).length;
    }

    updateUI() {
      const alignedCount = this.getAlignedCount();
      const total = this.spools.length;
      this.solved = total > 0 && alignedCount === total;

      if (this.alignedEl) {
        this.alignedEl.textContent = `${alignedCount} / ${total}`;
      }
      if (this.turnsEl) {
        this.turnsEl.textContent = String(this.turns);
      }
      if (this.hintsEl) {
        this.hintsEl.textContent = `${this.hintsRemaining} / ${this.maxHints}`;
      }
      if (this.hintBtn) {
        const exhausted = this.hintsRemaining <= 0;
        this.hintBtn.disabled = this.solved || exhausted || this.paused;
        this.hintBtn.setAttribute(
          "aria-label",
          exhausted
            ? `Get Hint (0 of ${this.maxHints} remaining, all hints used)`
            : `Get Hint (${this.hintsRemaining} of ${this.maxHints} remaining)`
        );
      }
      if (this.hintBtnLabelEl) {
        this.hintBtnLabelEl.textContent =
          this.hintsRemaining > 0 ? `Get Hint (${this.hintsRemaining})` : "No Hints Left";
      }

      this.spools.forEach((spool, index) => {
        const isAligned = spool.current === spool.target;
        const isHinted = !this.solved && !isAligned && this.activeHintSpoolIndex === index;
        const refs = this.spoolElements[index];
        if (!refs) return;

        refs.card.classList.toggle("spool-slot--aligned", isAligned);
        refs.card.classList.toggle("spool-slot--hinted", isHinted);
        refs.btn.classList.toggle("spool-btn--aligned", isAligned);
        refs.btn.disabled = this.solved || this.paused;

        const linkDesc =
          spool.links.length > 0
            ? ` Also turns Spool ${spool.links.map((i) => this.spools[i].id).join(" and ")}.`
            : "";
        refs.btn.setAttribute(
          "aria-label",
          `${spool.title}, pointing ${DIRECTIONS[spool.current]}, target ${DIRECTIONS[spool.target]}${
            isAligned ? ", aligned" : ""
          }.${linkDesc} Activate to rotate clockwise.`
        );
        refs.stateEl.textContent = isAligned ? "Aligned" : "Loose";
      });

      if (this.bridgeEl) {
        this.spools.forEach((spool, idx) => {
          const isAligned = spool.current === spool.target;
          const node = this.bridgeEl.querySelector(`[data-bridge-index="${idx}"]`);
          if (node) {
            node.classList.toggle("bridge-node--lit", isAligned);
          }
          if (idx < this.spools.length - 1) {
            const nextAligned = this.spools[idx + 1].current === this.spools[idx + 1].target;
            const line = this.bridgeEl.querySelector(`[data-bridge-line="${idx}"]`);
            if (line) {
              line.classList.toggle("bridge-line--lit", isAligned && nextAligned);
            }
          }
        });
      }

      if (this.resetBtn) {
        this.resetBtn.disabled = this.solved || this.paused;
      }
      if (this.pauseBtn) {
        this.pauseBtn.disabled = this.solved || this.paused;
      }
      if (this.undoBtn) {
        this.undoBtn.disabled = this.solved || this.paused || this.undoHistory.length === 0;
        this.undoBtn.setAttribute(
          "aria-label",
          this.undoHistory.length > 0 ? "Undo last move" : "Undo last move (no moves to undo)"
        );
      }
    }

    handleHint() {
      if (this.solved || this.paused) return;

      if (this.hintsRemaining <= 0) {
        this.showHintMessage("", true);
        this.announce(`All ${this.maxHints} hints have been used for this attempt.`);
        return;
      }

      const misalignedIndices = this.spools
        .map((spool, idx) => ({ idx, steps: (spool.target - spool.current + 4) % 4 }))
        .filter((entry) => entry.steps > 0);

      if (misalignedIndices.length === 0) return;

      // On linked chambers, prioritizing the earliest misaligned spool follows the upper-triangular lock cleanly.
      const hasLinks = this.spools.some((spool) => spool.links.length > 0);
      const pick = hasLinks
        ? misalignedIndices[0]
        : misalignedIndices[this.hintCycle % misalignedIndices.length];

      this.hintCycle += 1;
      this.hintsRemaining -= 1;
      this.activeHintSpoolIndex = pick.idx;

      const spool = this.spools[pick.idx];
      const hintText = this.buildHintText(spool, pick.steps, this.hintCycle);
      const exhausted = this.hintsRemaining === 0;

      this.showHintMessage(hintText, exhausted);
      this.updateUI();
      this.saveCurrentGame();
      const hintWord = this.hintsRemaining === 1 ? "hint" : "hints";
      this.announce(
        exhausted
          ? `${hintText} All ${this.maxHints} hints have been used for this attempt.`
          : `${hintText} ${this.hintsRemaining} ${hintWord} remaining.`
      );
    }

    buildHintText(spool, stepsAway, variantSeed) {
      const currentDir = DIRECTIONS[spool.current];
      const linkNote =
        spool.links.length > 0
          ? ` (Remember: it also pulls Spool ${spool.links.map((i) => this.spools[i].id).join(" & ")}.)`
          : "";

      const templates = {
        1: [
          `Focus on ${spool.title}: its thread sits just shy of its clasp while facing ${currentDir}.${linkNote}`,
          `A single clockwise turn on ${spool.title} from ${currentDir} will settle its lock.${linkNote}`,
        ],
        2: [
          `${spool.title} points directly away from its seal. Rotate it clockwise from ${currentDir} to close the gap.${linkNote}`,
          `Look to ${spool.title}: facing ${currentDir}, it rests opposite its mark and needs more tension.${linkNote}`,
        ],
        3: [
          `${spool.title} has swept past its clasp toward ${currentDir}. Continue turning it clockwise around the dial.${linkNote}`,
          `Attend to ${spool.title}: from ${currentDir}, keep winding clockwise to bring its thread back toward the seal.${linkNote}`,
        ],
      };

      const options = templates[stepsAway] || templates[2];
      return options[variantSeed % options.length];
    }

    showHintMessage(text, showExhausted) {
      if (!this.hintPanelEl) return;
      this.hintPanelEl.hidden = false;

      if (this.hintTextEl) {
        this.hintTextEl.textContent = text;
        this.hintTextEl.hidden = !text;
      }
      if (this.hintExhaustedEl) {
        this.hintExhaustedEl.hidden = !showExhausted;
        this.hintExhaustedEl.textContent = `All ${this.maxHints} hints have been used for this attempt.`;
      }
    }

    clearHintPanel() {
      if (!this.hintPanelEl) return;
      this.hintPanelEl.hidden = true;
      if (this.hintTextEl) {
        this.hintTextEl.textContent = "";
        this.hintTextEl.hidden = false;
      }
      if (this.hintExhaustedEl) {
        this.hintExhaustedEl.hidden = true;
      }
    }

    updateStatsUI() {
      if (this.statBestEl) {
        if (this.stats.bestTurns === null) {
          this.statBestEl.textContent = "—";
        } else {
          const turnWord = this.stats.bestTurns === 1 ? "turn" : "turns";
          this.statBestEl.textContent = `${this.stats.bestTurns} ${turnWord}`;
        }
      }
      if (this.statCompletedEl) {
        this.statCompletedEl.textContent = String(this.stats.completedCount);
      }
    }

    handleSolved() {
      this.activeHintSpoolIndex = null;
      this.undoHistory = [];
      this.clearAllLinkPreviews();
      this.clearHintPanel();
      this.updateUI();

      if (this.activeMode !== "tutorial") {
        this.clearSavedGame();
      }

      if (this.activeMode === "tutorial") {
        if (this.victorySummaryEl) {
          this.victorySummaryEl.hidden = true;
        }
        if (this.boardEl) {
          this.boardEl.classList.add("puzzle-board--solved");
        }
        if (this.resetBtn) {
          this.resetBtn.disabled = true;
        }
        if (this.victoryKickerEl) {
          this.victoryKickerEl.textContent = "Tutorial Seal Aligned";
        }
        const turnWord = this.turns === 1 ? "turn" : "turns";
        if (this.victoryMetaEl) {
          this.victoryMetaEl.textContent = `Practice lock completed in ${this.turns} ${turnWord}. No campaign records were modified.`;
        }
        if (this.victoryUnlockNoteEl) {
          this.victoryUnlockNoteEl.textContent = "Click Finish in the guide above or Replay Practice to try again.";
          this.victoryUnlockNoteEl.hidden = false;
        }
        if (this.nextLevelBtn) {
          this.nextLevelBtn.hidden = true;
        }
        if (this.playAgainBtn) {
          this.playAgainBtn.textContent = "Replay Practice";
          this.playAgainBtn.classList.remove("btn-primary-sm--secondary");
        }
        if (this.victoryEl) {
          this.victoryEl.hidden = false;
          void this.victoryEl.offsetWidth;
          this.victoryEl.classList.add("puzzle-victory--visible");
        }
        if (this.onTutorialSolved) {
          this.onTutorialSolved({ turns: this.turns });
        }
        this.announce(`Tutorial seal aligned in ${this.turns} ${turnWord}.`);
        return;
      }

      if (this.activeMode === "daily" && this.activeDaily) {
        this.victoryResultsText = this.buildVictoryResultsText();
        if (this.shareResultsBtn) this.shareResultsBtn.hidden = false;
        if (this.copyResultsBtn) this.copyResultsBtn.hidden = false;
        if (this.victorySummaryEl) {
          this.victorySummaryEl.hidden = true;
        }
        const challenge = this.activeDaily;
        const dailyResult = this.onDailySolved
          ? this.onDailySolved({
              challenge,
              turns: this.turns,
              spools: this.spools,
            })
          : null;

        if (this.boardEl) {
          this.boardEl.classList.add("puzzle-board--solved");
        }
        if (this.resetBtn) {
          this.resetBtn.disabled = true;
        }

        const turnWord = this.turns === 1 ? "turn" : "turns";
        const isOptimal =
          typeof challenge.minTurns === "number" && this.turns === challenge.minTurns;

        if (this.victoryKickerEl) {
          this.victoryKickerEl.textContent = dailyResult && dailyResult.alreadyCompleted
            ? `Daily #${challenge.challengeNumber} Replayed`
            : `Daily #${challenge.challengeNumber} Unsealed`;
        }

        if (this.victoryMetaEl) {
          const optimalNote = isOptimal ? " Flawless minimum alignment!" : "";
          this.victoryMetaEl.textContent = `“${challenge.title}” aligned in ${this.turns} ${turnWord}.${optimalNote}`;
        }

        if (this.victoryUnlockNoteEl) {
          if (dailyResult && dailyResult.alreadyCompleted) {
            this.victoryUnlockNoteEl.textContent =
              "Today's daily seal was already claimed — no duplicate reward awarded.";
          } else if (dailyResult && dailyResult.stats) {
            const streak = dailyResult.stats.currentStreak;
            const dayWord = streak === 1 ? "day" : "days";
            this.victoryUnlockNoteEl.textContent =
              `Daily seal claimed! Current streak: ${streak} ${dayWord}.`;
          } else {
            this.victoryUnlockNoteEl.textContent = "Daily seal claimed!";
          }
          this.victoryUnlockNoteEl.hidden = false;
        }

        if (this.nextLevelBtn) {
          this.nextLevelBtn.hidden = true;
        }
        if (this.playAgainBtn) {
          this.playAgainBtn.textContent = "Replay Daily";
          this.playAgainBtn.classList.remove("btn-primary-sm--secondary");
        }
        if (this.victoryEl) {
          this.victoryEl.hidden = false;
          void this.victoryEl.offsetWidth;
          this.victoryEl.classList.add("puzzle-victory--visible");
        }

        this.announce(
          `Daily challenge number ${challenge.challengeNumber} completed in ${this.turns} ${turnWord}.`
        );

        if (this.playAgainBtn) {
          this.playAgainBtn.focus();
        }
        return;
      }

      if (this.playAgainBtn) {
        this.playAgainBtn.textContent = "Replay";
      }

      const level = this.getCurrentLevel();
      const hintsUsed = Math.max(0, this.maxHints - this.hintsRemaining);
      this.victoryResultsText = this.buildVictoryResultsText();
      if (this.shareResultsBtn) this.shareResultsBtn.hidden = false;
      if (this.copyResultsBtn) this.copyResultsBtn.hidden = false;
      const isNewGlobalBest = this.stats.bestTurns === null || this.turns < this.stats.bestTurns;
      if (isNewGlobalBest) {
        this.stats.bestTurns = this.turns;
      }
      this.stats.completedCount += 1;
      saveStats(this.stats);

      // Update per-level completion and unlock next level
      const prevLevelBest = this.progress.levelBests[level.id];
      const hasPrevLevelBest = isPositiveInt(prevLevelBest);
      const isNewLevelBest = !hasPrevLevelBest || this.turns < prevLevelBest;
      if (isNewLevelBest) {
        this.progress.levelBests[level.id] = this.turns;
      }

      if (!this.progress.completedIds.includes(level.id)) {
        this.progress.completedIds.push(level.id);
      }

      const nextLevel = LEVELS[this.currentLevelIndex + 1] || null;
      let unlockedNextNow = false;
      if (nextLevel && !this.progress.unlockedIds.includes(nextLevel.id)) {
        this.progress.unlockedIds.push(nextLevel.id);
        unlockedNextNow = true;
      }

      saveProgress(this.progress);
      this.updateStatsUI();
      this.notifyProgressChange();

      if (this.statsContainerEl) {
        this.statsContainerEl.classList.toggle("puzzle-stats--highlight", isNewGlobalBest);
      }

      if (this.boardEl) {
        this.boardEl.classList.add("puzzle-board--solved");
      }
      if (this.resetBtn) {
        this.resetBtn.disabled = true;
      }

      const turnWord = this.turns === 1 ? "turn" : "turns";
      const congratsByLevel = {
        beginner: "Well done! You unsealed your first archive chamber with steady precision.",
        intermediate: "Splendid balance! You mastered the coupled tension of Chamber II.",
        expert: "Extraordinary mastery! The Vault Weaver Seal bows to your precision.",
      };

      if (this.victoryKickerEl) {
        this.victoryKickerEl.textContent = `${level.name} Chamber Complete`;
      }

      if (this.victoryMetaEl) {
        this.victoryMetaEl.textContent =
          congratsByLevel[level.id] || `Congratulations! All ${this.spools.length} archive threads are locked.`;
      }

      if (this.victorySummaryEl) {
        this.victorySummaryEl.hidden = false;
      }
      if (this.summaryLevelEl) {
        this.summaryLevelEl.textContent = level.name;
      }
      if (this.summaryDifficultyEl) {
        this.summaryDifficultyEl.textContent = level.difficulty;
      }
      if (this.summaryTurnsEl) {
        this.summaryTurnsEl.textContent = String(this.turns);
      }
      if (this.summaryTurnsSubEl) {
        this.summaryTurnsSubEl.textContent = turnWord;
      }
      if (this.summaryHintsEl) {
        this.summaryHintsEl.textContent = `${hintsUsed} / ${this.maxHints}`;
      }
      if (this.summaryBestEl && this.summaryBestSubEl) {
        const bestCell = this.summaryBestEl.parentElement;
        if (bestCell) {
          bestCell.classList.toggle("summary-cell--record", isNewLevelBest);
        }

        if (!hasPrevLevelBest) {
          this.summaryBestEl.textContent = `${this.turns} ${turnWord}`;
          this.summaryBestSubEl.textContent = "First record set";
        } else if (this.turns < prevLevelBest) {
          const saved = prevLevelBest - this.turns;
          this.summaryBestEl.textContent = "New Best!";
          this.summaryBestSubEl.textContent = `-${saved} vs ${prevLevelBest}`;
        } else if (this.turns === prevLevelBest) {
          this.summaryBestEl.textContent = `${prevLevelBest} ${prevLevelBest === 1 ? "turn" : "turns"}`;
          this.summaryBestSubEl.textContent = "Tied personal best";
        } else {
          const diff = this.turns - prevLevelBest;
          this.summaryBestEl.textContent = `${prevLevelBest} ${prevLevelBest === 1 ? "turn" : "turns"}`;
          this.summaryBestSubEl.textContent = `+${diff} vs best`;
        }
      }

      if (this.victoryUnlockNoteEl) {
        if (nextLevel && unlockedNextNow) {
          this.victoryUnlockNoteEl.textContent = `${nextLevel.name} chamber unlocked.`;
          this.victoryUnlockNoteEl.hidden = false;
        } else if (!nextLevel) {
          this.victoryUnlockNoteEl.textContent = "All three archive chambers have been unsealed.";
          this.victoryUnlockNoteEl.hidden = false;
        } else {
          this.victoryUnlockNoteEl.hidden = true;
        }
      }

      if (this.nextLevelBtn) {
        this.nextLevelBtn.hidden = !nextLevel;
        if (nextLevel) {
          this.nextLevelBtn.textContent = `Continue: ${nextLevel.name}`;
        }
      }

      if (this.playAgainBtn) {
        this.playAgainBtn.classList.toggle("btn-primary-sm--secondary", Boolean(nextLevel));
      }

      if (this.victoryEl) {
        this.victoryEl.hidden = false;
        void this.victoryEl.offsetWidth;
        this.victoryEl.classList.add("puzzle-victory--visible");
      }

      const unlockAnnouncement =
        nextLevel && unlockedNextNow ? ` ${nextLevel.name} chamber unlocked.` : "";
      this.announce(
        `${level.name} seal unbound in ${this.turns} turns.${
          isNewGlobalBest ? " New personal best." : ""
        }${unlockAnnouncement}`
      );

      if (nextLevel && this.nextLevelBtn) {
        this.nextLevelBtn.focus();
      } else if (this.playAgainBtn) {
        this.playAgainBtn.focus();
      }
    }

    handleReset() {
      if (this.solved || this.paused) return;
      this.turns = 0;
      this.undoHistory = [];
      this.activeHintSpoolIndex = null;
      this.clearAllLinkPreviews();

      if (this.audio) {
        this.audio.playReset();
      }

      if (this.hintsRemaining <= 0) {
        this.showHintMessage("", true);
      } else {
        this.clearHintPanel();
      }

      this.spools.forEach((spool, index) => {
        const currentMod = ((spool.current % 4) + 4) % 4;
        const deltaSteps = (spool.start - currentMod + 4) % 4;
        spool.current = spool.start;
        spool.visualDeg += deltaSteps * STEP_DEG;

        const refs = this.spoolElements[index];
        if (refs && refs.rotor) {
          refs.rotor.style.transform = `rotate(${spool.visualDeg}deg)`;
        }
      });

      this.updateUI();
      this.saveCurrentGame();
      this.announce("Spools reset to starting tension.");
      this.focusFirstSpool();
    }

    handleUndo() {
      if (this.solved || this.paused || this.undoHistory.length === 0) return;

      const previousState = this.undoHistory.pop();
      this.clearAllLinkPreviews();
      this.spools.forEach((spool, index) => {
        spool.current = previousState.positions[index];
        spool.visualDeg = spool.current * STEP_DEG;
        const refs = this.spoolElements[index];
        if (refs && refs.rotor) {
          refs.rotor.style.transform = `rotate(${spool.visualDeg}deg)`;
        }
      });
      this.turns = previousState.turns;
      this.updateUI();
      this.saveCurrentGame();

      if (this.onRotate) {
        this.onRotate({
          index: -1,
          affectedIndices: this.spools.map((_, index) => index),
          mode: this.activeMode,
          solved: false,
          turns: this.turns,
          undo: true,
        });
      }

      this.announce(`Last move undone. ${this.turns} ${this.turns === 1 ? "move" : "moves"} remain.`);
      if (this.undoBtn && !this.undoBtn.disabled) this.undoBtn.focus();
    }

    handlePlayAgain() {
      if (this.paused) return;
      if (this.activeMode === "tutorial" && this.activeTutorialChallenge) {
        this.loadCustomChallenge(this.activeTutorialChallenge, "tutorial");
        if (this.onRotate) {
          this.onRotate({ index: -1, affectedIndices: [], mode: "tutorial", solved: false, turns: 0 });
        }
        this.focusFirstSpool();
        return;
      }
      if (this.activeMode === "daily" && this.activeDaily) {
        this.loadCustomChallenge(this.activeDaily, "daily");
        this.focusFirstSpool();
        return;
      }
      const level = this.getCurrentLevel();
      this.clearSavedGame();
      this.loadConfig(this.buildShuffledConfig(level), level);
      this.saveCurrentGame();
      this.focusFirstSpool();
    }

    handleNextLevel() {
      if (this.paused) return;
      const nextLevel = LEVELS[this.currentLevelIndex + 1];
      if (!nextLevel || !this.isLevelUnlocked(nextLevel.id)) return;
      this.loadLevel(nextLevel.id, false);
      this.focusFirstSpool();
    }

    focusFirstSpool() {
      const first = this.spoolElements[0];
      if (first && first.btn && !first.btn.disabled) {
        first.btn.focus();
      }
    }

    notifyProgressChange() {
      if (this.onProgressChange) {
        this.onProgressChange(this.getStats(), this.getProgress());
      }
    }

    announce(message) {
      if (this.statusEl) {
        this.statusEl.textContent = message;
      }
    }
  }

  window.SpoolLockPuzzle = SpoolLockPuzzle;
})();
