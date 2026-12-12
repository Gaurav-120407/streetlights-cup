# Streetlights Cup 2026

Streetlights Cup 2026 is a fictional night-street cricket points table and match dashboard built with plain HTML, CSS, and JavaScript.
It loads teams and fixtures from `matches.json`, strictly distinguishes real `0` scores from missing (`null`) scores, and computes standings dynamically.
A 2-step onboarding modal saves your nickname and favourite squad in `localStorage` to highlight your team on the leaderboard and match tickets.

**Live preview:** https://gaurav-120407.github.io/streetlights-cup/

## Features

- Dynamic standings calculation (`Win: 2`, `Tie: 1`, `Loss: 0`, `Run Difference = scored - conceded`)
- Sorting order: active teams first (`Points DESC`, `RD DESC`, `Name A–Z`), idle teams last (`Name A–Z`)
- Strict score validation: `0` is valid; `null` or invalid scores mark the fixture `NO DATA` and exclude it from all stats
- Idle team distinction: teams with `0` completed matches display `No data` instead of zeros
- Ticket-style match cards with `—` for missing scores while still displaying the other side's valid score
- 2-step onboarding modal (`scl_nickname`, `scl_favoriteTeam` in `localStorage`) with `Change` and `Reset` controls
- Mobile-first dark glass UI with horizontal-scroll table wrapper

## Tech

- HTML5
- CSS3 (custom properties, glassmorphism, no frameworks)
- Vanilla JavaScript (`fetch`, DOM APIs, `localStorage`)
- JSON (`matches.json`)
- Browser `localStorage`

## How to Run

1. Clone the repository:
   ```bash
   git clone https://github.com/Gaurav-120407/streetlights-cup.git
   cd streetlights-cup
   ```
2. Start a local static server using **VS Code Live Server** (`Go Live`) or:
   ```bash
   npx serve .
   ```
3. **Do not open `index.html` directly via `file://`** — `fetch("matches.json")` will fail because browsers block local file fetches under `file://` CORS restrictions.

## How Data Works

- All tournament metadata, teams, and fixtures live in [`matches.json`](matches.json).
- Edit `teams` or `matches` in `matches.json` and refresh the page — the standings, match tickets, summary cards, and onboarding team picker update automatically with zero code changes.

## Incomplete Matches & Idle Teams

- **Incomplete matches (`null` or missing score):** Marked with a `NO DATA` stamp on the match ticket (`—` shown for the missing score while keeping any valid score visible) and excluded from played count, points, and run totals.
- **Zero (`0`) scores:** Treated as a valid completed innings score and counted normally.
- **Idle teams (`0` completed matches):** Always sort after teams that have played at least one completed match, and display `No data` in place of numbers so they are distinct from a team that played and lost all matches.

## AI Tools Used

- **AI tools used:** Antigravity (for scaffolding, UI, and this GitHub/Pages setup)
- **Something I verified myself:** I checked the incomplete match: with `score2` `null` it is `NO DATA` and excluded from standings; a score of `0` is counted as a real result.

## Folder Structure

```text
streetlights-cup/
├── .gitignore
├── index.html
├── style.css
├── script.js
├── matches.json
└── README.md
```
