/**
 * G1156: Unspool Dust Archives
 * Commit 9: Daily Challenge Mode.
 *
 * Generates one deterministic, guaranteed-solvable linked-spool puzzle per
 * calendar day (YYYY-MM-DD), tracks daily completions and consecutive-day
 * streaks safely in localStorage, and prevents duplicate daily rewards.
 */
(function () {
  "use strict";

  const DAILY_STORAGE_KEY = "unspool-dust-archives:daily";
  const EPOCH_UTC = Date.UTC(2026, 0, 1); // Challenge #1 = 2026-01-01
  const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

  const CHAMBER_NAMES = [
    "The Amber Spindle",
    "The Ash Ledger",
    "The Brass Meridian",
    "The Silent Loom",
    "The Candle Vault",
    "The Gilded Skein",
    "The Forgotten Index",
    "The Velvet Gear",
    "The Dust Reliquary",
    "The Iron Clasp",
    "The Thread Sanctuary",
    "The Hollow Archive",
  ];

  // Upper-triangular link topologies (det = 1 mod 4 => ALWAYS uniquely solvable)
  const DAILY_TOPOLOGIES = [
    {
      id: "linked-pair",
      difficulty: "Intermediate · Linked Pair",
      difficultyShort: "Linked Pair",
      linksBySpool: [[1], [], [], []],
      instructions:
        "Turning Spool I also advances Spool II clockwise. Align all four threads to claim today's daily seal.",
    },
    {
      id: "twin-coupling",
      difficulty: "Challenging · Twin Coupling",
      difficultyShort: "Twin Coupling",
      linksBySpool: [[1], [], [3], []],
      instructions:
        "Spool I drives II, and Spool III drives IV. Balance both coupled pairs clockwise to unseal today's chamber.",
    },
    {
      id: "cascading",
      difficulty: "Expert · Cascading Links",
      difficultyShort: "Cascading Links",
      linksBySpool: [[1, 2], [3], [3], []],
      instructions:
        "Spool I drives II and III, while both II and III drive IV. Unwind the upper gears first to lock today's seal.",
    },
  ];

  const SPOOL_IDS = ["I", "II", "III", "IV"];

  function hashStringFNV1a(str) {
    let hash = 0x811c9dc5;
    for (let i = 0; i < str.length; i += 1) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return hash >>> 0;
  }

  function createSeededRng(seed) {
    let state = seed >>> 0;
    return function nextRandom() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pad2(num) {
    return String(num).padStart(2, "0");
  }

  function toDateKey(dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function parseDateKeyToUtcMs(dateKey) {
    if (typeof dateKey !== "string" || !DATE_KEY_PATTERN.test(dateKey)) return null;
    const parts = dateKey.split("-").map(Number);
    const [year, month, day] = parts;
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;

    const utcMs = Date.UTC(year, month - 1, day);
    const check = new Date(utcMs);
    if (
      check.getUTCFullYear() !== year ||
      check.getUTCMonth() !== month - 1 ||
      check.getUTCDate() !== day
    ) {
      return null;
    }
    return utcMs;
  }

  function isValidDateKey(dateKey) {
    return parseDateKeyToUtcMs(dateKey) !== null;
  }

  function daysBetweenKeys(keyA, keyB) {
    const msA = parseDateKeyToUtcMs(keyA);
    const msB = parseDateKeyToUtcMs(keyB);
    if (msA === null || msB === null) return null;
    return Math.round((msB - msA) / 86400000);
  }

  function addDaysToKey(dateKey, deltaDays) {
    const ms = parseDateKeyToUtcMs(dateKey);
    if (ms === null) return null;
    const d = new Date(ms + deltaDays * 86400000);
    return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
  }

  function formatDisplayDate(dateKey) {
    const ms = parseDateKeyToUtcMs(dateKey);
    if (ms === null) return dateKey;
    const d = new Date(ms);
    const months = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ];
    return `${months[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
  }

  function getChallengeNumber(dateKey) {
    const ms = parseDateKeyToUtcMs(dateKey);
    if (ms === null) return 1;
    const diff = Math.round((ms - EPOCH_UTC) / 86400000);
    return Math.max(1, diff + 1);
  }

  function isPositiveInt(value) {
    return typeof value === "number" && Number.isInteger(value) && value >= 1;
  }

  function isNonNegativeInt(value) {
    return typeof value === "number" && Number.isInteger(value) && value >= 0;
  }

  function computeStreaks(sortedUniqueDates, todayKey) {
    if (!Array.isArray(sortedUniqueDates) || sortedUniqueDates.length === 0) {
      return { currentStreak: 0, longestStreak: 0 };
    }

    // Longest consecutive run across all recorded dates
    let longestRun = 1;
    let running = 1;
    for (let i = 1; i < sortedUniqueDates.length; i += 1) {
      const diff = daysBetweenKeys(sortedUniqueDates[i - 1], sortedUniqueDates[i]);
      if (diff === 1) {
        running += 1;
        if (running > longestRun) longestRun = running;
      } else if (diff !== 0) {
        running = 1;
      }
    }

    // Current consecutive run anchored at today (or yesterday so streak stays alive until midnight)
    const dateSet = new Set(sortedUniqueDates);
    const yesterdayKey = addDaysToKey(todayKey, -1);
    let anchor = null;

    if (dateSet.has(todayKey)) {
      anchor = todayKey;
    } else if (yesterdayKey && dateSet.has(yesterdayKey)) {
      anchor = yesterdayKey;
    }

    let currentStreak = 0;
    while (anchor && dateSet.has(anchor)) {
      currentStreak += 1;
      anchor = addDaysToKey(anchor, -1);
    }

    return { currentStreak, longestStreak: longestRun };
  }

  function generateDailyChallenge(dateKeyInput) {
    const dateKey = isValidDateKey(dateKeyInput) ? dateKeyInput : toDateKey(new Date());
    const challengeNumber = getChallengeNumber(dateKey);
    const rng = createSeededRng(hashStringFNV1a(`unspool-dust-archives:daily:${dateKey}`));

    const randInt = (max) => Math.floor(rng() * max);

    const topology = DAILY_TOPOLOGIES[randInt(DAILY_TOPOLOGIES.length)];
    const chamberName = CHAMBER_NAMES[randInt(CHAMBER_NAMES.length)];

    // Choose target positions deterministically
    const targets = SPOOL_IDS.map(() => randInt(4));

    // Sample a valid click vector with balanced difficulty (5 to 10 total turns)
    let clicks = [1, 1, 1, 1];
    let starts = [...targets];

    for (let attempt = 0; attempt < 40; attempt += 1) {
      const candidateClicks = SPOOL_IDS.map(() => randInt(4));
      const totalClicks = candidateClicks.reduce((acc, n) => acc + n, 0);
      if (totalClicks < 5 || totalClicks > 10) continue;

      // Apply reverse clicks from target to derive exact starting state
      const candidateStarts = [...targets];
      for (let i = 0; i < SPOOL_IDS.length; i += 1) {
        const c = candidateClicks[i];
        if (c === 0) continue;
        candidateStarts[i] = (candidateStarts[i] - c + 4) % 4;
        topology.linksBySpool[i].forEach((linkedIdx) => {
          candidateStarts[linkedIdx] = (candidateStarts[linkedIdx] - c + 4) % 4;
        });
      }

      const misalignedCount = candidateStarts.filter((s, idx) => s !== targets[idx]).length;
      if (misalignedCount >= 3) {
        clicks = candidateClicks;
        starts = candidateStarts;
        break;
      }
    }

    // Fallback safety if sampling never hit criteria (guaranteed solvable & misaligned)
    const fallbackMisaligned = starts.filter((s, idx) => s !== targets[idx]).length;
    if (fallbackMisaligned < 2) {
      clicks = [1, 2, 1, 2];
      starts = [...targets];
      for (let i = 0; i < SPOOL_IDS.length; i += 1) {
        const c = clicks[i];
        starts[i] = (starts[i] - c + 4) % 4;
        topology.linksBySpool[i].forEach((linkedIdx) => {
          starts[linkedIdx] = (starts[linkedIdx] - c + 4) % 4;
        });
      }
    }

    const spools = SPOOL_IDS.map((id, idx) => ({
      id,
      title: `Spool ${id}`,
      target: targets[idx],
      start: starts[idx],
      links: [...topology.linksBySpool[idx]],
    }));

    const minTurns = clicks.reduce((acc, n) => acc + n, 0);

    return {
      dateKey,
      displayDate: formatDisplayDate(dateKey),
      challengeNumber,
      id: `daily-${dateKey}`,
      code: `DAILY #${challengeNumber} // ${dateKey}`,
      name: `Daily #${challengeNumber}`,
      title: chamberName,
      difficulty: topology.difficulty,
      difficultyShort: topology.difficultyShort,
      instructions: topology.instructions,
      maxHints: 3,
      minTurns,
      spools,
    };
  }

  function loadDailyRecords() {
    const fallback = {
      completedDates: [],
      bestTurnsByDate: {},
      longestStreak: 0,
    };

    try {
      const raw = window.localStorage.getItem(DAILY_STORAGE_KEY);
      if (!raw) return fallback;

      const parsed = JSON.parse(raw);
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        return fallback;
      }

      const dateSet = new Set();
      if (Array.isArray(parsed.completedDates)) {
        parsed.completedDates.forEach((key) => {
          if (isValidDateKey(key)) {
            dateSet.add(key);
          }
        });
      }
      const completedDates = Array.from(dateSet).sort();

      const bestTurnsByDate = {};
      if (parsed.bestTurnsByDate && typeof parsed.bestTurnsByDate === "object" && !Array.isArray(parsed.bestTurnsByDate)) {
        Object.entries(parsed.bestTurnsByDate).forEach(([key, val]) => {
          if (isValidDateKey(key) && isPositiveInt(val) && dateSet.has(key)) {
            bestTurnsByDate[key] = val;
          }
        });
      }

      const longestStreak = isNonNegativeInt(parsed.longestStreak) ? parsed.longestStreak : 0;

      return { completedDates, bestTurnsByDate, longestStreak };
    } catch (_) {
      return fallback;
    }
  }

  function saveDailyRecords(records) {
    try {
      window.localStorage.setItem(
        DAILY_STORAGE_KEY,
        JSON.stringify({
          completedDates: records.completedDates,
          bestTurnsByDate: records.bestTurnsByDate,
          longestStreak: records.longestStreak,
        })
      );
    } catch (_) {
      // Ignore storage errors (private mode / quota / blocked storage).
    }
  }

  class DailyChallengeManager {
    constructor() {
      this.records = loadDailyRecords();
    }

    getTodayKey() {
      return toDateKey(new Date());
    }

    getChallengeForDate(dateKey) {
      return generateDailyChallenge(dateKey || this.getTodayKey());
    }

    getTodayChallenge() {
      return this.getChallengeForDate(this.getTodayKey());
    }

    isCompleted(dateKey) {
      const key = dateKey || this.getTodayKey();
      return this.records.completedDates.includes(key);
    }

    getBestTurnsForDate(dateKey) {
      const key = dateKey || this.getTodayKey();
      const val = this.records.bestTurnsByDate[key];
      return isPositiveInt(val) ? val : null;
    }

    getCompletedDates() {
      return [...this.records.completedDates];
    }

    getMonthCompletedCount(year, monthIndex) {
      const prefix = `${year}-${pad2(monthIndex + 1)}-`;
      return this.records.completedDates.filter((key) => key.startsWith(prefix)).length;
    }

    getHistoryDetails(dateKey, referenceTodayKey) {
      const todayKey = isValidDateKey(referenceTodayKey) ? referenceTodayKey : this.getTodayKey();
      const key = isValidDateKey(dateKey) ? dateKey : todayKey;
      const challenge = this.getChallengeForDate(key);
      const completed = this.isCompleted(key);
      const bestTurns = this.getBestTurnsForDate(key);
      const dayDiff = daysBetweenKeys(todayKey, key);

      return {
        dateKey: key,
        displayDate: challenge.displayDate,
        challengeNumber: challenge.challengeNumber,
        title: challenge.title,
        difficulty: challenge.difficulty,
        difficultyShort: challenge.difficultyShort,
        minTurns: challenge.minTurns,
        completed,
        bestTurns,
        isToday: key === todayKey,
        isFuture: dayDiff !== null && dayDiff > 0,
      };
    }

    getStats(referenceDateKey) {
      const todayKey = isValidDateKey(referenceDateKey) ? referenceDateKey : this.getTodayKey();
      const streaks = computeStreaks(this.records.completedDates, todayKey);
      const longestStreak = Math.max(this.records.longestStreak, streaks.longestStreak);

      return {
        todayKey,
        completedToday: this.isCompleted(todayKey),
        todayBestTurns: this.getBestTurnsForDate(todayKey),
        totalCompleted: this.records.completedDates.length,
        currentStreak: streaks.currentStreak,
        longestStreak,
      };
    }

    /**
     * Records a daily puzzle win. Duplicate completions for the same date
     * never inflate totalCompleted, streaks, or re-grant daily rewards.
     */
    recordCompletion(dateKey, turns) {
      const key = isValidDateKey(dateKey) ? dateKey : this.getTodayKey();
      const alreadyCompleted = this.records.completedDates.includes(key);

      if (alreadyCompleted) {
        const savedBest = this.records.bestTurnsByDate[key];
        if (isPositiveInt(turns) && (!isPositiveInt(savedBest) || turns < savedBest)) {
          this.records.bestTurnsByDate[key] = turns;
          saveDailyRecords(this.records);
        }
        return {
          alreadyCompleted: true,
          rewardGranted: false,
          stats: this.getStats(key),
        };
      }

      this.records.completedDates.push(key);
      this.records.completedDates.sort();

      if (isPositiveInt(turns)) {
        this.records.bestTurnsByDate[key] = turns;
      }

      const computed = computeStreaks(this.records.completedDates, key);
      this.records.longestStreak = Math.max(this.records.longestStreak, computed.longestStreak);
      saveDailyRecords(this.records);

      return {
        alreadyCompleted: false,
        rewardGranted: true,
        stats: this.getStats(key),
      };
    }
  }

  DailyChallengeManager.generateDailyChallenge = generateDailyChallenge;
  DailyChallengeManager.computeStreaks = computeStreaks;
  DailyChallengeManager.getChallengeNumber = getChallengeNumber;
  DailyChallengeManager.formatDisplayDate = formatDisplayDate;

  window.DailyChallengeManager = DailyChallengeManager;
})();
