/**
 * G1156: Unspool Dust Archives
 * Commit 2: First playable puzzle mechanism — Brass Spool Alignment Lock.
 *
 * Players rotate three brass spools clockwise in 90° steps until each spool's
 * unwound silk thread aligns with its glowing target clasp.
 */
(function () {
  "use strict";

  const DIRECTIONS = ["North", "East", "South", "West"];
  const STEP_DEG = 90;
  const SVG_NS = "http://www.w3.org/2000/svg";

  // Target clasp coordinates on the 140x140 spool viewBox (0=N, 1=E, 2=S, 3=W)
  const CLASP_POINTS = [
    { x: 70, y: 12 },
    { x: 128, y: 70 },
    { x: 70, y: 128 },
    { x: 12, y: 70 },
  ];

  // Default curated layout for the opening chamber (all 3 misaligned)
  const INITIAL_CONFIG = [
    { id: "I", title: "Spool I", target: 1, start: 0 },   // Target East, starts North
    { id: "II", title: "Spool II", target: 2, start: 0 }, // Target South, starts North
    { id: "III", title: "Spool III", target: 0, start: 3 }, // Target North, starts West
  ];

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

  class SpoolLockPuzzle {
    constructor(options) {
      this.boardEl = options.boardEl;
      this.bridgeEl = options.bridgeEl;
      this.alignedEl = options.alignedEl;
      this.turnsEl = options.turnsEl;
      this.statusEl = options.statusEl;
      this.victoryEl = options.victoryEl;
      this.victoryMetaEl = options.victoryMetaEl;
      this.resetBtn = options.resetBtn;
      this.playAgainBtn = options.playAgainBtn;
      this.audio = options.audio || null;

      this.spools = [];
      this.spoolElements = [];
      this.turns = 0;
      this.solved = false;

      this.handleReset = this.handleReset.bind(this);
      this.handlePlayAgain = this.handlePlayAgain.bind(this);
    }

    init() {
      if (!this.boardEl) return;

      if (this.resetBtn) {
        this.resetBtn.addEventListener("click", this.handleReset);
      }
      if (this.playAgainBtn) {
        this.playAgainBtn.addEventListener("click", this.handlePlayAgain);
      }

      this.loadConfig(INITIAL_CONFIG);
    }

    loadConfig(config) {
      this.spools = config.map((item) => ({
        id: item.id,
        title: item.title,
        target: item.target,
        start: item.start,
        current: item.start,
        visualDeg: item.start * STEP_DEG,
      }));
      this.turns = 0;
      this.solved = false;

      this.renderBoard();
      this.renderBridge();
      this.updateUI();

      if (this.victoryEl) {
        this.victoryEl.hidden = true;
        this.victoryEl.classList.remove("puzzle-victory--visible");
      }
      if (this.boardEl) {
        this.boardEl.classList.remove("puzzle-board--solved");
      }
      if (this.resetBtn) {
        this.resetBtn.disabled = false;
      }

      this.announce("Chamber ready. Three brass spools are misaligned.");
    }

    buildShuffledConfig() {
      const config = INITIAL_CONFIG.map((item) => {
        const target = randomInt(4);
        // Ensure every spool begins at least one turn away from its clasp
        const offset = 1 + randomInt(3);
        const start = (target + offset) % 4;
        return {
          id: item.id,
          title: item.title,
          target,
          start,
        };
      });
      return config;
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

        const stateEl = document.createElement("span");
        stateEl.className = "spool-state";

        caption.appendChild(nameEl);
        caption.appendChild(targetEl);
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

      // Outer brass flange
      rotor.appendChild(
        createSvgEl("circle", {
          cx: 70,
          cy: 70,
          r: 36,
          class: "spool-drum",
        })
      );

      // Wound concentric thread grooves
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

      // Spool cross-spokes for tactile rotational feedback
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

      // Extending silk thread indicator pointing North (0°) before rotation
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

      // Stationary center hub etched with Roman numeral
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
      if (this.solved) return;
      const spool = this.spools[index];
      if (!spool) return;

      spool.current = (spool.current + 1) % 4;
      spool.visualDeg += STEP_DEG;
      this.turns += 1;

      const refs = this.spoolElements[index];
      if (refs && refs.rotor) {
        refs.rotor.style.transform = `rotate(${spool.visualDeg}deg)`;
      }

      const aligned = spool.current === spool.target;
      this.updateUI();

      if (this.audio) {
        this.audio.playSpoolTurn();
        if (this.solved) {
          this.audio.playUnlockSeal();
        } else if (aligned) {
          this.audio.playSpoolAlign();
        }
      }

      if (this.solved) {
        this.handleSolved();
      } else if (aligned) {
        this.announce(`${spool.title} aligned to ${DIRECTIONS[spool.target]}.`);
      } else {
        this.announce(`${spool.title} turned to ${DIRECTIONS[spool.current]}.`);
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

      this.spools.forEach((spool, index) => {
        const isAligned = spool.current === spool.target;
        const refs = this.spoolElements[index];
        if (!refs) return;

        refs.card.classList.toggle("spool-slot--aligned", isAligned);
        refs.btn.classList.toggle("spool-btn--aligned", isAligned);
        refs.btn.disabled = this.solved;
        refs.btn.setAttribute(
          "aria-label",
          `${spool.title}, pointing ${DIRECTIONS[spool.current]}, target ${DIRECTIONS[spool.target]}${
            isAligned ? ", aligned" : ""
          }. Activate to rotate clockwise.`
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
    }

    handleSolved() {
      if (this.boardEl) {
        this.boardEl.classList.add("puzzle-board--solved");
      }
      if (this.resetBtn) {
        this.resetBtn.disabled = true;
      }
      if (this.victoryMetaEl) {
        const turnWord = this.turns === 1 ? "turn" : "turns";
        this.victoryMetaEl.textContent = `All three archive threads locked in ${this.turns} ${turnWord}.`;
      }
      if (this.victoryEl) {
        this.victoryEl.hidden = false;
        void this.victoryEl.offsetWidth;
        this.victoryEl.classList.add("puzzle-victory--visible");
      }

      this.announce(`Archive seal unbound in ${this.turns} turns.`);

      if (this.playAgainBtn) {
        this.playAgainBtn.focus();
      }
    }

    handleReset() {
      if (this.solved) return;
      this.turns = 0;

      if (this.audio) {
        this.audio.playReset();
      }

      this.spools.forEach((spool, index) => {
        // Compute clockwise delta needed to visually return to starting angle cleanly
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
      this.announce("Spools reset to starting tension.");
      this.focusFirstSpool();
    }

    handlePlayAgain() {
      this.loadConfig(this.buildShuffledConfig());
      this.focusFirstSpool();
    }

    focusFirstSpool() {
      const first = this.spoolElements[0];
      if (first && first.btn && !first.btn.disabled) {
        first.btn.focus();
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
