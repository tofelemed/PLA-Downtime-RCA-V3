import { Link } from 'react-router-dom';
import { useControlPlace } from '@/features/ux-kit/controls/control-place';
import { TAB_ROW_CLASSES, tabLinkClass } from '@/features/ux-kit/page-layout/tab-link-class';
import { searchOf, type TaskListValues } from '../model/task-list-filters';

const VIEWS = [
  { mine: '', label: 'All tasks', testId: 'tasks-view-all' },
  { mine: '1', label: 'My tasks', testId: 'tasks-view-mine' },
] as const;

/**
 * The Tasks page's two views top right in the header (owner P03 D1 pattern, replaces the "My tasks" switch): real links
 * that keep the other filters, so Back and shared URLs work; the URL key `mine` is unchanged.
 */
export function TaskViewTabs({ values }: { values: TaskListValues }) {
  const place = useControlPlace();
  const current = values.mine === '1' ? '1' : '';
  return (
    <nav aria-label="Task views" className="relative max-w-full overflow-x-auto">
      <ul className={TAB_ROW_CLASSES.list}>
        {VIEWS.map((view) => (
          <li key={view.testId} className={TAB_ROW_CLASSES.item}>
            <Link
              to={{ pathname: '/tasks', search: searchOf({ ...values, mine: view.mine }) }}
              data-testid={view.testId}
              aria-current={view.mine === current ? 'page' : undefined}
              className={tabLinkClass(view.mine === current, place)}
            >
              {view.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
