import type { CodeChangeBody, CodeCreateBody } from '@/api/v2/queries/codes-admin';
import type { CodeDetailView, CodeLibraryPath } from '@/api/v2/types/codes-admin';

type OeeComponent = NonNullable<CodeCreateBody['defaultOeeComponent']>;
type ScheduleClass = NonNullable<CodeCreateBody['defaultScheduleClass']>;

/** Enum values of the API (typed against the generated OpenAPI body, so a drift fails the build). */
export const OEE_COMPONENTS: readonly OeeComponent[] = ['availability', 'performance', 'quality', 'idle', 'none'];
export const SCHEDULE_CLASSES: readonly ScheduleClass[] = ['planned', 'unplanned', 'external', 'unknown'];

export interface LibrarySpec {
  path: CodeLibraryPath;
  label: string;
  hierarchical: boolean;
  /** fields the editor shows besides name and description */
  fields: ReadonlyArray<'category' | 'defaults' | 'valuation'>;
}

export const LIBRARIES: Readonly<Record<CodeLibraryPath, LibrarySpec>> = {
  'reason-codes': { path: 'reason-codes', label: 'Reason codes', hierarchical: true, fields: ['category', 'defaults'] },
  'impact-codes': { path: 'impact-codes', label: 'Cost codes', hierarchical: false, fields: ['category', 'valuation'] },
};

/** Library order of the picker (reason codes first: the library most plants edit). */
export const LIBRARY_PATHS: readonly CodeLibraryPath[] = ['reason-codes', 'impact-codes'];

/** Whether a route or URL value names a library. */
export const isCodeLibrary = (value: string | undefined): value is CodeLibraryPath =>
  value !== undefined && (LIBRARY_PATHS as readonly string[]).includes(value);

/** "Reason code" from "Reason codes" (dialog titles, buttons). */
export const singularLabel = (library: CodeLibraryPath): string => LIBRARIES[library].label.replace(/ies$/, 'y').replace(/s$/, '');

/** Editable values of a code as form text. */
export interface CodeForm {
  name: string;
  description: string;
  category: string;
  oeeComponent: string;
  scheduleClass: string;
  impactCodeId: string;
}

export function formOf(code: CodeDetailView): CodeForm {
  return {
    name: code.name,
    description: code.description ?? '',
    category: code.category ?? '',
    oeeComponent: code.defaults?.oeeComponent ?? '',
    scheduleClass: code.defaults?.scheduleClass ?? '',
    impactCodeId: code.defaults?.impactCodeId ?? '',
  };
}

const orNull = (text: string) => (text.trim() === '' ? null : text.trim());

/** Body of the next version: only the fields the library has (others would be 422 FIELD_NOT_ALLOWED). */
export function changeBodyOf(spec: LibrarySpec, form: CodeForm): CodeChangeBody {
  const body: CodeChangeBody = { name: form.name.trim(), description: orNull(form.description) };
  if (spec.fields.includes('category')) body.category = orNull(form.category);
  if (spec.fields.includes('defaults')) {
    body.defaultOeeComponent = (orNull(form.oeeComponent) as OeeComponent | null) ?? null;
    body.defaultScheduleClass = (orNull(form.scheduleClass) as ScheduleClass | null) ?? null;
    body.defaultImpactCodeId = orNull(form.impactCodeId);
  }
  return body;
}

/** The empty values of a new code's form (the create dialog, B2). */
export const EMPTY_CODE_FORM: CodeForm = { name: '', description: '', category: '', oeeComponent: '', scheduleClass: '', impactCodeId: '' };

/**
 * Body of a create (B2): the code, the parent where the library is a tree, and every field the library has, as in an
 * edit (`changeBodyOf`); a field of another library would be 422 FIELD_NOT_ALLOWED.
 */
export function createBodyOf(spec: LibrarySpec, code: string, form: CodeForm, parent: string): CodeCreateBody {
  const { name, ...fields } = changeBodyOf(spec, form);
  const body: CodeCreateBody = { code: code.trim(), name: name ?? '' };
  if (spec.hierarchical) body.parentId = parent || null;
  return { ...body, ...fields };
}

/** The one empty state of a code library, tree or flat table (QA L6), for a code writer. */
export const CODE_LIBRARY_EMPTY = { title: 'No codes yet', text: 'Create the first code of this library.' } as const;

/** A library's empty words follow the reader (page 50 ruling 14): only a code writer is asked to create one. */
export function codeLibraryEmpty(writer: boolean): { title: string; text: string } {
  return writer ? CODE_LIBRARY_EMPTY : { title: 'No codes yet', text: 'No codes in this library yet.' };
}
