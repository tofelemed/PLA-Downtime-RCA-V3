import { useLocation } from 'react-router-dom';

/** Test helper of page 18: reports the address (path and search) on every navigation. */
export function LocationProbe({ onChange }: { onChange: (address: string) => void }) {
  const location = useLocation();
  onChange(`${location.pathname}${location.search}`);
  return null;
}
