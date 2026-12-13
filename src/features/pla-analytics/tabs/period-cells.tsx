/** The owner's no-plan wording (2026-10-19, QA P-0) for one period, as a "!" after its label. */
export const NO_PLAN_ROW = 'No approved plan covers this period';

/** The same wording for a whole list, said once as the card's "!" (page 6 ruling 10). */
export const NO_PLAN_ALL = 'No approved plan covers these periods';

/** A unit name on one line, cut with the full name in its title, so the figures keep their room on a phone (UI review 6.2). */
export function UnitCell({ name }: { name: string }) {
  return (
    <span className="block max-w-[10rem] truncate" title={name}>
      {name}
    </span>
  );
}
