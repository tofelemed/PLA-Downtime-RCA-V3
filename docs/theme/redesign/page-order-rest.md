# Page order: Configuration, Integration and Administration (draft for the owner)

Date: 14 Nov 2026. The owner said (D21, D22): "Overview 39–42, then the rest", with a page order for these three sections for the owner to approve.

The numbers continue from page 42. Within each section the order follows the work: the list first, then its object page and form. Every route the app has in these sections is assigned below; none is left out.

## Configuration (sidebar "Configuration")

- [ ] 43. Setup guide: `/equipment-setup`, `/master-data/setup`, `/master-data`
- [ ] 44. Organizations & plants: `/setup/plants`, `/setup/plants/new`, `/setup/plants/:plantId/edit`, `/setup/plants/organizations/new`, `/setup/plants/organizations/:organizationId/edit`
- [ ] 45. Units list (Plant & equipment): `/master-data/units`
- [ ] 46. Unit page and form: `/master-data/units/:unitId`, `/master-data/units/new`
- [ ] 47. Assets and standby equipment: `/master-data/assets`, `/master-data/assets/:assetId`, `/master-data/assets/new`, `/master-data/standby-equipment`, `/master-data/standby-equipment/import`
- [ ] 48. Plant structure: `/master-data/hierarchy`, `/master-data/plant-flow`
- [ ] 49. Products: `/master-data/products`, `/master-data/products/:productId`, `/master-data/products/new`
- [ ] 50. Codes & failures: `/master-data/codes-rules`, `/master-data/codes-rules/:library/:codeId`, `/master-data/codes-rules/rules/:ruleId`, `/master-data/codes-rules/rules/new`, `/master-data/failure-dictionary`, `/master-data/failure-dictionary/import`
- [ ] 51. Production rules: `/master-data/stop-policy`, `/master-data/unit-impact-rules`, `/master-data/unit-state`
- [ ] 52. Calendars & crews: `/setup/calendars`, `/planning/calendars/new`, `/planning/calendars/:versionId`, `/planning/calendars/:versionId/edit`
- [ ] 53. Profiles & rates: `/setup/profiles`, `/planning/profiles/new`, `/planning/profiles/:profileId`, `/planning/profiles/:profileId/edit`, `/planning/profiles/import`
- [ ] 54. RCA library: `/master-data/rca/templates` (+ `/:templateId`, `/new`), `/master-data/rca/causes`, `/master-data/rca/checklists` (+ `/:checklistId`, `/new`)
- [ ] 55. Valuation: `/finance`, `/finance/policies/new`, `/finance/policies/:policyId`, `/finance/fx/:fxId`

## Integration (sidebar "Integration")

- [ ] 56. Connectivity: `/connectivity`, `/connectivity/connections/new`, `/connectivity/connections/:connectionId` (+ `/edit`, `/signals/new`), `/connectivity/mappings/new`, `/connectivity/mappings/:mappingId`, `/connectivity/quarantine/:exceptionId`
- [ ] 57. Source status rules: `/connectivity/source-status`
- [ ] 58. Source priority: `/connectivity/source-authority`
- [ ] 59. Enhanced historian: `/enhanced-historian`

## Administration (sidebar "Administration")

- [ ] 60. User management: `/users`, `/users/new`, `/users/:userId`
- [ ] 61. Approval delegations: `/delegations`
- [ ] 62. Admin panel and settings: `/admin`, `/settings`, `/admin/attributes/new`, `/admin/attributes/:attributeId`, `/admin/organizations/*`, `/admin/plants/*`
- [ ] 63. Audit log: `/audit`, `/audit/:entryId`

## Already built and not repeated

- Work-order operations (`/master-data/work-orders`, page 26).
- The plan pages (`/planning`, pages 33–35).

## Recommended mode

Each section goes to the owner as proposals first, as with Daily operations and Overview, because these pages hold settings with audit and access weight (users, roles, delegations, valuation, source priority). The three sections can be proposed in parallel and answered in one round.
