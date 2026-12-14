import { useState } from 'react';
import { useRcaCases, type RcaCaseFilters } from '@/api/v2/queries/rca-cases';
import type { RcaCaseSummaryView } from '@/api/v2/types/rca';
import { Button } from '@/features/ux-kit/controls/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { DebouncedSearchInput } from '@/features/ux-kit/debounced-search-input';
import { StatusIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import { priorityLabel, statusLabel } from '../model/rca-labels';

export interface SearchContext {
  assetId: string | null;
  reasonCodeId: string | null;
  /** the event's interval; the window filter widens it by a week on both sides */
  from: string;
  to: string;
}

const WEEK_MS = 7 * 86_400_000;
const shift = (iso: string, ms: number) => new Date(Date.parse(iso) + ms).toISOString();

/** Why a filter of the event cannot be used (page 20 ruling 12: a disabled control says why). */
const NO_ASSET = 'This event has no asset.';
const NOT_CODED = 'This event is not coded.';

export interface CaseSearchProps {
  context: SearchContext;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

interface SearchToggles {
  byAsset: boolean;
  byReason: boolean;
  byWindow: boolean;
}

/** The server query of the ticked filters and the typed title words. */
function searchFilters(context: SearchContext, toggles: SearchToggles, q: string): RcaCaseFilters {
  return {
    assetId: toggles.byAsset ? (context.assetId ?? undefined) : undefined,
    reasonCodeId: toggles.byReason ? (context.reasonCodeId ?? undefined) : undefined,
    from: toggles.byWindow ? shift(context.from, -WEEK_MS) : undefined,
    to: toggles.byWindow ? shift(context.to, WEEK_MS) : undefined,
    q: q || undefined,
  };
}

/** Open investigations first, closed ones after, each group in the server's order (owner P03 D4; client only). */
const openFirst = (items: readonly RcaCaseSummaryView[]) => [...items.filter((item) => item.status !== 'Closed'), ...items.filter((item) => item.status === 'Closed')];

/**
 * §16.2 existing-case search: by asset, reason and time window of linked events, and title — on the server. "Same reason"
 * starts ticked when the event is coded (owner P03 D4).
 */
export function CaseSearch({ context, selectedId, onSelect }: CaseSearchProps) {
  const [byAsset, setByAsset] = useState(Boolean(context.assetId));
  const [byReason, setByReason] = useState(Boolean(context.reasonCodeId));
  const [byWindow, setByWindow] = useState(false);
  const [q, setQ] = useState('');
  const cases = useRcaCases(searchFilters(context, { byAsset, byReason, byWindow }, q));
  return (
    <div className="space-y-2 sm:col-span-2" data-testid="case-search">
      <div className="flex flex-wrap gap-3 text-sm">
        <Toggle id="by-asset" label="Same asset" checked={byAsset} reason={context.assetId ? null : NO_ASSET} onChange={setByAsset} />
        <Toggle id="by-reason" label="Same reason" checked={byReason} reason={context.reasonCodeId ? null : NOT_CODED} onChange={setByReason} />
        <Toggle id="by-window" label="Within ±7 days" checked={byWindow} reason={null} onChange={setByWindow} />
      </div>
      <ToggleReasons assetId={context.assetId} reasonCodeId={context.reasonCodeId} />
      <DebouncedSearchInput label="Search investigation titles" value={q} onChange={(text) => setQ(text.trim())} />
      <DataState state={dataStateOf(cases, { isEmpty: cases.items.length === 0 })} error={cases.error} detail="No investigation matches.">
        <ul className="divide-y rounded border" role="listbox" aria-label="Existing investigations">
          {openFirst(cases.items).map((item) => (
            <CaseOption key={item.id} item={item} selected={item.id === selectedId} onSelect={onSelect} />
          ))}
        </ul>
        {cases.hasNextPage && (
          <Button variant="outline" size="sm" className="mt-2" disabled={cases.isFetchingNextPage} onClick={() => void cases.fetchNextPage()}>
            Show more investigations
          </Button>
        )}
      </DataState>
    </div>
  );
}

/**
 * One investigation of the list: "title · status · priority" ("Not set" when none was chosen). A closed investigation is
 * listed but cannot take a link (the server refuses it, DECISIONS H1), so it is disabled and says to reopen it first.
 */
function CaseOption({ item, selected, onSelect }: { item: RcaCaseSummaryView; selected: boolean; onSelect: (id: string) => void }) {
  const closed = item.status === 'Closed';
  return (
    <li>
      <button
        type="button"
        role="option"
        aria-selected={selected}
        aria-disabled={closed || undefined}
        className={cn(
          'flex w-full items-baseline gap-1.5 px-2 py-1.5 text-left text-sm',
          closed ? 'cursor-not-allowed text-muted-foreground' : 'hover:bg-surface-hover',
          selected && 'bg-surface-selected font-semibold text-action-primary hover:bg-surface-selected',
        )}
        onClick={() => !closed && onSelect(item.id)}
      >
        {selected && <StatusIcon.selected aria-hidden="true" className="h-3.5 w-3.5 shrink-0 self-center" />}
        <span className="min-w-0">
          {item.title}{' '}
          <span className="text-xs font-normal text-muted-foreground">
            · {statusLabel(item.status)} · {priorityLabel(item.priority)}
            {closed && ' — reopen it before linking'}
          </span>
        </span>
      </button>
    </li>
  );
}

/** The reasons of the disabled filters, under them, each the description of its checkbox. */
function ToggleReasons({ assetId, reasonCodeId }: { assetId: string | null; reasonCodeId: string | null }) {
  if (assetId && reasonCodeId) return null;
  return (
    <p className="text-xs text-muted-foreground">
      {!assetId && <span id="by-asset-reason">{NO_ASSET}</span>} {!reasonCodeId && <span id="by-reason-reason">{NOT_CODED}</span>}
    </p>
  );
}

interface ToggleProps {
  id: string;
  label: string;
  checked: boolean;
  /** why the filter cannot be used; null when it can */
  reason: string | null;
  onChange: (value: boolean) => void;
}

function Toggle({ id, label, checked, reason, onChange }: ToggleProps) {
  return (
    <div className="flex items-center gap-1" title={reason ?? undefined}>
      <Checkbox
        id={id}
        checked={checked}
        disabled={reason !== null}
        aria-describedby={reason ? `${id}-reason` : undefined}
        onCheckedChange={(value) => onChange(value === true)}
      />
      <Label htmlFor={id} className={reason ? 'text-muted-foreground' : undefined}>
        {label}
      </Label>
    </div>
  );
}
