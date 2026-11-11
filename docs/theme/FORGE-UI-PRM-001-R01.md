# Traverse Forge — Redesign to the Traverse Design System (page by page)

| Field | Value |
|---|---|
| Document ID | FORGE-UI-PRM-001 |
| Revision | R01 (2026-11-10) |
| Owner | Tofel |
| Application | Traverse Forge — production loss accounting (PLA), downtime and RCA for continuous process units |
| Scope | The Traverse Forge **frontend only**. No backend, API, engine, database (`traverse_forge`), authentication or deployment change |
| Governing documents | Traverse UI Design and Development Guide R01 → `traverse-design-system` skill **R2.0** (TRV-DS-000) → programme brief TRV-UI-BRF-001 R04 → this prompt. No Forge decision record or spec exists yet; this prompt produces them inline at C1 |
| Delivery model | Foundation once, then **one functional section at a time, one page at a time within it** (page → its sub-pages/tabs/drawers/modals → its components), with a **STOP at the end of each section** |
| Output | A themed Traverse Forge frontend (Day and Night), the shared shell and primitives, per-page evidence, a function-preservation record, and the acceptance record, all under `docs/theme/redesign/` |

---

## 1. Role and objective

You are the frontend engineer delivering a controlled, presentation-only redesign of a production application. **Behaviour is frozen; only presentation changes.** Every change must be regression-safe, reviewable, and verified by execution rather than by assertion.

Deliver, in this order:

1. a read-only audit, route and page inventory, and a plan (Phase 0, C1);
2. the Traverse token foundation with Day and Night, the shared shell and the shared primitives (Phase 1, C4);
3. the redesign of every page, **section by section and page by page**, onto the shell and shared components;
4. a global token sweep, a status-semantics pass, the data-state implementation, a behaviour regression, and acceptance against G01–G12 (Finalisation).

**Out of scope** (raise C3 rather than cross these lines):

- any change to loss, deferral, downtime or availability calculations, KPI definitions, thresholds, reconciliation logic or RCA engine behaviour;
- any backend, API, schema or `traverse_forge` database change;
- any authentication, session, route-guard, redirect or permission-model change in substance (visual restyle of the login surface only, per §5 and the adoption login pattern);
- image build, deployment to the production VM, release planning and site flags.

## 2. Documents — confirm before any change

Confirm each path in the Traverse Forge repository. **If any required item is missing, stop and report.** Do not reconstruct a document from its name, a summary, or memory.

| Document | Expected path | Required |
|---|---|---|
| Traverse UI Design and Development Guide R01 (PDF) | `docs/design/Traverse_UI_Design_and_Development_Guide_R01.pdf` | Yes |
| `traverse-design-system` skill **R2.0** (`SKILL.md` and every file under `guidelines/`, `adapters/`, `components/`, `tokens/`, `verification/`) | `.claude/skills/traverse-design-system/` | Yes |
| Programme brief TRV-UI-BRF-001 R04 | `docs/theme/TRV-UI-BRF-001.md` | Yes |
| This prompt | `docs/theme/FORGE-UI-PRM-001-R01.md` | Yes |
| Reference redesign prompt (for its gate and report patterns) | `docs/theme/CPA-UI-PRM-004-R02.md` | Recommended |
| Login reference prompt | `docs/theme/IAMS-UI-PRM-002-R02.md` | Recommended |

**Reading (do not skip, do not work from memory):**

- Skill R2.0: `SKILL.md` in full, then `guidelines/status-semantics.md`, `guidelines/charts.md`, `guidelines/data-states-accessibility.md`, `guidelines/layout-typography.md`, `guidelines/content.md`, `guidelines/colour.md`, `guidelines/adoption.md`, `components/components.md`, the adapter folder for Forge's stack (chosen in Phase 0), and everything under `verification/`.
- Guide R01: the pages covering **loss accounting, downtime and RCA**, plus the shell, status and chart pages. Locate them; do not assume page numbers. The skill wins on values. The guide's written page requirements win over its concept images, which set hierarchy and density only. Never sample a colour, size or spacing from an image.

**Precedence:** Guide R01 → skill R2.0 → brief R04 → this prompt. A conflict between two of them is a C3; do not resolve it silently.

## 3. Non-negotiable rules

1. **Behaviour is frozen.** Authentication, API calls, session handling, redirects, routes, form field names, input types, validation, data fetching and permissions stay exactly as they are. Do not edit API clients, auth context, data hooks, middleware, framework configuration, environment files or anything backend. If a visual fix appears to require one of these, stop and raise C3.
2. **Meaning is preserved.** No calculation, threshold, eligibility rule, KPI definition or definition text changes. Every label choice is recorded in `docs/theme/redesign/label-register.md` with the concept, the labels in use today, and the one chosen. Help/definition text is seeded verbatim from the source; it is not reworded.
3. **Tokens only** (skill §1 rules 1–2, §3). Colour comes only from `var(--traverse-*)` or the approved adapter aliases, through the shared components. No hex, `rgb()`, `hsl()`, `oklch()`, Tailwind palette classes, framework colour props, `dark:` utilities or image-sampled colours. Never edit the copied `tokens.css` or the bridge; if no token fits, raise C3 — never invent a token.
4. **No new dependency** (UI library, icon set or chart library) without approval at a checkpoint.
5. **Absence is not health** (skill §1 rule 10). A missing loss, deferral, availability or downtime value must never render as 0, "no loss", OK, Normal or green. Where a missing value currently reads as healthy and the correction is display-only, fix it. Where the correction needs a data or backend change, log it in `docs/theme/redesign/data-issues.md` as a ticket and leave the behaviour unchanged.
6. **No fabricated data or claims.** Gaps stay gaps; no placeholder, sample or illustrative values are rendered on real pages; no uptime, scale or compliance claim appears without a documented basis (remove any such claim, e.g. a bare "IEC 62443-compliant" sentence).
7. **Status follows meaning, never colour alone** (skill §1 rules 4–9). Every state carries a label, code or glyph in addition to its tone. Containers, cards, KPI values, icons and titles stay neutral; state lives in the badge. Success (green) is only for a recorded verified or completed outcome. Violet is reserved for labelled AI content.
8. **Forge-specific semantics** (guide acceptance corrections, to be confirmed at C1):
   - **RCA:** a supporting or "Supported" finding uses the **informational** treatment until a cause is **verified**; only a recorded verified cause earns the success treatment. A hypothesis or suspected cause is informational.
   - **Downtime:** a time-window control must do what its label says — a control that only **selects** a window is never labelled as a **zoom**, and a control that actually zooms is labelled accordingly.
   - **Loss accounting:** cards, tables, chart geometry and exports on a page use one dataset, one unit basis, one scope and one calculation version (G08). Units, coverage, time zone and source are never removed.
9. **One time zone per page** — the site/plant zone, labelled. Do not introduce browser-zone formatting in new code.
10. **Credentials** come only from environment variables at run time (names confirmed at C1; e.g. `FORGE_BASE_URL`, `FORGE_USER`, `FORGE_PASSWORD`, and role variants). Never write a credential, token or cookie to a file, log, screenshot name, manifest or report.
11. **Read-only evidence.** Every automated capture, crawl and task walk blocks non-GET requests except proven read-only endpoints, and runs paced below the gateway rate limit. Write paths are verified only through tests that mock the API; a manual write against a shared environment needs explicit approval each time.
12. **Change control.**
    - Work on one branch, `feat/forge-redesign`, created in Phase 0 after a verified remote backup.
    - **One commit per page**, prefixed `redesign(forge/<section>/<page>): …`, each with one change-tracker entry if the project keeps one.
    - Push the branch at the end of every section (`git push origin feat/forge-redesign`, never `--force`). Record the pushed hash in the section report.
    - Never use `--force`, `--no-verify`, `git reset --hard` on pushed commits, or any history rewrite; never move or delete the backup branch or tag.
13. **No commit of the redesign work, push beyond the branch, image build or deploy** beyond what rule 12 specifies, unless the user asks for it in that turn.
14. **Record every decision** verbatim and dated in the plan. A later decision may reverse an earlier one; keep both and mark which stands.

## 4. Delivery model — do it one page at a time

The foundation (tokens, themes, shell, shared primitives) is global and is built **once** in Phase 1. Everything after that is delivered **section by section, page by page**. Do not batch pages, and do not move to the next page until the current page's gates are green and its function is verified.

**Sectioning** is an output of Phase 0, confirmed at C1, grouped by functional area. Recommended default grouping for Traverse Forge (adjust to the real route tree):

| Section | Covers | Suggested order |
|---|---|---|
| S1 Loss accounting | Loss event capture, loss/deferral accounting, KPI and reconciliation pages | First (validates the shared components on the primary workflow) |
| S2 Downtime | Downtime capture, timelines, availability views | Second |
| S3 RCA | RCA workflow, cause tree, evidence, findings | Third |
| S4 Dashboards & reports | Cross-cutting overview, KPI dashboards, exports | Fourth |
| S5 Setup & administration | Configuration, users, roles, reference data | Fifth |
| S6 Authentication | Login and any password/session surface (visual restyle only) | Last |

### 4.1 The per-page cycle (the repeating unit)

For each page in the current section, in this order:

1. **Scope the page.** Identify the page, its sub-pages, tabs, drawers, dialogs and toasts, and the components it consumes. Record its **function inventory** — every action, data source and permission — in `docs/theme/redesign/function-map.md`. A function with no home in the redesign, or data the API does not provide, is a C3.
2. **Capture the baseline.** Production-build screenshots of the page and its sub-surfaces at 1440 × 1024 (and 1280 × 800 / 1024 × 768 where structure changes), stored under `docs/theme/redesign/evidence/<section>/<page>/before/`.
3. **Redesign, presentation only.** Move the page onto the shared shell and shared components: tokens only; status through the badge; charts through the chart builder with gaps preserved and the correct Normal/Unknown treatment; data states per §6 of this prompt; help definitions behind the ⓘ/? pattern; content rules applied. Keep layout, structure and typography as the guide geometry allows without changing behaviour; log any geometry deviation in `docs/theme/redesign/geometry-deviations.md`.
4. **Switch safely.** If the redesign changes a route's structure, build the new page beside the old one and switch the route (or its redirect) for **this page** only once the replacement passes. At no commit may a current function be unreachable.
5. **Run the page gates** (§5.1). Paste the output into the page report.
6. **Verify function** row by row against the page's function inventory: same data, same permission, same submitted payloads (field names, types, shape), same validation. No new figure is computed in the frontend to fill a gap.
7. **Capture the result.** Day and Night screenshots of the page and its sub-surfaces at the reference widths, under `.../after/`.
8. **Record and commit.** Write the page report (§8.1), add label-register and data-issue entries, and commit as one page commit (rule 12).

### 4.2 Section STOP

When every page in a section is complete, run the section gates (§5.2), push the branch, and **STOP**. Present the section review and wait for approval before the next section. "Complete all sections" does not pre-approve a section; each STOP is a real halt.

## 5. Gates

### 5.1 Page gates (every page; paste the output)

```bash
# from the Forge frontend directory
npx tsc --noEmit                         # baseline set in Phase 0: no NEW errors
npm run lint                             # baseline: no new findings
npm run build                            # must succeed
npm run lint:theme                       # Forge AST theme gate (established in Phase 1), touched files
node <ds>/verification/contrast.mjs <app>/styles/traverse-tokens.css   # 145 pass, 5 documented exceptions; exit 0
node scripts/redesign/check-a11y.mjs --page <page>   # axe on this page, Day and Night: 0 critical, 0 serious
```

Plus a browser **computed-style check** on the page in both themes: confirm the active theme before asserting; let transitions and chart animations settle; confirm colours resolve to Traverse tokens and the focus indicator is present and unclipped.

### 5.2 Section gates (end of each section, before STOP)

```bash
npx tsc --noEmit                         # no new errors across the section
npm run lint
npm run build
node <ds>/verification/check-tokens.mjs traverse-gates.config.json   # gates 1–6 pass; 7 tracked
node <ds>/verification/contrast.mjs <app>/styles/traverse-tokens.css
npm run lint:theme                       # all files touched in the section
node scripts/redesign/check-redirects.mjs --section <section>         # every switched route, parameters included
node scripts/redesign/check-geometry.mjs --section <section>          # measured shell/row/input dimensions unchanged
node scripts/redesign/check-a11y.mjs --section <section>              # 0 critical, 0 serious across the section
```

The `lint:theme` AST gate is established in Phase 1 (model it on CPA-UI-PRM-004 §5.1): colour literals, `var()` literal fallbacks, inline literal colours, `--traverse-*` defined outside the token file, theme-attribute access outside the theme module, and (from the alias-removal step) old alias names. Scope it to new/touched files first; extend it to the whole live set at Finalisation.

### 5.3 Evidence rules (all gates)

Production build served from one origin with the real API behind it and real scrollbars. Screenshots from production builds only — no dev overlays. Store everything under `docs/theme/redesign/evidence/<section>/<page>/{before,after}/`. Look at every screenshot you take. Report counts: what passed, what failed with its output, and what was not verified and why.

## 6. Data states (apply on every page)

Implement each state from `guidelines/data-states-accessibility.md` so that an error never reads as empty and a gap never reads as healthy: Loading (labelled skeleton, context retained), Empty (no matching records, with a filter reset), Partial (missing sources/intervals named, coverage labelled), Stale (last value + timestamp + Stale label), Bad quality (quality shown beside the value), Unavailable/error (successful panels stay visible, source-specific retry), Permission restricted (explain the restriction; no silent redirect). For loss and downtime values specifically, a data gap is never drawn as zero loss or full availability.

## 7. Phases

### Phase 0 — Backup, audit, inventory, plan. **STOP (C1)**

**Step 0 — Verified remote backup (before any change).** If the repository has a remote: record the starting state (`git remote -v` with the URL only, current branch, `git log -1 --oneline`, `git status`); commit anything uncommitted as `chore(backup): snapshot before FORGE-UI-PRM-001`, **excluding** secrets (`.env*` except `.env.example`, keys, anything holding passwords/tokens/cookies — list paths only) and large generated evidence (`node_modules/`, build output, screenshot folders, files over 50 MB — add to `.gitignore`, archive outside the repo); push the current branch; create and push an annotated tag and branch `backup/forge-pre-redesign-<yyyymmdd>`; verify with `git ls-remote origin` that branch, backup branch and tag all resolve to local `HEAD`; create and push `feat/forge-redesign`. If any step fails (no remote, auth failure, protected branch, rejecting hook, unexplained file), **stop and report** — do not proceed without a verified backup.

**Then (read-only; no application source changes):**

1. **Stack inventory with versions:** framework and bundler, styling system, theme mechanism, component library, chart library, icon sets, fonts. Choose the adapter per skill §5 and record it.
2. **Route and page inventory:** enumerate every route, page, sub-page, tab, drawer, dialog and toast. Group them into the functional sections (§4), with the recommended order, for confirmation.
3. **Colour and status audit:** count every raw colour per file (palette classes, hex, `rgb()`, `hsl()`, `oklch()`, inline styles, `dark:` utilities), every focus style, and every status/badge usage.
4. **Shell baseline:** on a production build at 1440 × 1024, measure sidebar width, header height, table row and input heights, radii and root font size. Capture baseline screenshots of every route.
5. **Baselines:** run the existing build, typecheck and lint; record pre-existing error counts.
6. **Draft the decision record inline** (`docs/theme/redesign/plan.md`): reading record (guide pages read, skill files read), the audit-against-tree results, the substitution table (old value → token), the narrow allow-list with reasons, the **section grouping and order**, the **Forge status mapping** (loss event, deferral, downtime episode, RCA finding → Traverse status tone, with any mapping deviation flagged — meanings are not changed), the confirmed credential variable names, the risks found by measurement, and numbered decisions each with a recommendation. Typical C1 questions: geometry the token/geometry files would change; the default theme and stored-value migration (`dark`→`night`, `light`→`day`); whether a temporary alias file is used; any control with no Traverse contract; any status with no direct token; and colours that collide with reserved meanings (violet is AI only).
7. **STOP at C1.** Edit no page before the decisions come back.

### Phase 1 — Foundation. **STOP (C4)**

1. Copy `tokens.css` and the stack bridge byte-identical. Put Forge's fonts, radii and scrollbar width in its own base file (colour files change colour only). Add the temporary alias file (old names → `var(--traverse-*)`, no literals) if C1 approved one.
2. Theme provider per skill §1 rule 3 and §5 (for a non-Next.js stack, the blocking `<head>` script `adapters/theme/theme-init.js` sets `data-theme` before first paint; keep the existing storage key and migrate stored values once). Header theme toggle per `components.md`.
3. Prove first paint with a throttled hard reload in each theme: zero wrong-theme frames, plus a negative control with the theme script removed.
4. Build the **shared shell** (sidebar with suite module order, header, selected-navigation treatment, skip link, single `main`) and the **shared primitives** (buttons, inputs, selects, tables with the neutral header band from one shared class, badges including the neutral badge, dialogs, toasts, tooltips, tabs) with one focus indicator set globally by the tokens. Icons take their label's colour.
5. Establish the `lint:theme` AST gate (§5.2) and wire it and the contrast check into the lint/`prebuild` step. Re-measure the shell: it must be unchanged unless C1 said otherwise.
6. **STOP at C4.** Present Day and Night screenshots of about ten key routes rendered inside the new shell, the first-paint screencast, the storage-migration test, and the measured shell dimensions.

### Phases S1…Sn — Section redesign, page by page. **STOP at each section end**

For each section in the confirmed order, run the per-page cycle (§4.1) for every page in it, then the section gates (§5.2), push, and **STOP** with the section review (§8.2). Build charts on the shared chart builder (`guidelines/charts.md`): measured values solid, setpoints labelled-dashed, estimates a distinct labelled pattern; time-proportional axis; no smoothing of counts; no unlabelled stacking; the window shown equals the data drawn; Normal as `chart.normal.fill` with its edge, Unknown as the hatch, and no Normal segments synthesised to fill a gap. Apply the Forge-specific semantics of §3 rule 8 wherever RCA findings, downtime windows or loss figures appear.

### Phase F — Sweep, semantics, regression, acceptance. **STOP (final)**

1. **Token sweep.** Convert every remaining raw colour, preferring a codemod with a dry run that reports ambiguous cases instead of guessing. Strip page-level focus rings. Delete the alias file, after which old names fail the build. Extend `lint:theme` to the whole live set.
2. **Status-semantics pass.** Check every badge against `guidelines/status-semantics.md`, one word per status; apply the Forge mapping from C1; usage changes only, never token changes.
3. **Data-states pass.** Confirm every page implements §6 so an error never reads as empty and absence never reads as health; add reasons for disabled controls and truncated values; apply the duration format; replace any emoji used as an icon.
4. **Behaviour regression.** Prove nothing functional moved: compare the sign-in request before and after (endpoint, field names, payload shape; no secrets); check route guards and redirects, role-gated UI, and that every form submits the same payloads. Verify every row of the function map.
5. **Acceptance G01–G12** (`guidelines/data-states-accessibility.md` / acceptance) on every page and overlay, at 1440 × 1024, 1366 × 768 and 1920 × 1080, Day and Night, with long tags, large numbers, missing sources and many records; axe-core 0 critical / 0 serious; keyboard check on every overlay, table and chart.
6. **Documentation.** `docs/theme/redesign/README.md` (how theming, context, help and status are wired, what each gate checks, how to add a page); `docs/theme/redesign/acceptance-record.md` (G01–G12, each with method and result, plus what was not verified and why); the final label register and geometry-deviations list.
7. **Do not build an image or deploy.** Report readiness.

## 8. Reports

### 8.1 Per-page report

```
Page — <section>/<page>
Sub-surfaces: <tabs/drawers/dialogs/toasts>
Components touched: <list>
Functions verified (function map): <n of N>
Gates: tsc ✓/✗ (baseline n) | lint ✓/✗ | build ✓/✗ | lint:theme ✓/✗ | contrast ✓/✗ | a11y ✓/✗ (crit/serious) | computed-style ✓/✗
Evidence: before/after paths, Day and Night, widths
Label register: <entries added>
Data issues raised: <tickets or "none">
Deferred / C3: <items or "none">
Commit: <hash> redesign(forge/<section>/<page>): <message>
```

### 8.2 Section report (at each STOP)

```
Section — <id> <name>
Pages delivered: <list, n of N>
Routes/redirects switched on: <rows>
Section gates: tsc | lint | build | check-tokens | contrast | lint:theme | redirects | geometry | a11y  — each ✓/✗ with output
Function verification: <n of N rows across the section>
Evidence: Day and Night screenshots of every page, measured shell dimensions
Decisions needed (C3): <items or "none">
Pushed: origin/feat/forge-redesign at <hash> (verified with git ls-remote)
Next section: <id name>
```

Do not report work as done without the gate output. If a gate fails and cannot be fixed within the page, the page is not complete: report the failure and stop.

## 9. Checkpoints (stop and wait)

| ID | When | Present |
|---|---|---|
| C1 | End of Phase 0 | Backup verification; stack and route/page inventory; section grouping and order; colour/status audit; measured shell baseline; draft decision record with numbered decisions and the Forge status mapping; baselines |
| C4 | End of Phase 1 | Shell and primitives in Day and Night; first paint without flash; storage migration; measured shell dimensions unchanged |
| Section STOP | End of each section | The §8.2 section review |
| Final | End of Phase F | Acceptance record (G01–G12); behaviour-regression result; function and redirect verification; final totals; documentation |
| C2 | Before any diagnostic/NE 107 colour changes | Before/after swatches of each palette in use |
| C3 | Any time | A conflict between governing documents; a function with no home; data the API does not provide; a label or text change that would alter meaning; anything outside §2 scope. Describe the options; do not decide |

## 10. Feeding back

When this work produces a decision or finds a defect that would recur in other Traverse modules, propose it to the user as an addition to the programme brief or the skill, with the date and the evidence. Do not edit the skill or the brief silently.
