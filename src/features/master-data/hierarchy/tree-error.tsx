import { Button } from '@/features/ux-kit/controls/button';

export interface TreeErrorProps {
  /** "The units could not be loaded." */
  text: string;
  onRetry: () => void;
  /** the row's indent, as the tree's other status lines */
  indent?: number;
}

/** A failed read in the tree or the search (page 48 ruling 8): the shared words and a Retry button, never the empty text. */
export function TreeError({ text, onRetry, indent }: TreeErrorProps) {
  const style = indent === undefined ? undefined : { paddingInlineStart: indent };
  return (
    <div role="alert" className="flex flex-wrap items-center gap-2 py-1 text-[13px] text-destructive" style={style}>
      <span>{text}</span>
      <Button size="sm" variant="secondary" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}
