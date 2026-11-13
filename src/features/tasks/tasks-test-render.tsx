import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { TaskView } from '@/api/v2/types/administration';
import { LocationProbe } from '@/features/rca/pages/page18-location-probe';
import { UnsavedChangesDialogHost } from '@/features/ux-kit/unsaved-changes-dialog-host';
import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { TaskFormPage } from './task-form-page';
import { TasksPage } from './tasks-page';
import { MEMBERS, SUMMARY, TASKS } from './tasks-test-fixtures';

/**
 * The page 27 and 28 harness: `fetch` answers from the task world, and the pages render under their routes with a probe
 * that records where the app navigated. Mock the auth and plant contexts and the plant zone in the test file.
 */
export interface TaskWorld {
  tasks?: readonly TaskView[];
  /** `GET /tasks` answers 500 */
  failList?: boolean;
  /** the answer to a write (POST / PATCH / DELETE); default: the saved task */
  write?: (call: V2Call) => Response | undefined;
}

const TASK_PATH = /\/tasks\/([^/]+)$/;

function readOne(call: V2Call, world: TaskWorld): Response {
  const id = TASK_PATH.exec(call.url.pathname)?.[1];
  const found = (world.tasks ?? TASKS).find((task) => task.id === id);
  return found ? jsonResponse(200, found) : jsonResponse(404, errorBody('NOT_FOUND', 'Task not found'));
}

const readList = (_call: V2Call, world: TaskWorld) =>
  world.failList ? jsonResponse(500, errorBody('INTERNAL', 'Failed')) : jsonResponse(200, listPage([...(world.tasks ?? TASKS)]));

/** Path test → answer of a read; the first that matches wins (the summary before one task). */
const reads: readonly [(path: string) => boolean, (call: V2Call, world: TaskWorld) => Response][] = [
  [(path) => path.endsWith('/tasks/summary'), () => jsonResponse(200, SUMMARY)],
  [(path) => path.endsWith('/tasks'), readList],
  [(path) => path.endsWith('/users/directory'), () => jsonResponse(200, listPage(MEMBERS))],
  [(path) => TASK_PATH.test(path), readOne],
];

function reply(call: V2Call, world: TaskWorld): Response | undefined {
  if (call.method !== 'GET') return world.write?.(call) ?? jsonResponse(call.method === 'POST' ? 201 : 200, { ...TASKS[0], id: 't-new' });
  return reads.find(([matches]) => matches(call.url.pathname))?.[1](call, world);
}

export function stubTasks(world: TaskWorld = {}): V2Call[] {
  return stubV2Fetch((call) => reply(call, world));
}

/** The address the app is at (path and search), updated on every navigation. */
export const where = { current: '' };

export function renderTasks(entry: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>
        <LocationProbe onChange={(address) => (where.current = address)} />
        <UnsavedChangesDialogHost />
        <Routes>
          <Route path="/tasks" element={<TasksPage />} />
          <Route path="/tasks/new" element={<TaskFormPage />} />
          <Route path="/tasks/:taskId" element={<TaskFormPage />} />
          <Route path="*" element={<p>Another page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** `matchMedia` answering `(min-width: Npx)` for a window `width` px wide. */
export function viewport(width: number) {
  return (query: string) => ({
    matches: width >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  });
}
