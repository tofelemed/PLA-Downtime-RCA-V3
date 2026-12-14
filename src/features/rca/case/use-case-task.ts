import { useState } from 'react';
import { v2Request } from '@/api/v2/client';
import { useCreateTask } from '@/api/v2/queries/administration-tasks';
import type { ListResponse } from '@/api/v2/types/envelopes';
import type { TaskView } from '@/api/v2/types/administration';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { friendlyToastContent } from '@/features/ux-kit/errors';
import { caseTask } from '../model/task-payload';
import { useCaseWorkspace } from './case-context';

/** True when a task of this case already carries the title (one request, made on click). */
async function taskExists(rcaId: string, title: string): Promise<boolean> {
  const page = await v2Request<ListResponse<TaskView>>({ method: 'GET', path: '/tasks', query: { linkType: 'RCA', linkId: rcaId, q: title.slice(0, 100), limit: 20 } });
  return page.data.items.some((task) => task.title === title);
}

/**
 * "Create investigation task" of the header's More menu (owner P03 D5, was the Recommendations card head): one follow-up
 * task for the whole investigation in Task Management, assigned to you, never twice for the same title. Same request and
 * toasts as the former button.
 */
export function useCreateCaseTask(): { create: () => void; busy: boolean; ready: boolean } {
  const { rca } = useCaseWorkspace();
  const { session } = useAuth();
  const create = useCreateTask();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (!session) return;
    setBusy(true);
    try {
      const body = caseTask(rca, session.user.id);
      if (await taskExists(rca.id, body.title)) {
        toast({ title: 'A task already exists', description: `"${body.title}" is already in Task Management.` });
        return;
      }
      await create.submit(body);
      toast({ title: 'Task created', description: `"${body.title}" is in Task Management.` });
    } catch (error) {
      toast({ ...friendlyToastContent(error), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };
  return { create: () => void run(), busy, ready: Boolean(session) };
}
