# Personas, roles and the decisions PLA pages support

Source of the personas: `server/pro-act-backend/scripts/marun-train/train-catalog.ts` (`PEOPLE`, tenant HDPE-TRAIN, accounts `<name>@hdpe-train.mpc`) and `plans/DECISIONS.md` 2026-10-18 "Marun HDPE training plant". Role sets: `src/features/auth/server-role-sets.ts`; capabilities: `src/features/auth/capabilities.ts`. Role descriptions: `docs/PROACT_APPLICATION_GUIDE.md` §1.

## 1. Who is who

| Persona | Legacy role | Scope role | Responsibility (catalog) | Money | Analysis pages |
|---|---|---|---|---|---|
| admin | SuperAdmin | every role | Setup that needs SuperAdmin | yes | yes |
| leila | Engineer | `production_engineer` | Prepares the plan | yes | yes |
| omid | Operator | `operator` | Records events | **no** | **no** |
| sara | Analyst | `production_accountant` | Reconciles production, governs measurement authority | yes | yes |
| reza | Manager | `manager_approver` | Approves eligible work, certifies days | yes | yes |
| neda | Analyst | `quality_approver` | Decides lot dispositions | yes | yes |
| farid | Engineer | `reliability_engineer` | Validates failure detail, investigates causes | yes | yes |
| mina | Engineer | `integration_admin` | Configures and verifies source intake | yes | yes |
| arman | Analyst | `metrology_approver` | Reviews uncertainty budgets | yes | yes |
| darya | Analyst | `finance_maintainer` | Prepares finance policies and valuation inputs | yes | yes |
| kamran | Analyst | `finance_approver` | Approves finance and financial close | yes | yes |
| maryam | Manager | `manager_approver` | Independent RCA closure reviewer | yes | yes |
| bahram | Analyst | `master_data_admin` | Prepares hierarchy, codes, calendars and profiles | yes | yes |
| shirin | Engineer | `production_engineer` | Independent coding verifier (never codes stops) | yes | yes |

Money = `canViewMoney` (every role but operator). Analysis pages = `canViewAnalysis` (every role but operator): Period accounting, Plans, Reports, Month close, Measurement uncertainty. PLA analytics pages are operations pages, open to every role; Loss valuation needs money.

## 2. PLA write and approval rights (server role sets)

| Action | Role set | Personas |
|---|---|---|
| Write events, code them (incl. production loss events) | `EVENT_WRITERS`: operator, production_engineer, reliability_engineer, manager_approver | omid, leila, shirin, farid, reza, maryam |
| Edit a period's reconciliation, submit | `PERIOD_WRITERS`: production_engineer, production_accountant, manager_approver | leila, shirin, sara, reza, maryam |
| Bridge lines | `BRIDGE_WRITERS`: production_accountant | sara |
| Approve or reject a period revision | `REVISION_APPROVERS`: manager_approver, production_accountant | reza, maryam, sara (never on their own work) |
| Approve actuals adjustments | `ADJUSTMENT_APPROVERS`: manager_approver | reza, maryam |
| Certify a production day | `DAY_CERTIFIERS`: manager_approver | reza, maryam (not if they submitted a shift of the day) |
| Record lot dispositions / decide them | `DISPOSITION_WRITERS` / `DISPOSITION_APPROVERS` | record: omid, leila, shirin, sara, reza, maryam, neda; decide: neda (never the author) |
| Approve the loss accounting policy | `LOSS_ACCOUNTING_APPROVERS`: production_accountant, manager_approver | sara, reza (not the drafter) |
| Valuation policy, rates, FX | finance_maintainer drafts, `FINANCE_APPROVERS` approve | darya drafts, kamran approves |
| Month close | manager_approver closes quantities; finance_approver signs off and locks | reza, then kamran |

Separation of duties covers SuperAdmin and users with two roles (guide §1). Coding verification: a supervisor (`manager_approver` or `production_engineer` of the unit) who did not author the coding (SME D13); shirin is the catalog's independent verifier.

## 3. Reader → question → page (SME reading)

The mapping below is this skill's recommendation for U1 of the check table; the roles and rights above are the repo's.

| Reader (persona) | Decision they make | Pages they use |
|---|---|---|
| Operator (omid) | What happened on my shift or day, and which events still need a reason | Event Hub; PLA Overview, Accounting statement, Loss breakdown (quantities only) |
| Coding supervisor (shirin; reza or leila for their unit) | Is the coding complete and right, can I verify it | Event Hub, period page coding gate, statement recovery label |
| Production engineer / planner (leila) | What explains the shortfall; is the period ready to submit; which losses to attack | Period page, Accounting statement, Loss breakdown, Trends, Reconciliation & data quality |
| Production accountant (sara) | Is the balance defensible (unaccounted within tolerance, bridges supported); approve or reject | Period page, Reconciliation & data quality, Accounting statement, Month close |
| Manager (reza) | Certify the day, close month quantities, where to focus improvement | Overview, Accounting statement, Trends, My work, Month close, Reports |
| Quality approver (neda) | Disposition of lots, which drives quality loss | Period page Actuals & quality, Loss breakdown (quality → dispositions) |
| Reliability engineer (farid) | Which repeat causes and losses justify an investigation | Loss breakdown (repeat causes, loss events), Downtime, RCA |
| Finance (darya, kamran) | What the losses are worth in the policy view; is valuation complete; sign off and lock the month | Loss valuation, Reports, Month close, Finance |
| Metrology (arman) | Is the tolerance justified by the measurement uncertainty | Measurement uncertainty, period header tolerance |

## 4. Who to check a page as

The repo's role check for PLA work is admin, reza, omid, sara, leila, farid (`docs/PLA_DECLARED_MODE_PLAN.md` §7 phase 6 and §8; credential variables in `docs/theme/redesign/plan.md` §12; CLAUDE.md asks for every role). Add darya or kamran on any page that shows money, and neda where quality dispositions show. omid is the case most likely to break a layout: no money, no analysis pages, no exports that carry value columns.
