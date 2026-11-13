import type { ReactNode } from 'react';
import type { FmeaCause, FmeaEffect } from '@/api/v2/types/rca-analyses';
import { AssessmentValue, ScoreValue, TextValue } from './fmea-cells';
import type { CauseScore } from './fmea-model';

/** One fact of an FMEA row: its label (the stacked phone row shows it), its value or control, its table cell look. */
export interface FmeaField {
  key: string;
  label: string;
  node: ReactNode;
  /** classes of its table cell after the base cell look */
  cell: string;
  testId?: string;
}

export interface FmeaRowInput<T> {
  item: T;
  index: number;
  readOnly: boolean;
  onChange: (next: T) => void;
}

const numericCell = 'text-right tabular-nums';
const textCell = 'max-w-[40ch] whitespace-pre-wrap break-words';

const splitActions = (text: string) =>
  text
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean);

/** The facts of an effect: its words, severity and current controls. */
export function effectFields({ item: effect, index, readOnly, onChange }: FmeaRowInput<FmeaEffect>): FmeaField[] {
  const n = index + 1;
  return [
    {
      key: 'effect',
      label: `Effect ${n}`,
      cell: textCell,
      node: <TextValue label={`Effect ${n}`} value={effect.description} readOnly={readOnly} maxLength={2000} onChange={(description) => onChange({ ...effect, description })} />,
    },
    {
      key: 'severity',
      label: 'Severity',
      cell: numericCell,
      node: <ScoreValue label={`Severity of effect ${n}`} value={effect.severity} readOnly={readOnly} onChange={(severity) => onChange({ ...effect, severity })} />,
    },
    {
      key: 'controls',
      label: 'Current controls',
      cell: textCell,
      node: <TextValue label={`Current controls of effect ${n}`} value={effect.currentControls} readOnly={readOnly} maxLength={1000} onChange={(currentControls) => onChange({ ...effect, currentControls })} />,
    },
  ];
}

/** The ratings and the control of a cause: occurrence, detection and the detection control. */
function causeRatings({ item: cause, index, readOnly, onChange }: FmeaRowInput<FmeaCause>): FmeaField[] {
  const n = index + 1;
  return [
    {
      key: 'occurrence',
      label: 'Occurrence',
      cell: numericCell,
      node: <ScoreValue label={`Occurrence of cause ${n}`} value={cause.occurrence} readOnly={readOnly} onChange={(occurrence) => onChange({ ...cause, occurrence })} />,
    },
    {
      key: 'detection',
      label: 'Detection',
      cell: numericCell,
      node: <ScoreValue label={`Detection of cause ${n}`} value={cause.detection} readOnly={readOnly} onChange={(detection) => onChange({ ...cause, detection })} />,
    },
    {
      key: 'control',
      label: 'Detection control',
      cell: textCell,
      node: (
        <TextValue
          label={`Detection control of cause ${n}`}
          value={cause.detectionControl ?? ''}
          readOnly={readOnly}
          maxLength={1000}
          onChange={(value) => onChange({ ...cause, detectionControl: value.trim() === '' ? null : value })}
        />
      ),
    },
  ];
}

/** The facts of a cause: its words, ratings, control and recommended actions, then the computed RPN and assessment. */
export function causeFields(input: FmeaRowInput<FmeaCause> & { rpn: ReactNode; status: CauseScore }): FmeaField[] {
  const { item: cause, index, readOnly, onChange } = input;
  const n = index + 1;
  return [
    {
      key: 'cause',
      label: `Cause ${n}`,
      cell: textCell,
      node: <TextValue label={`Cause ${n}`} value={cause.description} readOnly={readOnly} maxLength={2000} onChange={(description) => onChange({ ...cause, description })} />,
    },
    ...causeRatings(input),
    {
      key: 'actions',
      label: 'Recommended actions (separate with ;)',
      cell: textCell,
      node: (
        <TextValue
          label={`Recommended actions of cause ${n} (separate with ;)`}
          value={cause.recommendedActions.join('; ')}
          readOnly={readOnly}
          onChange={(value) => onChange({ ...cause, recommendedActions: splitActions(value) })}
        />
      ),
    },
    { key: 'rpn', label: 'RPN', cell: `${numericCell} font-medium`, node: input.rpn, testId: 'fmea-rpn' },
    { key: 'assessment', label: 'Assessment', cell: 'whitespace-nowrap', node: <AssessmentValue status={input.status} />, testId: 'fmea-score' },
  ];
}
