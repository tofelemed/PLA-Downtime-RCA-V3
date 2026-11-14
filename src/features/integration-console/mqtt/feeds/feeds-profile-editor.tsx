import type { ConnectionView } from '@/api/v2/types/integrations';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { ConsoleRefusal } from '../../components/console-refusal';
import { IntegrationCard } from '../../components/integration-card';
import { useFeedsDraft } from '../hooks/use-feeds-draft';
import { MESSAGE_PROFILE_HELP } from '../model/profile-help';
import { ProfileSaveBar } from '../profile-save-bar';
import { FeedsEditor } from './feeds-editor';

/**
 * Message profile tab of a feeds connection (page 56 rulings 8, 15, 21): one card, each feed a titled part, saved as
 * `payloadProfilePatch: { feeds }`; leaving with unsaved changes asks first.
 */
export function FeedsProfileEditor({ connection }: { connection: ConnectionView }) {
  const { canWriteIntegration } = useCapabilities();
  const draft = useFeedsDraft(connection);
  useUnsavedChangesGuard(draft.patch !== null);
  return (
    <IntegrationCard title="Message profile" help={MESSAGE_PROFILE_HELP}>
      <div className="min-w-0 space-y-4" data-testid="profile-editor" data-kind="feeds" data-dirty={draft.patch !== null}>
        <ProfileSaveBar editor={draft} canWrite={canWriteIntegration} />
        <ConsoleRefusal error={draft.failed} />
        {!canWriteIntegration && <p className="text-sm text-muted-foreground">Read only: only a SuperAdmin changes the feeds.</p>}
        <FeedsEditor feeds={draft.feeds} errors={draft.feedErrors} onChange={draft.change} readOnly={!canWriteIntegration} />
      </div>
    </IntegrationCard>
  );
}
