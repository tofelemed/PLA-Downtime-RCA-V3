import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { ReadOnlyHint } from '@/features/ux-kit/read-only-hint';
import { MasterDataGate } from '../../components/master-data-gate';
import { MasterDataNav } from '../../components/master-data-nav';
import { masterDataSectionOf } from '../../components/master-data-sections';
import { PRODUCTION_RULES } from './production-rules-name';

/** The menu section above the title (pages 43–63 C-1). */
const CONFIGURATION = 'Configuration';

export interface ProductionRulesPageProps {
  /** admit the roles that read or write this tab's records besides the master-data administrators */
  alsoAllowed?: boolean;
  /** opt-in: the tab's own read-only rule for the "Read-only" note */
  readOnly?: boolean;
  /** a page-wide control after the tabs (the policy scope); a table's own actions sit in its card head */
  actions?: ReactNode;
  children: ReactNode;
}

/**
 * A tab of Configuration › Production rules (owner 14 Dec 2026): the eyebrow and the 18 px title, the entry's tabs top
 * right in the header followed by a page-wide control; the cards below, full width one under another.
 */
export function ProductionRulesPage({ alsoAllowed, readOnly, actions, children }: ProductionRulesPageProps) {
  // a refusal names the tab the reader may not open, not the entry whose other tabs it may (page 51 S2)
  const tab = masterDataSectionOf(useLocation().pathname)?.label ?? PRODUCTION_RULES;
  return (
    <MasterDataGate title={tab} alsoAllowed={alsoAllowed} eyebrow={CONFIGURATION}>
      <Page width="wide">
        <PageHeader
          eyebrow={CONFIGURATION}
          title={PRODUCTION_RULES}
          breadcrumbs={false}
          actions={
            <>
              <ReadOnlyHint readOnly={readOnly} />
              <MasterDataNav inHeader />
              {actions}
            </>
          }
        />
        {children}
      </Page>
    </MasterDataGate>
  );
}

export interface ProductionRulesSubPageProps {
  /** the tab the page belongs to: the parent link "Production rules" opens it */
  parentTo: string;
  /** the task ("Import standby log") */
  title: string;
  alsoAllowed?: boolean;
  children: ReactNode;
}

/** A sub page of Production rules: "Production rules › <task>", the parent clickable. */
export function ProductionRulesSubPage({ parentTo, title, alsoAllowed, children }: ProductionRulesSubPageProps) {
  return (
    <MasterDataGate title={title} alsoAllowed={alsoAllowed} eyebrow={CONFIGURATION}>
      <Page>
        <PageHeader parent={{ to: parentTo, label: PRODUCTION_RULES }} title={title} actions={<ReadOnlyHint />} />
        {children}
      </Page>
    </MasterDataGate>
  );
}
