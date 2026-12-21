/**
 * G1156: Unspool Dust Archives
 * Atmospheric canvas backdrop: floating archive dust motes, drifting fine
 * filaments, and gentle pointer parallax.
 */
(function () {
  "use strict";

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  class ArchiveAtmosphere {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.width = 0;
      this.height = 0;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.motes = [];
      this.threads = [];
      this.rafId = null;
      this.lastTime = 0;

      this.pointerTarget = { x: 0, y: 0 };
      this.pointer = { x: 0, y: 0 };
      this.animationsEnabled = !reducedMotion;
      this.pointerBound = false;

      this.handleResize = this.handleResize.bind(this);
      this.handlePointerMove = this.handlePointerMove.bind(this);
      this.animate = this.animate.bind(this);
    }

    init() {
      if (!this.canvas || !this.ctx) return;

      this.handleResize();
      this.seedParticles();

      window.addEventListener("resize", this.handleResize);
      this.applyAnimationState();
    }

    setAnimationsEnabled(enabled) {
      this.animationsEnabled = Boolean(enabled);
      if (!this.canvas || !this.ctx) return;
      this.applyAnimationState();
    }

    applyAnimationState() {
      if (this.animationsEnabled) {
        if (!this.pointerBound) {
          window.addEventListener("pointermove", this.handlePointerMove, { passive: true });
          this.pointerBound = true;
        }
        if (this.rafId === null) {
          this.lastTime = performance.now();
          this.rafId = requestAnimationFrame(this.animate);
        }
      } else {
        if (this.rafId !== null) {
          cancelAnimationFrame(this.rafId);
          this.rafId = null;
        }
        if (this.pointerBound) {
          window.removeEventListener("pointermove", this.handlePointerMove);
          this.pointerBound = false;
        }
        this.pointer.x = 0;
        this.pointer.y = 0;
        this.pointerTarget.x = 0;
        this.pointerTarget.y = 0;
        document.documentElement.style.setProperty("--parallax-x", "0px");
        document.documentElement.style.setProperty("--parallax-y", "0px");
        this.render(0);
      }
    }

    handleResize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      if (this.motes.length > 0) {
        this.seedParticles();
      }
    }

    handlePointerMove(event) {
      const nx = event.clientX / Math.max(this.width, 1) - 0.5;
      const ny = event.clientY / Math.max(this.height, 1) - 0.5;
      this.pointerTarget.x = nx;
      this.pointerTarget.y = ny;
    }

    seedParticles() {
      const area = this.width * this.height;
      const moteCount = Math.max(45, Math.min(115, Math.floor(area / 14500)));

      this.motes = Array.from({ length: moteCount }, () => {
        const depth = Math.random(); // 0 = far, 1 = near
        return {
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          depth,
          radius: 0.7 + depth * 2.2,
          speedY: -0.06 - depth * 0.18,
          speedX: randomBetween(-0.08, 0.12),
          driftAmp: randomBetween(0.08, 0.34),
          driftFreq: randomBetween(0.0004, 0.0012),
          phase: Math.random() * Math.PI * 2,
          baseAlpha: 0.14 + depth * 0.42,
        };
      });

      const threadCount = 5;
      this.threads = Array.from({ length: threadCount }, (_, index) => ({
        x: this.width * (0.12 + (index / Math.max(threadCount - 1, 1)) * 0.76) + randomBetween(-40, 40),
        y: randomBetween(0, this.height),
        length: randomBetween(110, 210),
        amp: randomBetween(12, 26),
        speed: randomBetween(0.00025, 0.00055),
        driftY: randomBetween(-0.04, -0.09),
        phase: Math.random() * Math.PI * 2,
        alpha: randomBetween(0.04, 0.09),
      }));
    }

    update(dt, now) {
      // Ease pointer parallax smoothly
      this.pointer.x += (this.pointerTarget.x - this.pointer.x) * 0.04;
      this.pointer.y += (this.pointerTarget.y - this.pointer.y) * 0.04;

      const rootStyle = document.documentElement.style;
      rootStyle.setProperty("--parallax-x", `${(this.pointer.x * 26).toFixed(2)}px`);
      rootStyle.setProperty("--parallax-y", `${(this.pointer.y * 18).toFixed(2)}px`);

      for (const mote of this.motes) {
        mote.x += (mote.speedX + Math.sin(now * mote.driftFreq + mote.phase) * mote.driftAmp) * (dt * 0.06);
        mote.y += mote.speedY * (dt * 0.06);

        if (mote.y < -12) {
          mote.y = this.height + 12;
          mote.x = Math.random() * this.width;
        }
        if (mote.x < -12) mote.x = this.width + 12;
        if (mote.x > this.width + 12) mote.x = -12;
      }

      for (const thread of this.threads) {
        thread.y += thread.driftY * (dt * 0.05);
        if (thread.y + thread.length < -40) {
          thread.y = this.height + 40;
          thread.x = randomBetween(this.width * 0.08, this.width * 0.92);
        }
      }
    }

    render(now) {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      // Subtle drifting spool-like silk threads in the deep background
      for (const thread of this.threads) {
        const px = thread.x - this.pointer.x * 10;
        const py = thread.y - this.pointer.y * 8;
        const sway = Math.sin(now * thread.speed + thread.phase) * thread.amp;

        const gradient = ctx.createLinearGradient(px, py, px, py + thread.length);
        gradient.addColorStop(0, "rgba(214, 178, 112, 0)");
        gradient.addColorStop(0.5, `rgba(214, 178, 112, ${thread.alpha})`);
        gradient.addColorStop(1, "rgba(214, 178, 112, 0)");

        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.bezierCurveTo(
          px + sway,
          py + thread.length * 0.35,
          px - sway * 0.8,
          py + thread.length * 0.7,
          px + sway * 0.25,
          py + thread.length
        );
        ctx.strokeStyle = gradient;
        ctx.lineWidth = 0.85;
        ctx.stroke();
      }

      // Layered archive dust motes catching the warm diagonal light beam
      for (const mote of this.motes) {
        const px = mote.x - this.pointer.x * (12 + mote.depth * 32);
        const py = mote.y - this.pointer.y * (8 + mote.depth * 22);

        // Brighten motes passing through the diagonal central light corridor
        const beamDist = Math.abs((px / this.width) - (0.34 + (py / this.height) * 0.24));
        const beamBoost = Math.max(0, 1 - beamDist / 0.28);
        const twinkle = 0.72 + 0.28 * Math.sin(now * 0.0014 + mote.phase);
        const alpha = Math.min(0.9, mote.baseAlpha * twinkle + beamBoost * 0.32);

        const glowRadius = mote.radius * (mote.depth > 0.68 ? 3.2 : 1.9);
        const gradient = ctx.createRadialGradient(px, py, 0, px, py, glowRadius);
        gradient.addColorStop(0, `rgba(244, 222, 176, ${alpha.toFixed(3)})`);
        gradient.addColorStop(0.45, `rgba(205, 162, 92, ${(alpha * 0.42).toFixed(3)})`);
        gradient.addColorStop(1, "rgba(205, 162, 92, 0)");

        ctx.beginPath();
        ctx.arc(px, py, glowRadius, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.fill();
      }
    }

    animate(now) {
      const dt = Math.min(now - this.lastTime, 64);
      this.lastTime = now;

      this.update(dt, now);
      this.render(now);

      this.rafId = requestAnimationFrame(this.animate);
    }

    destroy() {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
      }
      window.removeEventListener("resize", this.handleResize);
      window.removeEventListener("pointermove", this.handlePointerMove);
    }
  }

  window.ArchiveAtmosphere = ArchiveAtmosphere;
})();
