# Shell baseline — Traverse Forge (Phase 0, production build, light theme, 1440 × 1024)

Source: `capture.json` in this folder, merged from three runs of `scripts/redesign/capture-routes.mjs` (2026-11-10 09:23, 2026-11-10 10:46, 2026-11-10 10:48 UTC) against http://localhost:8070 (Docker production build, API on the same origin). Signed in as the plant administrator; every non-GET request except sign-in and token refresh was blocked (POST /api/v2/rules/validate ×3). Figures below are over the 113 usable captures; counts in brackets.

## Shell constants

| Element | Measured | Traverse R1.2 |
| --- | --- | --- |
| Root font size | 16px (113) | 14 px (geometry file only) |
| Sidebar, default | 64 px (113) | 64 px rail |
| Sidebar, expanded | 208 px | 220 px |
| Header height | 56 px (113) | 64 px |
| Page title | 24px / 600 (113) | 24 px |
| Title offset inside main (left) | 112 px (66), 24 px (46), 584 px (1) | 24 px outer padding |
| Panel radius | 8px (68) | 12 px |
| Panel padding | 16px (63), 40px 16px (2), 0px (2) | 20 px |
| Input height | 40 px (38), 36 px (33) | 40 px minimum |
| Input radius | 6px (71) | 6 px |
| Table header height | 36 px (40), 24.5 px (3), 28 px (1) | — |
| Table header background | rgba(0, 0, 0, 0) (44) | surface.raised band |
| Table row height | 32.5 px (11), 34.5 px (7), 48.5 px (5), 32 px (5) | 44 px default, 40 px compact |
| Page background | rgb(255, 255, 255) (113) | surface.page |
| Font | ui-sans-serif (113) … | Inter or equivalent |

## Capture status

Routes in the inventory: 125. Captured: 120. **Usable after review: 113.** Every capture was looked at on contact sheets of six.

| Route | Status |
| --- | --- |
| `/admin/attributes/:attributeId` | no record exists: custom_attribute_definitions is empty for every tenant |
| `/dev/error-test` | 404 in a production build (dev route, excluded) |
| `/dev/ux-kit` | 404 in a production build (dev route, excluded) |
| `/downtime` | "Unable to load your session" (first run: loading skeleton) |
| `/finance/policies/:policyId` | "Not found" for the newest accounting_policies row; cause not checked (Docker stopped before it could be) |
| `/master-data/codes-rules/rules/:ruleId` | no record exists: rules is empty for every tenant |
| `/master-data/rca/checklists/:checklistId` | no record exists: verification_status_codes is empty for every tenant |
| `/master-data/rca/templates/:templateId` | no record exists: rca_templates is empty for every tenant |
| `/planning/plans/:planId` | "Unable to load your session" (first run: blank page) |
| `/planning/profiles/import` | "Unable to load your session" |
| `/production-plans` | loading skeleton (redirects to /planning) |
| `/tasks/:taskId` | no record exists: tasks is empty for every tenant |

The routes still to recapture are in `remaining-paths.txt`. The five "no record exists" detail pages have nothing to show until a record is created; creating one is a write, so the read-only evidence run leaves them out.

Pre-existing defects seen: `/admin/organizations/*` redirects to `/setup/plants/organizations`, which renders the 404 page. `/planning/calendars/:versionId/edit` on a published version redirects to the read-only version page (expected: published versions cannot change).

## Per-route measurements (usable captures)

| Route | Final path | Sidebar | Header | Title offset | Th | Row | Input | Button | Panel radius |
| --- | --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | --- |
| `/admin` |  | 64 | 56 | 24/24 | — | — | — | 32 | 8px |
| `/admin/attributes/new` |  | 64 | 56 | 112/52 | — | — | 36 | 36 | 8px |
| `/admin/organizations/*` | `/setup/plants/organizations` | 64 | 56 | 584/230 | — | — | — | — | — |
| `/admin/plants/*` | `/setup/plants` | 64 | 56 | 24/24 | 36 | 52.5 | — | 14 | 8px |
| `/approvals` |  | 64 | 56 | 24/24 | 36 | 48.5 | — | 16 | 8px |
| `/approvals/:kind/:id` |  | 64 | 56 | 112/52 | 28 | 34 | 40 | 36 | — |
| `/audit` |  | 64 | 56 | 24/24 | 36 | 34.5 | 36 | 40 | 8px |
| `/audit/:entryId` |  | 64 | 56 | 112/52 | — | — | — | — | — |
| `/codes-admin/*` | `/master-data/codes-rules` | 64 | 56 | 112/52 | — | — | 36 | 40 | 8px |
| `/connectivity` |  | 64 | 56 | 24/24 | 36 | 34.5 | — | 32 | 8px |
| `/connectivity/connections/:connectionId` |  | 64 | 56 | 24/52 | — | — | — | 36 | 8px |
| `/connectivity/connections/:connectionId/edit` |  | 64 | 56 | 112/52 | — | — | 40 | 26 | — |
| `/connectivity/connections/:connectionId/signals/new` |  | 64 | 56 | 112/52 | — | — | 40 | 28 | — |
| `/connectivity/connections/new` |  | 64 | 56 | 112/52 | — | — | — | 84 | — |
| `/connectivity/mappings/:mappingId` |  | 64 | 56 | 112/52 | — | — | 40 | 16 | — |
| `/connectivity/mappings/new` |  | 64 | 56 | 112/52 | — | — | 40 | 16 | — |
| `/connectivity/quarantine/:exceptionId` |  | 64 | 56 | 112/52 | — | — | — | 24 | — |
| `/connectivity/source-authority` |  | 64 | 56 | 24/56 | — | — | — | 14 | 8px |
| `/connectivity/source-status` |  | 64 | 56 | 24/56 | — | — | — | 14 | 8px |
| `/dashboard` |  | 64 | 56 | 24/24 | 36 | 32.5 | — | 14 | 8px |
| `/delegations` | `/users` | 64 | 56 | 24/24 | — | — | — | 32 | 8px |
| `/downtime/causes` |  | 64 | 56 | 24/24 | — | — | 36 | 36 | 8px |
| `/downtime/reliability` |  | 64 | 56 | 24/24 | 36 | 32 | 36 | 36 | 8px |
| `/downtime/stops` |  | 64 | 56 | 24/24 | 36 | 60.5 | 36 | 36 | 8px |
| `/downtime/trends` |  | 64 | 56 | 24/24 | 36 | 32.5 | 36 | 14 | 8px |
| `/enhanced-historian` |  | 64 | 56 | 24/24 | — | — | 36 | 14 | 8px |
| `/equipment-setup` |  | 64 | 56 | 112/24 | — | — | — | 14 | 8px |
| `/events` |  | 64 | 56 | 24/24 | 36 | 52.5 | 36 | 40 | 8px |
| `/events/:eventId` |  | 64 | 56 | 112/52 | 24.5 | 29 | — | 36 | — |
| `/events/:eventId/edit` |  | 64 | 56 | 112/52 | — | — | 40 | 24 | 8px |
| `/events/new` |  | 64 | 56 | 112/52 | — | — | 40 | 38 | — |
| `/events/rca-triggers` |  | 64 | 56 | 112/52 | — | — | 40 | 16 | — |
| `/finance` |  | 64 | 56 | 24/24 | 36 | 34.5 | — | 14 | 8px |
| `/finance/fx/:fxId` |  | 64 | 56 | 112/64 | — | — | — | 40 | — |
| `/finance/policies/new` |  | 64 | 56 | 112/64 | 36 | 160 | 40 | 14 | — |
| `/master-data` |  | 64 | 56 | 112/24 | — | — | — | — | 8px |
| `/master-data/assets` |  | 64 | 56 | 112/52 | 36 | 32.5 | 36 | 36 | 8px |
| `/master-data/assets/:assetId` |  | 64 | 56 | 112/64 | — | — | 40 | 40 | — |
| `/master-data/assets/new` |  | 64 | 56 | 112/64 | — | — | 40 | 14 | — |
| `/master-data/codes-rules` |  | 64 | 56 | 112/52 | — | — | 36 | 40 | 8px |
| `/master-data/codes-rules/:library/:codeId` |  | 64 | 56 | 112/64 | — | — | 40 | 40 | — |
| `/master-data/codes-rules/rules/new` |  | 64 | 56 | 112/64 | — | — | 40 | 14 | — |
| `/master-data/failure-dictionary` |  | 64 | 56 | 112/52 | 36 | 48.5 | 36 | 40 | 8px |
| `/master-data/failure-dictionary/import` |  | 64 | 56 | 112/64 | — | — | 40 | 36 | — |
| `/master-data/hierarchy` |  | 64 | 56 | 112/52 | — | — | 36 | 14 | 8px |
| `/master-data/plant-flow` |  | 64 | 56 | 112/52 | — | — | — | 14 | 8px |
| `/master-data/products` |  | 64 | 56 | 112/52 | 36 | 34.5 | 36 | 14 | 8px |
| `/master-data/products/:productId` |  | 64 | 56 | 112/64 | — | — | 40 | 40 | — |
| `/master-data/products/new` |  | 64 | 56 | 112/64 | — | — | 40 | 14 | — |
| `/master-data/rca/causes` |  | 64 | 56 | 112/52 | — | — | 36 | 40 | 8px |
| `/master-data/rca/checklists` |  | 64 | 56 | 112/52 | — | — | 36 | 36 | 8px |
| `/master-data/rca/checklists/new` |  | 64 | 56 | 112/64 | — | — | 40 | 40 | — |
| `/master-data/rca/templates` |  | 64 | 56 | 112/52 | — | — | 36 | 40 | 8px |
| `/master-data/rca/templates/new` |  | 64 | 56 | 112/64 | — | — | 40 | 14 | — |
| `/master-data/setup` | `/equipment-setup` | 64 | 56 | 112/24 | — | — | — | 14 | 8px |
| `/master-data/standby-equipment` |  | 64 | 56 | 112/52 | — | — | 36 | 40 | 8px |
| `/master-data/standby-equipment/import` |  | 64 | 56 | 112/64 | — | — | 40 | 36 | — |
| `/master-data/stop-policy` |  | 64 | 56 | 112/52 | — | — | — | 36 | 8px |
| `/master-data/unit-impact-rules` |  | 64 | 56 | 112/52 | 36 | 52 | — | 40 | 8px |
| `/master-data/unit-state` |  | 64 | 56 | 112/52 | — | — | — | 36 | 8px |
| `/master-data/units` |  | 64 | 56 | 112/52 | 36 | 32.5 | 36 | 36 | 8px |
| `/master-data/units/:unitId` |  | 64 | 56 | 112/64 | 36 | 32 | 40 | 40 | 8px |
| `/master-data/units/new` |  | 64 | 56 | 112/64 | — | — | 40 | 14 | — |
| `/master-data/work-orders` |  | 64 | 56 | 112/24 | 36 | 32 | — | 14 | 8px |
| `/measurement-uncertainty` |  | 64 | 56 | 24/24 | — | — | — | 36 | 8px |
| `/month-close` |  | 64 | 56 | 24/24 | 36 | 32.5 | — | 36 | 8px |
| `/my-queue` |  | 64 | 56 | 24/24 | — | — | — | 32 | 8px |
| `/period-accounting` | `/planning` | 64 | 56 | 24/24 | 36 | 35 | — | — | 8px |
| `/permissions` | `/users` | 64 | 56 | 24/24 | 36 | 34.5 | 36 | 32 | 8px |
| `/pla-analytics` |  | 64 | 56 | 24/24 | 36 | 32.5 | 36 | 36 | 8px |
| `/pla-analytics/capacity-gap` |  | 64 | 56 | 24/24 | — | — | — | — | — |
| `/pla-analytics/losses` |  | 64 | 56 | 24/24 | 36 | 32.5 | 36 | 36 | 8px |
| `/pla-analytics/oee` |  | 64 | 56 | 24/24 | — | — | — | — | — |
| `/pla-analytics/reconciliation` |  | 64 | 56 | 24/24 | 36 | 32.5 | 36 | 36 | 8px |
| `/pla-analytics/statement` |  | 64 | 56 | 24/24 | 24.5 | 29 | 36 | 36 | 8px |
| `/pla-analytics/trends` |  | 64 | 56 | 24/24 | 36 | 32.5 | 36 | 36 | 8px |
| `/pla-analytics/valuation` |  | 64 | 56 | 24/24 | 36 | 32 | 36 | 36 | 8px |
| `/planning` |  | 64 | 56 | 24/24 | 36 | 35 | — | — | 8px |
| `/planning/calendars/:versionId` |  | 64 | 56 | 112/64 | — | — | 40 | 36 | — |
| `/planning/calendars/:versionId/edit` | `/planning/calendars/:id` | 64 | 56 | 112/64 | — | — | 40 | 36 | — |
| `/planning/calendars/new` |  | 64 | 56 | 112/64 | — | — | 40 | 36 | — |
| `/planning/plans/:planId/versions/:version/edit` |  | 64 | 56 | 112/52 | — | — | 40 | 36 | — |
| `/planning/plans/:planId/versions/new` |  | 64 | 56 | 112/52 | — | — | 40 | 36 | — |
| `/planning/plans/new` |  | 64 | 56 | 112/52 | — | — | 40 | 28 | — |
| `/planning/profiles/:profileId` |  | 64 | 56 | 112/64 | 36 | 48.5 | — | 36 | 8px |
| `/planning/profiles/:profileId/edit` |  | 64 | 56 | 112/64 | — | — | 40 | 40 | — |
| `/planning/profiles/new` |  | 64 | 56 | 112/64 | — | — | 40 | 14 | — |
| `/plans/:planId` |  | 64 | 56 | 24/52 | 36 | 48.5 | 40 | 32 | 8px |
| `/plans/:planId/periods/:periodId/*` |  | 64 | 56 | 24/52 | 24.5 | 29 | — | 40 | — |
| `/plans/:planId/periods/:periodId/adjustments/new` |  | 64 | 56 | 112/52 | — | — | 40 | 40 | — |
| `/plans/:planId/periods/:periodId/dispositions/new` |  | 64 | 56 | 112/52 | — | — | 40 | 40 | — |
| `/rca` |  | 64 | 56 | 24/24 | 36 | 34.5 | 36 | 22 | 8px |
| `/rca-knowledge-base` |  | 64 | 56 | 24/24 | 36 | 48 | 36 | 40 | 8px |
| `/rca-knowledge-base/:entryId` |  | 64 | 56 | 112/52 | — | — | — | 36 | — |
| `/rca/:caseId/*` |  | 64 | 56 | 24/52 | — | — | — | 36 | 8px |
| `/rca/new` |  | 64 | 56 | 112/52 | — | — | 40 | 40 | — |
| `/reliability/bad-actors` |  | 64 | 56 | 24/24 | 36 | 106 | — | 14 | 8px |
| `/reliability/causes` |  | 64 | 56 | 24/24 | 36 | 32.5 | — | 14 | 8px |
| `/reliability/portfolio` |  | 64 | 56 | 24/24 | 36 | 112.5 | — | 14 | 8px |
| `/reports` |  | 64 | 56 | 24/24 | 36 | 32.5 | 36 | 36 | 8px |
| `/settings` | `/admin` | 64 | 56 | 24/24 | — | — | — | 32 | 8px |
| `/setup/calendars` |  | 64 | 56 | 24/24 | 36 | 34 | — | 14 | 8px |
| `/setup/plants` |  | 64 | 56 | 24/24 | 36 | 52.5 | — | 14 | 8px |
| `/setup/plants/:plantId/edit` |  | 64 | 56 | 112/64 | — | — | 40 | 40 | — |
| `/setup/plants/new` |  | 64 | 56 | 112/64 | — | — | 40 | 40 | — |
| `/setup/plants/organizations/:organizationId/edit` |  | 64 | 56 | 112/64 | — | — | 40 | 40 | — |
| `/setup/plants/organizations/new` |  | 64 | 56 | 112/64 | — | — | 40 | 40 | — |
| `/setup/profiles` |  | 64 | 56 | 24/24 | 36 | 34.5 | — | 14 | 8px |
| `/tasks` |  | 64 | 56 | 24/24 | — | — | 36 | 14 | 8px |
| `/tasks/new` |  | 64 | 56 | 112/52 | — | — | 40 | 40 | — |
| `/users` |  | 64 | 56 | 24/24 | 36 | 48.5 | 36 | 32 | 8px |
| `/users/:userId` |  | 64 | 56 | 112/52 | 36 | 32 | 36 | 36 | 8px |
| `/users/new` |  | 64 | 56 | 112/52 | — | — | 36 | 14 | 8px |
