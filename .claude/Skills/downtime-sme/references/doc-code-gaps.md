# Where downtime docs and code disagree (12 Nov 2026; history list re-checked 8 Dec 2026)

The code is the behaviour; a doc line that disagrees is stale until the owner says otherwise.
Raise a row in a page proposal when the page touches it. "Not checked on screen" = read in code only.

| # | Doc says | Code does | Where | Weight |
|---|---|---|---|---|
| G1 | Default window "last 7 days" (DECISIONS 2026-10-09 "3.3 Downtime Analysis filters") | Default 30 days (`DEFAULT_PRESET = WINDOW_PRESETS[2]`), commit `d303d1e9` (25 Oct), not recorded in DECISIONS | `src/features/downtime-analysis/model/downtime-filters.ts` | Low: record in DECISIONS |
| G2 | Summary durations "as h:mm (C1)" (DECISIONS 3.3) | One format "42 min / 3 h 25 min / 2 d 11 h", never bare h:mm (UX audit C-3). Redesign C1-17 may move to "1.5 h"; not decided | `src/features/ux-kit/format/duration.ts` | Low: superseded |
| G3 | One repair column: MTTR only when every row has evidence, else "Mean downtime to restore" (DECISIONS 3.3; guide §7.3 wording) | Both columns side by side: "Mean active repair time (MTTR)" and "Mean time to restore production"; server label stays `mean downtime to restore` | `kpi-display.ts` `REPAIR_COLUMNS`; `domain/kpi/kpi.types.ts` `MDTR_LABEL`; DECISIONS 2026-10-18 | Medium: guide §7.3 stale; two names for restoration |
| G4 | One micro-stop threshold, 60 s (`docs/PLA_DOWNTIME_CURRENT_MODEL.md` §3) | Threshold per unit and asset class, process-trip reasons never micro-stops (SME D6); 60 s is only the D04 default | `v2/reliability/micro-stop-policy-v2.*`; `domain/kpi/reliability.ts` | Medium: never print "60 s" as the plant rule |
| G5 | "Stop" = an event of kind downtime (GLOSSARY); panel titled "Current stops" | `currentStopsQuery` sends `isOpen` and `physicalStates: ['open']` with no physical-type filter, so any open event (e.g. an open slowdown or advisory) can appear with "Close stop". Not checked on screen | `src/features/event-hub/model/event-filters.ts` (`currentStopsQuery`) | Medium: ask before relabelling |
| G6 | RCA screens say "investigation" (GLOSSARY per-module rule) | PLA loss events column header "RCA" | `src/features/pla-analytics/tabs/loss-events.tsx` | Low: wording fix |
| G7 | No glossary term for a stop without a reason | "Not coded" (Pareto bar, loss events, exports), "Uncoded" (coding chip), "—" (Event Hub Reason cell and current-stop card via `codeNameResolver`) | `reason-drill.ts` `barLabel`; `event-labels.ts`; `event-hub/model/code-names.ts` | Medium: ask the owner for one term per meaning |
| G8 | Schedule class `unknown` = "Not classified" (`SCHEDULE_CLASS_LABELS`, filter, trend legend) | Tile "Stops not classed planned/unplanned" for the same class's time | `kpi-display.ts` `SUMMARY_TILES` | Low: two labels for one class |
| G9 | Total downtime ⓘ "Union of stop time in the calendar window, including time outside the schedule"; guide §7.2 silent | `downtime_total` sums every stop second **including micro-stops**; breakdowns keep only availability stops unless Micro-stops is ticked, so Pareto Σ ≠ Total downtime by default | `domain/kpi/downtime-measures.ts`; `v2/reports/report-sql.ts` `breakdownGroups` | Medium: say it where both show |
| G10 | Timeline uses production events "until the 1.10 state segments exist" (DECISIONS 3.3) | 1.10 decided no segments table (timeline computed from samples); the downtime "State timeline" draws stop events, not unit states | `downtime-analysis/components/state-timeline.tsx`; DECISIONS 2026-10-15 "State engine" | Low: caption risk |
| G11 | Never fill gaps (SME D2; design system §13.2 "absence is not health") | Trend chart draws a missing class value as 0 (`?? 0`) | `downtime-analysis/components/charts/trend-chart.tsx` (also plan.md §13 item 7) | Medium: ask in phase 16 |
| G12 | Failure = `FailureWO` or unplanned stop with a failure code (DECISIONS 2026-10-09 "2.7 Downtime and reliability") | Confirmed failures only: severity critical / degraded, or failure mode with no severity; incipient excluded (S7, 14 Oct) | `database/migrations/1793921000000-FailureDetail.ts` | Low: older row superseded; guide §7.3 matches code |
| G13 | Every server reason has screen text (`kpi-display.ts` `REASONS`) | `coded_downtime_ratio` null reason `no_downtime` has no entry, so it reads "no downtime" humanized | `domain/kpi/downtime-measures.ts` `codedKpi` | Low |
| G14 | EXPERT_REVIEW DT-07 "Pareto basis waits for D14" (🔄) | D14 answered and built (lost tonnes ranked first, S2); the duration Pareto stays on the calendar window; the row is still open | `plans/EXPERT_REVIEW.md` Area 2 | Low: open item, not a defect |

Docs to treat as history only:
- `docs/DOWNTIME_AND_LOSS_ACCOUNTING_GAP_ANALYSIS.md` is the 7 Oct v1 baseline, superseded by `docs/foundation/02_CURRENT_STATE.md` (fault status in §12). Its facts (minutes, `ProductionLoss` type, browser KPIs) describe the old app.
- `docs/MQTT_FEEDS_PAYLOADS.md` and `docs/MQTT_OT_CONTRACT.md` describe the old topic feeds; the gateway contract is `docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md`.
- The stale root-level `*.md` files under `server/pro-act-backend/` were deleted in Phase 8 (8.3a); only its `README.md` remains.
