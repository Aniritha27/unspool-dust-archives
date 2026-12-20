/**
 * G1156: Unspool Dust Archives
 * Commit 7: Story and Lore Archive module.
 *
 * Manages the archival prologue, three unique chamber lore entries (one per
 * level: Beginner, Intermediate, Expert), and safe localStorage persistence
 * for unlocked records.
 */
(function () {
  "use strict";

  const LORE_STORAGE_KEY = "unspool-dust-archives:lore";

  const ARCHIVE_INTRO =
    "Long before the iron doors of Archive G1156 were sealed, its Keepers learned that ink fades and stone forgets—but silk spun under brass tension holds a memory intact. Beneath the vaulted shelves lie three descending chambers, each bound by a stricter lock. Unspool every thread to read what the Keepers hid from the dust.";

  const LORE_ENTRIES = [
    {
      id: "beginner",
      folioCode: "FOLIO // 01",
      chamberLabel: "Chamber I · Beginner",
      unlockHint: "Complete Beginner to unseal",
      title: "The Dust-Keeper's Loom",
      era: "First Sealing · Year 104",
      excerpt:
        "The outer hall was built for ordinary memories—harbor manifests, quiet letters, and the names of streets paved over by newer cities. Each Keeper wound a single confession onto an independent brass spool, turning it away from its clasp until the silk went slack and safe from prying light. When the archive shutters first closed, three spools remained humming in the quiet dark, waiting for a patient hand to return them to true north.",
      quote: "“A single loose thread invites the dust; three held true keep the room breathing.”",
    },
    {
      id: "intermediate",
      folioCode: "FOLIO // 02",
      chamberLabel: "Chamber II · Intermediate",
      unlockHint: "Complete Intermediate to unseal",
      title: "The Coupled Ledger",
      era: "Second Sealing · Year 219",
      excerpt:
        "By the second century, the Keepers discovered that lone witnesses could be rewritten in secret. So they forged the Twin Tension Lock: brass teeth cut beneath the stone floor so that advancing the first witness always pulled the second along with it. No single page could be altered without shifting its counterpart out of alignment. The ledger stored inside tells of a storm that broke the archive skylight—and the two librarians who stayed behind to re-wind every soaked spool by candlelight.",
      quote: "“Nothing preserved in Archive G1156 moves alone; pull one oath and its twin answers.”",
    },
    {
      id: "expert",
      folioCode: "FOLIO // 03",
      chamberLabel: "Chamber III · Expert",
      unlockHint: "Complete Expert to unseal",
      title: "The Weaver's Core",
      era: "Final Sealing · Year 347",
      excerpt:
        "Deep beneath the vaulted shelves rests the master mechanism known as the Vault Weaver Seal. Its upper gear drives two inner wings, which in turn pull the final keystone clasp into place. Here the last Archivist placed not a ledger of events, but a map showing how the archive could be safely opened again once the outside world stopped burning books. When all four threads gleam together, the dust settles—and Archive G1156 remembers why it waited.",
      quote: "“We did not lock these chambers to hide the past, only to carry it past the silence.”",
    },
  ];

  const VALID_IDS = LORE_ENTRIES.map((entry) => entry.id);

  function loadUnlockedLoreIds() {
    try {
      const raw = window.localStorage.getItem(LORE_STORAGE_KEY);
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

  function saveUnlockedLoreIds(unlockedIds) {
    try {
      window.localStorage.setItem(
        LORE_STORAGE_KEY,
        JSON.stringify({
          unlockedIds: VALID_IDS.filter((id) => unlockedIds.includes(id)),
        })
      );
    } catch (_) {
      // Ignore storage errors (private mode / quota / blocked storage).
    }
  }

  class LoreArchive {
    constructor() {
      this.unlockedIds = loadUnlockedLoreIds();
    }

    getIntro() {
      return ARCHIVE_INTRO;
    }

    getEntries() {
      return LORE_ENTRIES;
    }

    getEntryById(levelId) {
      return LORE_ENTRIES.find((entry) => entry.id === levelId) || null;
    }

    getUnlockedIds() {
      return [...this.unlockedIds];
    }

    getUnlockedCount() {
      return this.unlockedIds.length;
    }

    getTotalCount() {
      return LORE_ENTRIES.length;
    }

    isUnlocked(levelId) {
      return this.unlockedIds.includes(levelId);
    }

    /**
     * Unlocks lore entries strictly matching completed chambers.
     * Returns an array of newly unlocked entry objects.
     */
    syncWithCompleted(completedIds) {
      if (!Array.isArray(completedIds)) return [];

      const newlyUnlocked = [];
      VALID_IDS.forEach((id) => {
        if (completedIds.includes(id) && !this.unlockedIds.includes(id)) {
          this.unlockedIds.push(id);
          const entry = this.getEntryById(id);
          if (entry) newlyUnlocked.push(entry);
        }
      });

      if (newlyUnlocked.length > 0) {
        this.unlockedIds = VALID_IDS.filter((id) => this.unlockedIds.includes(id));
        saveUnlockedLoreIds(this.unlockedIds);
      }

      return newlyUnlocked;
    }
  }

  window.LoreArchive = LoreArchive;
})();
