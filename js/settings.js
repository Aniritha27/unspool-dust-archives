/**
 * G1156: Unspool Dust Archives
 * Commit 11: Game Settings and Preferences.
 *
 * Manages persisted visual/accessibility preferences safely in localStorage,
 * synchronizes sound preferences with ArchiveAudio, and exposes actions to
 * reset tutorial completion and game preferences without touching saved
 * player records (stats, progression, lore, achievements, or daily streaks).
 */
(function () {
  "use strict";

  const SETTINGS_STORAGE_KEY = "unspool-dust-archives:settings";
  const BOARD_THEMES = ["classic-brass", "midnight-blue", "forest-green"];
  const BACKUP_FORMAT = "unspool-dust-archives-backup";
  const BACKUP_VERSION = 1;
  const BACKUP_STORAGE_KEYS = [
    "unspool-dust-archives:stats",
    "unspool-dust-archives:progress",
    "unspool-dust-archives:saved-game",
    "unspool-dust-archives:daily",
    "unspool-dust-archives:lore",
    "unspool-dust-archives:achievements",
    "unspool-dust-archives:tutorial",
    SETTINGS_STORAGE_KEY,
    "unspool-dust-archives:muted",
    "unspool-dust-archives:volume",
  ];
  const LEVEL_IDS = ["beginner", "intermediate", "expert"];
  const LORE_IDS = LEVEL_IDS;
  const ACHIEVEMENT_IDS = [
    "first-thread",
    "second-sealing",
    "master-weaver",
    "perfect-alignment",
    "archivist",
    "persistent-explorer",
    "daily-keeper",
  ];

  function isObjectRecord(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }

  function isIntegerInRange(value, min, max) {
    return Number.isInteger(value) && value >= min && value <= max;
  }

  function isDateKey(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  }

  function parseBackupJson(raw) {
    try {
      return JSON.parse(raw);
    } catch (_) {
      return null;
    }
  }

  function validateSavedGame(value) {
    if (!isObjectRecord(value) || value.version !== 1 || !["campaign", "daily"].includes(value.mode)) return false;
    if (!Array.isArray(value.spools) || value.spools.length < 3 || value.spools.length > 4) return false;
    const validSpools = value.spools.every((spool) =>
      isObjectRecord(spool) && typeof spool.id === "string" && typeof spool.title === "string" &&
      [spool.target, spool.start, spool.current].every((position) => isIntegerInRange(position, 0, 3)) &&
      Array.isArray(spool.links) &&
      spool.links.every((index) => isIntegerInRange(index, 0, value.spools.length - 1))
    );
    if (!validSpools || !Number.isInteger(value.turns) || value.turns < 0 ||
      !isIntegerInRange(value.hintsRemaining, 0, 3) || !isIntegerInRange(value.hintsUsed, 0, 3) ||
      value.hintsRemaining + value.hintsUsed !== 3 || !Number.isInteger(value.hintCycle) || value.hintCycle < 0 ||
      !(value.activeHintSpoolIndex === null || isIntegerInRange(value.activeHintSpoolIndex, 0, value.spools.length - 1))) {
      return false;
    }
    if (value.undoHistory !== undefined && (!Array.isArray(value.undoHistory) ||
      value.undoHistory.length !== value.turns ||
      !value.undoHistory.every((entry, index) => isObjectRecord(entry) && entry.turns === index &&
        Array.isArray(entry.positions) && entry.positions.length === value.spools.length &&
        entry.positions.every((position) => isIntegerInRange(position, 0, 3))))) return false;

    if (value.mode === "campaign") {
      if (!LEVEL_IDS.includes(value.levelId) || !window.archivePuzzle || typeof window.archivePuzzle.getLevels !== "function") return false;
      const level = window.archivePuzzle.getLevels().find((item) => item.id === value.levelId);
      return Boolean(level && value.spools.length === level.spools.length &&
        value.spools.every((spool, index) => spool.id === level.spools[index].id &&
          JSON.stringify(spool.links) === JSON.stringify(level.spools[index].links)));
    }

    if (!isObjectRecord(value.challenge) || !isDateKey(value.challenge.dateKey) ||
      !Number.isInteger(value.challenge.challengeNumber) || value.challenge.challengeNumber < 1 ||
      typeof value.challenge.title !== "string" || value.challenge.title.length > 200) return false;
    if (!window.DailyChallengeManager || typeof window.DailyChallengeManager.generateDailyChallenge !== "function") return false;
    const expected = window.DailyChallengeManager.generateDailyChallenge(value.challenge.dateKey);
    return expected.challengeNumber === value.challenge.challengeNumber &&
      expected.spools.length === value.spools.length &&
      expected.spools.every((spool, index) => spool.id === value.spools[index].id &&
        spool.target === value.spools[index].target && spool.start === value.spools[index].start &&
        JSON.stringify(spool.links) === JSON.stringify(value.spools[index].links));
  }

  function validateBackupValue(key, raw) {
    if (raw === null) return true;
    if (typeof raw !== "string" || raw.length > 5_000_000) return false;
    if (key === "unspool-dust-archives:muted") return raw === "true" || raw === "false";
    if (key === "unspool-dust-archives:volume") return /^\d{1,3}$/.test(raw) && Number(raw) <= 100;

    const value = parseBackupJson(raw);
    if (!isObjectRecord(value)) return false;
    if (key === "unspool-dust-archives:stats") {
      return (value.bestTurns === null || (Number.isInteger(value.bestTurns) && value.bestTurns >= 1)) &&
        Number.isInteger(value.completedCount) && value.completedCount >= 0;
    }
    if (key === "unspool-dust-archives:progress") {
      const validIds = (ids) => Array.isArray(ids) && ids.every((id) => LEVEL_IDS.includes(id)) && new Set(ids).size === ids.length;
      return validIds(value.unlockedIds) && value.unlockedIds.includes("beginner") &&
        validIds(value.completedIds) && value.completedIds.every((id) => value.unlockedIds.includes(id)) &&
        isObjectRecord(value.levelBests) &&
        Object.entries(value.levelBests).every(([id, turns]) => value.completedIds.includes(id) && Number.isInteger(turns) && turns >= 1);
    }
    if (key === "unspool-dust-archives:saved-game") return validateSavedGame(value);
    if (key === "unspool-dust-archives:daily") {
      if (!Array.isArray(value.completedDates) || !isObjectRecord(value.bestTurnsByDate) ||
        !Number.isInteger(value.longestStreak) || value.longestStreak < 0) return false;
      const dates = new Set(value.completedDates);
      return dates.size === value.completedDates.length && value.completedDates.every(isDateKey) &&
        value.longestStreak <= value.completedDates.length &&
        Object.entries(value.bestTurnsByDate).every(([date, turns]) => dates.has(date) && isDateKey(date) && Number.isInteger(turns) && turns >= 1);
    }
    if (key === "unspool-dust-archives:lore") {
      return Array.isArray(value.unlockedIds) && value.unlockedIds.every((id) => LORE_IDS.includes(id)) &&
        new Set(value.unlockedIds).size === value.unlockedIds.length;
    }
    if (key === "unspool-dust-archives:achievements") {
      return Array.isArray(value.unlockedIds) && value.unlockedIds.every((id) => ACHIEVEMENT_IDS.includes(id)) &&
        new Set(value.unlockedIds).size === value.unlockedIds.length;
    }
    if (key === "unspool-dust-archives:tutorial") return typeof value.completed === "boolean";
    if (key === SETTINGS_STORAGE_KEY) {
      return typeof value.animationsEnabled === "boolean" &&
        (value.highContrastEnabled === undefined || typeof value.highContrastEnabled === "boolean") &&
        (value.boardTheme === undefined || BOARD_THEMES.includes(value.boardTheme));
    }
    return false;
  }

  function getSystemAllowsAnimations() {
    try {
      return !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch (_) {
      return true;
    }
  }

  function loadSettings() {
    const fallback = {
      animationsEnabled: getSystemAllowsAnimations(),
      highContrastEnabled: false,
      boardTheme: "classic-brass",
    };

    try {
      const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return fallback;

      const parsed = JSON.parse(raw);
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        return fallback;
      }

      return {
        animationsEnabled:
          typeof parsed.animationsEnabled === "boolean"
            ? parsed.animationsEnabled
            : fallback.animationsEnabled,
        highContrastEnabled:
          typeof parsed.highContrastEnabled === "boolean"
            ? parsed.highContrastEnabled
            : fallback.highContrastEnabled,
        boardTheme: BOARD_THEMES.includes(parsed.boardTheme) ? parsed.boardTheme : fallback.boardTheme,
      };
    } catch (_) {
      return fallback;
    }
  }

  function saveSettings(settings) {
    try {
      window.localStorage.setItem(
        SETTINGS_STORAGE_KEY,
        JSON.stringify({
          animationsEnabled: Boolean(settings.animationsEnabled),
          highContrastEnabled: Boolean(settings.highContrastEnabled),
          boardTheme: BOARD_THEMES.includes(settings.boardTheme) ? settings.boardTheme : "classic-brass",
        })
      );
    } catch (_) {
      // Ignore storage errors (private mode / quota / blocked storage).
    }
  }

  function clearSavedSettings() {
    try {
      window.localStorage.removeItem(SETTINGS_STORAGE_KEY);
    } catch (_) {
      // Ignore storage errors.
    }
  }

  class ArchiveSettings {
    constructor(options) {
      const opts = options || {};
      this.audio = opts.audio || null;
      this.atmosphere = opts.atmosphere || null;
      this.tutorial = opts.tutorial || null;

      this.soundToggleBtn = opts.soundToggleBtn || null;
      this.soundStatusEl = opts.soundStatusEl || null;
      this.volumeRangeEl = opts.volumeRangeEl || null;
      this.volumeValueEl = opts.volumeValueEl || null;
      this.animToggleBtn = opts.animToggleBtn || null;
      this.animStatusEl = opts.animStatusEl || null;
      this.contrastToggleBtn = opts.contrastToggleBtn || null;
      this.contrastStatusEl = opts.contrastStatusEl || null;
      this.boardThemeSelect = opts.boardThemeSelect || null;
      this.boardThemeStatusEl = opts.boardThemeStatusEl || null;
      this.boardEl = opts.boardEl || null;
      this.resetTutorialBtn = opts.resetTutorialBtn || null;
      this.tutorialStatusEl = opts.tutorialStatusEl || null;
      this.resetPrefsBtn = opts.resetPrefsBtn || null;
      this.exportBackupBtn = opts.exportBackupBtn || null;
      this.importBackupBtn = opts.importBackupBtn || null;
      this.backupFileInput = opts.backupFileInput || null;
      this.feedbackEl = opts.feedbackEl || null;
      this.confirmAction = typeof opts.confirmAction === "function" ? opts.confirmAction : null;

      this.prefs = loadSettings();
      this.feedbackTimer = null;

      this.handleSoundToggle = this.handleSoundToggle.bind(this);
      this.handleVolumeInput = this.handleVolumeInput.bind(this);
      this.handleAnimToggle = this.handleAnimToggle.bind(this);
      this.handleContrastToggle = this.handleContrastToggle.bind(this);
      this.handleBoardThemeChange = this.handleBoardThemeChange.bind(this);
      this.handleResetTutorial = this.handleResetTutorial.bind(this);
      this.handleResetPrefs = this.handleResetPrefs.bind(this);
      this.handleExportBackup = this.handleExportBackup.bind(this);
      this.handleImportBackupClick = this.handleImportBackupClick.bind(this);
      this.handleBackupFileChange = this.handleBackupFileChange.bind(this);
    }

    init() {
      this.applyAnimations(this.prefs.animationsEnabled);
      this.applyHighContrast(this.prefs.highContrastEnabled);
      this.applyBoardTheme(this.prefs.boardTheme);

      if (this.soundToggleBtn) {
        this.soundToggleBtn.addEventListener("click", this.handleSoundToggle);
      }
      if (this.volumeRangeEl) {
        this.volumeRangeEl.addEventListener("input", this.handleVolumeInput);
      }
      if (this.animToggleBtn) {
        this.animToggleBtn.addEventListener("click", this.handleAnimToggle);
      }
      if (this.contrastToggleBtn) {
        this.contrastToggleBtn.addEventListener("click", this.handleContrastToggle);
      }
      if (this.boardThemeSelect) {
        this.boardThemeSelect.addEventListener("change", this.handleBoardThemeChange);
      }
      if (this.resetTutorialBtn) {
        this.resetTutorialBtn.addEventListener("click", this.handleResetTutorial);
      }
      if (this.exportBackupBtn) {
        this.exportBackupBtn.addEventListener("click", this.handleExportBackup);
      }
      if (this.importBackupBtn) {
        this.importBackupBtn.addEventListener("click", this.handleImportBackupClick);
      }
      if (this.backupFileInput) {
        this.backupFileInput.addEventListener("change", this.handleBackupFileChange);
      }
      if (this.resetPrefsBtn) {
        this.resetPrefsBtn.addEventListener("click", () => {
          if (!this.confirmAction) {
            this.handleResetPrefs();
            return;
          }
          this.confirmAction({
            kicker: "Preferences // Reset",
            title: "Reset Game Preferences?",
            message:
              "Restore Sound Effects (On, 100% volume), Animations (On), High Contrast (Off), and Classic Brass board colors? Your saved statistics, unlocked levels, lore archive, achievements, daily streak, and tutorial completion will not be erased.",
            confirmLabel: "Reset Preferences",
            onConfirm: () => this.handleResetPrefs(),
          });
        });
      }

      this.syncUI();
    }

    areAnimationsEnabled() {
      return this.prefs.animationsEnabled;
    }

    isHighContrastEnabled() {
      return this.prefs.highContrastEnabled;
    }

    isSoundEnabled() {
      return this.audio ? !this.audio.isMuted() : true;
    }

    applyAnimations(enabled) {
      const allow = Boolean(enabled);
      if (document.body) {
        document.body.classList.toggle("no-animations", !allow);
      }
      if (this.atmosphere && typeof this.atmosphere.setAnimationsEnabled === "function") {
        this.atmosphere.setAnimationsEnabled(allow);
      }
    }

    applyHighContrast(enabled) {
      if (document.body) {
        document.body.classList.toggle("high-contrast", Boolean(enabled));
      }
    }

    applyBoardTheme(theme) {
      const selectedTheme = BOARD_THEMES.includes(theme) ? theme : "classic-brass";
      if (document.body) {
        document.body.classList.remove("board-theme-midnight-blue", "board-theme-forest-green");
        if (selectedTheme !== "classic-brass") {
          document.body.classList.add(`board-theme-${selectedTheme}`);
        }
      }
      const board = this.boardEl || document.getElementById("puzzle-board");
      if (board) {
        board.dataset.boardTheme = selectedTheme;
      }
      return selectedTheme;
    }

    setAnimationsEnabled(enabled) {
      this.prefs.animationsEnabled = Boolean(enabled);
      saveSettings(this.prefs);
      this.applyAnimations(this.prefs.animationsEnabled);
      this.syncUI();
      this.showFeedback(
        this.prefs.animationsEnabled
          ? "Ambient and UI animations turned on."
          : "Animations turned off for a calmer view."
      );
    }

    setSoundEnabled(enabled) {
      if (!this.audio) return;
      const shouldMute = !enabled;
      this.audio.setMuted(shouldMute);
      if (!shouldMute && typeof this.audio.playSoftTick === "function") {
        this.audio.playSoftTick(0.08, 920);
      }
      this.syncUI();
      this.showFeedback(enabled ? "Sound effects turned on." : "Sound effects muted.");
    }

    handleSoundToggle() {
      this.setSoundEnabled(!this.isSoundEnabled());
    }

    setVolume(volume) {
      if (!this.audio || typeof this.audio.setVolume !== "function") return;
      this.audio.setVolume(volume);
      this.syncUI();
    }

    handleVolumeInput() {
      if (this.volumeRangeEl) {
        this.setVolume(this.volumeRangeEl.value);
      }
    }

    handleAnimToggle() {
      this.setAnimationsEnabled(!this.prefs.animationsEnabled);
    }

    setHighContrastEnabled(enabled) {
      this.prefs.highContrastEnabled = Boolean(enabled);
      saveSettings(this.prefs);
      this.applyHighContrast(this.prefs.highContrastEnabled);
      this.syncUI();
      this.showFeedback(
        this.prefs.highContrastEnabled
          ? "High Contrast is on. Text, controls, and puzzle details are easier to distinguish."
          : "High Contrast is off. The standard archive appearance is restored."
      );
    }

    handleContrastToggle() {
      this.setHighContrastEnabled(!this.prefs.highContrastEnabled);
    }

    setBoardTheme(theme) {
      this.prefs.boardTheme = this.applyBoardTheme(theme);
      saveSettings(this.prefs);
      this.syncUI();
      this.showFeedback(`Puzzle board theme set to ${this.getBoardThemeLabel(this.prefs.boardTheme)}.`);
    }

    getBoardThemeLabel(theme) {
      const labels = {
        "classic-brass": "Classic Brass",
        "midnight-blue": "Midnight Blue",
        "forest-green": "Forest Green",
      };
      return labels[theme] || labels["classic-brass"];
    }

    handleBoardThemeChange() {
      if (this.boardThemeSelect) {
        this.setBoardTheme(this.boardThemeSelect.value);
      }
    }

    handleResetTutorial() {
      if (!this.tutorial || typeof this.tutorial.resetCompletion !== "function") return;
      this.tutorial.resetCompletion();
      this.syncUI();
      this.showFeedback("Tutorial completion reset. You can play it again from the menu.");
    }

    handleExportBackup() {
      try {
        const data = {};
        BACKUP_STORAGE_KEYS.forEach((key) => {
          data[key] = window.localStorage.getItem(key);
        });
        const backup = {
          format: BACKUP_FORMAT,
          version: BACKUP_VERSION,
          exportedAt: new Date().toISOString(),
          data,
        };
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
        const downloadUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = downloadUrl;
        link.download = `unspool-dust-archives-backup-${new Date().toISOString().slice(0, 10)}.json`;
        link.hidden = true;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
        this.showFeedback("Archive backup downloaded.");
      } catch (_) {
        this.showFeedback("Backup could not be created. Check browser download permissions and try again.");
      }
    }

    handleImportBackupClick() {
      if (this.backupFileInput) {
        this.backupFileInput.value = "";
        this.backupFileInput.click();
      }
    }

    async handleBackupFileChange() {
      const file = this.backupFileInput && this.backupFileInput.files
        ? this.backupFileInput.files[0]
        : null;
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) {
        this.showFeedback("Backup file is too large. Choose a file smaller than 10 MB.");
        return;
      }

      let backup;
      try {
        const text = await file.text();
        backup = JSON.parse(text);
      } catch (_) {
        this.showFeedback("This file is not valid backup JSON.");
        return;
      }

      if (!this.validateBackup(backup)) {
        this.showFeedback("Backup is invalid or from an unsupported version. No saved data was changed.");
        return;
      }

      const restore = () => this.applyBackup(backup.data);
      const message = "Restoring this backup will replace all Unspool Dust Archives progress, records, settings, and the active saved game in this browser. Export a backup of the current archive first if you may want to keep it. Continue?";
      if (this.confirmAction) {
        this.confirmAction({
          kicker: "Archive G1156 // Restore Backup",
          title: "Replace Local Archive Data?",
          message,
          confirmLabel: "Restore Backup",
          onConfirm: restore,
        });
      } else if (window.confirm(message)) {
        restore();
      }
    }

    validateBackup(backup) {
      if (!isObjectRecord(backup) || backup.format !== BACKUP_FORMAT || backup.version !== BACKUP_VERSION ||
        typeof backup.exportedAt !== "string" || Number.isNaN(Date.parse(backup.exportedAt)) ||
        !isObjectRecord(backup.data)) return false;

      const keys = Object.keys(backup.data);
      if (keys.length !== BACKUP_STORAGE_KEYS.length ||
        keys.some((key) => !BACKUP_STORAGE_KEYS.includes(key))) return false;

      return BACKUP_STORAGE_KEYS.every((key) =>
        Object.prototype.hasOwnProperty.call(backup.data, key) && validateBackupValue(key, backup.data[key])
      );
    }

    applyBackup(data) {
      const previousValues = {};
      try {
        BACKUP_STORAGE_KEYS.forEach((key) => {
          previousValues[key] = window.localStorage.getItem(key);
        });
      } catch (_) {
        this.showFeedback("Backup could not be restored because browser storage is unavailable. No saved data was changed.");
        return false;
      }

      try {
        BACKUP_STORAGE_KEYS.forEach((key) => {
          const value = data[key];
          if (value === null) {
            window.localStorage.removeItem(key);
          } else {
            window.localStorage.setItem(key, value);
          }
        });
      } catch (_) {
        BACKUP_STORAGE_KEYS.forEach((key) => {
          try {
            const previousValue = previousValues[key];
            if (previousValue === null || previousValue === undefined) {
              window.localStorage.removeItem(key);
            } else {
              window.localStorage.setItem(key, previousValue);
            }
          } catch (_) {
            // Best-effort rollback if storage is unavailable or full.
          }
        });
        this.showFeedback("Backup could not be restored because browser storage is unavailable. Existing data was preserved where possible.");
        return false;
      }

      this.showFeedback("Archive backup restored. Reloading your saved archive…");
      window.setTimeout(() => window.location.reload(), 700);
      return true;
    }

    handleResetPrefs() {
      clearSavedSettings();
      this.prefs.animationsEnabled = true;
      this.prefs.highContrastEnabled = false;
      this.prefs.boardTheme = "classic-brass";
      this.applyAnimations(true);
      this.applyHighContrast(false);
      this.applyBoardTheme("classic-brass");

      if (this.audio) {
        if (typeof this.audio.setVolume === "function") {
          this.audio.setVolume(100);
        }
        this.audio.setMuted(false);
        if (typeof this.audio.playSoftTick === "function") {
          this.audio.playSoftTick(0.08, 920);
        }
      }

      this.syncUI();
      this.showFeedback("Preferences restored to defaults (Sound On, Volume 100%, Animations On, High Contrast Off, Classic Brass theme).");
    }

    syncUI() {
      const soundOn = this.isSoundEnabled();
      if (this.soundToggleBtn) {
        this.soundToggleBtn.setAttribute("aria-checked", String(soundOn));
        this.soundToggleBtn.setAttribute(
          "aria-label",
          soundOn ? "Sound effects enabled. Activate to mute." : "Sound effects muted. Activate to enable."
        );
        this.soundToggleBtn.classList.toggle("pref-switch--on", soundOn);
      }
      if (this.soundStatusEl) {
        this.soundStatusEl.textContent = soundOn ? "On" : "Off";
      }

      const volume = this.audio && typeof this.audio.getVolume === "function"
        ? this.audio.getVolume()
        : 100;
      if (this.volumeRangeEl) {
        this.volumeRangeEl.value = String(volume);
        this.volumeRangeEl.setAttribute("aria-valuetext", `${volume} percent`);
      }
      if (this.volumeValueEl) {
        this.volumeValueEl.value = `${volume}%`;
        this.volumeValueEl.textContent = `${volume}%`;
      }

      const animOn = this.prefs.animationsEnabled;
      if (this.animToggleBtn) {
        this.animToggleBtn.setAttribute("aria-checked", String(animOn));
        this.animToggleBtn.setAttribute(
          "aria-label",
          animOn ? "Animations enabled. Activate to turn off." : "Animations disabled. Activate to turn on."
        );
        this.animToggleBtn.classList.toggle("pref-switch--on", animOn);
      }
      if (this.animStatusEl) {
        this.animStatusEl.textContent = animOn ? "On" : "Off";
      }

      const contrastOn = this.prefs.highContrastEnabled;
      if (this.contrastToggleBtn) {
        this.contrastToggleBtn.setAttribute("aria-checked", String(contrastOn));
        this.contrastToggleBtn.setAttribute(
          "aria-label",
          contrastOn ? "High Contrast enabled. Activate to turn off." : "High Contrast disabled. Activate to enable."
        );
        this.contrastToggleBtn.classList.toggle("pref-switch--on", contrastOn);
      }
      if (this.contrastStatusEl) {
        this.contrastStatusEl.textContent = contrastOn ? "On" : "Off";
      }

      const boardTheme = BOARD_THEMES.includes(this.prefs.boardTheme)
        ? this.prefs.boardTheme
        : "classic-brass";
      if (this.boardThemeSelect) {
        this.boardThemeSelect.value = boardTheme;
      }
      if (this.boardThemeStatusEl) {
        this.boardThemeStatusEl.textContent = this.getBoardThemeLabel(boardTheme);
      }

      const tutDone = Boolean(this.tutorial && this.tutorial.isCompleted());
      if (this.tutorialStatusEl) {
        this.tutorialStatusEl.textContent = tutDone ? "Completed" : "Not completed";
      }
      if (this.resetTutorialBtn) {
        this.resetTutorialBtn.disabled = !tutDone;
      }
    }

    showFeedback(message) {
      if (!this.feedbackEl) return;
      this.feedbackEl.textContent = message;
      this.feedbackEl.hidden = false;

      if (this.feedbackTimer) {
        window.clearTimeout(this.feedbackTimer);
      }
      this.feedbackTimer = window.setTimeout(() => {
        if (this.feedbackEl) {
          this.feedbackEl.hidden = true;
          this.feedbackEl.textContent = "";
        }
      }, 4200);
    }

    clearFeedback() {
      if (this.feedbackTimer) {
        window.clearTimeout(this.feedbackTimer);
        this.feedbackTimer = null;
      }
      if (this.feedbackEl) {
        this.feedbackEl.hidden = true;
        this.feedbackEl.textContent = "";
      }
    }
  }

  ArchiveSettings.SETTINGS_STORAGE_KEY = SETTINGS_STORAGE_KEY;
  window.ArchiveSettings = ArchiveSettings;
})();
