# CPA reshape handoff — Traverse Forge

**Date:** 9 Dec 2026  
**Branch:** `ui/cpa-reshape` (uncommitted Phase 1 work)  
**Product name:** Traverse Forge (not ProAct)  
**Rule:** visual/copy only — no data, calculation, API, or business-logic changes.

Hand this file to the next agent together with the **reference files** listed below.

---

## Reference files (must read)

| File | Role |
|------|------|
| `d:\HMI_Project_Usama\AMS-open-backfill\docs\theme\cpa-style-reference.md` | CPA design rules (source of truth) |
| `d:\HMI_Project_Usama\AMS-open-backfill\docs\theme\forge-ui-review.md` | Page-by-page work list (~40 reviewed pages; reshape **all** routes) |
| `plans/DECISIONS.md` → section **2026-12-09 — UI reshape to the CPA design rules** | Owner rulings |
| `CLAUDE.md` | Repo commands, size limits, architecture, HDPE logins |
| `.claude/skills/traverse-design-system/SKILL.md` | Forge visual skill (badge rule overridden by 9 Dec decision: normal states = neutral) |

Related in-repo: `docs/theme/FORGE-UI-PRM-001-R01.md`, `plans/ENGINEERING_STANDARDS.md`.

---

## Phase plan (intended)

One commit per phase on `ui/cpa-reshape`. After each phase: tests → CPA review → browser screenshots → show user → then next phase.

| Phase | Scope | Status |
|-------|--------|--------|
| **1** | Cross-app shared UX kit (foot strip, help glyph, numbers, links, Section, filters-in-header pattern, incomplete-totals pattern) | **Code + unit tests largely done; not committed; screenshots blocked** |
| **2** | Top-priority pages from forge-ui-review (start with Admin 1440/1000/768/390 light+dark; sample operator/engineer/Reza/viewer at 1440 light) | Pending |
| **3+** | Remaining reviewed pages, then all other routes (~110) for consistency | Pending |
| **Feature items** (can land in page phases or dedicated commits) | WO file upload + template; Downtime causes Pareto; bar Pareto instead of loss treemap; Statement column toggle; Downtime overview → ~5 cards (**owner picks which cards first**); Admin tabs | Pending / partial (Admin already tabbed) |
| **Data findings** | Report only — do not UI-patch | Open (owner to rule) |

---

## Phase 1 — done (in working tree)

Shared kit and call-site cleanup (~286 files, +1474 / −1620 vs HEAD). Highlights:

1. **`PageFootStrip` removed** — file deleted; pages no longer render “Next: … →” / date footers. Tests assert absence.
2. **HelpGlyph** — plain 14 px `?` ring (`help-glyph.tsx`); help after title via `HelpAfterTitle`; CardHelp dialog kept (D10).
3. **Section** — bare / corner head; framed cards keep help beside title (`section.tsx`).
4. **Numbers** — `dropTrailingZeros`; `QUANTITY_DIGITS = 1`; `USD_DIGITS = 0` (whole USD). Inputs/exports/stored values unchanged.
5. **`LINK_CLASS`** — underline on hover only; in-app links migrated toward it.
6. **PlantTimezoneReadout** removed from Phase 1 surfaces that had it.
7. **Bad actors band** — shows rolling `Window {windowText}` beside month (intentional; not a bug).
8. **Test assertions** updated for new formats / no foot strip (plan dashboard, PLA QA, admin wait for lazy settings chunk, etc.).
9. **Owner decision** recorded in `plans/DECISIONS.md` (2026-12-09).

### Phase 1 verification already run

- Vitest (critical Phase 1 set, `--maxWorkers=1`): **10 files / 128 passed**
- `npm run lint`: 0 errors (warnings only)
- `npm run typecheck`: passed  
- Full parallel vitest can OOM / worker-timeout on this machine — prefer serial or batched runs.

### Phase 1 not done

- [ ] Opus CPA review of Phase 1 (hit usage limit; local checklist only)
- [ ] Browser screenshots (admin + key pages, light/dark, breakpoints) for user before Phase 2
- [ ] Phase 1 git commit on `ui/cpa-reshape`

---

## Blockers / environment notes

### Two Postgres instances (important)

| Container | Host port | Role |
|-----------|-----------|------|
| **`proact-postgres`** | **5432** | Real HDPE-TRAIN data (~78 users). Project rule: use this only. |
| `proact-postgres-1` (Compose bundled) | **5433** | Empty after recreate (`users = 0`). Docker API/frontend currently talk to this. |

- Host backend `.env` → `localhost:5432`.
- `docker compose` API → service `postgres` → host **5433** (empty).
- Browser on `:8070` = Docker frontend (rebuilt with Phase 1 code) → Docker API → **empty DB** → login fails.
- Attempt to point Docker at `host.docker.internal:5432` failed (password mismatch vs Compose `POSTGRES_PASSWORD`).
- Marun train seed (`npm run db:seed-marun-train`) / bootstrap against 5433 was started then abandoned per owner (“let it be”).
- **Do not** wipe or recreate `proact-postgres` (5432). Before any seed, ask the owner.

### Local Vite

- `:8070` is Docker nginx, not host Vite.
- Host `npm run dev -- --port 8071` hung / did not serve; screenshots should use a working FE pointed at a DB with users (prefer 5432 stack).

### HDPE logins (when DB has users)

- SuperAdmin: `admin@hdpe-train.mpc` / `Hdpe-zv5ks2liNDDJ!7`
- Personas (same password): `leila|omid|sara|reza|neda|farid|mina|arman|darya|kamran|maryam|bahram|shirin@hdpe-train.mpc`
- Reza = Manager. Verify pages under each role when checking UI.

---

## Phase 1 residual / known gaps (non-blocking for later phases unless noted)

- **Incomplete totals once per page:** Dashboard still repeats “Totals are incomplete” per card — page-level cleanup in later phases.
- **Neutral badges for normal states:** owner ruling exists; not fully audited across all badges in Phase 1.
- **Filters in header:** pattern started; every page must match CPA anatomy (header → band/controls → KPIs → panels).
- **Whole-card KPI links:** where Phase 1 touched tiles; finish on remaining pages in page phases.
- Help `?` placement: verify live UI after FE serves Phase 1 build (Docker image was rebuilt; login blocked).

---

## Data findings (report only — owner to rule)

1. **OEE** window totals null when window spans multiple OEE `policy_id`s (HDPE units changed version **7 Dec**); Trends still shows per-day values.
2. **Bad actors** = RCA policy rolling window, not only the selected month (band now labels the window).
3. ~80 of 163 HDPE units from e2e inflate “Totals are incomplete”.

---

## Feature items (from owner decision — not Phase 1)

- Work orders: file upload + template  
- Downtime causes: Pareto  
- Loss breakdown: bar Pareto instead of treemap  
- Statement: column toggle  
- Downtime overview: cut to ~5 cards — **confirm keep-list with owner first**  
- Admin: tabs (Plant settings / Custom attributes / Branding) — already in product  

Money: **USD only** (no IRR / FX). Week start default Saturday; weekend Thu+Fri as plant settings.

---

## Next agent — suggested order

1. Restore a login path **without** wiping 5432 (prefer pointing Compose API at `proact-postgres:5432` with matching password, or run host Vite + host API on 5432). Ask owner before any seed.
2. Browser-check Phase 1 (Admin + Dashboard + Downtime + PLA trends); capture screenshots; show user.
3. Commit Phase 1 only after user has seen screenshots.
4. Start Phase 2 (top pages from `forge-ui-review.md`); subagents: prefer Opus 5.5 when available (builder → reviewer → browser).
5. Keep files ≤ 400–500 lines; no new dependencies without asking; do not edit `.env*` or applied migrations.

### Useful commands

```bash
# frontend (repo root)
npm run lint
npm run typecheck
npx vitest run --maxWorkers=1 <files>

# backend
cd server/pro-act-backend
# HDPE plant seed (asks for MARUN_TRAIN_PASSWORD; only with owner OK):
# MARUN_TRAIN_PASSWORD='…' npm run db:seed-marun-train
```

### Commit style when ready

One commit per phase, message focused on why (e.g. Phase 1 shared CPA kit: remove foot strip, plain help ring, number/link rules).

---

## Working tree note

Phase 1 changes are **unstaged** on `ui/cpa-reshape`. Ignore unrelated `.claude/worktrees` noise in `git status`. Do not commit until screenshots are approved by the owner.
