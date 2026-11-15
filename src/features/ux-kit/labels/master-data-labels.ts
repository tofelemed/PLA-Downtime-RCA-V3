/** Labels of the master-data screens (units, assets, products, RCA settings). */
export const RECORD_STATUS_FILTER_LABELS: Readonly<Record<'active' | 'retired' | 'all', string>> = {
  active: 'Active',
  retired: 'Retired',
  all: 'Active and retired',
};

/** The units list's status choices, named by what they list (page 45 ruling 3); the other lists keep the short words. */
export const UNIT_STATUS_FILTER_LABELS: Readonly<Record<'active' | 'retired' | 'all', string>> = {
  active: 'Active units',
  retired: 'Retired units',
  all: 'Active and retired units',
};

export const PRODUCT_AVAILABILITY_LABELS: Readonly<Record<'organization' | 'plant', string>> = {
  organization: 'All plants of the organization',
  plant: 'This plant only',
};

export const CAUSE_CATEGORY_LABELS: Readonly<
  Record<'Equipment' | 'Process' | 'Material' | 'Personnel' | 'Environment' | 'Method', string>
> = {
  Equipment: 'Equipment',
  Process: 'Process',
  Material: 'Material',
  Personnel: 'Personnel',
  Environment: 'Environment',
  Method: 'Method',
};

/** Ask 47.1 (owner D24): "Critical" is the value the RCA trigger policy names (matched without case). */
export const ASSET_CRITICALITY_LABELS: Readonly<Record<'Critical' | 'High' | 'Medium' | 'Low', string>> = {
  Critical: 'Critical',
  High: 'High',
  Medium: 'Medium',
  Low: 'Low',
};

/** Asset types offered by the form (free text is stored; these are the v1 choices). */
export const ASSET_TYPE_OPTIONS = ['Equipment', 'Instrument', 'Tool', 'Vehicle', 'Building', 'Other'] as const;

/** Operating statuses offered by the asset form (v1 choices; stored as text). */
export const ASSET_STATUS_OPTIONS = ['Active', 'Inactive', 'Maintenance', 'Offline'] as const;

/**
 * The operating statuses' display words (design system §13 rule 17; UI review 47.6): the stored "Active" reads "In
 * operation", so it is not taken for the record's own Active badge (not retired). Stored values are unchanged.
 */
export const ASSET_STATUS_LABELS: Readonly<Record<(typeof ASSET_STATUS_OPTIONS)[number], string>> = {
  Active: 'In operation',
  Inactive: 'Inactive',
  Maintenance: 'Maintenance',
  Offline: 'Offline',
};

/** Sort choices of the master-data lists. */
export const MASTER_DATA_SORT_LABELS: Readonly<Record<'code' | 'name' | '-createdAt', string>> = {
  code: 'Code (A–Z)',
  name: 'Name (A–Z)',
  '-createdAt': 'Newest first',
};

/** Where a buffer level came from (page 48 ruling 19): the stored code in words; an unknown code falls back through `labelOf`. */
export const BUFFER_LEVEL_SOURCE_LABELS: Readonly<Record<'manual' | 'signal' | 'import', string>> = {
  manual: 'Manual',
  signal: 'Signal',
  import: 'Import',
};
