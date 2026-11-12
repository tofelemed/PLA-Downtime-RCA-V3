import { codePartOf } from '../model/display';

/** A reason as written, with its code kept on one line so it never breaks as "MECH- / GEARBOX" (UI review 3.1). */
export function ReasonText({ label }: { label: string }) {
  const parts = codePartOf(label);
  if (!parts) return <>{label}</>;
  return (
    <>
      <span className="whitespace-nowrap">{parts.code}</span>
      {parts.separator}
      {parts.rest}
    </>
  );
}
