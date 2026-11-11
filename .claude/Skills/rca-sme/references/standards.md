# RCA practice and standards, mapped to the app

Use this when an answer or a page check needs the recognised practice behind a rule. Each item says
what the practice is, how sure we are of the citation, and what the app does with it. "Sure" means a
well-known published standard or method; "practice" means widely taught but not one normative text;
"uncertain" means check before quoting.

## 1. Standards and methods

| Practice | What it says (short) | Citation confidence | In the app |
|---|---|---|---|
| **IEC 62740:2015** Root cause analysis | General principles of RCA, the process (scope, team, evidence, analysis, actions) and guidance for choosing techniques; no single mandatory method | Sure of the standard; quote clause numbers only after reading it | Not cited in the repo. The workflow (definition → evidence → analysis → actions → verification) follows the same shape |
| **PROACT RCA** (Reliability Center Inc.) | Preserve evidence with the **5 P's**: Parts, Position, People, Paper, Paradigms. Build a **logic tree**: event → modes → hypotheses, each hypothesis verified or ruled out with evidence → **physical**, **human** and **latent** roots | Sure of the method and its 5P list | 5P field exists but the list is Parts, Paper, People, **Place**, **Process** (`model/evidence-form.ts`). Logic tree exists, but nodes are categories, not event / mode / hypothesis levels, and no physical / human / latent root kinds exist |
| **Apollo RCA** (Dean Gano), cause-and-effect | Every effect has causes made of actions and conditions; each cause needs evidence or is removed; the chart ends where the team can act | Practice; details of Gano's rules: uncertain, check before quoting | Closest app tools: logic tree, event diagram. No "action vs condition" field |
| **5 Whys** | Ask why until an actionable system cause appears; five is a prompt, not a rule | Practice (ASQ, cited by the SME in CA6) | Server checks evidence per level and refuses "operator error"; depth is guidance (min 1, guideline 5) |
| **Ishikawa fishbone, 6M** | Group candidate causes: Man, Machine, Material, Method, Measurement, Mother nature (environment) | Sure | Fishbone with those six categories; causes carry likelihood and "Primary" |
| **Fault tree analysis, IEC 61025** | Top event broken down through AND / OR gates to basic events; qualitative cut sets and quantitative probability | Sure of the standard | Top-event probability for independent basic events; minimal cut sets not computed |
| **FMEA, IEC 60812** | Failure modes, effects and causes rated and prioritised; method tailored | Sure (cited by the SME in CA5) | Severity / occurrence / detection per cause, server RPN, policy priority rules (illustrative, not AIAG-VDA) |
| **AIAG-VDA FMEA Action Priority** | Automotive table replacing an RPN cut-off | Sure that it exists; not a process-industry mandate | Not adopted; a plant may enter its own table |
| **ISO 9001:2015 clause 10.2** Nonconformity and corrective action | React, evaluate the need for action on causes, implement, **review the effectiveness**, update risks, keep documented information | Sure of the clause; quote sub-clause letters only after reading it | Effectiveness verdict, closure gate, history and exports |
| **CAPA** practice | Correct the problem, prevent recurrence, verify implementation (objective evidence) and effectiveness separately | Practice (the SME cites the FDA MDSAP procedure as a cross-sector example) | Action done needs evidence and a verifier ≠ owner; effectiveness is a separate verdict over a later window |
| **API RP 585 / CCPS** investigation guidance | Investigation rigour scaled to actual and potential consequence | The repo cites them for D-T4 tiers; the tier table is the app's adaptation | `domain/rca/investigation-depth.ts` |
| **OSHA 1910.119(m)** | Process-safety incident investigation starts promptly (within 48 h) | Sure; US rule, not asserted as Iranian law (SME D17) | Not enforced; context only |
| **NIST handbook 8.4.5.1** | Zero failures in T hours gives a lower MTBF bound of T ÷ 2.996 (95 %, constant rate) | Sure (cited in code) | `domain/rca/effectiveness.ts` |

## 2. Triggers

There is no universal trigger threshold. Recognised practice (SME D17, CA8):
- any-of triggers: actual or potential safety, environment or quality consequence; loss duration; lost
  quantity; approved economic impact; same-mode recurrence; cumulative loss on one asset;
- potential consequence overrides a small loss (a near miss with zero lost tonnes still qualifies);
- count repeats at least by asset and failure mode; link a same-problem repeat to the open case; a new
  failure mode on the same asset may need its own case;
- automation recommends; a person decides to open, link or dismiss (with a reason).
The app's values are pilot settings to calibrate, not standards (`references/app-model.md` §3).

## 3. Evidence

- Preserve fragile evidence first (parts, positions, data that will be overwritten), then people and
  paper. PROACT's 5P list is the common checklist.
- Each piece of evidence names its source, who collected it and when. A photo supports; it rarely
  proves on its own (SME CA4).
- Evidence supports or refutes a hypothesis. A cause with no evidence is still a hypothesis.

## 4. Hypotheses and verification

- A hypothesis is a possible cause. It becomes a verified cause only when evidence confirms it and
  other hypotheses at that level are ruled out or shown as contributing.
- Show hypotheses, verified causes and ruled-out causes as distinct states, never by colour alone.
- "Supported" is not "verified". The Traverse design system keeps a supported hypothesis
  informational until its causal conclusion is verified (`traverse-design-system` §4).

## 5. Root cause levels

- PROACT: physical root (the component or condition), human root (a decision or act that triggered
  it), latent root (the system, procedure, design or management condition that let it happen).
- The app's typed cause kinds are direct, contributing and root. Map physical → direct, latent →
  root; a human root is recorded as a contributing cause and must be traced to its latent condition.
  This mapping is an SME convention, not app behaviour; say so when you use it.

## 6. Human factors

- No blame. Human error is a symptom of system conditions, not a root cause (widely taught "new view"
  of human error; UK HSE HSG48 "Reducing error and influencing behaviour" is a common reference).
- The app refuses "operator error", "human error" and "operator mistake" as a root cause on their own
  (`fiveWhy.unsupportedRootCauses`).
- Name roles, not people, in cause statements. People appear on a case only as team, owners,
  verifiers and approvers.
- Prefer engineering and design controls over procedure and training. A training-only action for a
  recurring failure deserves a reviewer's question (practice; the hierarchy of controls).

## 7. Actions and effectiveness

- Separate repair (fix this failure) from prevention (stop recurrence); each has an owner, a due date,
  a status and objective completion evidence.
- Set the effectiveness target, minimum exposure and baseline before the action is implemented
  (SME CA2 / CA3); freeze them.
- Verdicts: effective, not effective, insufficient evidence. Zero failures over little exposure proves
  little. A repeat in a high-consequence mode demands review even if the average improved.
- Closure is approved by someone independent of the investigation, with the residual risk stated
  (SME CA1). Done tasks are not proof of effectiveness.

## 8. Lessons

- Promote a solution as verified practice only after its effectiveness is approved; share failed
  actions early as cautions (SME CA9). The app's lesson status labels follow this.
