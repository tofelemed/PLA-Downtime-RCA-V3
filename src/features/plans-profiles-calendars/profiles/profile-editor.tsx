import { Link, useNavigate } from 'react-router-dom';
import type { ProfileView } from '@/api/v2/types/profiles';
import { Button } from '@/features/ux-kit/controls/button';
import { describeError } from '@/features/ux-kit/errors';
import { StepForm, useSteps, type StepOutcome } from '@/features/ux-kit/step-form';
import { RefusalNotice } from '../components/refusal-notice';
import { refusalOf } from '../model/refusal';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import { useProfileForm, type ProfileFormState } from '../hooks/use-profile-form';
import { profileFormSteps, stepOfRefusal } from './profile-form-steps';

export interface ProfileEditorProps {
  /** absent = create a draft */
  profile: ProfileView | null;
  refs: PlanningRefs;
  /** Cancel, and the list link after a create: the list as the user left it */
  cancelTo: string;
  /** the saved profile's page, keeping the list address (`?back=`) */
  profileTo: (saved: ProfileView) => string;
}

interface OutcomeInput {
  form: ProfileFormState;
  refs: PlanningRefs;
  editing: boolean;
  cancelTo: string;
  profileTo: (saved: ProfileView) => string;
  addAnother: () => void;
  backToStep: () => void;
}

/** A new draft: its page (primary), another profile, the list. An edited draft: back to the profile. */
function savedOutcome(saved: ProfileView, { refs, editing, cancelTo, profileTo, addAnother }: OutcomeInput): StepOutcome {
  const detail = `${refs.unitName(saved.unitId)} × ${refs.productName(saved.productId)} · version ${saved.version}`;
  const view = (
    <Button asChild>
      <Link to={profileTo(saved)} data-testid="profile-saved-view">
        View profile
      </Link>
    </Button>
  );
  if (editing) return { kind: 'success', title: 'Draft saved', detail, actions: view };
  return {
    kind: 'success',
    title: 'Draft profile version created',
    detail,
    actions: (
      <>
        {view}
        <Button type="button" variant="secondary" onClick={addAnother}>
          New profile
        </Button>
        <Button asChild variant="secondary">
          <Link to={cancelTo}>Profiles & rates</Link>
        </Button>
      </>
    ),
  };
}

/** The result screen after a save: the saved draft, or the refusal with the way back to the step of the refused field. */
function outcomeOf(input: OutcomeInput): StepOutcome | null {
  const { saved, failure } = input.form;
  if (saved) return savedOutcome(saved, input);
  if (failure === null) return null;
  return {
    kind: 'error',
    title: 'The draft was not saved',
    detail: refusalOf(failure) ? <RefusalNotice error={failure} timezone={input.refs.timezone} /> : describeError(failure).message,
    actions: (
      <Button type="button" onClick={input.backToStep} data-testid="profile-refused-back">
        Back to the form
      </Button>
    ),
  };
}

/**
 * Create a draft profile version or edit a draft (`If-Match`) as a step form (owner 14 Dec 2026); approved versions are
 * never edited. The last step saves; the success screen opens the profile, the failure screen leads back to the step
 * holding the refused field, input kept. Same requests and checks as the one-page form.
 */
export function ProfileEditor({ profile, refs, cancelTo, profileTo }: ProfileEditorProps) {
  const navigate = useNavigate();
  const form = useProfileForm(profile, refs);
  const steps = profileFormSteps(form, refs, profile);
  const state = useSteps(steps.length);
  const addAnother = () => {
    form.startOver();
    state.goTo(0);
  };
  const backToStep = () => {
    const refused = Object.keys(form.serverErrors);
    form.clearFailure();
    state.goTo(Math.min(stepOfRefusal(refused, form.creating), state.reached));
  };
  return (
    <div data-testid="profile-editor">
      <StepForm
        testId="profile-form"
        steps={steps}
        state={state}
        submitLabel="Save draft"
        onSubmit={() => void form.save()}
        submitting={form.pending}
        onCancel={() => void form.confirmLeave().then((leave) => leave && navigate(cancelTo))}
        outcome={outcomeOf({ form, refs, editing: profile !== null, cancelTo, profileTo, addAnother, backToStep })}
      />
    </div>
  );
}
