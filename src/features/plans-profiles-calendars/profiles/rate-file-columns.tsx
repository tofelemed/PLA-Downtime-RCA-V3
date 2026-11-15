import { Fragment } from 'react';
import { RATE_FILE_COLUMNS } from '../model/rate-import';

/**
 * The rate file's first line exactly as the file must carry it, in the monospace identifier style (design system §7,
 * UI review 53.6): it breaks only after a comma, never inside a column name.
 */
export function RateFileColumns() {
  return (
    <code className="font-mono text-xs" data-testid="rate-file-columns">
      {RATE_FILE_COLUMNS.map((column, i) => (
        <Fragment key={column}>
          {i > 0 && (
            <>
              ,<wbr />
            </>
          )}
          {column}
        </Fragment>
      ))}
    </code>
  );
}
