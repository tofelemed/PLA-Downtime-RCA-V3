import { BandSelect } from '@/features/pla-analytics/components/band-select';
import type { Option } from '../components/native-select';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import { useSearchParam, useUnitParam } from '../hooks/use-unit-param';
import type { ProfilesAreaTab } from '../model/profiles-area';

const ALL_UNITS = 'All units';
const ALL_PRODUCTS = 'All products';
const CHOOSE_UNIT = 'Choose a unit';

/** The unit select's id on each tab (kept from the labelled fields: specs and deep links read them). */
const UNIT_FIELD: Readonly<Record<ProfilesAreaTab, string>> = { profiles: 'profileUnitFilter', transitions: 'transitionUnit', streams: 'streamUnit' };

/** '' (the empty choice) and the loaded options; a value from the address stays chosen while the options load. */
function choicesOf(options: readonly Option[], chosen: string): string[] {
  const loaded = options.map((option) => option.value);
  return ['', ...loaded, ...(chosen && !loaded.includes(chosen) ? [chosen] : [])];
}

/**
 * The filters in a Profiles & rates card head (owner 14 Dec 2026: left, after the title): Profiles "All units" and "All
 * products"; Grade transitions and Streams one "Choose a unit". The selects are unlabelled, named for screen readers,
 * sized to their content, and keep their values in the address (`?unitId=`, `?productId=`), so the unit is carried
 * between tabs.
 */
export function ProfilesFilters({ tab, refs }: { tab: ProfilesAreaTab; refs: PlanningRefs }) {
  const [unitId, setUnitId] = useUnitParam();
  const [productId, setProductId] = useSearchParam('productId');
  const list = tab === 'profiles';
  const unitLabel = (id: string) => (id ? refs.unitName(id) : list ? ALL_UNITS : CHOOSE_UNIT);
  const productLabel = (id: string) => (id ? refs.productName(id) : ALL_PRODUCTS);
  return (
    <div role="group" aria-label="Profiles filters" className="flex flex-wrap items-center gap-2" data-testid="profiles-filters">
      <BandSelect id={UNIT_FIELD[tab]} label="Unit" value={unitId} options={choicesOf(refs.unitOptions, unitId)} labelOf={unitLabel} onChange={setUnitId} />
      {list && <BandSelect id="profileProductFilter" label="Product" value={productId} options={choicesOf(refs.productOptions, productId)} labelOf={productLabel} onChange={setProductId} />}
    </div>
  );
}
