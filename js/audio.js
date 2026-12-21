/**
 * G1156: Unspool Dust Archives
 * Procedural Web Audio API sound engine (no external audio assets).
 *
 * Respects browser autoplay policies by lazily creating/resuming the
 * AudioContext inside user gesture handlers and failing silently if
 * Web Audio is unavailable or blocked.
 */
(function () {
  "use strict";

  const STORAGE_KEY = "unspool-dust-archives:muted";
  const VOLUME_STORAGE_KEY = "unspool-dust-archives:volume";
  const DEFAULT_VOLUME = 100;
  const MASTER_GAIN = 0.85;

  function loadMutePreference() {
    try {
      return window.localStorage.getItem(STORAGE_KEY) === "true";
    } catch (_) {
      return false;
    }
  }

  function saveMutePreference(muted) {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(muted));
    } catch (_) {
      // Ignore storage errors (private mode / blocked storage).
    }
  }

  function loadVolumePreference() {
    try {
      const raw = window.localStorage.getItem(VOLUME_STORAGE_KEY);
      if (raw === null || raw.trim() === "") return DEFAULT_VOLUME;
      const saved = Number(raw);
      return Number.isFinite(saved) ? Math.min(100, Math.max(0, Math.round(saved))) : DEFAULT_VOLUME;
    } catch (_) {
      return DEFAULT_VOLUME;
    }
  }

  function saveVolumePreference(volume) {
    try {
      window.localStorage.setItem(VOLUME_STORAGE_KEY, String(volume));
    } catch (_) {
      // Ignore storage errors (private mode / blocked storage).
    }
  }

  class ArchiveAudio {
    constructor(toggleBtn) {
      this.toggleBtn = toggleBtn || null;
      this.ctx = null;
      this.masterGain = null;
      this.noiseBuffer = null;
      this.muted = loadMutePreference();
      this.volume = loadVolumePreference();
      this.supported = typeof window.AudioContext === "function" || typeof window.webkitAudioContext === "function";

      this.handleToggleClick = this.handleToggleClick.bind(this);
      this.stats = {
        turn: 0,
        align: 0,
        unlock: 0,
        reset: 0,
      };
    }

    init() {
      if (this.toggleBtn) {
        this.toggleBtn.addEventListener("click", this.handleToggleClick);
        if (!this.supported) {
          this.toggleBtn.disabled = true;
          this.toggleBtn.title = "Web Audio is not supported in this browser";
        }
        this.updateToggleUI();
      }
    }

    ensureContext() {
      if (!this.supported) return null;

      try {
        if (!this.ctx) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          this.ctx = new AudioCtx();
          this.masterGain = this.ctx.createGain();
          this.masterGain.gain.value = this.getOutputGain();
          this.masterGain.connect(this.ctx.destination);
          this.noiseBuffer = this.createNoiseBuffer(this.ctx, 0.35);
        }

        if (this.ctx.state === "suspended") {
          const resumePromise = this.ctx.resume();
          if (resumePromise && typeof resumePromise.catch === "function") {
            resumePromise.catch(() => {
              // Ignore autoplay rejection until next user gesture.
            });
          }
        }

        return this.ctx;
      } catch (_) {
        return null;
      }
    }

    createNoiseBuffer(ctx, durationSec) {
      const sampleCount = Math.floor(ctx.sampleRate * durationSec);
      const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    isMuted() {
      return this.muted;
    }

    getVolume() {
      return this.volume;
    }

    getOutputGain() {
      return this.muted ? 0 : MASTER_GAIN * (this.volume / 100);
    }

    setVolume(volume) {
      const parsed = Number(volume);
      if (!Number.isFinite(parsed)) return this.volume;
      this.volume = Math.min(100, Math.max(0, Math.round(parsed)));
      saveVolumePreference(this.volume);

      if (this.ctx && this.masterGain) {
        try {
          const now = this.ctx.currentTime;
          this.masterGain.gain.cancelScheduledValues(now);
          this.masterGain.gain.setTargetAtTime(this.getOutputGain(), now, 0.015);
        } catch (_) {
          // Ignore gain automation errors.
        }
      }
      return this.volume;
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      saveMutePreference(this.muted);

      if (this.ctx && this.masterGain) {
        try {
          const now = this.ctx.currentTime;
          this.masterGain.gain.cancelScheduledValues(now);
          this.masterGain.gain.setTargetAtTime(this.getOutputGain(), now, 0.015);
        } catch (_) {
          // Ignore gain automation errors.
        }
      }

      this.updateToggleUI();
    }

    toggleMute() {
      const nextMuted = !this.muted;
      this.setMuted(nextMuted);

      if (!nextMuted) {
        // Gentle confirmation tick on unmute (user gesture unlocks AudioContext).
        this.playSoftTick(0.08, 920);
      }
    }

    handleToggleClick() {
      this.toggleMute();
    }

    updateToggleUI() {
      if (!this.toggleBtn) return;

      const labelEl = this.toggleBtn.querySelector(".audio-toggle__label");
      const iconOn = this.toggleBtn.querySelector(".audio-icon--on");
      const iconOff = this.toggleBtn.querySelector(".audio-icon--off");

      this.toggleBtn.setAttribute("aria-pressed", String(this.muted));
      this.toggleBtn.setAttribute("aria-label", this.muted ? "Unmute sound effects" : "Mute sound effects");
      this.toggleBtn.classList.toggle("audio-toggle--muted", this.muted);

      if (labelEl) {
        labelEl.textContent = this.muted ? "Muted" : "Sound";
      }
      if (iconOn) {
        iconOn.style.display = this.muted ? "none" : "block";
      }
      if (iconOff) {
        iconOff.style.display = this.muted ? "block" : "none";
      }
    }

    canPlay() {
      if (this.muted || this.volume <= 0 || !this.supported) return false;
      const ctx = this.ensureContext();
      return Boolean(ctx && this.masterGain);
    }

    playSoftTick(volume, freqHz) {
      if (!this.canPlay()) return;
      try {
        const ctx = this.ctx;
        const now = ctx.currentTime;

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freqHz, now);
        osc.frequency.exponentialRampToValueAtTime(freqHz * 0.6, now + 0.03);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(volume, now + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.045);
      } catch (_) {
        // Ignore transient Web Audio errors.
      }
    }

    /**
     * Soft mechanical brass detent click played whenever a spool rotates.
     */
    playSpoolTurn() {
      if (!this.canPlay()) return;
      this.stats.turn += 1;

      try {
        const ctx = this.ctx;
        const now = ctx.currentTime;

        // 1. Short filtered noise burst for tactile wooden/brass gear friction
        if (this.noiseBuffer) {
          const noise = ctx.createBufferSource();
          noise.buffer = this.noiseBuffer;

          const filter = ctx.createBiquadFilter();
          filter.type = "bandpass";
          filter.frequency.setValueAtTime(1650, now);
          filter.Q.setValueAtTime(2.6, now);

          const nGain = ctx.createGain();
          nGain.gain.setValueAtTime(0.0001, now);
          nGain.gain.linearRampToValueAtTime(0.11, now + 0.003);
          nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);

          noise.connect(filter);
          filter.connect(nGain);
          nGain.connect(this.masterGain);
          noise.start(now);
          noise.stop(now + 0.05);
        }

        // 2. Warm low-mid mechanical body thud
        const body = ctx.createOscillator();
        const bodyGain = ctx.createGain();
        body.type = "triangle";
        body.frequency.setValueAtTime(215, now);
        body.frequency.exponentialRampToValueAtTime(92, now + 0.05);

        bodyGain.gain.setValueAtTime(0.0001, now);
        bodyGain.gain.linearRampToValueAtTime(0.18, now + 0.004);
        bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.062);

        body.connect(bodyGain);
        bodyGain.connect(this.masterGain);
        body.start(now);
        body.stop(now + 0.07);

        // 3. Delicate brass pawl ping
        const pawl = ctx.createOscillator();
        const pawlGain = ctx.createGain();
        pawl.type = "sine";
        pawl.frequency.setValueAtTime(1180, now + 0.006);
        pawl.frequency.exponentialRampToValueAtTime(840, now + 0.036);

        pawlGain.gain.setValueAtTime(0.0001, now + 0.006);
        pawlGain.gain.linearRampToValueAtTime(0.045, now + 0.009);
        pawlGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);

        pawl.connect(pawlGain);
        pawlGain.connect(this.masterGain);
        pawl.start(now + 0.006);
        pawl.stop(now + 0.048);
      } catch (_) {
        // Ignore transient Web Audio errors.
      }
    }

    /**
     * Subtle, warm latch chime played when a spool locks onto its target clasp.
     */
    playSpoolAlign() {
      if (!this.canPlay()) return;
      this.stats.align += 1;

      try {
        const ctx = this.ctx;
        const start = ctx.currentTime + 0.045;

        const notes = [
          { freq: 587.33, offset: 0, dur: 0.44, peak: 0.12, type: "sine" },     // D5
          { freq: 880.0, offset: 0.038, dur: 0.48, peak: 0.085, type: "sine" }, // A5
          { freq: 1174.66, offset: 0.045, dur: 0.28, peak: 0.025, type: "triangle" }, // D6 shimmer
        ];

        notes.forEach((n) => {
          const t0 = start + n.offset;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();

          osc.type = n.type;
          osc.frequency.setValueAtTime(n.freq, t0);

          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.linearRampToValueAtTime(n.peak, t0 + 0.014);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + n.dur);

          osc.connect(gain);
          gain.connect(this.masterGain);
          osc.start(t0);
          osc.stop(t0 + n.dur + 0.02);
        });
      } catch (_) {
        // Ignore transient Web Audio errors.
      }
    }

    /**
     * Magical resonant unlock shimmer played when all three spools align.
     */
    playUnlockSeal() {
      if (!this.canPlay()) return;
      this.stats.unlock += 1;

      try {
        const ctx = this.ctx;
        const start = ctx.currentTime + 0.075;

        // Warm deep foundation swell (D3 + A3)
        const padNotes = [
          { freq: 146.83, peak: 0.11, dur: 1.75 },
          { freq: 220.0, peak: 0.065, dur: 1.6 },
        ];
        padNotes.forEach((p) => {
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();

          osc.type = "triangle";
          osc.frequency.setValueAtTime(p.freq, start);

          filter.type = "lowpass";
          filter.frequency.setValueAtTime(420, start);
          filter.frequency.exponentialRampToValueAtTime(980, start + 0.45);
          filter.frequency.exponentialRampToValueAtTime(280, start + p.dur);

          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.linearRampToValueAtTime(p.peak, start + 0.18);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + p.dur);

          osc.connect(filter);
          filter.connect(gain);
          gain.connect(this.masterGain);
          osc.start(start);
          osc.stop(start + p.dur + 0.04);
        });

        // Ascending crystalline archival chime arpeggio (D major 9th color)
        const chimeNotes = [
          { freq: 293.66, offset: 0.0, dur: 1.15, peak: 0.09 },    // D4
          { freq: 369.99, offset: 0.095, dur: 1.15, peak: 0.085 }, // F#4
          { freq: 440.0, offset: 0.19, dur: 1.25, peak: 0.09 },    // A4
          { freq: 587.33, offset: 0.29, dur: 1.35, peak: 0.105 },  // D5
          { freq: 739.99, offset: 0.4, dur: 1.35, peak: 0.08 },    // F#5
          { freq: 880.0, offset: 0.52, dur: 1.45, peak: 0.075 },   // A5
          { freq: 1174.66, offset: 0.64, dur: 1.2, peak: 0.04 },   // D6 airy overtone
        ];

        chimeNotes.forEach((n) => {
          const t0 = start + n.offset;

          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(n.freq, t0);

          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.linearRampToValueAtTime(n.peak, t0 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + n.dur);

          osc.connect(gain);
          gain.connect(this.masterGain);
          osc.start(t0);
          osc.stop(t0 + n.dur + 0.04);

          // Soft harmonic bell shimmer slightly detuned for warmth
          const shimmer = ctx.createOscillator();
          const sGain = ctx.createGain();
          shimmer.type = "sine";
          shimmer.frequency.setValueAtTime(n.freq * 2.002, t0);

          sGain.gain.setValueAtTime(0.0001, t0);
          sGain.gain.linearRampToValueAtTime(n.peak * 0.18, t0 + 0.015);
          sGain.gain.exponentialRampToValueAtTime(0.0001, t0 + n.dur * 0.55);

          shimmer.connect(sGain);
          sGain.connect(this.masterGain);
          shimmer.start(t0);
          shimmer.stop(t0 + n.dur * 0.6 + 0.03);
        });
      } catch (_) {
        // Ignore transient Web Audio errors.
      }
    }

    /**
     * Soft rewinding ratchet & silk brush whisper for Reset Spools.
     */
    playReset() {
      if (!this.canPlay()) return;
      this.stats.reset += 1;

      try {
        const ctx = this.ctx;
        const now = ctx.currentTime;

        // Soft descending triple ratchet ticks
        const freqs = [520, 410, 315];
        freqs.forEach((freq, idx) => {
          const t0 = now + idx * 0.055;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "triangle";
          osc.frequency.setValueAtTime(freq, t0);
          osc.frequency.exponentialRampToValueAtTime(freq * 0.68, t0 + 0.04);

          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.linearRampToValueAtTime(0.11 - idx * 0.018, t0 + 0.004);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.048);

          osc.connect(gain);
          gain.connect(this.masterGain);
          osc.start(t0);
          osc.stop(t0 + 0.055);
        });

        // Subtle silk thread rewind swoosh
        if (this.noiseBuffer) {
          const noise = ctx.createBufferSource();
          noise.buffer = this.noiseBuffer;

          const filter = ctx.createBiquadFilter();
          filter.type = "bandpass";
          filter.frequency.setValueAtTime(1400, now);
          filter.frequency.exponentialRampToValueAtTime(520, now + 0.21);
          filter.Q.setValueAtTime(1.8, now);

          const nGain = ctx.createGain();
          nGain.gain.setValueAtTime(0.0001, now);
          nGain.gain.linearRampToValueAtTime(0.075, now + 0.03);
          nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

          noise.connect(filter);
          filter.connect(nGain);
          nGain.connect(this.masterGain);
          noise.start(now);
          noise.stop(now + 0.24);
        }
      } catch (_) {
        // Ignore transient Web Audio errors.
      }
    }
  }

  window.ArchiveAudio = ArchiveAudio;
})();
