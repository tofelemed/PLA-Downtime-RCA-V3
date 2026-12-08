import { useLocation } from 'react-router-dom';

/** Test-only: the current address (and its navigation state) as text, for page 9's component tests. */
export function Page9Probe() {
  const location = useLocation();
  return (
    <output data-testid="location" data-state={JSON.stringify(location.state ?? null)}>
      {location.pathname}
      {location.search}
      {location.hash}
    </output>
  );
}
