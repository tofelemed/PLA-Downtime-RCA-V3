import { useLocation } from 'react-router-dom';

/** Test-only: the address the page is at (path, `?unitId=` and hash), for assertions on where a link or step led. */
export function LocationProbe() {
  const location = useLocation();
  return <output data-testid="test-location">{location.pathname + location.search + location.hash}</output>;
}
