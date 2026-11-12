# UI review brief — built pages of the Traverse Forge redesign (owner D15)

You review built pages through the UI, as a senior product designer who also knows the domain. Repo root D:/HMI_Project_Usama/ProAct. You write one review document; you change no source code, run no git, never sign in to the app or API, never write tokens.

## What the owner asked (D15, verbatim)
"after building proposed pages - again review it through ui - is there anything congested? ui need more refinements? do we need tab or sub page or dialog for this? these type of things"

## Read
1. Owner rules: C:/Users/Admin/.claude/projects/d--HMI-Project-Usama-ProAct/memory/owner-page-rules.md, and docs/theme/redesign/plan.md §1 (D0–D15).
2. Skills: .claude/Skills/traverse-design-system/SKILL.md (geometry, density, hierarchy, data states, §13 field rules), `.claude/Skills/UI-UX PRO MAX/` (its SKILL.md: layout, hierarchy, density, progressive disclosure, tables, forms, dialogs, responsive), and the SME skill of each page's area (.claude/Skills/pla-sme, downtime-sme) for whether a regroup keeps the readers' decisions intact.
3. For each page: its proposal (docs/theme/redesign/pages/<nn>-*/what-goes-what-stays.md, sample.html) and the AFTER screenshots in docs/theme/redesign/evidence/pages/<nn>-*/ (folders `after/`, `after-demo/` = the seeded computed plant, `after/after-03-*` for page 3's views; files `base-<width>-<theme>.png`, `role-<user>.png`, state names). Open every after screenshot (Read shows images). Read the page's code where a screenshot leaves a doubt.

## Look for, on every page and width
- Congestion: too many controls in one row, a band that wraps awkwardly, crowded tables (many columns, wrapped headers, cramped cells), cards stacked with no hierarchy, long pages where the first screenful does not answer the page's question.
- Hierarchy and grouping: what the eye lands on first; related facts apart or unrelated facts together; inconsistent spacing; headings that do not help.
- Disclosure: should a part become its own tab or view (a distinct question), a sub-page (an object with its own lifecycle or a long list), a dialog (a detail or an action that interrupts briefly), a drawer, or an expandable row — or the reverse (a tab or dialog that hides something readers need at a glance).
- Consistency with pages 1–8: band order, help button place, foot strip, badges, table headers, number alignment, units, empty states, disabled reasons.
- Mobile (390) and night: overflow, truncation, illegible contrast, tap targets.
- Wording: anything unclear, repeated, or engineering words on screen.

## Rules for recommendations
Owner rules still hold: moving and regrouping only (nothing added or removed unless a D-decision allows it); each fact once; every KPI drills down; tokens only; charts keep their design and colours. A recommendation that adds or removes a capability is flagged "owner" with a recommended answer. Prefer the smallest change that fixes the problem. Each recommendation names the files likely touched and the test that would prove it.

## Write
The document named in your dispatch, one section per page:
- `### Page <n> — <name>` then a one-line verdict (fine as built / small refinements / needs regrouping).
- A table: `# | finding | evidence (screenshot file) | severity (high/medium/low) | recommendation (move / regroup / tab / view / sub-page / dialog / drawer / wording / spacing) | files | test`.
- End with "Cross-page refinements" (shared components) and a short ordered build list.
Return only: the document path, the number of findings by severity, and the five most important recommendations in one line each.
