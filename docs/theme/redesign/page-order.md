# Page order — PLA, Downtime and RCA reorganisation (approved 2026-11-11)

Owner, 2026-11-11: scope "yes", order "order as above", design system "use the attached design system in .claude skills", sizes "use smaller one - keep the current" (see `plan.md` D2).

Authority: `traverse-design-system` skill R1.2 and the owner's standing page rules (2026-11-11). One page per phase; each phase is proposed (HTML sample, what goes / what stays map, before and after screenshots, owner decisions) and built only after the owner's go.

Sidebar source: `src/features/auth/navigation-items.ts` (section order `NAV_SECTIONS`) and `src/features/analysis-navigation/analysis-pages.ts`. Sub-pages come from `docs/theme/redesign/route-inventory.md`. A sub-page is listed under the sidebar entry it opens from. Routes that render one shared component (a form used for "new" and "edit") count as one page.

## Sidebar, in order

| Section | Sidebar entry | Route | Sub-pages | Shown to |
|---|---|---|---|---|
| Overview | Dashboard | `/dashboard` | — | operations |
| | Reports | `/reports` | — | analysis |
| | Pending approvals | `/approvals` | `/approvals/:kind/:id` | approval roles |
| Daily operations | Event Hub | `/events` | `/events/:eventId`, `/events/new` + `/events/:eventId/edit`, `/events/rca-triggers` | operations |
| | Plans | `/planning` | `/planning/plans/:planId`, plan form (`/planning/plans/new`, `…/versions/new`, `…/versions/:version/edit`) | analysis |
| | My work | `/my-queue` | — | operations |
| | Month close | `/month-close` | — | analysis |
| | Measurement uncertainty | `/measurement-uncertainty` | — | analysis |
| **PLA** | PLA overview | `/pla-analytics` | — | operations |
| | Accounting statement | `/pla-analytics/statement` | — | operations |
| | Loss breakdown | `/pla-analytics/losses` | `?breakdown=` views | operations |
| | Trends | `/pla-analytics/trends` | — | operations |
| | OEE | `/pla-analytics/oee` | — | operations |
| | Reconciliation & data quality | `/pla-analytics/reconciliation` | — | operations |
| | Loss valuation | `/pla-analytics/valuation` | — | money (not operators) |
| | Capacity gap | `/pla-analytics/capacity-gap` | — | operations |
| | Period accounting | `/period-accounting` → `/plans/:planId` | `/plans/:planId/periods/:periodId/*`, `…/adjustments/new`, `…/dispositions/new` | analysis |
| **Downtime** | Downtime overview | `/downtime` | — | operations |
| | Stops & timeline | `/downtime/stops` | — | operations |
| | Causes & Pareto | `/downtime/causes` | — | operations |
| | Trends & comparisons | `/downtime/trends` | — | operations |
| | Reliability (MTBF/MTTR) | `/downtime/reliability` | — | operations |
| **RCA** (Asset reliability) | RCA Analysis | `/rca` | `/rca/:caseId/*` (6 tabs), `/rca/new` | operations |
| | Bad actors | `/reliability/bad-actors` | — | analysis |
| | Recurring causes | `/reliability/causes` | — | analysis |
| | Cause portfolio | `/reliability/portfolio` | — | analysis |
| | Knowledge base | `/rca-knowledge-base` | `/rca-knowledge-base/:entryId` | analysis |
| | Work-order operations | `/master-data/work-orders` | — | work-order roles |
| | Tasks | `/tasks` | `/tasks/new` + `/tasks/:taskId` | operations |
| Configuration | Setup guide, Organizations & plants, Plant & equipment, Codes & failures, Production rules, Calendars & crews, Profiles & rates, RCA library, Valuation | | | setup roles |
| Integration | Connectivity, Source status rules, Source priority, Enhanced historian | | | SuperAdmin |
| Administration | User management, Approval delegations, Admin panel, Audit log | | | admin roles |

## Proposed working order (checklist)

- [x] 0. Shell: sidebar and header (every page shares them). Built 11 Nov 2026, awaiting owner review
- [x] 1. PLA overview (with the PLA filter band all 8 PLA views share). Built 11 Nov 2026, awaiting owner review
- [x] 2. Accounting statement. Built 12 Nov 2026 (D8, D10, D11)
- [x] 3. Loss breakdown. Built 12 Nov 2026 (D8, D10, D11)
- [x] 4. PLA trends. Built 12 Nov 2026 (D12)
- [x] 5. OEE. Built 12 Nov 2026 (D12)
- [x] 6. Reconciliation & data quality. Built 12 Nov 2026 (D12)
- [x] 7. Loss valuation. Built 12 Nov 2026 (D12)
- [x] 8. Capacity gap. Built 12 Nov 2026 (D12)
- [x] 9. Period accounting: plan dashboard `/plans/:planId`. Built 12 Nov 2026 (D12); UI review done 13 Nov 2026 (D15, D17)
- [x] 10. Period page `/plans/:planId/periods/:periodId`. Built 13 Nov 2026 (D12); UI review done 13 Nov 2026 (D15)
- [x] 11. Propose an actuals adjustment. Built 13 Nov 2026 (D12); UI review done 13 Nov 2026 (D15)
- [x] 12. Record a product disposition. Built 13 Nov 2026 (D12); UI review done 13 Nov 2026 (D15)
- [x] 13. Downtime overview (with the downtime filter band all 5 views share). Built 13 Nov 2026 (D12); UI review done 13 Nov 2026 (D15)
- [x] 14. Stops & timeline. Built 13 Nov 2026 (D12); UI review done 13 Nov 2026 (D15)
- [x] 15. Causes & Pareto. Built 13 Nov 2026 (D12); UI review done 13 Nov 2026 (D15)
- [x] 16. Trends & comparisons. Built 13 Nov 2026 (D12); UI review done 13 Nov 2026 (D15)
- [x] 17. Reliability (MTBF/MTTR). Built 13 Nov 2026 (D12); UI review done 13 Nov 2026 (D15)
- [x] 18. RCA analysis list. Built 13 Nov 2026 (D20); UI review done 13 Nov 2026 (D15)
- [x] 19. Investigation workspace `/rca/:caseId` (6 tabs). Built 13 Nov 2026 (D20; shell, then phases B–G in parallel worktrees); UI review done 13 Nov 2026 (D15)
- [x] 20. New investigation. Built 13 Nov 2026 (D20); UI review done 13 Nov 2026 (D15)
- [x] 21. Bad actors. Built 13 Nov 2026 (D20); UI review done 13 Nov 2026 (D15)
- [x] 22. Recurring causes. Built 13 Nov 2026 (D20); UI review done 13 Nov 2026 (D15)
- [x] 23. Cause portfolio. Built 13 Nov 2026 (D20); UI review done 13 Nov 2026 (D15)
- [x] 24. Knowledge base. Built 13 Nov 2026 (D20); UI review done 13 Nov 2026 (D15)
- [x] 25. Knowledge entry. Built 13 Nov 2026 (D20); UI review done 13 Nov 2026 (D15)
- [x] 26. Work-order operations. Built 13 Nov 2026 (D20); UI review done 13 Nov 2026 (D15)
- [x] 27. Tasks. Built 13 Nov 2026 (D20); UI review done 13 Nov 2026 (D15)
- [x] 28. Task form (new / edit). Built 13 Nov 2026 (D20); UI review done 13 Nov 2026 (D15)
- [x] 29. Event Hub list. Built 14 Nov 2026 (D21); UI review done 14 Nov 2026 (D15), fix round 2 merged 14 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 30. Event page `/events/:eventId`. Built 14 Nov 2026 (D21); UI review done 14 Nov 2026 (D15), fix round 2 merged 14 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 31. Event form (new / edit). Built 14 Nov 2026 (D21); UI review done 14 Nov 2026 (D15), fix round 2 merged 14 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 32. RCA trigger policy `/events/rca-triggers`. Built 14 Nov 2026 (D21); UI review done 14 Nov 2026 (D15), fix round 2 merged 14 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 33. Plans list. Built 14 Nov 2026 (D21); UI review done 14 Nov 2026 (D15), fix round 1 merged 14 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 34. Plan page `/planning/plans/:planId`. Built 14 Nov 2026 (D21); UI review done 14 Nov 2026 (D15), fix round 1 merged 14 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 35. Plan form (new / new version / edit version). Built 14 Nov 2026 (D21); UI review done 14 Nov 2026 (D15), fix round 1 merged 14 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 36. My work. Built 14 Nov 2026 (D21); UI review done 14 Nov 2026 (D15), fix round 1 merged 14 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 37. Month close. Built 14 Nov 2026 (D21); UI review done 14 Nov 2026 (D15), fix round 2 merged 14 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 38. Measurement uncertainty. Built 14 Nov 2026 (D21); UI review done 14 Nov 2026 (D15), fix round 2 merged 14 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 39. Dashboard. Built 14 Nov 2026 (D22); UI review done 14 Nov 2026 (D15), fix round 2 merged 14 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 40. Reports. Built 14 Nov 2026 (D22); UI review done 14 Nov 2026 (D15), fix round 2 merged 14 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 41. Pending approvals. Built 14 Nov 2026 (D22); UI review done 14 Nov 2026 (D15), fix round 2 merged 14 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 42. Approval detail. Built 14 Nov 2026 (D22); UI review done 14 Nov 2026 (D15), fix round 2 merged 14 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided

Configuration, Integration and Administration: ordered 14 Nov 2026 (plan.md D23), propose all three, then stop.

### Configuration (sidebar "Configuration")

- [x] 43. Setup guide: `/equipment-setup`, `/master-data/setup`, `/master-data` — built 14 Nov 2026 (D24); UI review done 15 Nov (D15); fix rounds 4–7 merged 15 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 44. Organizations & plants: `/setup/plants`, `/setup/plants/new`, `/setup/plants/:plantId/edit`, `/setup/plants/organizations/new`, `/setup/plants/organizations/:organizationId/edit` — built 14 Nov 2026 (D24); UI review done 15 Nov (D15); fix rounds 4–7 merged 15 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 45. Units list (Plant & equipment): `/master-data/units` — built 14 Nov 2026 (D24); UI review done 15 Nov (D15); fix rounds 4–7 merged 15 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 46. Unit page and form: `/master-data/units/:unitId`, `/master-data/units/new` — built 14 Nov 2026 (D24); UI review done 15 Nov (D15); fix rounds 4–7 merged 15 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 47. Assets and standby equipment: `/master-data/assets`, `/master-data/assets/:assetId`, `/master-data/assets/new`, `/master-data/standby-equipment`, `/master-data/standby-equipment/import` — built 14 Nov 2026 (D24); UI review done 15 Nov (D15); fix rounds 4–7 merged 15 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 48. Plant structure: `/master-data/hierarchy`, `/master-data/plant-flow` — built 14 Nov 2026 (D24); UI review done 15 Nov (D15); fix rounds 4–7 merged 15 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 49. Products: `/master-data/products`, `/master-data/products/:productId`, `/master-data/products/new` — built 14 Nov 2026 (D24); UI review done 15 Nov (D15); fix rounds 4–7 merged 15 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 50. Codes & failures: `/master-data/codes-rules`, `/master-data/codes-rules/:library/:codeId`, `/master-data/codes-rules/rules/:ruleId`, `/master-data/codes-rules/rules/new`, `/master-data/failure-dictionary`, `/master-data/failure-dictionary/import` — built 14 Nov 2026 (D24); UI review done 15 Nov (D15); fix rounds 4–7 merged 15 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 51. Production rules: `/master-data/stop-policy`, `/master-data/unit-impact-rules`, `/master-data/unit-state` — built 14 Nov 2026 (D24); UI review done 15 Nov (D15); fix rounds 4–7 merged 15 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 52. Calendars & crews: `/setup/calendars`, `/planning/calendars/new`, `/planning/calendars/:versionId`, `/planning/calendars/:versionId/edit` — built 14 Nov 2026 (D24); UI review done 15 Nov (D15); fix rounds 4–7 merged 15 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 53. Profiles & rates: `/setup/profiles`, `/planning/profiles/new`, `/planning/profiles/:profileId`, `/planning/profiles/:profileId/edit`, `/planning/profiles/import` — built 14 Nov 2026 (D24); UI review done 15 Nov (D15); fix rounds 4–7 merged 15 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 54. RCA library: `/master-data/rca/templates` (+ `/:templateId`, `/new`), `/master-data/rca/causes`, `/master-data/rca/checklists` (+ `/:checklistId`, `/new`) — built 14 Nov 2026 (D24); UI review done 15 Nov (D15); fix rounds 4–7 merged 15 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 55. Valuation: `/finance`, `/finance/policies/new`, `/finance/policies/:policyId`, `/finance/fx/:fxId` — built 14 Nov 2026 (D24); UI review done 15 Nov (D15); fix rounds 4–7 merged 15 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided

### Integration (sidebar "Integration")

- [x] 56. Connectivity: `/connectivity`, `/connectivity/connections/new`, `/connectivity/connections/:connectionId` (+ `/edit`, `/signals/new`), `/connectivity/mappings/new`, `/connectivity/mappings/:mappingId`, `/connectivity/quarantine/:exceptionId` — built 14 Nov 2026 (D24); UI review done 15 Nov (D15); fix rounds 4–7 merged 15 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 57. Source status rules: `/connectivity/source-status` — built 14 Nov 2026 (D24); UI review done 15 Nov (D15); fix rounds 4–7 merged 15 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 58. Source priority: `/connectivity/source-authority` — built 14 Nov 2026 (D24); UI review done 15 Nov (D15); fix rounds 4–7 merged 15 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 59. Enhanced historian: `/enhanced-historian` — built 14 Nov 2026 (D24); UI review done 15 Nov (D15); fix rounds 4–7 merged 15 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided

### Administration (sidebar "Administration")

- [x] 60. User management: `/users`, `/users/new`, `/users/:userId` — built 14 Nov 2026 (D24); UI review done 15 Nov (D15); fix rounds 4–7 merged 15 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 61. Approval delegations: `/delegations` — built 14 Nov 2026 (D24); UI review done 15 Nov (D15); fix rounds 4–7 merged 15 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 62. Admin panel and settings: `/admin`, `/settings`, `/admin/attributes/new`, `/admin/attributes/:attributeId`, `/admin/organizations/*`, `/admin/plants/*` — built 14 Nov 2026 (D24); UI review done 15 Nov (D15); fix rounds 4–7 merged 15 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided
- [x] 63. Audit log: `/audit`, `/audit/:entryId` — built 14 Nov 2026 (D24); UI review done 15 Nov (D15); fix rounds 4–7 merged 15 Nov; review closed 15 Nov (D33): every row seen on screen, proven by tests or decided

