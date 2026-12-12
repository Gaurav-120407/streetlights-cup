/*
 * Screen-Share Walkthrough Order (script.js):
 *  1. isValidScore(value)             — strictly accepts finite numbers >= 0 (including 0); rejects null/empty/NaN/strings
 *  2. isMatchComplete(match)          — true only when both score1 and score2 pass isValidScore
 *  3. createEmptyStats(name)          — builds zeroed team stats record
 *  4. initializeStandings(teams)      — creates a Map for every team listed in matches.json
 *  5. applyCompletedMatch(standings, match) — updates played, runs, W/L/T, and points (2/1/0)
 *  6. calculateStandings(data)        — loops matches, skips incomplete matches and unknown teams
 *  7. runDifference(team)             — returns runsScored - runsConceded
 *  8. sortStandings(standingsArray)   — idle (played === 0) last, then points DESC, RD DESC, name A-Z
 *  9. formatRunDifference(diff)       — formats RD as +12, 0, -8
 * 10. getTeamCode(name) & getTeamColor(name) — derives 2-letter chip code & accent color
 * 11. createTeamChip(teamName)        — builds glossy circular team chip element
 * 12. isValidNickname(value)          — validates trimmed nickname (1-20 chars)
 * 13. getSavedProfile / saveProfile / clearProfile — reads/writes scl_nickname & scl_favoriteTeam in localStorage
 * 14. renderGreeting(profile)         — renders Welcome back / Playing for + Change / Reset controls into #greeting
 * 15. renderSummary(data, standings, fav) — renders 4 glass KPI cards into #summary
 * 16. renderStandings(standings, fav) — renders leaderboard table into #standings (Rank 1 bar, YOUR TEAM pill, No data)
 * 17. renderMatches(matches, fav)     — renders ticket-style match cards into #matches (NO DATA stamp + fav match mark)
 * 18. openOnboardingModal / closeOnboardingModal — 2-step glossy <dialog> built dynamically from data.teams
 * 19. refreshDashboard()              — re-renders dashboard views from cached JSON + localStorage profile
 * 20. loadMatchData()                 — fetches matches.json, handles #error, renders UI, and launches onboarding on 1st visit
 */

const STORAGE_KEYS = {
  nickname: "scl_nickname",
  favoriteTeam: "scl_favoriteTeam"
};

const MAX_NICKNAME_LENGTH = 20;

const TEAM_COLORS = {
  "Kota Kings": "#e8c36a",
  "Jaipur Jaguars": "#f08c42",
  "Marine Mavericks": "#24c8b8",
  "Old Fort Strikers": "#e23d2a",
  "Lake City XI": "#7ba0c9"
};

const FALLBACK_COLORS = ["#e8c36a", "#24c8b8", "#e23d2a", "#f08c42", "#7ba0c9"];

let cachedTournamentData = null;

function isValidScore(value) {
  // Never use `if (value)` because a real 0 score is valid while 0 is falsy in JS.
  // Also reject numeric strings like "120", null, undefined, NaN, and Infinity.
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function isMatchComplete(match) {
  if (!match || typeof match !== "object") {
    return false;
  }
  return isValidScore(match.score1) && isValidScore(match.score2);
}

function createEmptyStats(name) {
  return {
    name,
    played: 0,
    won: 0,
    lost: 0,
    tied: 0,
    points: 0,
    runsScored: 0,
    runsConceded: 0
  };
}

function initializeStandings(teams) {
  const standings = new Map();
  if (!Array.isArray(teams)) {
    return standings;
  }

  for (const teamName of teams) {
    if (typeof teamName === "string" && teamName.trim() !== "") {
      standings.set(teamName, createEmptyStats(teamName));
    }
  }
  return standings;
}

function applyCompletedMatch(standings, match) {
  const team1Stats = standings.get(match.team1);
  const team2Stats = standings.get(match.team2);

  // Ignore matches referencing unknown teams or a team playing itself
  if (!team1Stats || !team2Stats || match.team1 === match.team2) {
    return;
  }

  team1Stats.played += 1;
  team2Stats.played += 1;

  team1Stats.runsScored += match.score1;
  team1Stats.runsConceded += match.score2;

  team2Stats.runsScored += match.score2;
  team2Stats.runsConceded += match.score1;

  if (match.score1 > match.score2) {
    team1Stats.won += 1;
    team1Stats.points += 2;
    team2Stats.lost += 1;
  } else if (match.score2 > match.score1) {
    team2Stats.won += 1;
    team2Stats.points += 2;
    team1Stats.lost += 1;
  } else {
    team1Stats.tied += 1;
    team2Stats.tied += 1;
    team1Stats.points += 1;
    team2Stats.points += 1;
  }
}

function calculateStandings(data) {
  const standings = initializeStandings(data.teams);
  const matches = Array.isArray(data.matches) ? data.matches : [];

  for (const match of matches) {
    // Incomplete matches (e.g. score2: null) are skipped completely: no partial runs or played count
    if (!isMatchComplete(match)) {
      continue;
    }
    if (!standings.has(match.team1) || !standings.has(match.team2)) {
      continue;
    }
    applyCompletedMatch(standings, match);
  }

  return Array.from(standings.values());
}

function runDifference(team) {
  return team.runsScored - team.runsConceded;
}

function sortStandings(standingsArray) {
  return [...standingsArray].sort((a, b) => {
    // Teams with 0 completed matches always rank after active teams, even if active teams have 0 points
    if (a.played === 0 && b.played > 0) return 1;
    if (b.played === 0 && a.played > 0) return -1;

    if (a.played === 0 && b.played === 0) {
      return a.name.localeCompare(b.name);
    }

    if (b.points !== a.points) {
      return b.points - a.points;
    }

    const rdDiff = runDifference(b) - runDifference(a);
    if (rdDiff !== 0) {
      return rdDiff;
    }

    return a.name.localeCompare(b.name);
  });
}

function formatRunDifference(diff) {
  if (diff > 0) return `+${diff}`;
  return String(diff);
}

function getTeamCode(teamName) {
  const words = String(teamName).trim().split(/\s+/);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return String(teamName).trim().slice(0, 2).toUpperCase();
}

function getTeamColor(teamName) {
  if (Object.hasOwn(TEAM_COLORS, teamName)) {
    return TEAM_COLORS[teamName];
  }
  let hash = 0;
  for (let i = 0; i < teamName.length; i += 1) {
    hash = (hash + teamName.charCodeAt(i)) % FALLBACK_COLORS.length;
  }
  return FALLBACK_COLORS[hash];
}

function createTeamChip(teamName) {
  const chip = document.createElement("span");
  chip.className = "team-chip";
  chip.setAttribute("aria-hidden", "true");
  chip.style.setProperty("--chip-color", getTeamColor(teamName));
  chip.textContent = getTeamCode(teamName);
  return chip;
}

function isValidNickname(value) {
  const trimmed = String(value || "").trim();
  return trimmed.length > 0 && trimmed.length <= MAX_NICKNAME_LENGTH;
}

function getSavedProfile() {
  try {
    const nickname = (localStorage.getItem(STORAGE_KEYS.nickname) || "").trim();
    const favoriteTeam = (localStorage.getItem(STORAGE_KEYS.favoriteTeam) || "").trim();
    return { nickname, favoriteTeam };
  } catch {
    return { nickname: "", favoriteTeam: "" };
  }
}

function saveProfile(nickname, favoriteTeam) {
  try {
    localStorage.setItem(STORAGE_KEYS.nickname, nickname.trim());
    localStorage.setItem(STORAGE_KEYS.favoriteTeam, favoriteTeam);
  } catch {
    // Ignore storage quota/disabled errors cleanly
  }
}

function clearProfile() {
  try {
    localStorage.removeItem(STORAGE_KEYS.nickname);
    localStorage.removeItem(STORAGE_KEYS.favoriteTeam);
  } catch {
    // Ignore storage errors cleanly
  }
}

function renderGreeting(profile) {
  const greetingEl = document.getElementById("greeting");
  if (!greetingEl) return;

  greetingEl.replaceChildren();

  if (profile.nickname && profile.favoriteTeam) {
    const copy = document.createElement("div");
    copy.className = "greeting-copy";

    const mainLine = document.createElement("span");
    mainLine.className = "greeting-main";
    mainLine.textContent = `Welcome back, ${profile.nickname}`;

    const subLine = document.createElement("span");
    subLine.className = "greeting-sub";
    subLine.textContent = `Playing for ${profile.favoriteTeam}`;

    copy.append(mainLine, subLine);

    const actions = document.createElement("div");
    actions.className = "greeting-actions";

    const changeBtn = document.createElement("button");
    changeBtn.type = "button";
    changeBtn.className = "btn-chip";
    changeBtn.textContent = "Change";
    changeBtn.addEventListener("click", () => {
      if (cachedTournamentData) {
        openOnboardingModal(cachedTournamentData.teams, getSavedProfile(), { allowCancel: true });
      }
    });

    const resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.className = "btn-chip btn-chip-reset";
    resetBtn.textContent = "Reset";
    resetBtn.addEventListener("click", () => {
      clearProfile();
      refreshDashboard();
      if (cachedTournamentData) {
        openOnboardingModal(cachedTournamentData.teams, getSavedProfile(), { allowCancel: false });
      }
    });

    actions.append(changeBtn, resetBtn);
    greetingEl.append(copy, actions);
    greetingEl.hidden = false;
  } else {
    greetingEl.hidden = true;
  }
}

function createSummaryCard(label, value, subtext, chipTeamName) {
  const card = document.createElement("div");
  card.className = "glass-card summary-card";

  const labelEl = document.createElement("span");
  labelEl.className = "summary-label";
  labelEl.textContent = label;
  card.appendChild(labelEl);

  const valueEl = document.createElement("div");
  valueEl.className = "summary-value";
  if (chipTeamName) {
    valueEl.classList.add("is-text-value");
    valueEl.appendChild(createTeamChip(chipTeamName));
  } else if (typeof value === "string" && Number.isNaN(Number(value))) {
    valueEl.classList.add("is-text-value");
  }
  const valueText = document.createElement("span");
  valueText.textContent = String(value);
  valueEl.appendChild(valueText);
  card.appendChild(valueEl);

  const subEl = document.createElement("span");
  subEl.className = "summary-sub";
  subEl.textContent = subtext;
  card.appendChild(subEl);

  return card;
}

function renderSummary(data, standingsArray, favoriteTeam) {
  const summaryEl = document.getElementById("summary");
  if (!summaryEl) return;

  const matches = Array.isArray(data.matches) ? data.matches : [];
  const completedCount = matches.filter(isMatchComplete).length;
  const pendingCount = matches.length - completedCount;
  const activeTeams = standingsArray.filter((team) => team.played > 0).length;
  const idleTeams = standingsArray.length - activeTeams;

  const grid = document.createElement("div");
  grid.className = "summary-grid";

  grid.appendChild(
    createSummaryCard("Teams", standingsArray.length, `${activeTeams} playing • ${idleTeams} idle`)
  );
  grid.appendChild(
    createSummaryCard("Completed", completedCount, "Counted in table")
  );
  grid.appendChild(
    createSummaryCard("Pending", pendingCount, "Incomplete / No data")
  );
  grid.appendChild(
    createSummaryCard(
      "Your favourite",
      favoriteTeam || "Not picked",
      favoriteTeam ? "Highlighted in table" : "Select a squad",
      favoriteTeam || ""
    )
  );

  summaryEl.replaceChildren(grid);
}

function renderStandings(standingsArray, favoriteTeam) {
  const standingsEl = document.getElementById("standings");
  if (!standingsEl) return;

  const head = document.createElement("div");
  head.className = "section-head";

  const heading = document.createElement("h2");
  heading.className = "section-title";
  heading.textContent = "Points Table";

  const meta = document.createElement("span");
  meta.className = "section-meta";
  meta.textContent = "Win 2 · Tie 1 · Loss 0 · Sorted by Pts, RD, A–Z";

  head.append(heading, meta);

  const wrapper = document.createElement("div");
  wrapper.className = "glass-card table-wrapper";
  wrapper.tabIndex = 0;
  wrapper.setAttribute("role", "region");
  wrapper.setAttribute("aria-labelledby", "standings-caption");

  const table = document.createElement("table");

  const caption = document.createElement("caption");
  caption.id = "standings-caption";
  caption.className = "visually-hidden";
  caption.textContent = "Streetlights Cup 2026 Points Table";
  table.appendChild(caption);

  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");
  const columns = ["Pos", "Team", "P", "W", "L", "T", "Pts", "RD"];

  for (const colTitle of columns) {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = colTitle;
    headerRow.appendChild(th);
  }
  thead.appendChild(headerRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");

  standingsArray.forEach((team, index) => {
    const row = document.createElement("tr");
    const isIdle = team.played === 0;
    const isLeader = index === 0 && !isIdle;
    const isFavorite = favoriteTeam !== "" && team.name === favoriteTeam;

    if (isLeader) row.classList.add("is-leader");
    if (isIdle) row.classList.add("is-idle");
    if (isFavorite) row.classList.add("is-favorite");

    const rankCell = document.createElement("td");
    const rankNum = document.createElement("span");
    rankNum.className = "rank-num";
    rankNum.textContent = String(index + 1);
    rankCell.appendChild(rankNum);
    row.appendChild(rankCell);

    const teamCell = document.createElement("th");
    teamCell.scope = "row";
    teamCell.className = "team-cell";

    const identity = document.createElement("span");
    identity.className = "team-identity";
    identity.appendChild(createTeamChip(team.name));

    const nameSpan = document.createElement("span");
    nameSpan.textContent = team.name;
    identity.appendChild(nameSpan);

    if (isFavorite) {
      const favPill = document.createElement("span");
      favPill.className = "badge badge-fav";
      favPill.textContent = "YOUR TEAM";
      identity.appendChild(favPill);
    }

    teamCell.appendChild(identity);
    row.appendChild(teamCell);

    if (isIdle) {
      // Idle teams (0 completed matches) show "No data" instead of zeros,
      // distinguishing them from a team that played and lost every match.
      const idleColumns = ["No data", "No data", "No data", "No data", "No data", "No data"];
      idleColumns.forEach((label, colIdx) => {
        const td = document.createElement("td");
        if (colIdx === 4) {
          const badge = document.createElement("span");
          badge.className = "badge badge-no-data";
          badge.textContent = label;
          td.appendChild(badge);
        } else {
          td.textContent = label;
        }
        row.appendChild(td);
      });
    } else {
      const rd = runDifference(team);
      const values = [
        String(team.played),
        String(team.won),
        String(team.lost),
        String(team.tied),
        String(team.points),
        formatRunDifference(rd)
      ];

      values.forEach((val, colIdx) => {
        const td = document.createElement("td");
        td.textContent = val;
        if (colIdx === 4) {
          td.className = "pts-cell";
        } else if (colIdx === 5) {
          if (rd > 0) td.className = "rd-pos";
          if (rd < 0) td.className = "rd-neg";
        }
        row.appendChild(td);
      });
    }

    tbody.appendChild(row);
  });

  table.appendChild(tbody);
  wrapper.appendChild(table);
  standingsEl.replaceChildren(head, wrapper);
}

function createTicketSide(teamName, score, isWinner, isFavoriteTeam) {
  const side = document.createElement("div");
  side.className = "ticket-side";
  if (isWinner) side.classList.add("is-winner");
  if (isFavoriteTeam) side.classList.add("is-fav-side");

  const teamWrap = document.createElement("span");
  teamWrap.className = "ticket-team";
  teamWrap.appendChild(createTeamChip(teamName));

  const nameEl = document.createElement("span");
  nameEl.textContent = teamName;
  teamWrap.appendChild(nameEl);

  if (isFavoriteTeam) {
    const dot = document.createElement("span");
    dot.className = "ticket-fav-dot";
    dot.setAttribute("aria-hidden", "true");
    teamWrap.appendChild(dot);
  }

  const scoreEl = document.createElement("span");
  scoreEl.className = "ticket-score";
  if (isValidScore(score)) {
    scoreEl.textContent = String(score);
  } else {
    scoreEl.classList.add("is-missing");
    scoreEl.textContent = "—";
  }

  side.append(teamWrap, scoreEl);
  return side;
}

function renderMatches(matches, favoriteTeam) {
  const matchesEl = document.getElementById("matches");
  if (!matchesEl) return;

  const head = document.createElement("div");
  head.className = "section-head";

  const heading = document.createElement("h2");
  heading.className = "section-title";
  heading.textContent = "Match Tickets";

  const meta = document.createElement("span");
  meta.className = "section-meta";
  meta.textContent = "Incomplete fixtures marked NO DATA and excluded from stats";

  head.append(heading, meta);

  const list = document.createElement("ul");
  list.className = "matches-list";

  const matchList = Array.isArray(matches) ? matches : [];

  for (const match of matchList) {
    const item = document.createElement("li");
    item.className = "glass-card match-ticket";

    const complete = isMatchComplete(match);
    const team1Won = complete && match.score1 > match.score2;
    const team2Won = complete && match.score2 > match.score1;
    const isFavMatch =
      favoriteTeam !== "" && (match.team1 === favoriteTeam || match.team2 === favoriteTeam);

    if (isFavMatch) {
      item.classList.add("is-favorite-match");
    }

    const top = document.createElement("div");
    top.className = "ticket-top";

    const metaGroup = document.createElement("span");
    metaGroup.className = "ticket-meta-group";

    const idLabel = document.createElement("span");
    idLabel.className = "ticket-id";
    idLabel.textContent = `Match #${String(match.id ?? "?").padStart(2, "0")}`;
    metaGroup.appendChild(idLabel);

    if (isFavMatch) {
      const favMark = document.createElement("span");
      favMark.className = "badge badge-fav ticket-fav-pill";
      favMark.textContent = "YOUR TEAM";
      metaGroup.appendChild(favMark);
    }

    const stamp = document.createElement("span");
    stamp.className = "ticket-stamp";
    if (!complete) {
      stamp.classList.add("is-no-data");
      stamp.textContent = "NO DATA";
    } else if (team1Won) {
      stamp.classList.add("is-complete");
      stamp.textContent = `${getTeamCode(match.team1)} won`;
    } else if (team2Won) {
      stamp.classList.add("is-complete");
      stamp.textContent = `${getTeamCode(match.team2)} won`;
    } else {
      stamp.classList.add("is-tie");
      stamp.textContent = "Tied • 1 pt each";
    }

    top.append(metaGroup, stamp);

    const matchup = document.createElement("div");
    matchup.className = "ticket-matchup";
    matchup.appendChild(
      createTicketSide(match.team1, match.score1, team1Won, favoriteTeam !== "" && match.team1 === favoriteTeam)
    );
    matchup.appendChild(
      createTicketSide(match.team2, match.score2, team2Won, favoriteTeam !== "" && match.team2 === favoriteTeam)
    );

    item.append(top, matchup);
    list.appendChild(item);
  }

  matchesEl.replaceChildren(head, list);
}

function closeOnboardingModal() {
  const dialog = document.getElementById("onboarding");
  if (dialog && dialog.open) {
    dialog.close();
  }
  document.body.classList.remove("modal-open");
}

function openOnboardingModal(teams, currentProfile, options = {}) {
  const dialog = document.getElementById("onboarding");
  if (!dialog) return;

  const allowCancel = Boolean(options.allowCancel);
  const teamList = Array.isArray(teams)
    ? teams.filter((t) => typeof t === "string" && t.trim() !== "")
    : [];

  let selectedTeam = teamList.includes(currentProfile.favoriteTeam)
    ? currentProfile.favoriteTeam
    : "";

  const form = document.createElement("form");
  form.className = "modal-form";
  form.noValidate = true;

  // Header
  const header = document.createElement("div");
  header.className = "modal-header";

  const headerText = document.createElement("div");
  const stepBadge = document.createElement("span");
  stepBadge.className = "modal-step-badge";
  stepBadge.setAttribute("aria-current", "step");
  stepBadge.textContent = "Step 1 of 2";

  const title = document.createElement("h2");
  title.id = "onboarding-title";
  title.className = "modal-title";
  title.tabIndex = -1;
  title.textContent = "Join the Night League";

  const subtitle = document.createElement("p");
  subtitle.className = "modal-subtitle";
  subtitle.textContent = "Pick your floodlight handle and back a street squad.";

  headerText.append(stepBadge, title, subtitle);
  header.appendChild(headerText);

  if (allowCancel) {
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "modal-close-btn";
    closeBtn.setAttribute("aria-label", "Cancel");
    closeBtn.textContent = "Cancel";
    closeBtn.addEventListener("click", closeOnboardingModal);
    header.appendChild(closeBtn);
  }

  // Step 1: Nickname
  const step1 = document.createElement("div");
  step1.className = "modal-step";

  const fieldGroup = document.createElement("div");
  fieldGroup.className = "field-group";

  const nicknameLabel = document.createElement("label");
  nicknameLabel.className = "field-label";
  nicknameLabel.setAttribute("for", "onboarding-nickname");
  nicknameLabel.textContent = "Your nickname";

  const nicknameInput = document.createElement("input");
  nicknameInput.type = "text";
  nicknameInput.id = "onboarding-nickname";
  nicknameInput.name = "nickname";
  nicknameInput.className = "text-input";
  nicknameInput.maxLength = MAX_NICKNAME_LENGTH;
  nicknameInput.required = true;
  nicknameInput.autocomplete = "nickname";
  nicknameInput.setAttribute("enterkeyhint", "next");
  nicknameInput.setAttribute("aria-describedby", "nickname-hint nickname-error");
  nicknameInput.placeholder = "e.g. Aarav";
  nicknameInput.value = currentProfile.nickname || "";

  const fieldMeta = document.createElement("div");
  fieldMeta.className = "field-meta";
  fieldMeta.id = "nickname-hint";

  const hintText = document.createElement("span");
  hintText.textContent = `1–${MAX_NICKNAME_LENGTH} characters`;

  const charCount = document.createElement("span");
  charCount.textContent = `${nicknameInput.value.trim().length} / ${MAX_NICKNAME_LENGTH}`;
  fieldMeta.append(hintText, charCount);

  const nicknameError = document.createElement("p");
  nicknameError.id = "nickname-error";
  nicknameError.className = "field-error";
  nicknameError.hidden = true;

  fieldGroup.append(nicknameLabel, nicknameInput, fieldMeta, nicknameError);

  const step1Actions = document.createElement("div");
  step1Actions.className = "modal-actions";

  const continueBtn = document.createElement("button");
  continueBtn.type = "button";
  continueBtn.className = "btn btn-primary";
  continueBtn.textContent = "Continue";
  continueBtn.disabled = !isValidNickname(nicknameInput.value);

  step1Actions.appendChild(continueBtn);
  step1.append(fieldGroup, step1Actions);

  // Step 2: Favourite team built dynamically from data.teams
  const step2 = document.createElement("div");
  step2.className = "modal-step";
  step2.hidden = true;

  const fieldset = document.createElement("fieldset");
  fieldset.className = "team-fieldset";

  const legend = document.createElement("legend");
  legend.className = "team-legend";
  legend.textContent = "Choose your favourite team";
  fieldset.appendChild(legend);

  const teamOptionsContainer = document.createElement("div");
  teamOptionsContainer.className = "team-options";

  const optionLabels = [];

  for (const teamName of teamList) {
    const optionLabel = document.createElement("label");
    optionLabel.className = "team-option";

    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "favoriteTeam";
    radio.value = teamName;
    radio.className = "visually-hidden";
    radio.required = true;

    if (selectedTeam === teamName) {
      radio.checked = true;
      optionLabel.classList.add("is-selected");
    }

    const left = document.createElement("span");
    left.className = "team-option-left";
    left.appendChild(createTeamChip(teamName));

    const nameText = document.createElement("span");
    nameText.textContent = teamName;
    left.appendChild(nameText);

    const checkMark = document.createElement("span");
    checkMark.className = "team-option-check";
    checkMark.setAttribute("aria-hidden", "true");
    checkMark.textContent = "Selected";

    radio.addEventListener("change", () => {
      selectedTeam = radio.value;
      for (const lbl of optionLabels) {
        lbl.classList.toggle("is-selected", lbl === optionLabel);
      }
      submitBtn.disabled = selectedTeam === "";
    });

    optionLabel.append(radio, left, checkMark);
    optionLabels.push(optionLabel);
    teamOptionsContainer.appendChild(optionLabel);
  }

  fieldset.appendChild(teamOptionsContainer);

  const step2Actions = document.createElement("div");
  step2Actions.className = "modal-actions";

  const backBtn = document.createElement("button");
  backBtn.type = "button";
  backBtn.className = "btn btn-secondary";
  backBtn.textContent = "Back";

  const submitBtn = document.createElement("button");
  submitBtn.type = "submit";
  submitBtn.className = "btn btn-primary";
  submitBtn.textContent = "Let's go";
  submitBtn.disabled = selectedTeam === "";

  step2Actions.append(backBtn, submitBtn);
  step2.append(fieldset, step2Actions);

  form.append(header, step1, step2);
  dialog.replaceChildren(form);

  function showStep(stepNumber) {
    const isStep1 = stepNumber === 1;
    step1.hidden = !isStep1;
    step2.hidden = isStep1;
    stepBadge.textContent = isStep1 ? "Step 1 of 2" : "Step 2 of 2";
    title.textContent = isStep1 ? "Join the Night League" : "Pick Your Squad";
    subtitle.textContent = isStep1
      ? "Enter a short nickname for the scoreboard."
      : `Welcome, ${nicknameInput.value.trim()} — choose who you are backing.`;

    if (isStep1) {
      nicknameInput.focus();
    } else {
      const checkedRadio = teamOptionsContainer.querySelector("input:checked");
      const firstRadio = teamOptionsContainer.querySelector("input");
      (checkedRadio || firstRadio || title).focus();
    }
  }

  function advanceToStep2() {
    const valid = isValidNickname(nicknameInput.value);
    if (!valid) {
      nicknameInput.setAttribute("aria-invalid", "true");
      nicknameError.textContent = `Please enter a nickname (1–${MAX_NICKNAME_LENGTH} characters).`;
      nicknameError.hidden = false;
      continueBtn.disabled = true;
      nicknameInput.focus();
      return;
    }
    nicknameInput.removeAttribute("aria-invalid");
    nicknameError.hidden = true;
    showStep(2);
  }

  nicknameInput.addEventListener("input", () => {
    const trimmed = nicknameInput.value.trim();
    const valid = isValidNickname(nicknameInput.value);
    charCount.textContent = `${trimmed.length} / ${MAX_NICKNAME_LENGTH}`;
    continueBtn.disabled = !valid;
    if (valid) {
      nicknameInput.removeAttribute("aria-invalid");
      nicknameError.hidden = true;
    }
  });

  nicknameInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      advanceToStep2();
    }
  });

  continueBtn.addEventListener("click", advanceToStep2);
  backBtn.addEventListener("click", () => showStep(1));

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!isValidNickname(nicknameInput.value)) {
      showStep(1);
      return;
    }
    if (!selectedTeam) {
      return;
    }
    saveProfile(nicknameInput.value, selectedTeam);
    closeOnboardingModal();
    refreshDashboard();
  });

  dialog.oncancel = (event) => {
    if (!allowCancel) {
      event.preventDefault();
    }
  };

  dialog.onclose = () => {
    document.body.classList.remove("modal-open");
  };

  document.body.classList.add("modal-open");
  if (typeof dialog.showModal === "function") {
    if (!dialog.open) {
      dialog.showModal();
    }
  } else {
    dialog.setAttribute("open", "");
  }
  nicknameInput.focus();
}

function refreshDashboard() {
  if (!cachedTournamentData) return;

  const profile = getSavedProfile();
  const favoriteTeam = profile.nickname && profile.favoriteTeam ? profile.favoriteTeam : "";

  const standingsArray = calculateStandings(cachedTournamentData);
  const sorted = sortStandings(standingsArray);

  renderGreeting(profile);
  renderSummary(cachedTournamentData, sorted, favoriteTeam);
  renderStandings(sorted, favoriteTeam);
  renderMatches(cachedTournamentData.matches, favoriteTeam);
}

async function loadMatchData() {
  const errorEl = document.getElementById("error");
  if (errorEl) {
    errorEl.hidden = true;
    errorEl.textContent = "";
  }

  try {
    const response = await fetch("matches.json");
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} while loading matches.json`);
    }

    const data = await response.json();
    if (!data || !Array.isArray(data.teams) || !Array.isArray(data.matches)) {
      throw new Error("Invalid matches.json format: expected teams and matches arrays.");
    }

    cachedTournamentData = data;
    refreshDashboard();

    const profile = getSavedProfile();
    if (!profile.nickname || !profile.favoriteTeam) {
      openOnboardingModal(data.teams, profile, { allowCancel: false });
    }
  } catch (err) {
    if (errorEl) {
      errorEl.textContent = `Could not load tournament data: ${err.message}`;
      errorEl.hidden = false;
    }
  }
}

document.addEventListener("DOMContentLoaded", loadMatchData);
