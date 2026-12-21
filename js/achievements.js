/**
 * G1156: Unspool Dust Archives
 * Commit 8: Achievement and Badge System.
 *
 * Tracks seven unique archival achievements, computes exact minimum possible
 * turns for any upper-triangular spool board, prevents duplicate unlocks, and
 * persists unlocked IDs safely in localStorage.
 */
(function () {
  "use strict";

  const ACHIEVEMENTS_STORAGE_KEY = "unspool-dust-archives:achievements";
  const REQUIRED_LEVEL_IDS = ["beginner", "intermediate", "expert"];

  const ACHIEVEMENTS = [
    {
      id: "first-thread",
      title: "First Thread",
      description: "Unseal the Beginner chamber and prove your first set of brass spools can be aligned.",
      requirement: "Complete the Beginner (Chamber I) campaign level.",
      progress: { type: "level", levelId: "beginner", label: "Beginner chamber" },
      icon: "spool",
    },
    {
      id: "second-sealing",
      title: "Second Sealing",
      description: "Master the linked pair in the Intermediate chamber and open the second archive seal.",
      requirement: "Complete the Intermediate (Chamber II) campaign level.",
      progress: { type: "level", levelId: "intermediate", label: "Intermediate chamber" },
      icon: "rings",
    },
    {
      id: "master-weaver",
      title: "Master Weaver",
      description: "Untangle the cascading links in the Expert chamber and claim the final campaign seal.",
      requirement: "Complete the Expert (Chamber III) campaign level.",
      progress: { type: "level", levelId: "expert", label: "Expert chamber" },
      icon: "star",
    },
    {
      id: "perfect-alignment",
      title: "Perfect Alignment",
      description: "Solve a campaign chamber or Daily Challenge using the minimum possible turns.",
      requirement: "Solve any campaign chamber or Daily Challenge in exactly its minimum possible turns.",
      progress: { type: "perfect-alignment", label: "Minimum-turn target" },
      icon: "target",
    },
    {
      id: "archivist",
      title: "Archivist",
      description: "Unlock all three lore entries.",
      requirement: "Unlock every lore folio in the archive.",
      progress: { type: "lore", label: "Lore folios" },
      icon: "folio",
    },
    {
      id: "persistent-explorer",
      title: "Persistent Explorer",
      description: "Complete all three chambers.",
      requirement: "Complete all three campaign chambers.",
      progress: { type: "campaign", label: "Campaign chambers" },
      icon: "compass",
    },
    {
      id: "daily-keeper",
      title: "Chronicle Keeper",
      description: "Complete a Daily Challenge.",
      requirement: "Complete at least one Daily Challenge.",
      progress: { type: "daily", label: "Daily Challenges" },
      icon: "sun",
    },
  ];

  const VALID_IDS = ACHIEVEMENTS.map((item) => item.id);

  /**
   * Computes the exact unique minimum clockwise turns required to solve any
   * board whose spool link matrix is upper-triangular modulo 4.
   */
  function computeMinimumTurns(spools) {
    if (!Array.isArray(spools) || spools.length === 0) return null;

    const sim = spools.map((spool) => ((spool.start % 4) + 4) % 4);
    let total = 0;

    for (let i = 0; i < spools.length; i += 1) {
      const target = ((spools[i].target % 4) + 4) % 4;
      const clicks = (target - sim[i] + 4) % 4;
      total += clicks;

      if (clicks > 0) {
        sim[i] = (sim[i] + clicks) % 4;
        const links = Array.isArray(spools[i].links) ? spools[i].links : [];
        links.forEach((linkedIdx) => {
          if (linkedIdx >= 0 && linkedIdx < sim.length) {
            sim[linkedIdx] = (sim[linkedIdx] + clicks) % 4;
          }
        });
      }
    }

    return total;
  }

  function loadUnlockedIds() {
    try {
      const raw = window.localStorage.getItem(ACHIEVEMENTS_STORAGE_KEY);
      if (!raw) return [];

      const parsed = JSON.parse(raw);
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        return [];
      }

      if (!Array.isArray(parsed.unlockedIds)) {
        return [];
      }

      const unique = new Set();
      parsed.unlockedIds.forEach((id) => {
        if (VALID_IDS.includes(id)) {
          unique.add(id);
        }
      });

      return VALID_IDS.filter((id) => unique.has(id));
    } catch (_) {
      return [];
    }
  }

  function saveUnlockedIds(unlockedIds) {
    try {
      window.localStorage.setItem(
        ACHIEVEMENTS_STORAGE_KEY,
        JSON.stringify({
          unlockedIds: VALID_IDS.filter((id) => unlockedIds.includes(id)),
        })
      );
    } catch (_) {
      // Ignore storage errors (private mode / quota / blocked storage).
    }
  }

  class AchievementSystem {
    constructor() {
      this.unlockedIds = loadUnlockedIds();
    }

    getAll() {
      return [...ACHIEVEMENTS];
    }

    getById(achievementId) {
      return ACHIEVEMENTS.find((item) => item.id === achievementId) || null;
    }

    getUnlockedIds() {
      return [...this.unlockedIds];
    }

    getUnlockedCount() {
      return this.unlockedIds.length;
    }

    getTotalCount() {
      return ACHIEVEMENTS.length;
    }

    isUnlocked(achievementId) {
      return this.unlockedIds.includes(achievementId);
    }

    /**
     * Grants a single achievement if valid and not already unlocked.
     * Returns the achievement object when newly unlocked, otherwise null.
     */
    unlock(achievementId) {
      if (!VALID_IDS.includes(achievementId)) return null;
      if (this.unlockedIds.includes(achievementId)) return null;

      this.unlockedIds.push(achievementId);
      this.unlockedIds = VALID_IDS.filter((id) => this.unlockedIds.includes(id));
      saveUnlockedIds(this.unlockedIds);

      return this.getById(achievementId);
    }

    /**
      * Evaluates all seven achievement conditions against current game state.
     * Returns an array of newly unlocked achievement objects (empty if none).
     */
    evaluate(context) {
      const state = context || {};
      const completedIds = Array.isArray(state.completedIds) ? state.completedIds : [];
      const loreUnlockedCount = typeof state.loreUnlockedCount === "number" ? state.loreUnlockedCount : 0;
      const loreTotalCount = typeof state.loreTotalCount === "number" ? state.loreTotalCount : 3;
      const isSolvedNow = Boolean(state.isSolvedNow);
      const turns = typeof state.turns === "number" ? state.turns : null;
      const spools = Array.isArray(state.spools) ? state.spools : null;
      const dailyTotalCompleted = typeof state.dailyTotalCompleted === "number" ? state.dailyTotalCompleted : 0;

      const earnedIds = [];

      if (completedIds.includes("beginner")) {
        earnedIds.push("first-thread");
      }
      if (completedIds.includes("intermediate")) {
        earnedIds.push("second-sealing");
      }
      if (completedIds.includes("expert")) {
        earnedIds.push("master-weaver");
      }
      if (isSolvedNow && turns !== null && spools) {
        const minTurns = computeMinimumTurns(spools);
        if (minTurns !== null && turns === minTurns) {
          earnedIds.push("perfect-alignment");
        }
      }
      if (loreTotalCount > 0 && loreUnlockedCount >= loreTotalCount) {
        earnedIds.push("archivist");
      }
      if (REQUIRED_LEVEL_IDS.every((id) => completedIds.includes(id))) {
        earnedIds.push("persistent-explorer");
      }
      if (dailyTotalCompleted >= 1) {
        earnedIds.push("daily-keeper");
      }

      const newlyUnlocked = [];
      earnedIds.forEach((id) => {
        const item = this.unlock(id);
        if (item) {
          newlyUnlocked.push(item);
        }
      });

      return newlyUnlocked;
    }
  }

  AchievementSystem.computeMinimumTurns = computeMinimumTurns;
  window.AchievementSystem = AchievementSystem;
})();
