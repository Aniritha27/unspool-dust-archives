/**
 * G1156: Unspool Dust Archives
 * Main application entry point: screen transitions, audio, level select, and puzzle wiring.
 */
(function () {
  "use strict";

  const TRANSITION_MS = 450;
  const SVG_NS = "http://www.w3.org/2000/svg";

  function switchScreen(fromEl, toEl, onShown) {
    if (!fromEl || !toEl) return;

    fromEl.classList.remove("screen--active");

    window.setTimeout(() => {
      fromEl.hidden = true;
      toEl.hidden = false;

      // Force reflow so the entrance transition triggers reliably.
      void toEl.offsetWidth;
      toEl.classList.add("screen--active");

      if (typeof onShown === "function") {
        onShown();
      }
    }, TRANSITION_MS);
  }

  function createSvgIcon(type) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");

    if (type === "lock") {
      const rect = document.createElementNS(SVG_NS, "rect");
      rect.setAttribute("x", "5");
      rect.setAttribute("y", "11");
      rect.setAttribute("width", "14");
      rect.setAttribute("height", "10");
      rect.setAttribute("rx", "2");
      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("d", "M8 11V7a4 4 0 0 1 8 0v4");
      svg.appendChild(rect);
      svg.appendChild(path);
    } else if (type === "check") {
      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("d", "M20 6L9 17l-5-5");
      svg.appendChild(path);
    } else {
      const circle = document.createElementNS(SVG_NS, "circle");
      circle.setAttribute("cx", "12");
      circle.setAttribute("cy", "12");
      circle.setAttribute("r", "7");
      const dot = document.createElementNS(SVG_NS, "circle");
      dot.setAttribute("cx", "12");
      dot.setAttribute("cy", "12");
      dot.setAttribute("r", "2");
      svg.appendChild(circle);
      svg.appendChild(dot);
    }

    return svg;
  }

  function renderLevelSelect(puzzle, refs, onSelectLevel) {
    if (!puzzle || !refs.gridEl) return;

    const levels = puzzle.getLevels();
    const stats = puzzle.getStats();
    const progress = puzzle.getProgress();

    if (refs.statBestEl) {
      if (stats.bestTurns === null) {
        refs.statBestEl.textContent = "—";
      } else {
        const turnWord = stats.bestTurns === 1 ? "turn" : "turns";
        refs.statBestEl.textContent = `${stats.bestTurns} ${turnWord}`;
      }
    }
    if (refs.statCompletedEl) {
      refs.statCompletedEl.textContent = String(stats.completedCount);
    }
    if (refs.statUnlockedEl) {
      refs.statUnlockedEl.textContent = `${progress.unlockedIds.length} / ${levels.length}`;
    }

    refs.gridEl.innerHTML = "";

    levels.forEach((level, idx) => {
      const unlocked = progress.unlockedIds.includes(level.id);
      const completed = progress.completedIds.includes(level.id);
      const levelBest = progress.levelBests[level.id];
      const prevLevel = idx > 0 ? levels[idx - 1] : null;

      const card = document.createElement("button");
      card.type = "button";
      card.setAttribute("role", "listitem");
      card.className = "level-card";
      card.dataset.levelId = level.id;

      if (!unlocked) {
        card.classList.add("level-card--locked");
        card.disabled = true;
        card.setAttribute(
          "aria-label",
          `${level.name} chamber, locked. Complete ${prevLevel ? prevLevel.name : "the previous level"} to unlock.`
        );
      } else if (completed) {
        card.classList.add("level-card--completed");
        const bestLabel = levelBest ? `, best ${levelBest} ${levelBest === 1 ? "turn" : "turns"}` : "";
        card.setAttribute("aria-label", `${level.name} chamber, completed${bestLabel}. Activate to play.`);
      } else {
        card.setAttribute("aria-label", `${level.name} chamber, unlocked. Activate to play.`);
      }

      const indexEl = document.createElement("span");
      indexEl.className = "level-card__index";
      indexEl.textContent = level.indexLabel;

      const iconWrap = document.createElement("span");
      iconWrap.className = "level-card__icon";
      iconWrap.appendChild(createSvgIcon(!unlocked ? "lock" : completed ? "check" : "spool"));

      const titleEl = document.createElement("span");
      titleEl.className = "level-card__title";
      titleEl.textContent = level.name;

      const metaEl = document.createElement("span");
      metaEl.className = "level-card__meta";
      metaEl.textContent = level.difficulty;

      const statusEl = document.createElement("span");
      statusEl.className = "level-card__status";
      statusEl.textContent = !unlocked ? "Locked" : completed ? "Completed" : "Unlocked";

      const bestEl = document.createElement("span");
      bestEl.className = "level-card__best";
      if (completed && levelBest) {
        bestEl.textContent = `Best: ${levelBest} ${levelBest === 1 ? "turn" : "turns"}`;
      } else if (!unlocked && prevLevel) {
        bestEl.textContent = `Finish ${prevLevel.name}`;
      } else {
        bestEl.textContent = "Not yet unsealed";
      }

      card.appendChild(indexEl);
      card.appendChild(iconWrap);
      card.appendChild(titleEl);
      card.appendChild(metaEl);
      card.appendChild(statusEl);
      card.appendChild(bestEl);

      if (unlocked) {
        card.addEventListener("click", () => onSelectLevel(level.id));
      }

      refs.gridEl.appendChild(card);
    });
  }

  function renderLoreArchive(lore, refs) {
    if (!lore || !refs.listEl) return;

    const entries = lore.getEntries();
    const unlockedCount = lore.getUnlockedCount();
    const totalCount = lore.getTotalCount();

    if (refs.introEl) {
      refs.introEl.textContent = lore.getIntro();
    }
    if (refs.statCountEl) {
      refs.statCountEl.textContent = `${unlockedCount} / ${totalCount}`;
    }
    if (refs.menuCountEl) {
      refs.menuCountEl.textContent = `(${unlockedCount} / ${totalCount})`;
    }
    if (refs.levelsLabelEl) {
      refs.levelsLabelEl.textContent = `Archive (${unlockedCount} / ${totalCount})`;
    }

    refs.listEl.innerHTML = "";

    entries.forEach((entry) => {
      const unlocked = lore.isUnlocked(entry.id);

      const card = document.createElement("article");
      card.setAttribute("role", "listitem");
      card.className = unlocked ? "lore-card" : "lore-card lore-card--locked";
      card.dataset.loreId = entry.id;

      const top = document.createElement("div");
      top.className = "lore-card__top";

      const metaGroup = document.createElement("div");
      metaGroup.className = "lore-card__meta-group";

      const folioEl = document.createElement("span");
      folioEl.className = "lore-card__folio";
      folioEl.textContent = entry.folioCode;

      const chamberEl = document.createElement("span");
      chamberEl.className = "lore-card__chamber";
      chamberEl.textContent = entry.chamberLabel;

      metaGroup.appendChild(folioEl);
      metaGroup.appendChild(chamberEl);

      const badgeEl = document.createElement("span");
      badgeEl.className = "lore-card__badge";
      badgeEl.appendChild(createSvgIcon(unlocked ? "check" : "lock"));
      const badgeText = document.createElement("span");
      badgeText.textContent = unlocked ? "Unsealed" : "Locked";
      badgeEl.appendChild(badgeText);

      top.appendChild(metaGroup);
      top.appendChild(badgeEl);
      card.appendChild(top);

      const titleEl = document.createElement("h3");
      titleEl.className = "lore-card__title";
      titleEl.textContent = unlocked ? entry.title : "Sealed Record";
      card.appendChild(titleEl);

      if (unlocked) {
        const eraEl = document.createElement("p");
        eraEl.className = "lore-card__era";
        eraEl.textContent = entry.era;
        card.appendChild(eraEl);

        const bodyEl = document.createElement("p");
        bodyEl.className = "lore-card__body";
        bodyEl.textContent = entry.excerpt;
        card.appendChild(bodyEl);

        if (entry.quote) {
          const quoteEl = document.createElement("blockquote");
          quoteEl.className = "lore-card__quote";
          quoteEl.textContent = entry.quote;
          card.appendChild(quoteEl);
        }
      } else {
        const lockedBody = document.createElement("p");
        lockedBody.className = "lore-card__body";
        lockedBody.textContent = `This folio remains bound beneath archival dust. ${entry.unlockHint}.`;
        card.appendChild(lockedBody);
      }

      refs.listEl.appendChild(card);
    });
  }

  function createBadgeIcon(type) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");

    const add = (tag, attrs) => {
      const el = document.createElementNS(SVG_NS, tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
      svg.appendChild(el);
    };

    if (type === "spool") {
      add("circle", { cx: 12, cy: 12, r: 8 });
      add("circle", { cx: 12, cy: 12, r: 3 });
      add("line", { x1: 12, y1: 4, x2: 12, y2: 9 });
    } else if (type === "rings") {
      add("circle", { cx: 9.5, cy: 12, r: 5.5 });
      add("circle", { cx: 14.5, cy: 12, r: 5.5 });
    } else if (type === "star") {
      add("polygon", { points: "12,2.5 14.8,9.2 21.5,12 14.8,14.8 12,21.5 9.2,14.8 2.5,12 9.2,9.2" });
      add("circle", { cx: 12, cy: 12, r: 2 });
    } else if (type === "target") {
      add("circle", { cx: 12, cy: 12, r: 8 });
      add("polygon", { points: "12,7 17,12 12,17 7,12" });
      add("circle", { cx: 12, cy: 12, r: 1.5 });
    } else if (type === "folio") {
      add("path", { d: "M4 5.5A2.5 2.5 0 0 1 6.5 3H12v18H6.5A2.5 2.5 0 0 1 4 18.5z" });
      add("path", { d: "M20 5.5A2.5 2.5 0 0 0 17.5 3H12v18h5.5a2.5 2.5 0 0 0 2.5-2.5z" });
    } else if (type === "compass") {
      add("circle", { cx: 12, cy: 12, r: 9 });
      add("polygon", { points: "12,6 14.8,12 12,18 9.2,12" });
      add("line", { x1: 12, y1: 3, x2: 12, y2: 5 });
      add("line", { x1: 12, y1: 19, x2: 12, y2: 21 });
    } else if (type === "sun") {
      add("circle", { cx: 12, cy: 12, r: 4.5 });
      add("line", { x1: 12, y1: 2.5, x2: 12, y2: 5 });
      add("line", { x1: 12, y1: 19, x2: 12, y2: 21.5 });
      add("line", { x1: 2.5, y1: 12, x2: 5, y2: 12 });
      add("line", { x1: 19, y1: 12, x2: 21.5, y2: 12 });
      add("line", { x1: 5.3, y1: 5.3, x2: 7, y2: 7 });
      add("line", { x1: 17, y1: 17, x2: 18.7, y2: 18.7 });
      add("line", { x1: 18.7, y1: 5.3, x2: 17, y2: 7 });
      add("line", { x1: 7, y1: 17, x2: 5.3, y2: 18.7 });
    } else {
      add("circle", { cx: 12, cy: 12, r: 7 });
    }

    return svg;
  }

  function getAchievementProgressDetails(item, progressState) {
    if (!item.progress || !progressState) return null;

    const meta = item.progress;
    const completedIds = progressState.completedIds instanceof Set
      ? progressState.completedIds
      : new Set();

    if (meta.type === "level") {
      const current = completedIds.has(meta.levelId) ? 1 : 0;
      return { label: meta.label, current, total: 1, text: `${current} / 1 complete` };
    }
    if (meta.type === "lore") {
      const total = Number.isInteger(progressState.loreTotalCount) ? progressState.loreTotalCount : 0;
      if (total <= 0) return null;
      const current = Math.min(total, Math.max(0, progressState.loreUnlockedCount || 0));
      return { label: meta.label, current, total, text: `${current} / ${total} unlocked` };
    }
    if (meta.type === "campaign") {
      const total = progressState.requiredLevelIds.length;
      const current = progressState.requiredLevelIds.filter((id) => completedIds.has(id)).length;
      return { label: meta.label, current, total, text: `${current} / ${total} complete` };
    }
    if (meta.type === "daily") {
      const current = Math.max(0, progressState.dailyTotalCompleted || 0);
      return {
        label: meta.label,
        current: Math.min(1, current),
        total: 1,
        text: current >= 1 ? `${current} completed · requirement met` : "0 / 1 completed",
      };
    }
    if (meta.type === "perfect-alignment" && progressState.liveAttempt) {
      const attempt = progressState.liveAttempt;
      return {
        label: "Live attempt",
        text: `${attempt.turns} turns so far · minimum ${attempt.minTurns} turns to solve optimally`,
      };
    }
    return null;
  }

  function renderAchievements(achievements, refs, progressState) {
    if (!achievements || !refs.gridEl) return;

    const all = achievements.getAll();
    const unlockedCount = achievements.getUnlockedCount();
    const totalCount = achievements.getTotalCount();

    if (refs.statCountEl) {
      refs.statCountEl.textContent = `${unlockedCount} / ${totalCount}`;
    }
    if (refs.menuCountEl) {
      refs.menuCountEl.textContent = `(${unlockedCount} / ${totalCount})`;
    }
    if (refs.levelsLabelEl) {
      refs.levelsLabelEl.textContent = `Achievements (${unlockedCount} / ${totalCount})`;
    }

    refs.gridEl.innerHTML = "";

    const renderedIds = new Set();
    all.forEach((item) => {
      if (!item || renderedIds.has(item.id)) return;
      renderedIds.add(item.id);
      const unlocked = achievements.isUnlocked(item.id);

      const card = document.createElement("article");
      card.setAttribute("role", "listitem");
      card.className = unlocked ? "badge-card" : "badge-card badge-card--locked";
      card.dataset.achievementId = item.id;

      const medallion = document.createElement("span");
      medallion.className = "badge-medallion";
      medallion.appendChild(createBadgeIcon(item.icon));

      const content = document.createElement("div");
      content.className = "badge-content";

      const header = document.createElement("div");
      header.className = "badge-header";

      const titleEl = document.createElement("h3");
      titleEl.className = "badge-title";
      titleEl.textContent = item.title;

      const statusEl = document.createElement("span");
      statusEl.className = "badge-status";
      statusEl.textContent = unlocked ? "Unlocked" : "Locked";
      statusEl.setAttribute("aria-label", `Status: ${unlocked ? "unlocked" : "locked"}`);

      header.appendChild(titleEl);
      header.appendChild(statusEl);

      const descEl = document.createElement("p");
      descEl.className = "badge-desc";
      descEl.textContent = item.description;

      const requirementEl = document.createElement("p");
      requirementEl.className = "badge-requirement";
      requirementEl.textContent = `Unlock condition: ${item.requirement}`;

      content.appendChild(header);
      content.appendChild(descEl);
      content.appendChild(requirementEl);

      const progressDetails = getAchievementProgressDetails(item, progressState);
      if (progressDetails) {
        const progressEl = document.createElement("div");
        progressEl.className = "badge-progress";

        const progressLabelEl = document.createElement("span");
        progressLabelEl.className = "badge-progress__label";
        progressLabelEl.textContent = `${progressDetails.label}: ${progressDetails.text}`;
        progressEl.appendChild(progressLabelEl);

        if (typeof progressDetails.current === "number" && typeof progressDetails.total === "number") {
          const meterEl = document.createElement("progress");
          meterEl.className = "badge-progress__meter";
          meterEl.max = progressDetails.total;
          meterEl.value = progressDetails.current;
          meterEl.setAttribute("aria-label", `${progressDetails.label}: ${progressDetails.text}`);
          progressEl.appendChild(meterEl);
        }

        content.appendChild(progressEl);
      }

      card.appendChild(medallion);
      card.appendChild(content);
      refs.gridEl.appendChild(card);
    });
  }

  function showAchievementToast(regionEl, achievement) {
    if (!regionEl || !achievement) return;

    const toast = document.createElement("div");
    toast.className = "achievement-toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("title", "Click to dismiss");

    const iconWrap = document.createElement("span");
    iconWrap.className = "achievement-toast__icon";
    iconWrap.appendChild(createBadgeIcon(achievement.icon));

    const body = document.createElement("div");
    body.className = "achievement-toast__body";

    const kicker = document.createElement("span");
    kicker.className = "achievement-toast__kicker";
    kicker.textContent = "Achievement Earned";

    const title = document.createElement("span");
    title.className = "achievement-toast__title";
    title.textContent = achievement.title;

    const desc = document.createElement("span");
    desc.className = "achievement-toast__desc";
    desc.textContent = achievement.description;

    body.appendChild(kicker);
    body.appendChild(title);
    body.appendChild(desc);

    toast.appendChild(iconWrap);
    toast.appendChild(body);
    regionEl.appendChild(toast);

    void toast.offsetWidth;
    toast.classList.add("achievement-toast--visible");

    let dismissed = false;
    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      toast.classList.remove("achievement-toast--visible");
      window.setTimeout(() => {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 340);
    };

    toast.addEventListener("click", dismiss);
    window.setTimeout(dismiss, 4800);
  }

  function renderDailyScreen(daily, refs) {
    if (!daily) return null;

    const challenge = daily.getTodayChallenge();
    const stats = daily.getStats(challenge.dateKey);

    if (refs.codeEl) {
      refs.codeEl.textContent = `DAILY SEAL // #${challenge.challengeNumber}`;
    }
    if (refs.titleEl) {
      refs.titleEl.textContent = challenge.title;
    }
    if (refs.instructionsEl) {
      refs.instructionsEl.textContent = `${challenge.instructions} Every player shares this exact mechanism today.`;
    }
    if (refs.dateEl) {
      refs.dateEl.textContent = challenge.displayDate;
    }
    if (refs.numberEl) {
      refs.numberEl.textContent = `#${challenge.challengeNumber}`;
    }
    if (refs.difficultyEl) {
      refs.difficultyEl.textContent = challenge.difficultyShort;
    }
    if (refs.statTotalEl) {
      refs.statTotalEl.textContent = String(stats.totalCompleted);
    }
    if (refs.statStreakEl) {
      const unit = stats.currentStreak === 1 ? "day" : "days";
      refs.statStreakEl.textContent = `${stats.currentStreak} ${unit}`;
    }
    if (refs.statLongestEl) {
      const unit = stats.longestStreak === 1 ? "day" : "days";
      refs.statLongestEl.textContent = `${stats.longestStreak} ${unit}`;
    }

    if (refs.statusCardEl) {
      refs.statusCardEl.classList.toggle("daily-status-card--done", stats.completedToday);
    }
    if (refs.statusBadgeEl) {
      refs.statusBadgeEl.textContent = stats.completedToday ? "Seal Claimed Today" : "Awaiting Seal";
    }
    if (refs.statusTextEl) {
      if (stats.completedToday) {
        const turnsText = stats.todayBestTurns
          ? ` in ${stats.todayBestTurns} ${stats.todayBestTurns === 1 ? "turn" : "turns"}`
          : "";
        refs.statusTextEl.textContent =
          `You unsealed today's chamber${turnsText}. You may replay for practice — no duplicate reward will be awarded.`;
      } else {
        refs.statusTextEl.textContent =
          "Complete today's chamber to claim the Chronicle Keeper seal and extend your streak.";
      }
    }
    if (refs.playBtnEl) {
      refs.playBtnEl.textContent = stats.completedToday ? "Replay Challenge" : "Enter Challenge";
    }
    if (refs.menuLabelEl) {
      refs.menuLabelEl.textContent = stats.completedToday
        ? `Daily #${challenge.challengeNumber} · Done`
        : `Daily Challenge #${challenge.challengeNumber}`;
    }
    if (refs.menuBtnEl) {
      refs.menuBtnEl.classList.toggle("btn-menu-daily--done", stats.completedToday);
    }

    return challenge;
  }

  const MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];

  function pad2(num) {
    return String(num).padStart(2, "0");
  }

  function renderCalendarDetail(daily, refs, dateKey) {
    if (!daily || !refs.detailCardEl) return;

    const details = daily.getHistoryDetails(dateKey);
    refs.detailCardEl.classList.toggle("calendar-detail-card--completed", details.completed);

    if (refs.detailDateEl) {
      refs.detailDateEl.textContent = `${details.displayDate} · Daily #${details.challengeNumber}`;
    }
    if (refs.detailTitleEl) {
      refs.detailTitleEl.textContent = details.title;
    }
    if (refs.detailBadgeEl) {
      if (details.completed) {
        refs.detailBadgeEl.textContent = "Completed";
      } else if (details.isToday) {
        refs.detailBadgeEl.textContent = "Today · Awaiting";
      } else if (details.isFuture) {
        refs.detailBadgeEl.textContent = "Upcoming";
      } else {
        refs.detailBadgeEl.textContent = "Not Completed";
      }
    }
    if (refs.detailDifficultyEl) {
      refs.detailDifficultyEl.textContent = details.difficulty;
    }
    if (refs.detailScoreEl) {
      refs.detailScoreEl.classList.toggle("calendar-detail-chip--score", details.completed);
      if (details.completed && details.bestTurns !== null) {
        const turnWord = details.bestTurns === 1 ? "turn" : "turns";
        refs.detailScoreEl.textContent = `Best: ${details.bestTurns} ${turnWord} (min ${details.minTurns})`;
      } else if (details.completed) {
        refs.detailScoreEl.textContent = "Completed (score not saved)";
      } else {
        refs.detailScoreEl.textContent = "No record saved";
      }
    }
  }

  function renderDailyCalendar(daily, refs, viewYear, viewMonth, selectedDateKey, onSelectDate) {
    if (!daily || !refs.gridEl) return;

    const todayKey = daily.getTodayKey();
    const completedSet = new Set(daily.getCompletedDates());
    const monthCompleted = daily.getMonthCompletedCount(viewYear, viewMonth);

    if (refs.monthLabelEl) {
      refs.monthLabelEl.textContent = `${MONTH_NAMES[viewMonth]} ${viewYear}`;
    }
    if (refs.monthCountEl) {
      refs.monthCountEl.textContent = `${monthCompleted} completed this month`;
    }

    const firstDayWeekday = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();

    refs.gridEl.innerHTML = "";

    // Leading empty cells for weekday alignment
    for (let i = 0; i < firstDayWeekday; i += 1) {
      const spacer = document.createElement("span");
      spacer.className = "calendar-day--empty";
      spacer.setAttribute("aria-hidden", "true");
      refs.gridEl.appendChild(spacer);
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateKey = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(day)}`;
      const isCompleted = completedSet.has(dateKey);
      const isToday = dateKey === todayKey;
      const isFuture = dateKey > todayKey;
      const isSelected = dateKey === selectedDateKey;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "calendar-day";
      btn.dataset.dateKey = dateKey;
      btn.setAttribute("role", "gridcell");
      btn.setAttribute("aria-pressed", String(isSelected));

      if (isCompleted) btn.classList.add("calendar-day--completed");
      if (isToday) btn.classList.add("calendar-day--today");
      if (isSelected) btn.classList.add("calendar-day--selected");
      if (isFuture) {
        btn.classList.add("calendar-day--future");
        btn.disabled = true;
      }

      const labelParts = [`${MONTH_NAMES[viewMonth]} ${day}, ${viewYear}`];
      if (isToday) labelParts.push("today");
      if (isCompleted) labelParts.push("completed");
      else if (isFuture) labelParts.push("upcoming");
      else labelParts.push("not completed");
      btn.setAttribute("aria-label", labelParts.join(", "));

      const numEl = document.createElement("span");
      numEl.textContent = String(day);
      btn.appendChild(numEl);

      if (isCompleted) {
        const dot = document.createElement("span");
        dot.className = "calendar-day__dot";
        dot.setAttribute("aria-hidden", "true");
        btn.appendChild(dot);
      }

      if (!isFuture) {
        btn.addEventListener("click", () => onSelectDate(dateKey));
      }

      refs.gridEl.appendChild(btn);
    }

    renderCalendarDetail(daily, refs, selectedDateKey || todayKey);
  }

  function init() {
    let atmosphere = null;
    const dustCanvas = document.getElementById("dust-canvas");
    if (dustCanvas && window.ArchiveAtmosphere) {
      atmosphere = new window.ArchiveAtmosphere(dustCanvas);
      atmosphere.init();
      window.archiveAtmosphere = atmosphere;
    }

    const menuScreen = document.getElementById("main-menu");
    const settingsScreen = document.getElementById("settings-screen");
    const dailyScreen = document.getElementById("daily-screen");
    const dailyCalendarScreen = document.getElementById("daily-calendar-screen");
    const levelSelectScreen = document.getElementById("level-select");
    const archiveScreen = document.getElementById("lore-archive");
    const achievementsScreen = document.getElementById("achievements-screen");
    const gameStage = document.getElementById("game-stage");

    const startBtn = document.getElementById("start-btn");
    const continueGameBtn = document.getElementById("continue-game-btn");
    const menuDailyBtn = document.getElementById("menu-daily-btn");
    const menuTutorialBtn = document.getElementById("menu-tutorial-btn");
    const menuSettingsBtn = document.getElementById("menu-settings-btn");
    const settingsBackBtn = document.getElementById("settings-back-btn");
    const levelsTutorialBtn = document.getElementById("levels-tutorial-btn");
    const dailyPlayBtn = document.getElementById("daily-play-btn");
    const dailyCalendarBtn = document.getElementById("daily-calendar-btn");
    const dailyBackBtn = document.getElementById("daily-back-btn");
    const calendarPrevBtn = document.getElementById("calendar-prev-btn");
    const calendarNextBtn = document.getElementById("calendar-next-btn");
    const calendarTodayBtn = document.getElementById("calendar-today-btn");
    const calendarBackBtn = document.getElementById("calendar-back-btn");
    const menuArchiveBtn = document.getElementById("menu-archive-btn");
    const menuAchievementsBtn = document.getElementById("menu-achievements-btn");
    const levelsArchiveBtn = document.getElementById("levels-archive-btn");
    const levelsAchievementsBtn = document.getElementById("levels-achievements-btn");
    const archiveBackBtn = document.getElementById("archive-back-btn");
    const achievementsBackBtn = document.getElementById("achievements-back-btn");
    const levelsBackBtn = document.getElementById("levels-back-btn");
    const stageLevelsBtn = document.getElementById("stage-levels-btn");
    const backBtn = document.getElementById("back-btn");
    const pauseBtn = document.getElementById("pause-btn");
    const pauseOverlay = document.getElementById("pause-overlay");
    const pauseResumeBtn = document.getElementById("pause-resume-btn");
    const pauseMenuBtn = document.getElementById("pause-menu-btn");
    const victoryLoreNoteEl = document.getElementById("victory-lore-note");
    const toastRegionEl = document.getElementById("achievement-toast-region");
    const puzzleHintBarEl = document.getElementById("puzzle-hint-bar");
    const controlsBtn = document.getElementById("controls-btn");
    const controlsModal = document.getElementById("controls-modal");
    const controlsCloseBtn = document.getElementById("controls-close-btn");
    const controlsDoneBtn = document.getElementById("controls-done-btn");
    const confirmModal = document.getElementById("confirm-modal");
    const confirmKickerEl = document.getElementById("confirm-modal-kicker");
    const confirmTitleEl = document.getElementById("confirm-modal-title");
    const confirmDescEl = document.getElementById("confirm-modal-desc");
    const confirmCancelBtn = document.getElementById("confirm-cancel-btn");
    const confirmOkBtn = document.getElementById("confirm-ok-btn");

    const dailyRefs = {
      menuBtnEl: menuDailyBtn,
      menuLabelEl: document.getElementById("menu-daily-label"),
      codeEl: document.getElementById("daily-code"),
      titleEl: document.getElementById("daily-title"),
      instructionsEl: document.getElementById("daily-instructions"),
      dateEl: document.getElementById("daily-date"),
      numberEl: document.getElementById("daily-number"),
      difficultyEl: document.getElementById("daily-difficulty"),
      statusCardEl: document.getElementById("daily-status-card"),
      statusBadgeEl: document.getElementById("daily-status-badge"),
      statusTextEl: document.getElementById("daily-status-text"),
      statTotalEl: document.getElementById("daily-stat-total"),
      statStreakEl: document.getElementById("daily-stat-streak"),
      statLongestEl: document.getElementById("daily-stat-longest"),
      playBtnEl: dailyPlayBtn,
    };

    const calendarRefs = {
      monthLabelEl: document.getElementById("calendar-month-label"),
      monthCountEl: document.getElementById("calendar-month-count"),
      gridEl: document.getElementById("calendar-grid"),
      detailCardEl: document.getElementById("calendar-detail-card"),
      detailDateEl: document.getElementById("cal-detail-date"),
      detailTitleEl: document.getElementById("cal-detail-title"),
      detailBadgeEl: document.getElementById("cal-detail-badge"),
      detailDifficultyEl: document.getElementById("cal-detail-difficulty"),
      detailScoreEl: document.getElementById("cal-detail-score"),
    };

    const levelRefs = {
      gridEl: document.getElementById("levels-grid"),
      statBestEl: document.getElementById("levels-stat-best"),
      statCompletedEl: document.getElementById("levels-stat-completed"),
      statUnlockedEl: document.getElementById("levels-stat-unlocked"),
    };

    const loreRefs = {
      introEl: document.getElementById("lore-intro"),
      statCountEl: document.getElementById("lore-stat-count"),
      listEl: document.getElementById("lore-list"),
      menuCountEl: document.getElementById("menu-archive-count"),
      levelsLabelEl: document.getElementById("levels-archive-label"),
    };

    const achievementRefs = {
      gridEl: document.getElementById("achievements-grid"),
      statCountEl: document.getElementById("achievements-stat-count"),
      menuCountEl: document.getElementById("menu-achievements-count"),
      levelsLabelEl: document.getElementById("levels-achievements-label"),
    };

    let audio = null;
    if (window.ArchiveAudio) {
      audio = new window.ArchiveAudio(document.getElementById("audio-toggle-btn"));
      audio.init();
      window.archiveAudio = audio;
    }

    let daily = null;
    if (window.DailyChallengeManager) {
      daily = new window.DailyChallengeManager();
      window.archiveDaily = daily;
    }

    let lore = null;
    if (window.LoreArchive) {
      lore = new window.LoreArchive();
      window.archiveLore = lore;
    }

    let achievements = null;
    if (window.AchievementSystem) {
      achievements = new window.AchievementSystem();
      window.archiveAchievements = achievements;
    }

    let puzzle = null;
    let tutorial = null;
    let settings = null;

    function renderCurrentAchievements() {
      if (!achievements) return;

      const puzzleProgress = puzzle ? puzzle.getProgress() : { completedIds: [] };
      const dailyStats = daily ? daily.getStats() : { totalCompleted: 0 };
      const loreUnlockedCount = lore ? lore.getUnlockedCount() : 0;
      const loreTotalCount = lore ? lore.getTotalCount() : 0;
      let liveAttempt = null;

      if (puzzle && !puzzle.solved && ["campaign", "daily"].includes(puzzle.getActiveMode())) {
        const minTurns = window.AchievementSystem.computeMinimumTurns(puzzle.spools);
        if (minTurns !== null) {
          liveAttempt = { turns: puzzle.turns, minTurns };
        }
      }

      renderAchievements(achievements, achievementRefs, {
        completedIds: new Set(puzzleProgress.completedIds),
        requiredLevelIds: ["beginner", "intermediate", "expert"],
        loreUnlockedCount,
        loreTotalCount,
        dailyTotalCompleted: dailyStats.totalCompleted,
        liveAttempt,
      });
    }

    let previousScreenBeforeTutorial = menuScreen;
    let returnFocusAfterTutorial = menuTutorialBtn || startBtn;
    let previousScreenBeforeArchive = menuScreen;
    let returnFocusAfterArchive = menuArchiveBtn || startBtn;
    let previousScreenBeforeAchievements = menuScreen;
    let returnFocusAfterAchievements = menuAchievementsBtn || startBtn;
    let previousFocusBeforeControls = null;
    let previousFocusBeforeConfirm = null;
    let focusBeforePause = null;
    let pendingConfirmCallback = null;
    let hasSyncedInitialLore = false;

    const initialNow = new Date();
    let calendarViewYear = initialNow.getFullYear();
    let calendarViewMonth = initialNow.getMonth();
    let calendarSelectedKey = daily ? daily.getTodayKey() : `${initialNow.getFullYear()}-${pad2(initialNow.getMonth() + 1)}-${pad2(initialNow.getDate())}`;

    function getCalendarSelectionForMonth(year, month) {
      if (!daily) return `${year}-${pad2(month + 1)}-01`;

      const monthPrefix = `${year}-${pad2(month + 1)}-`;
      const completedInMonth = daily
        .getCompletedDates()
        .filter((dateKey) => dateKey.startsWith(monthPrefix) && dateKey <= daily.getTodayKey());
      if (completedInMonth.length > 0) {
        return completedInMonth[completedInMonth.length - 1];
      }

      const todayKey = daily.getTodayKey();
      if (todayKey.startsWith(monthPrefix)) return todayKey;
      return `${year}-${pad2(month + 1)}-01`;
    }

    function refreshCalendar() {
      if (!daily) return;
      renderDailyCalendar(
        daily,
        calendarRefs,
        calendarViewYear,
        calendarViewMonth,
        calendarSelectedKey,
        (pickedKey) => {
          calendarSelectedKey = pickedKey;
          refreshCalendar();
        }
      );
    }

    function openDailyCalendar() {
      if (!daily) return;
      const now = new Date();
      calendarViewYear = now.getFullYear();
      calendarViewMonth = now.getMonth();
      calendarSelectedKey = daily.getTodayKey();
      refreshCalendar();
      switchScreen(dailyScreen, dailyCalendarScreen, () => {
        if (calendarBackBtn) calendarBackBtn.focus();
      });
    }

    function closeDailyCalendar() {
      if (daily) renderDailyScreen(daily, dailyRefs);
      switchScreen(dailyCalendarScreen, dailyScreen, () => {
        if (dailyCalendarBtn) dailyCalendarBtn.focus();
      });
    }

    function isConfirmOpen() {
      return Boolean(confirmModal && !confirmModal.hidden);
    }

    function showConfirmDialog(options) {
      const opts = options || {};
      if (!confirmModal) {
        if (typeof opts.onConfirm === "function") opts.onConfirm();
        return;
      }

      previousFocusBeforeConfirm =
        document.activeElement && typeof document.activeElement.focus === "function"
          ? document.activeElement
          : null;
      pendingConfirmCallback = typeof opts.onConfirm === "function" ? opts.onConfirm : null;

      if (confirmKickerEl) {
        confirmKickerEl.textContent = opts.kicker || "Archive G1156 // Confirm";
      }
      if (confirmTitleEl) {
        confirmTitleEl.textContent = opts.title || "Confirm Action";
      }
      if (confirmDescEl) {
        confirmDescEl.textContent = opts.message || "Are you sure you want to proceed?";
      }
      if (confirmOkBtn) {
        confirmOkBtn.textContent = opts.confirmLabel || "Confirm";
      }

      confirmModal.hidden = false;
      // Default focus to Cancel for safe confirmation ergonomics
      if (confirmCancelBtn) {
        confirmCancelBtn.focus();
      }
    }

    function closeConfirmDialog(executeConfirm) {
      if (!confirmModal || !isConfirmOpen()) return;

      const callback = executeConfirm ? pendingConfirmCallback : null;
      const returnFocus = previousFocusBeforeConfirm;
      pendingConfirmCallback = null;
      previousFocusBeforeConfirm = null;
      confirmModal.hidden = true;

      if (callback) {
        callback();
      } else if (returnFocus && typeof returnFocus.focus === "function") {
        returnFocus.focus();
      }
    }

    function confirmLeaveActivePuzzle(onProceed) {
      const hintsUsed = puzzle ? Math.max(0, puzzle.maxHints - puzzle.hintsRemaining) : 0;
      if (
        puzzle &&
        !puzzle.solved &&
        (puzzle.turns > 0 || hintsUsed > 0) &&
        puzzle.getActiveMode() !== "tutorial"
      ) {
        const turnWord = puzzle.turns === 1 ? "turn" : "turns";
        const hintWord = hintsUsed === 1 ? "hint" : "hints";
        showConfirmDialog({
          kicker: "Archive Chamber // Leave Attempt",
          title: "Leave Current Attempt?",
          message: `You have made ${puzzle.turns} ${turnWord} and used ${hintsUsed} ${hintWord}. Your current moves and hints will be saved, and you can continue this attempt from the main menu.`,
          confirmLabel: "Leave Chamber",
          onConfirm: onProceed,
        });
        return;
      }
      onProceed();
    }

    function isControlsOpen() {
      return Boolean(controlsModal && !controlsModal.hidden);
    }

    function openControlsPanel() {
      if (!controlsModal || isControlsOpen()) return;
      previousFocusBeforeControls =
        document.activeElement && typeof document.activeElement.focus === "function"
          ? document.activeElement
          : controlsBtn;
      controlsModal.hidden = false;
      if (controlsBtn) {
        controlsBtn.setAttribute("aria-expanded", "true");
      }
      if (controlsCloseBtn) {
        controlsCloseBtn.focus();
      }
    }

    function closeControlsPanel() {
      if (!controlsModal || !isControlsOpen()) return;
      controlsModal.hidden = true;
      if (controlsBtn) {
        controlsBtn.setAttribute("aria-expanded", "false");
      }
      if (previousFocusBeforeControls && typeof previousFocusBeforeControls.focus === "function") {
        previousFocusBeforeControls.focus();
      } else if (controlsBtn) {
        controlsBtn.focus();
      }
      previousFocusBeforeControls = null;
    }

    function hideVictoryLoreNote() {
      if (victoryLoreNoteEl) {
        victoryLoreNoteEl.hidden = true;
        victoryLoreNoteEl.textContent = "";
      }
    }

    function openArchive(fromScreen, returnFocusEl) {
      previousScreenBeforeArchive = fromScreen || menuScreen;
      returnFocusAfterArchive = returnFocusEl || null;
      if (lore) {
        renderLoreArchive(lore, loreRefs);
      }
      switchScreen(previousScreenBeforeArchive, archiveScreen, () => {
        if (archiveBackBtn) archiveBackBtn.focus();
      });
    }

    function closeArchive() {
      const target = previousScreenBeforeArchive || menuScreen;
      if (target === levelSelectScreen && puzzle) {
        renderLevelSelect(puzzle, levelRefs, openLevel);
      }
      switchScreen(archiveScreen, target, () => {
        if (returnFocusAfterArchive) {
          returnFocusAfterArchive.focus();
        } else if (startBtn) {
          startBtn.focus();
        }
      });
    }

    function openAchievements(fromScreen, returnFocusEl) {
      previousScreenBeforeAchievements = fromScreen || menuScreen;
      returnFocusAfterAchievements = returnFocusEl || null;
      renderCurrentAchievements();
      switchScreen(previousScreenBeforeAchievements, achievementsScreen, () => {
        if (achievementsBackBtn) achievementsBackBtn.focus();
      });
    }

    function closeAchievements() {
      const target = previousScreenBeforeAchievements || menuScreen;
      if (target === levelSelectScreen && puzzle) {
        renderLevelSelect(puzzle, levelRefs, openLevel);
      }
      switchScreen(achievementsScreen, target, () => {
        if (returnFocusAfterAchievements) {
          returnFocusAfterAchievements.focus();
        } else if (startBtn) {
          startBtn.focus();
        }
      });
    }

    function setStageHintBar(mode) {
      if (!puzzleHintBarEl) return;
      if (mode === "tutorial") {
        puzzleHintBarEl.textContent = "Tab to select · Enter / Space to turn · Esc to exit tutorial";
      } else if (mode === "daily") {
        puzzleHintBarEl.textContent = "Tab to select · Enter / Space to turn · Esc for daily";
      } else {
        puzzleHintBarEl.textContent = "Tab to select · Enter / Space to turn · Esc for levels";
      }
    }

    function stopTutorialIfActive() {
      if (tutorial && tutorial.isActive()) {
        tutorial.stop();
      }
    }

    function isPauseOpen() {
      return Boolean(pauseOverlay && !pauseOverlay.hidden);
    }

    function pauseGame() {
      if (!puzzle || !pauseOverlay || puzzle.solved || puzzle.paused) return;
      focusBeforePause = document.activeElement;
      if (!puzzle.setPaused(true)) return;
      pauseOverlay.hidden = false;
      if (pauseBtn) pauseBtn.setAttribute("aria-expanded", "true");
      if (pauseResumeBtn) pauseResumeBtn.focus();
    }

    function resumeGame() {
      if (!isPauseOpen()) return;
      if (puzzle) puzzle.setPaused(false);
      pauseOverlay.hidden = true;
      if (pauseBtn) pauseBtn.setAttribute("aria-expanded", "false");

      if (focusBeforePause && typeof focusBeforePause.focus === "function" && !focusBeforePause.disabled) {
        focusBeforePause.focus();
      } else if (pauseBtn && !pauseBtn.disabled) {
        pauseBtn.focus();
      } else if (puzzle) {
        puzzle.focusFirstSpool();
      }
      focusBeforePause = null;
    }

    function returnToMainMenuFromPause() {
      if (!puzzle) return;

      const returnToMenu = () => {
        if (pauseOverlay) pauseOverlay.hidden = true;
        puzzle.setPaused(false);
        if (pauseBtn) pauseBtn.setAttribute("aria-expanded", "false");
        stopTutorialIfActive();
        hideVictoryLoreNote();
        focusBeforePause = null;
        switchScreen(gameStage, menuScreen, () => {
          if (startBtn) startBtn.focus();
        });
      };

      const hintsUsed = Math.max(0, puzzle.maxHints - puzzle.hintsRemaining);
      const hasUnsavedProgress = !puzzle.solved && puzzle.getActiveMode() !== "tutorial" &&
        (puzzle.turns > 0 || hintsUsed > 0);
      if (hasUnsavedProgress) {
        const turnWord = puzzle.turns === 1 ? "turn" : "turns";
        const hintWord = hintsUsed === 1 ? "hint" : "hints";
        showConfirmDialog({
          kicker: "Archive Chamber // Leave Attempt",
          title: "Return to Main Menu?",
          message: `This attempt has ${puzzle.turns} ${turnWord} and ${hintsUsed} ${hintWord} used. Your progress is saved; choose Continue Game from the main menu to resume.`,
          confirmLabel: "Leave Attempt",
          onConfirm: returnToMenu,
        });
        return;
      }

      returnToMenu();
    }

    function startTutorial(fromScreen, returnFocusEl) {
      if (!tutorial || !puzzle) return;
      if (audio && !audio.isMuted()) {
        audio.ensureContext();
      }
      previousScreenBeforeTutorial = fromScreen || menuScreen;
      returnFocusAfterTutorial = returnFocusEl || menuTutorialBtn || startBtn;
      hideVictoryLoreNote();

      const practice = tutorial.getChallenge();
      if (!puzzle.loadCustomChallenge(practice, "tutorial")) return;
      setStageHintBar("tutorial");
      tutorial.start();

      switchScreen(previousScreenBeforeTutorial, gameStage, () => {
        const nextBtn = document.getElementById("tutorial-next-btn");
        if (nextBtn) nextBtn.focus();
      });
    }

    function exitTutorialToPrevious() {
      const target = previousScreenBeforeTutorial || menuScreen;
      if (target === levelSelectScreen && puzzle) {
        renderLevelSelect(puzzle, levelRefs, openLevel);
      }
      switchScreen(gameStage, target, () => {
        if (returnFocusAfterTutorial) {
          returnFocusAfterTutorial.focus();
        } else if (startBtn) {
          startBtn.focus();
        }
      });
    }

    function openDailyScreen() {
      if (!daily) return;
      stopTutorialIfActive();
      renderDailyScreen(daily, dailyRefs);
      switchScreen(menuScreen, dailyScreen, () => {
        if (dailyPlayBtn) dailyPlayBtn.focus();
      });
    }

    function startDailyChallenge() {
      if (!daily || !puzzle) return;
      if (audio && !audio.isMuted()) {
        audio.ensureContext();
      }
      stopTutorialIfActive();
      hideVictoryLoreNote();
      const challenge = daily.getTodayChallenge();
      if (!puzzle.loadCustomChallenge(challenge, "daily")) return;
      setStageHintBar("daily");
      switchScreen(dailyScreen, gameStage, () => {
        puzzle.focusFirstSpool();
      });
    }

    function openLevel(levelId) {
      if (!puzzle) return;
      if (audio && !audio.isMuted()) {
        audio.ensureContext();
      }
      stopTutorialIfActive();
      hideVictoryLoreNote();
      if (!puzzle.loadLevel(levelId, false)) return;
      setStageHintBar("campaign");
      switchScreen(levelSelectScreen, gameStage, () => {
        puzzle.focusFirstSpool();
      });
    }

    function focusFirstUnlockedLevel() {
      if (!levelRefs.gridEl) return;
      const firstUnlocked = levelRefs.gridEl.querySelector(".level-card:not(:disabled)");
      if (firstUnlocked) {
        firstUnlocked.focus();
      } else if (levelsBackBtn) {
        levelsBackBtn.focus();
      }
    }

    if (window.ArchiveTutorial) {
      tutorial = new window.ArchiveTutorial({
        barEl: document.getElementById("tutorial-bar"),
        stepCounterEl: document.getElementById("tutorial-step-counter"),
        progressBarEl: document.getElementById("tutorial-progress-fill"),
        stepTitleEl: document.getElementById("tutorial-step-title"),
        stepBodyEl: document.getElementById("tutorial-step-body"),
        stepActionEl: document.getElementById("tutorial-step-action"),
        backBtn: document.getElementById("tutorial-back-btn"),
        nextBtn: document.getElementById("tutorial-next-btn"),
        skipBtn: document.getElementById("tutorial-skip-btn"),
        finishBtn: document.getElementById("tutorial-finish-btn"),
        hudEl: document.getElementById("puzzle-hud"),
        boardEl: document.getElementById("puzzle-board"),
        hintBtnEl: document.getElementById("hint-btn"),
        menuBtnEl: menuTutorialBtn,
        menuLabelEl: document.getElementById("menu-tutorial-label"),
        levelsBtnLabelEl: document.getElementById("levels-tutorial-label"),
        onExit: () => exitTutorialToPrevious(),
        onStatusChange: () => {
          if (settings) settings.syncUI();
        },
      });
      tutorial.init();
      window.archiveTutorial = tutorial;
    }

    if (window.ArchiveSettings) {
      settings = new window.ArchiveSettings({
        audio,
        atmosphere,
        tutorial,
        soundToggleBtn: document.getElementById("setting-sound-toggle"),
        soundStatusEl: document.getElementById("setting-sound-status"),
        volumeRangeEl: document.getElementById("setting-volume"),
        volumeValueEl: document.getElementById("setting-volume-value"),
        animToggleBtn: document.getElementById("setting-anim-toggle"),
        animStatusEl: document.getElementById("setting-anim-status"),
        contrastToggleBtn: document.getElementById("setting-contrast-toggle"),
        contrastStatusEl: document.getElementById("setting-contrast-status"),
        boardThemeSelect: document.getElementById("setting-board-theme"),
        boardThemeStatusEl: document.getElementById("setting-board-theme-status"),
        boardEl: document.getElementById("puzzle-board"),
        resetTutorialBtn: document.getElementById("setting-reset-tutorial-btn"),
        tutorialStatusEl: document.getElementById("setting-tutorial-status"),
        resetPrefsBtn: document.getElementById("setting-reset-prefs-btn"),
        exportBackupBtn: document.getElementById("setting-export-backup-btn"),
        importBackupBtn: document.getElementById("setting-import-backup-btn"),
        backupFileInput: document.getElementById("setting-backup-file"),
        feedbackEl: document.getElementById("settings-feedback"),
        confirmAction: showConfirmDialog,
      });
      settings.init();
      window.archiveSettings = settings;

      // Keep the Settings sound switch in sync with the top-right mute button
      const topAudioBtn = document.getElementById("audio-toggle-btn");
      if (topAudioBtn) {
        topAudioBtn.addEventListener("click", () => settings.syncUI());
      }
    }

    if (window.SpoolLockPuzzle) {
      puzzle = new window.SpoolLockPuzzle({
        panelEl: document.getElementById("puzzle-panel"),
        levelCodeEl: document.getElementById("puzzle-level-code"),
        titleEl: document.getElementById("puzzle-title"),
        instructionsEl: document.getElementById("puzzle-instructions"),
        boardEl: document.getElementById("puzzle-board"),
        bridgeEl: document.getElementById("puzzle-bridge"),
        alignedEl: document.getElementById("puzzle-aligned"),
        turnsEl: document.getElementById("puzzle-turns"),
        hintsEl: document.getElementById("puzzle-hints"),
        statBestEl: document.getElementById("stat-best"),
        statCompletedEl: document.getElementById("stat-completed"),
        statsContainerEl: document.querySelector("#game-stage .puzzle-stats"),
        statusEl: document.getElementById("puzzle-status"),
        hintBtn: document.getElementById("hint-btn"),
        hintBtnLabelEl: document.getElementById("hint-btn-label"),
        hintPanelEl: document.getElementById("hint-panel"),
        hintTextEl: document.getElementById("hint-text"),
        hintExhaustedEl: document.getElementById("hint-exhausted"),
        victoryEl: document.getElementById("puzzle-victory"),
        victoryKickerEl: document.getElementById("victory-kicker"),
        victoryMetaEl: document.getElementById("puzzle-victory-meta"),
        victorySummaryEl: document.getElementById("victory-summary"),
        summaryLevelEl: document.getElementById("summary-level"),
        summaryDifficultyEl: document.getElementById("summary-difficulty"),
        summaryTurnsEl: document.getElementById("summary-turns"),
        summaryTurnsSubEl: document.getElementById("summary-turns-sub"),
        summaryHintsEl: document.getElementById("summary-hints"),
        summaryBestEl: document.getElementById("summary-best"),
        summaryBestSubEl: document.getElementById("summary-best-sub"),
        victoryUnlockNoteEl: document.getElementById("victory-unlock-note"),
        shareResultsBtn: document.getElementById("share-results-btn"),
        copyResultsBtn: document.getElementById("copy-results-btn"),
        shareStatusEl: document.getElementById("victory-share-status"),
        shareFallbackEl: document.getElementById("victory-share-fallback"),
        nextLevelBtn: document.getElementById("next-level-btn"),
        undoBtn: document.getElementById("undo-btn"),
        resetBtn: document.getElementById("reset-btn"),
        pauseBtn,
        playAgainBtn: document.getElementById("play-again-btn"),
        onSavedGameChange: (hasSavedGame) => {
          if (continueGameBtn) continueGameBtn.hidden = !hasSavedGame;
        },
        audio,
        confirmAction: showConfirmDialog,
        onProgressChange: (_stats, progress) => {
          renderLevelSelect(puzzle, levelRefs, openLevel);
          if (lore) {
            const newlyUnlockedLore = lore.syncWithCompleted(progress.completedIds);
            renderLoreArchive(lore, loreRefs);

            if (hasSyncedInitialLore && newlyUnlockedLore.length > 0 && victoryLoreNoteEl) {
              const first = newlyUnlockedLore[0];
              victoryLoreNoteEl.textContent = `Lore unlocked: “${first.title}” — view it in the Archive.`;
              victoryLoreNoteEl.hidden = false;
            }
          }
          if (achievements) {
            const dailyStats = daily ? daily.getStats() : { totalCompleted: 0 };
            const newlyEarned = achievements.evaluate({
              completedIds: progress.completedIds,
              loreUnlockedCount: lore ? lore.getUnlockedCount() : 0,
              loreTotalCount: lore ? lore.getTotalCount() : 3,
              isSolvedNow: Boolean(puzzle && puzzle.solved),
              turns: puzzle ? puzzle.turns : null,
              spools: puzzle ? puzzle.spools : null,
              dailyTotalCompleted: dailyStats.totalCompleted,
            });
            renderCurrentAchievements();

            if (hasSyncedInitialLore && newlyEarned.length > 0) {
              newlyEarned.forEach((badge) => showAchievementToast(toastRegionEl, badge));
            }
          }
          hasSyncedInitialLore = true;
        },
        onDailySolved: ({ challenge, turns, spools }) => {
          if (!daily) return null;
          const result = daily.recordCompletion(challenge.dateKey, turns);
          renderDailyScreen(daily, dailyRefs);

          if (achievements) {
            const progress = puzzle ? puzzle.getProgress() : { completedIds: [] };
            const newlyEarned = achievements.evaluate({
              completedIds: progress.completedIds,
              loreUnlockedCount: lore ? lore.getUnlockedCount() : 0,
              loreTotalCount: lore ? lore.getTotalCount() : 3,
              isSolvedNow: true,
              turns,
              spools,
              dailyTotalCompleted: result.stats.totalCompleted,
            });
            renderCurrentAchievements();
            newlyEarned.forEach((badge) => showAchievementToast(toastRegionEl, badge));
          }

          return result;
        },
        onRotate: () => {
          renderCurrentAchievements();
          if (tutorial && tutorial.isActive()) {
            tutorial.syncHighlights();
          }
        },
        onTutorialSolved: () => {
          if (tutorial) {
            tutorial.markCompleted();
            tutorial.clearHighlights();
          }
        },
      });
      puzzle.init();
      puzzle.restoreSavedGame();
      window.archivePuzzle = puzzle;
    }

    if (daily) {
      renderDailyScreen(daily, dailyRefs);
    }
    if (lore) {
      renderLoreArchive(lore, loreRefs);
    }
    if (achievements) {
      renderCurrentAchievements();
    }

    // Clear lore unlock notice when replaying or advancing levels
    const playAgainBtnEl = document.getElementById("play-again-btn");
    const nextLevelBtnEl = document.getElementById("next-level-btn");
    if (playAgainBtnEl) playAgainBtnEl.addEventListener("click", hideVictoryLoreNote);
    if (nextLevelBtnEl) nextLevelBtnEl.addEventListener("click", hideVictoryLoreNote);

    if (startBtn) {
      startBtn.addEventListener("click", () => {
        if (audio && !audio.isMuted()) {
          audio.ensureContext();
        }
        renderLevelSelect(puzzle, levelRefs, openLevel);
        switchScreen(menuScreen, levelSelectScreen, focusFirstUnlockedLevel);
      });
    }

    if (continueGameBtn) {
      continueGameBtn.addEventListener("click", () => {
        if (!puzzle || !puzzle.restoreSavedGame()) {
          continueGameBtn.hidden = true;
          return;
        }
        renderCurrentAchievements();
        const mode = puzzle.getActiveMode();
        setStageHintBar(mode);
        if (audio && !audio.isMuted()) {
          audio.ensureContext();
        }
        switchScreen(menuScreen, gameStage, () => {
          puzzle.focusFirstSpool();
        });
      });
    }

    if (menuDailyBtn) {
      menuDailyBtn.addEventListener("click", openDailyScreen);
    }

    if (menuSettingsBtn) {
      menuSettingsBtn.addEventListener("click", () => {
        if (settings) {
          settings.clearFeedback();
          settings.syncUI();
        }
        switchScreen(menuScreen, settingsScreen, () => {
          const soundToggle = document.getElementById("setting-sound-toggle");
          if (soundToggle) soundToggle.focus();
        });
      });
    }

    if (settingsBackBtn) {
      settingsBackBtn.addEventListener("click", () => {
        if (settings) settings.clearFeedback();
        switchScreen(settingsScreen, menuScreen, () => {
          if (menuSettingsBtn) menuSettingsBtn.focus();
        });
      });
    }

    if (menuTutorialBtn) {
      menuTutorialBtn.addEventListener("click", () => {
        startTutorial(menuScreen, menuTutorialBtn);
      });
    }

    if (levelsTutorialBtn) {
      levelsTutorialBtn.addEventListener("click", () => {
        startTutorial(levelSelectScreen, levelsTutorialBtn);
      });
    }

    if (dailyPlayBtn) {
      dailyPlayBtn.addEventListener("click", startDailyChallenge);
    }

    if (dailyCalendarBtn) {
      dailyCalendarBtn.addEventListener("click", openDailyCalendar);
    }

    if (pauseBtn) {
      pauseBtn.addEventListener("click", pauseGame);
    }
    if (pauseResumeBtn) {
      pauseResumeBtn.addEventListener("click", resumeGame);
    }
    if (pauseMenuBtn) {
      pauseMenuBtn.addEventListener("click", returnToMainMenuFromPause);
    }

    if (calendarPrevBtn) {
      calendarPrevBtn.addEventListener("click", () => {
        calendarViewMonth -= 1;
        if (calendarViewMonth < 0) {
          calendarViewMonth = 11;
          calendarViewYear -= 1;
        }
        calendarSelectedKey = getCalendarSelectionForMonth(calendarViewYear, calendarViewMonth);
        refreshCalendar();
      });
    }

    if (calendarNextBtn) {
      calendarNextBtn.addEventListener("click", () => {
        calendarViewMonth += 1;
        if (calendarViewMonth > 11) {
          calendarViewMonth = 0;
          calendarViewYear += 1;
        }
        calendarSelectedKey = getCalendarSelectionForMonth(calendarViewYear, calendarViewMonth);
        refreshCalendar();
      });
    }

    if (calendarTodayBtn) {
      calendarTodayBtn.addEventListener("click", () => {
        const now = new Date();
        calendarViewYear = now.getFullYear();
        calendarViewMonth = now.getMonth();
        if (daily) calendarSelectedKey = daily.getTodayKey();
        refreshCalendar();
      });
    }

    if (calendarBackBtn) {
      calendarBackBtn.addEventListener("click", closeDailyCalendar);
    }

    if (dailyBackBtn) {
      dailyBackBtn.addEventListener("click", () => {
        if (daily) renderDailyScreen(daily, dailyRefs);
        switchScreen(dailyScreen, menuScreen, () => {
          if (menuDailyBtn) menuDailyBtn.focus();
        });
      });
    }

    if (menuArchiveBtn) {
      menuArchiveBtn.addEventListener("click", () => {
        openArchive(menuScreen, menuArchiveBtn);
      });
    }

    if (menuAchievementsBtn) {
      menuAchievementsBtn.addEventListener("click", () => {
        openAchievements(menuScreen, menuAchievementsBtn);
      });
    }

    if (levelsArchiveBtn) {
      levelsArchiveBtn.addEventListener("click", () => {
        openArchive(levelSelectScreen, levelsArchiveBtn);
      });
    }

    if (levelsAchievementsBtn) {
      levelsAchievementsBtn.addEventListener("click", () => {
        openAchievements(levelSelectScreen, levelsAchievementsBtn);
      });
    }

    if (archiveBackBtn) {
      archiveBackBtn.addEventListener("click", closeArchive);
    }

    if (achievementsBackBtn) {
      achievementsBackBtn.addEventListener("click", closeAchievements);
    }

    if (levelsBackBtn) {
      levelsBackBtn.addEventListener("click", () => {
        switchScreen(levelSelectScreen, menuScreen, () => {
          if (startBtn) startBtn.focus();
        });
      });
    }

    if (stageLevelsBtn) {
      stageLevelsBtn.addEventListener("click", () => {
        confirmLeaveActivePuzzle(() => {
          stopTutorialIfActive();
          hideVictoryLoreNote();
          renderLevelSelect(puzzle, levelRefs, openLevel);
          switchScreen(gameStage, levelSelectScreen, focusFirstUnlockedLevel);
        });
      });
    }

    if (backBtn) {
      backBtn.addEventListener("click", () => {
        confirmLeaveActivePuzzle(() => {
          stopTutorialIfActive();
          hideVictoryLoreNote();
          switchScreen(gameStage, menuScreen, () => {
            if (startBtn) startBtn.focus();
          });
        });
      });
    }

    if (confirmCancelBtn) {
      confirmCancelBtn.addEventListener("click", () => closeConfirmDialog(false));
    }
    if (confirmOkBtn) {
      confirmOkBtn.addEventListener("click", () => closeConfirmDialog(true));
    }
    if (confirmModal) {
      confirmModal.addEventListener("click", (event) => {
        if (event.target === confirmModal) {
          closeConfirmDialog(false);
        }
      });
    }

    if (controlsBtn) {
      controlsBtn.addEventListener("click", openControlsPanel);
    }
    if (controlsCloseBtn) {
      controlsCloseBtn.addEventListener("click", closeControlsPanel);
    }
    if (controlsDoneBtn) {
      controlsDoneBtn.addEventListener("click", closeControlsPanel);
    }
    if (controlsModal) {
      controlsModal.addEventListener("click", (event) => {
        if (event.target === controlsModal) {
          closeControlsPanel();
        }
      });
    }

    document.addEventListener("keydown", (event) => {
      // Highest priority: trap Tab focus inside the Confirmation dialog while open
      if (event.key === "Tab" && isConfirmOpen() && confirmModal) {
        const focusables = confirmModal.querySelectorAll(
          'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length > 0) {
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
        return;
      }

      if (event.key === "Tab" && isPauseOpen() && pauseOverlay) {
        const focusables = pauseOverlay.querySelectorAll(
          'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length > 0) {
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
        return;
      }

      // Keep Tab focus trapped inside the Controls dialog while open
      if (event.key === "Tab" && isControlsOpen() && controlsModal) {
        const focusables = controlsModal.querySelectorAll(
          'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length > 0) {
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
        return;
      }

      if (event.key !== "Escape") return;

      if (isConfirmOpen()) {
        closeConfirmDialog(false);
        return;
      }

      if (isControlsOpen()) {
        closeControlsPanel();
        return;
      }

      if (isPauseOpen()) {
        resumeGame();
        return;
      }

      if (settingsScreen && !settingsScreen.hidden) {
        if (settings) settings.clearFeedback();
        switchScreen(settingsScreen, menuScreen, () => {
          if (menuSettingsBtn) menuSettingsBtn.focus();
        });
      } else if (achievementsScreen && !achievementsScreen.hidden) {
        closeAchievements();
      } else if (archiveScreen && !archiveScreen.hidden) {
        closeArchive();
      } else if (gameStage && !gameStage.hidden) {
        if (tutorial && tutorial.isActive()) {
          hideVictoryLoreNote();
          tutorial.handleSkip();
        } else {
          confirmLeaveActivePuzzle(() => {
            hideVictoryLoreNote();
            if (puzzle && puzzle.getActiveMode() === "daily" && daily) {
              renderDailyScreen(daily, dailyRefs);
              switchScreen(gameStage, dailyScreen, () => {
                if (dailyPlayBtn) dailyPlayBtn.focus();
              });
            } else {
              renderLevelSelect(puzzle, levelRefs, openLevel);
              switchScreen(gameStage, levelSelectScreen, focusFirstUnlockedLevel);
            }
          });
        }
      } else if (dailyCalendarScreen && !dailyCalendarScreen.hidden) {
        closeDailyCalendar();
      } else if (dailyScreen && !dailyScreen.hidden) {
        if (daily) renderDailyScreen(daily, dailyRefs);
        switchScreen(dailyScreen, menuScreen, () => {
          if (menuDailyBtn) menuDailyBtn.focus();
        });
      } else if (levelSelectScreen && !levelSelectScreen.hidden) {
        switchScreen(levelSelectScreen, menuScreen, () => {
          if (startBtn) startBtn.focus();
        });
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
