import type { ReactNode } from 'react';
import { Link, type To } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { KpiInfo } from './kpi-info';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { UiIcon } from '@/lib/icons';

export interface KpiTileSpec {
  title: string;
  /** a toggletip beside the title; absent on cards whose help is one card-level dialog (owner D10) */
  info?: string;
  highlight?: boolean;
}

/** Where a figure drills to; `inPage` when its rows are a card further down the same page (UI review 2.7). */
export interface KpiDrill {
  to: To;
  label: string;
  inPage?: boolean;
  /** opt-in: the link's accessible name when the label alone does not name its rows ("List" → "List the open tasks", page 27) */
  name?: string;
}

export interface KpiTileProps {
  spec: KpiTileSpec;
  /** null renders "—"; the reason for the gap belongs in `spec.info` */
  value: ReactNode | null;
  testId: string;
  /** the rows and values behind the figure (owner rule: every KPI drills down), a flat "<label> ↗" link; `inPage`: "<label> ↓" */
  drill?: KpiDrill;
  /** opt-in: a small line under the value, e.g. why a figure is missing or its exception badge (page 13 ruling 14) */
  caption?: ReactNode;
  /**
   * opt-in (page 13 F3): the tile fills its grid cell, so the tiles of a row are as tall as the row, and the drill sits on
   * its own line under the value and the caption, at the tile's foot
   */
  stacked?: boolean;
  /**
   * opt-in (UI review 43.3): the title slot reserves two lines, so a row of tiles whose titles wrap differently keeps its
   * values on one line
   */
  titleLines?: 1 | 2;
}

/** Grid for a section's tiles. */
export function KpiTileRow({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5', className)}>{children}</div>;
}

function DrillLink({ drill }: { drill: KpiDrill }) {
  return (
    <Link to={drill.to} aria-label={drill.name} className="shrink-0 text-sm text-primary hover:underline">
      {drill.label}
      {drill.inPage ? <UiIcon.inPage aria-hidden="true" data-in-page-glyph="" className="ms-1 inline-block h-3.5 w-3.5 shrink-0 align-[-0.125em]" /> : <ExitGlyph />}
    </Link>
  );
}

function Caption({ caption }: { caption: ReactNode }) {
  return (
    <div className="mt-1 space-y-0.5 text-xs font-medium text-muted-foreground" data-testid="kpi-caption">
      {caption}
    </div>
  );
}

const tileClass = (spec: KpiTileSpec, stacked: boolean) =>
  cn('min-w-0 rounded-md border bg-canvas p-3', stacked && 'flex h-full flex-col', spec.highlight && 'border-primary shadow-[inset_3px_0_0_var(--primary)]');

function TitleRow({ spec, lines }: { spec: KpiTileSpec; lines: 1 | 2 }) {
  return (
    <div className="flex items-start justify-between gap-2">
      <span data-title-lines={lines} className={cn('line-clamp-2 min-w-0 text-xs font-medium uppercase tracking-wider text-muted-foreground', lines === 2 && 'min-h-8')}>{spec.title}</span>
      {spec.info && <KpiInfo label={spec.title} text={spec.info} />}
    </div>
  );
}

/** The value on one line; on a narrow tile the drill beside it wraps below it. */
function ValueRow({ value, drill }: { value: ReactNode | null; drill?: KpiDrill }) {
  return (
    <div className="mt-2 flex flex-wrap items-end justify-between gap-x-2 gap-y-1">
      <span className="whitespace-nowrap text-2xl font-semibold tabular-nums">{value ?? '—'}</span>
      {drill && <DrillLink drill={drill} />}
    </div>
  );
}

/** One figure: small uppercase label (with its ⓘ when the card has no card help), large value. No change/previous-period line. */
export function KpiTile({ spec, value, testId, drill, caption, stacked = false, titleLines = 1 }: KpiTileProps) {
  return (
    <div data-testid={testId} className={tileClass(spec, stacked)}>
      <TitleRow spec={spec} lines={titleLines} />
      <ValueRow value={value} drill={stacked ? undefined : drill} />
      {caption && <Caption caption={caption} />}
      {stacked && drill && (
        // stacked: the drill on its own line at the tile's foot, so the links of a row line up (page 13 F3)
        <div className="mt-auto pt-2">
          <DrillLink drill={drill} />
        </div>
      )}
    </div>
  );
}
