import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { V2ApiError, type FieldError } from '@/api/v2/errors';
import { ApiError } from '@/services/api/httpClient';
import { describeError, refusalTitle, UNEXPECTED_FIELDS_TEXT, UNNAMED_VALUE_TEXT } from './describe-error';
import { ERROR_MESSAGES, NETWORK_MESSAGE, statusMessage, UNKNOWN_MESSAGE } from './error-messages';
import { fieldLabel } from './field-label';
import { FriendlyErrorAlert } from './friendly-error-alert';
import { friendlyToastContent } from './friendly-toast';
import { ADJUSTMENT_MESSAGES, PLANT_WIDE_POLICY_MESSAGES } from './messages-context';
import { SupportReference } from './support-reference';

const CORR = '7e1d2c3b-1234-4abc-8def-0123456789ab';
const v2 = (status: number, code: string, message: string, fieldErrors: FieldError[] = []) =>
  new V2ApiError(status, { code, message, fieldErrors, correlationId: CORR, retryable: false });

function expectNothingInternal(text: string) {
  expect(text).not.toMatch(/[A-Z]{3,}_[A-Z_]+/);
  expect(text).not.toContain(CORR);
  expect(text).not.toMatch(/\b\d{3}\b/);
}

describe('describeError', () => {
  it('a known code: mapped title and text; code, status and correlation id only in the reference', () => {
    const friendly = describeError(v2(422, 'UOM_MIXED', 'UOM_MIXED'));
    expect(friendly.title).toBe('Different units of measure cannot be added up');
    expect(friendly.message).toBe(ERROR_MESSAGES.UOM_MIXED.text);
    expect(friendly.reference).toEqual({ code: 'UOM_MIXED', status: 422, correlationId: CORR });
    expectNothingInternal(`${friendly.title} ${friendly.message}`);
  });

  it('a refused grain change of a daily plant reads in plain words (loss accounting approval)', () => {
    const friendly = describeError(v2(422, 'GRAIN_CHANGE_UNSUPPORTED', 'Changing the grain, day start or accounting unit of a plant already on daily accounting is not supported yet'));
    expect(friendly.title).toBe('This change is not supported yet');
    expect(friendly.message).toBe(ERROR_MESSAGES.GRAIN_CHANGE_UNSUPPORTED.text);
    expectNothingInternal(`${friendly.title} ${friendly.message}`);
  });

  it('a context map words a generic code for one kind of screen; elsewhere the generic text stays', () => {
    const refusal = v2(403, 'TENANT_SCOPE_REQUIRED', 'This change is not limited to your units; a tenant-wide grant is required');
    const inContext = describeError(refusal, PLANT_WIDE_POLICY_MESSAGES);
    expect(inContext.title).toBe('A plant-wide policy needs an approver for the whole plant');
    expect(inContext.message).toMatch(/Choose one of your units, or ask a plant-level approver/);
    expect(inContext.reference?.code).toBe('TENANT_SCOPE_REQUIRED');
    expectNothingInternal(`${inContext.title} ${inContext.message}`);
    expect(describeError(refusal).title).toBe(ERROR_MESSAGES.TENANT_SCOPE_REQUIRED.title);
    expect(describeError(v2(422, 'INVALID_POLICY', 'x'), PLANT_WIDE_POLICY_MESSAGES).title).toBe(ERROR_MESSAGES.INVALID_POLICY.title);
  });

  it('the actuals adjustment form words three codes for itself; elsewhere the shared texts stay (page 11 ruling 11)', () => {
    const zero = describeError(v2(400, 'INVALID_QUANTITY', 'quantity must not be zero'), ADJUSTMENT_MESSAGES);
    expect(zero).toMatchObject({ title: 'The change cannot be zero', message: 'Enter a positive or a negative number; a negative number lowers the figure.' });
    const outside = describeError(v2(422, 'INVALID_RANGE', 'window outside slice'), ADJUSTMENT_MESSAGES);
    expect(outside).toMatchObject({ title: 'The measurement window is outside this product’s time', message: 'Enter both ends within the product’s time in the period, the end after the start.' });
    const replaced = describeError(v2(409, 'SLICE_SUPERSEDED', 'slice superseded'), ADJUSTMENT_MESSAGES);
    expect(replaced).toMatchObject({ title: 'This product’s part of the period was replaced', message: 'The period was recalculated. Reload the page and choose the product again.' });
    for (const friendly of [zero, outside, replaced]) expect(`${friendly.title} ${friendly.message}`).not.toMatch(/\bslices?\b/i);
    expect(describeError(v2(400, 'INVALID_QUANTITY', 'x')).message).toBe(ERROR_MESSAGES.INVALID_QUANTITY.text);
    expect(describeError(v2(422, 'INVALID_RANGE', 'x')).title).toBe(ERROR_MESSAGES.INVALID_RANGE.title);
  });

  it('DAY_NOT_READY: a period without computable figures asks for a recompute; unapproved shifts keep the approval text', () => {
    const dayRefusal = (pending: Array<Record<string, unknown>>) =>
      new V2ApiError(422, { code: 'DAY_NOT_READY', message: 'x', correlationId: CORR, retryable: false, details: { pending } });
    const empty = describeError(dayRefusal([{ periodId: 'p1', shiftName: 'A', workflow: 'approved', reason: 'NO_COMPUTABLE_SLICE' }]));
    expect(empty.title).toBe('A period of this day has no computable figures');
    expect(empty.message).toBe('Revise and recompute it before certifying.');
    expectNothingInternal(`${empty.title} ${empty.message}`);
    const unapproved = describeError(dayRefusal([{ periodId: 'p1', shiftName: 'A', workflow: 'in_review' }]));
    expect(unapproved.title).toBe('The day is not ready to certify');
    expect(unapproved.message).toBe('Every shift of the day has to be approved first.');
  });

  it('a start or end in the future asks for a time up to now (DT-09)', () => {
    const friendly = describeError(
      v2(422, 'IN_FUTURE', 'endTime must not be in the future', [{ field: 'endTime', message: 'endTime must not be in the future' }]),
    );
    expect(friendly.title).toBe('The time is in the future');
    expectNothingInternal(`${friendly.title} ${friendly.message}`);
  });

  it('an RCA case that cannot close yet says what is missing in the server words (RCA-01)', () => {
    const friendly = describeError(
      v2(422, 'CLOSE_BLOCKED', 'finish every action before closing the case', [
        { field: 'actions', message: 'finish every action (done, or cancelled with a reason) before closing the case' },
      ]),
    );
    expect(friendly.title).toBe('Closure cannot be requested yet');
    expect(friendly.message).toBe('Finish every action before closing the case');
    expectNothingInternal(`${friendly.title} ${friendly.message}`);
  });

  it('an unknown code with a sentence: status-class title and the server sentence', () => {
    const friendly = describeError(v2(409, 'BRAND_NEW_RULE', 'the shift is already closed'));
    expect(friendly.title).toBe('This was changed by someone else');
    expect(friendly.message).toBe('The shift is already closed');
  });

  it('an unknown code whose message is the code, or a generated / id-bearing message: fallback text', () => {
    expect(describeError(v2(422, 'WEIRD_CODE', 'WEIRD_CODE')).message).toBe(UNNAMED_VALUE_TEXT);
    expect(describeError(v2(404, 'HTTP_404', 'Request failed with status 404')).title).toBe('Not found');
    expect(describeError(v2(400, 'X_Y', `plan ${CORR} is locked`)).message).not.toContain(CORR);
    expect(describeError(v2(400, 'X_Y', 'uses oee_policy@3 already')).message).toBe(UNNAMED_VALUE_TEXT);
  });

  it('a 5xx never shows the server text', () => {
    const friendly = describeError(v2(500, 'INTERNAL_ERROR', 'relation "x" does not exist'));
    expect(friendly.title).toBe('The request could not be completed');
    expect(friendly.message).toBe('Try again. If it keeps happening, contact support.');
    expect(describeError(v2(502, 'SOMETHING', 'Bad gateway')).title).toBe('The request could not be completed');
  });

  it('a network TypeError (no answer at all): cannot connect, no reference (UI review 59.2)', () => {
    const friendly = describeError(new TypeError('Failed to fetch'));
    expect(friendly.title).toBe('Cannot connect');
    expect(friendly.message).toBe('The request did not get through. Check your network connection and try again.');
    expect(friendly.reference).toBeNull();
  });

  it('a v1 ApiError: envelope code, legacy validation list as field messages', () => {
    const body = { code: 'VALIDATION_FAILED', message: ['property foo should not exist', 'quantity must be a positive number'], correlationId: CORR };
    const friendly = describeError(new ApiError(400, 'Bad Request', '/api/x', body));
    expect(friendly.title).toBe('Some values were not accepted');
    expect(friendly.fieldMessages).toEqual([
      { field: 'foo', label: 'Unexpected field', message: 'foo', unexpected: true },
      { field: 'quantity', label: 'Quantity', message: 'Must be a positive number', unexpected: false },
    ]);
    expect(friendly.reference?.correlationId).toBe(CORR);
    const bare = describeError(new ApiError(403, 'Forbidden', '/api/users'));
    expect(bare.title).toBe("You don't have permission for this");
    expect(bare.message).not.toContain('403');
  });

  it('field errors get plain labels', () => {
    const friendly = describeError(v2(422, 'VALIDATION_FAILED', 'Validation failed', [{ field: 'lines[0].quantity', message: 'must be positive' }]));
    expect(friendly.fieldMessages).toEqual([{ field: 'lines[0].quantity', label: 'Line 1 · Quantity', message: 'Must be positive', unexpected: false }]);
  });

  it('a property the server does not accept is named as an unexpected field, never as "highlighted"', () => {
    const friendly = describeError(
      v2(422, 'VALIDATION_FAILED', 'property rowVersion should not exist', [
        { field: 'rowVersion', message: 'property rowVersion should not exist', constraint: 'whitelistValidation' },
      ]),
    );
    expect(friendly.fieldMessages).toEqual([{ field: 'rowVersion', label: 'Unexpected field', message: 'rowVersion', unexpected: true }]);
    expect(friendly.message).toBe(UNEXPECTED_FIELDS_TEXT);
    const nested = describeError(v2(422, 'VALIDATION_FAILED', 'x', [{ field: 'lines.0.createdAt', message: 'property createdAt should not exist' }]));
    expect(nested.fieldMessages[0]).toMatchObject({ label: 'Unexpected field', message: 'lines.0.createdAt', unexpected: true });
  });

  it('a generic refusal without field errors shows the server reason, or says that no value was named', () => {
    expect(describeError(v2(400, 'BAD_REQUEST', 'Unknown approval kind')).message).toBe('Unknown approval kind');
    expect(describeError(v2(400, 'BAD_REQUEST', 'Validation failed (uuid is expected)')).message).toBe(UNNAMED_VALUE_TEXT);
    expect(describeError(v2(422, 'VALIDATION_FAILED', 'VALIDATION_FAILED')).message).toBe(UNNAMED_VALUE_TEXT);
    const v1 = describeError(new ApiError(400, 'Bad Request', '/api/x', { code: 'BAD_REQUEST', message: 'Missing required fields' }));
    expect(v1.title).toBe('Some values were not accepted');
    expect(v1.message).toBe('Missing required fields');
  });

  it('plain errors and unknown values', () => {
    expect(describeError(new Error('Choose a unit first')).message).toBe('Choose a unit first');
    expect(describeError(new ReferenceError('x is not defined')).message).toBe('Try again. If it keeps happening, contact support.');
    expect(describeError(undefined).title).toBe('Something went wrong');
    expect(describeError({ weird: true }).reference).toBeNull();
  });

  it('refusalTitle and toast content', () => {
    expect(refusalTitle('SEPARATION_OF_DUTIES', 409)).toBe('Someone else must approve this');
    expect(refusalTitle('UNKNOWN', 412)).toBe('This record changed since you opened it');
    expect(refusalTitle(null, 429)).toBe('Too many requests');
    const toast = friendlyToastContent(v2(422, 'VALIDATION_FAILED', 'x', [{ field: 'validFrom', message: 'must be a date' }]));
    expect(toast).toEqual({ title: 'Some values were not accepted', description: 'Check the highlighted values and try again. Valid from: Must be a date.' });
    const many = friendlyToastContent(
      v2(422, 'VALIDATION_FAILED', 'x', ['a', 'b', 'c', 'd', 'e'].map((field) => ({ field, message: `property ${field} should not exist` }))),
    );
    expect(many.description).toBe(`${UNEXPECTED_FIELDS_TEXT} Unexpected field: a. Unexpected field: b. Unexpected field: c. And 2 more.`);
  });

  it('every mapped message is plain language', () => {
    for (const [code, message] of Object.entries(ERROR_MESSAGES)) {
      expect(message.title, code).not.toContain(code);
      expect(`${message.title} ${message.text ?? ''}`, code).not.toMatch(/[A-Z]{2,}_[A-Z]/);
    }
  });

  it('no shared error word on screen says "server": the thing is named in plain words (UI review 59.2)', () => {
    const statuses = [0, 400, 401, 403, 404, 409, 412, 413, 418, 422, 429, 500, 502, 503, 504];
    const shown = [
      ...Object.entries(ERROR_MESSAGES).map(([code, message]) => [code, `${message.title} ${message.text ?? ''}`]),
      ['network', `${NETWORK_MESSAGE.title} ${NETWORK_MESSAGE.text}`],
      ['unknown', `${UNKNOWN_MESSAGE.title} ${UNKNOWN_MESSAGE.text}`],
      ['unnamed value', UNNAMED_VALUE_TEXT],
      ['unexpected fields', UNEXPECTED_FIELDS_TEXT],
      ...statuses.map((status) => [`status ${status}`, `${statusMessage(status).title} ${statusMessage(status).text}`]),
    ];
    expect(shown.filter(([, text]) => /\bserver\b/i.test(text)).map(([where]) => where)).toEqual([]);
    expect(ERROR_MESSAGES.PI_UNREACHABLE.title).toBe('The historian (PI) cannot be reached');
  });
});

describe('fieldLabel', () => {
  it('turns server paths into labels', () => {
    expect(fieldLabel('lines[0].quantity')).toBe('Line 1 · Quantity');
    expect(fieldLabel('slices.2.unitId')).toBe('Slice 3 · Unit');
    expect(fieldLabel('validFrom')).toBe('Valid from');
    expect(fieldLabel('entries[1].productId')).toBe('Entry 2 · Product');
    expect(fieldLabel('')).toBe('');
  });
});

describe('SupportReference and FriendlyErrorAlert', () => {
  afterEach(() => vi.unstubAllGlobals());
  const reference = { code: 'UOM_MIXED', status: 422, correlationId: CORR };

  it('copies the reference without showing it', async () => {
    const writeText = vi.fn(async (_text: string) => undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    const { container } = render(<SupportReference reference={reference} />);
    expect(container.textContent).not.toContain(CORR);
    fireEvent.click(screen.getByRole('button', { name: 'Copy support reference' }));
    await waitFor(() => expect(screen.getByText('Copied')).toBeInTheDocument());
    expect(writeText.mock.calls[0][0]).toMatch(new RegExp(`^Traverse Forge support reference: code=UOM_MIXED status=422 ref=${CORR} at=\\d{4}-`));
  });

  it('falls back to a selected read-only field when the clipboard is refused', async () => {
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: vi.fn(async () => Promise.reject(new Error('denied'))) } });
    render(<SupportReference reference={reference} />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy support reference' }));
    const field = await screen.findByLabelText('Support reference (copy it manually)');
    expect((field as HTMLInputElement).readOnly).toBe(true);
  });

  it('renders nothing without a code or correlation id', () => {
    const { container } = render(<SupportReference reference={{ code: null, status: 500, correlationId: null }} />);
    expect(container.innerHTML).toBe('');
  });

  it('the alert shows title, message, field messages and retry; the code is only an attribute', () => {
    const onRetry = vi.fn();
    const error = v2(422, 'CODE_HAS_CHILDREN', 'CODE_HAS_CHILDREN', [{ field: 'parentId', message: 'has children' }]);
    const { container } = render(<FriendlyErrorAlert error={error} onRetry={onRetry} />);
    expect(screen.getByText('This code has sub-codes')).toBeInTheDocument();
    expect(screen.getByText('Move or retire its sub-codes first.')).toBeInTheDocument();
    expect(screen.getByText('Parent')).toBeInTheDocument();
    expect(container.querySelector('[data-code="CODE_HAS_CHILDREN"]')).not.toBeNull();
    expect(container.textContent).not.toMatch(/CODE_HAS_CHILDREN|422/);
    expect(container.textContent).not.toContain(CORR);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('the alert names an unexpected field so a tester can report it', () => {
    const error = v2(422, 'VALIDATION_FAILED', 'x', [{ field: 'xyz', message: 'property xyz should not exist', constraint: 'whitelistValidation' }]);
    const { container } = render(<FriendlyErrorAlert error={error} />);
    const item = container.querySelector('[data-field="xyz"]');
    expect(item?.textContent).toBe('Unexpected field: xyz');
    expect(item?.getAttribute('data-unexpected')).toBe('true');
    expect(container.textContent).not.toContain('highlighted');
  });
});
