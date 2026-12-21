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
