import { useState, type ReactNode } from 'react';
import type { RcaAnalysisBodies, RcaRecordTool } from '@/api/v2/types/rca-analyses';
import { Button } from '@/features/ux-kit/controls/button';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { useRcaFormat } from '../../../use-rca-format';
import { useCaseWorkspace } from '../../case-context';
import { ToolConflict } from './tool-conflict';
import { ToolDraftContext, useToolDraftContext } from './tool-draft';
import { BarSaveState } from './tool-head';
import { useReportToHead } from './tool-head-context';
import type { ToolRecord } from './tool-record-query';
import { useToolFrame } from './use-tool-frame';

export type { ToolRecord } from './tool-record-query';

export interface ToolFrameProps<K extends RcaRecordTool> {
  tool: K;
  /** the editor, mounted once the record is loaded, and again when another person's version is adopted */
  children: (record: ToolRecord<K>, save: (body: RcaAnalysisBodies[K]) => Promise<unknown>) => ReactNode;
}

/**
 * Loads the tool's record and renders the editor with it (F-6): the editor is keyed on the record version
 * it works on, leaving with unsaved changes asks first, and a concurrent save offers "Reload latest" while
 * the user's own text stays visible. On a read-only case each editor renders its values as text.
 */
export function ToolFrame<K extends RcaRecordTool>({ tool, children }: ToolFrameProps<K>) {
  const frame = useToolFrame(tool);
  const analyses = frame.query.analyses;
  return (
    <DataState state={dataStateOf(analyses)} error={analyses.error} onRetry={() => analyses.refetch()}>
      {analyses.data ? (
        <ToolDraftContext.Provider value={frame.context}>
          <div className="space-y-3">
            <ToolConflict conflict={frame.conflict} keptText={frame.keptText} reloading={frame.reloading} onReload={() => void frame.reload()} onDismissKept={frame.dismissKept} />
            <div key={frame.view.key} className="min-w-0">
              {children(frame.view.record, frame.save)}
            </div>
          </div>
        </ToolDraftContext.Provider>
      ) : null}
    </DataState>
  );
}

/** Runs a save and keeps its busy / error / saved state for the bar. */
function useSaveRun(onSave: () => Promise<unknown>) {
  const [state, setState] = useState<{ busy: boolean; error: unknown; saved: boolean }>({ busy: false, error: null, saved: false });
  const run = async () => {
    setState({ busy: true, error: null, saved: false });
    try {
      await onSave();
      setState({ busy: false, error: null, saved: true });
    } catch (error) {
      setState({ busy: false, error, saved: false });
    }
  };
  return { ...state, run };
}

/** The editor's own unsaved flag, else the frame's (false outside a frame). */
function useUnsaved(dirty: boolean | undefined): boolean {
  const frame = useToolDraftContext();
  return dirty ?? frame?.dirty ?? false;
}

export interface SaveBarProps {
  onSave: () => Promise<unknown>;
  disabled?: boolean;
  /** why saving is not possible yet (shown next to the disabled button) */
  hint?: string;
  label?: string;
  updatedAt?: string | null;
  /** unsaved state of an editor outside a `ToolFrame` (inside one, the frame knows it) */
  dirty?: boolean;
}

/** The last-saved time of a read-only tool when no card head shows it. */
function LastSaved({ at }: { at: string | null }) {
  const { shortDateTime } = useRcaFormat();
  return at ? <p className="text-sm text-muted-foreground">Last saved {shortDateTime(at)}.</p> : null;
}

/** Why saving is not possible yet, on hover of the disabled button. */
const reasonOf = (disabled: boolean | undefined, hint: string | undefined) => (disabled && hint ? hint : null);

/**
 * The tool's save: the button with its disabled reason, and the friendly error. On a tool page (P03 D16) the button,
 * the saved / unsaved state and the last-saved time go to the sub page's head and only the error stays here; a tool
 * rendered on its own keeps them beside the button.
 */
export function SaveBar({ onSave, disabled, hint, label = 'Save', updatedAt, dirty }: SaveBarProps) {
  const { readOnly } = useCaseWorkspace();
  const save = useSaveRun(onSave);
  const reason = reasonOf(disabled, hint);
  const action = readOnly ? null : { label: save.busy ? 'Saving…' : label, disabled: Boolean(disabled) || save.busy, reason, busy: save.busy, run: () => void save.run() };
  const view = { dirty: useUnsaved(dirty), justSaved: save.saved, updatedAt: updatedAt ?? null, action };
  const headed = useReportToHead(view);
  if (readOnly) return headed ? null : <LastSaved at={view.updatedAt} />;
  if (headed) return save.error ? <FriendlyErrorAlert error={save.error} /> : null;
  return (
    <div className="space-y-2">
      {save.error ? <FriendlyErrorAlert error={save.error} /> : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" disabled={disabled || save.busy} title={reason ?? undefined} onClick={() => void save.run()} data-testid="save-tool">
          {save.busy ? 'Saving…' : label}
        </Button>
        <BarSaveState {...view} />
      </div>
    </div>
  );
}
