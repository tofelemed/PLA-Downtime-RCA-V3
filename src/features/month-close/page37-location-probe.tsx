import { useLocation } from 'react-router-dom';

/** Test-only: the address the page is at, for assertions on the URL keys. */
export function LocationProbe() {
  const location = useLocation();
  return (
    <>
      <output data-testid="test-location">{location.search}</output>
      <output data-testid="test-location-path">{location.pathname}</output>
    </>
  );
}
