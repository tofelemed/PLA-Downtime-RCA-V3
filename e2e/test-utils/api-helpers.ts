/**
 * Backend API Helpers for E2E Testing
 * 
 * These utilities allow tests to interact directly with the backend API
 * to set up test data, verify state, and clean up after tests.
 */

import { randomUUID } from 'node:crypto';
import type { AuthenticatedUser } from '../../src/services/api/authApi';

const API_BASE_URL = process.env.VITE_API_BASE_URL || 'http://localhost:4004/api';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  user?: (Partial<AuthenticatedUser> & { userId?: string }) | null;
}

export interface TestUser {
  email: string;
  password: string;
  name?: string;
  role?: string;
}

/** Minimal shape of any created resource: the API always returns its id. */
export interface EntityRef {
  id: string;
}

export interface NamedEntityRef extends EntityRef {
  name: string;
}

/**
 * Authenticate with the backend and return tokens
 */
export async function authenticate(
  email: string = 'test@example.com',
  password: string = 'Test123!@#'
): Promise<AuthTokens> {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });

    if (!response.ok) {
      // Try to register first if login fails
      await registerUser(email, password, 'E2E Test User', 'SuperAdmin');
      // Retry login after registration
      const retryResponse = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });
      
      if (!retryResponse.ok) {
        const errorText = await retryResponse.text();
        throw new Error(`Login failed after registration: ${retryResponse.status} ${errorText}`);
      }
      
      const retryData = await retryResponse.json();
      return {
        accessToken: retryData.accessToken || retryData.access_token || retryData.tokens?.accessToken || retryData.tokens?.access_token || retryData.data?.accessToken || retryData.data?.access_token,
        refreshToken: retryData.refreshToken || retryData.refresh_token || retryData.tokens?.refreshToken || retryData.tokens?.refresh_token || retryData.data?.refreshToken || retryData.data?.refresh_token,
        user: retryData.user || null,
      };
    }

    const data = await response.json();
    const tokens = {
      accessToken: data.accessToken || data.access_token || data.tokens?.accessToken || data.tokens?.access_token || data.data?.accessToken || data.data?.access_token,
      refreshToken: data.refreshToken || data.refresh_token || data.tokens?.refreshToken || data.tokens?.refresh_token || data.data?.refreshToken || data.data?.refresh_token,
      user: data.user || null,
    };
    
    if (!tokens.accessToken) {
      throw new Error('No access token received from login');
    }
    
    return tokens;
  } catch (error) {
    console.error('Authentication error:', error);
    throw error;
  }
}

/**
 * Register a new test user
 */
export async function registerUser(
  email: string,
  password: string,
  name: string = 'Test User',
  role: string = 'SuperAdmin'
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/auth/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password, name, role }),
  });

  if (!response.ok && response.status !== 409) {
    const error = await response.text();
    throw new Error(`Failed to register user: ${error}`);
  }
}

/**
 * Create an authenticated API request
 */
export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit & { token?: string } = {}
): Promise<T> {
  const { token, ...fetchOptions } = options;
  const headers = new Headers(fetchOptions.headers);
  
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  
  if (fetchOptions.body && !(fetchOptions.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
    
    // Ensure dates in body are properly formatted as ISO strings
    if (typeof fetchOptions.body === 'string') {
      try {
        const bodyObj = JSON.parse(fetchOptions.body);
        // Convert any Date objects or ensure date strings are ISO format
        const processedBody = JSON.stringify(bodyObj, (key, value) => {
          if (value instanceof Date) {
            return value.toISOString();
          }
          // If it's a string that looks like a date field, ensure it's ISO format
          if (typeof value === 'string' && (key.toLowerCase().includes('time') || key.toLowerCase().includes('date'))) {
            const date = new Date(value);
            if (!isNaN(date.getTime())) {
              return date.toISOString();
            }
          }
          return value;
        });
        fetchOptions.body = processedBody;
      } catch {
        // If parsing fails, use body as-is
      }
    }
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...fetchOptions,
    headers,
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`API request failed: ${response.status} ${error}`);
  }

  // Handle empty responses
  const contentType = response.headers.get('content-type');
  if (contentType?.includes('application/json')) {
    return response.json();
  }
  
  return response.text() as unknown as T;
}

/**
 * Create test organization
 */
export async function createTestOrganization(
  token: string,
  name: string = `Test Org ${Date.now()}`
): Promise<NamedEntityRef> {
  return apiRequest('/organizations', {
    method: 'POST',
    token,
    body: JSON.stringify({ name, code: `TEST-${Date.now()}` }),
  });
}

/**
 * Create test tenant (a SuperAdmin token: its plant-rule drafts are approved with it)
 */
export async function createTestTenant(
  token: string,
  organizationId: string,
  name: string = `Test Tenant ${Date.now()}`
): Promise<NamedEntityRef> {
  const tenant = await apiRequest<NamedEntityRef>('/v2/tenants', {
    method: 'POST',
    token,
    headers: { 'Idempotency-Key': randomUUID() },
    body: JSON.stringify({
      name,
      code: `TEST-TENANT-${Date.now()}`,
      organizationId,
      timezone: 'Asia/Tehran',
      // required since Task 1.6: the HDPE week
      weekStart: 'saturday',
      weekendDays: [4, 5],
    }),
  });
  await approvePlantRuleDrafts(token, tenant.id);
  return tenant;
}

/** The seven plant rules a new plant gets a draft of (6.3a, owner N4). */
const PLANT_RULE_KINDS = ['month_close', 'reconciliation_sla', 'coverage_gate', 'reconciliation_tolerance', 'oee_policy', 'rca_policy', 'work_reminders'];
/** The other policy drafts a new plant gets, listed and approved through their own module routes. */
const MODULE_POLICY_ROUTES = ['/v2/loss-accounting/versions', '/v2/source-authority/versions'];

interface DraftRow { id: string; state: string }

async function proposedDrafts(token: string, tenantId: string, path: string): Promise<DraftRow[]> {
  const page = await apiRequest<{ items: DraftRow[] }>(path, { token, headers: { 'X-Tenant-Id': tenantId } });
  return page.items.filter((row) => row.state === 'proposed');
}

/**
 * Signs off every pending plant-rule draft of a plant with a SuperAdmin token (owner N3 revised: a SuperAdmin
 * may approve its own drafts). Since 6.3a a new plant's rules are drafts and every rule read answers 422
 * POLICY_NOT_APPROVED until approved (N4), so each e2e world that creates a plant calls this after creating it.
 * Idempotent: only drafts still proposed are approved.
 */
export async function approvePlantRuleDrafts(superAdminToken: string, tenantId: string): Promise<number> {
  const lists = [
    ...PLANT_RULE_KINDS.map((kind) => ({ list: `/v2/policy-versions?kind=${kind}&state=proposed&limit=100`, approve: '/v2/policy-versions' })),
    ...MODULE_POLICY_ROUTES.map((route) => ({ list: `${route}?limit=100`, approve: route })),
  ];
  let approved = 0;
  for (const { list, approve } of lists) {
    for (const draft of await proposedDrafts(superAdminToken, tenantId, list)) {
      await apiRequest(`${approve}/${draft.id}/approve`, {
        method: 'POST',
        token: superAdminToken,
        headers: { 'X-Tenant-Id': tenantId, 'Idempotency-Key': randomUUID() },
        body: JSON.stringify({}),
      });
      approved += 1;
    }
  }
  return approved;
}

/**
 * Create test unit
 */
export async function createTestUnit(
  token: string,
  tenantId: string,
  name: string = `Test Unit ${Date.now()}`
): Promise<NamedEntityRef> {
  return apiRequest('/units', {
    method: 'POST',
    token,
    body: JSON.stringify({
      name,
      code: `TEST-UNIT-${Date.now()}`,
      tenantId,
    }),
  });
}

/**
 * Create test product
 */
export async function createTestProduct(
  token: string,
  tenantId: string,
  name: string = `Test Product ${Date.now()}`
): Promise<NamedEntityRef> {
  return apiRequest('/products', {
    method: 'POST',
    token,
    body: JSON.stringify({
      name,
      code: `TEST-PRODUCT-${Date.now()}`,
      tenantId,
    }),
  });
}

/**
 * Create test production plan
 */
export async function createTestProductionPlan(
  token: string,
  tenantId: string,
  data: Record<string, unknown> = {}
): Promise<EntityRef> {
  return apiRequest('/production-plans', {
    method: 'POST',
    token,
    body: JSON.stringify({
      tenantId,
      name: `Test Plan ${Date.now()}`,
      startDate: new Date().toISOString(),
      endDate: new Date(Date.now() + 86400000).toISOString(),
      ...data,
    }),
  });
}

/**
 * Clean up test data
 */
export async function cleanupTestData(
  token: string,
  resourceIds: { [resource: string]: string[] }
): Promise<void> {
  for (const [resource, ids] of Object.entries(resourceIds)) {
    for (const id of ids) {
      try {
        await apiRequest(`/${resource}/${id}`, {
          method: 'DELETE',
          token,
        });
      } catch (error) {
        // Ignore cleanup errors
        console.warn(`Failed to cleanup ${resource}/${id}:`, error);
      }
    }
  }
}

/**
 * Wait for backend to be ready
 */
export async function waitForBackend(maxAttempts: number = 30): Promise<void> {
  for (let i = 0; i < maxAttempts; i++) {
    try {
      const response = await fetch(`${API_BASE_URL}/health`);
      if (response.ok) {
        return;
      }
    } catch {
      // Backend not ready yet
    }
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  throw new Error('Backend did not become ready in time');
}

