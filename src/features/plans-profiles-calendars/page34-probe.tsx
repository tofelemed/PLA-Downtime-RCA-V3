import { useLocation } from 'react-router-dom';

/** Test-only: the current address as text, for the plan page's component tests. */
export function Page34Probe() {
  const { pathname, search } = useLocation();
  return <p data-testid="address">{`${pathname}${search}`}</p>;
}
