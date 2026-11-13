import { useLocation } from 'react-router-dom';

/** Test helper of page 19: reports the address (path, query and hash) and the navigation state on every navigation. */
export function WhereProbe({ onChange }: { onChange: (address: string, state: unknown) => void }) {
  const location = useLocation();
  onChange(`${location.pathname}${location.search}${location.hash}`, location.state);
  return null;
}
