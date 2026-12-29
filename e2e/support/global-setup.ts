import { mkdir, writeFile } from 'node:fs/promises';
import { request, type APIRequestContext } from '@playwright/test';
import {
  ACCOUNTS,
  ADMIN_URL,
  API_URL,
  AUTH_DIR,
  PLANNER_URL,
  SEED_META_PATH,
  STORAGE_STATE,
  type SeedMeta,
} from './accounts';

const PLANNER_TOKEN_KEY = 'the-planner.token';
const PLANNER_LOCALE_KEY = 'the-planner.locale';
const ADMIN_TOKEN_KEY = 'the-planner-admin.token';

interface LoginResult {
  token: string;
  displayName: string;
}

async function login(
  api: APIRequestContext,
  email: string,
  password: string,
): Promise<LoginResult> {
  const response = await api.post(`${API_URL}/auth/login`, {
    data: { email, password },
  });

  if (!response.ok()) {
    throw new Error(
      `API login failed for ${email} (HTTP ${response.status()}). ` +
        'Check that the Docker stack is running and the demo data is seeded.',
    );
  }

  const body = (await response.json()) as {
    accessToken?: string;
    user?: { displayName?: string };
  };
  if (!body.accessToken) {
    throw new Error(`API login for ${email} did not return an access token.`);
  }

  return {
    token: body.accessToken,
    displayName: body.user?.displayName ?? email,
  };
}

/** Returns null for a 401 so seed-version detection can fall back safely. */
async function tryLogin(
  api: APIRequestContext,
  email: string,
  password: string,
): Promise<LoginResult | null> {
  const response = await api.post(`${API_URL}/auth/login`, {
    data: { email, password },
  });

  if (response.status() === 401) {
    return null;
  }
  if (!response.ok()) {
    throw new Error(`Unexpected API login response for ${email}: HTTP ${response.status()}.`);
  }

  const body = (await response.json()) as {
    accessToken?: string;
    user?: { displayName?: string };
  };
  if (!body.accessToken) {
    throw new Error(`API login for ${email} did not return an access token.`);
  }

  return {
    token: body.accessToken,
    displayName: body.user?.displayName ?? email,
  };
}

async function assertReachable(api: APIRequestContext, url: string, label: string): Promise<void> {
  try {
    const response = await api.get(url, { timeout: 10_000 });
    if (!response.ok()) {
      throw new Error(`HTTP ${response.status()}`);
    }
  } catch (error) {
    throw new Error(
      `${label} is not reachable at ${url}. ` +
        `Start the stack from the repository root with "docker compose up -d" and try again. ` +
        `(${error instanceof Error ? error.message : String(error)})`,
    );
  }
}

function plannerState(token: string) {
  return {
    cookies: [],
    origins: [
      {
        origin: PLANNER_URL,
        localStorage: [
          { name: PLANNER_TOKEN_KEY, value: token },
          { name: PLANNER_LOCALE_KEY, value: 'en' },
        ],
      },
    ],
  };
}

function adminState(token: string) {
  return {
    cookies: [],
    origins: [
      {
        origin: ADMIN_URL,
        localStorage: [{ name: ADMIN_TOKEN_KEY, value: token }],
      },
    ],
  };
}

async function writeState(path: string, state: object): Promise<void> {
  await writeFile(path, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
}

interface WorkspaceEntry {
  workspace: { id: string; name: string };
  group: { name: string } | null;
  isManager: boolean;
}

async function mayaWorkspaceMeta(
  api: APIRequestContext,
  token: string,
): Promise<Pick<SeedMeta, 'mayaGroups' | 'mayaRoles' | 'mayaWorkspaceIds'>> {
  const response = await api.get(`${API_URL}/workspaces`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok()) {
    return {
      mayaGroups: { northlight: null, andes: null },
      mayaRoles: { northlight: null, andes: null },
      mayaWorkspaceIds: { northlight: null, andes: null },
    };
  }

  const workspaces = (await response.json()) as WorkspaceEntry[];
  const find = (name: string) => workspaces.find((entry) => entry.workspace.name === name);
  const roleOf = (name: string) => {
    const entry = find(name);
    if (!entry) {
      return null;
    }
    return entry.isManager ? 'Managers' : (entry.group?.name ?? null);
  };

  return {
    mayaGroups: {
      northlight: find('Northlight Studio')?.group?.name ?? null,
      andes: find('Andes Coffee')?.group?.name ?? null,
    },
    mayaRoles: {
      northlight: roleOf('Northlight Studio'),
      andes: roleOf('Andes Coffee'),
    },
    mayaWorkspaceIds: {
      northlight: find('Northlight Studio')?.workspace.id ?? null,
      andes: find('Andes Coffee')?.workspace.id ?? null,
    },
  };
}

async function firstTenantName(api: APIRequestContext, token: string): Promise<string | null> {
  const response = await api.get(`${API_URL}/admin/tenants`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok()) {
    return null;
  }

  const tenants = (await response.json()) as Array<{ name?: string }>;
  return tenants.find((tenant) => tenant.name)?.name ?? null;
}

export default async function globalSetup(): Promise<void> {
  const api = await request.newContext();

  try {
    await assertReachable(api, `${API_URL}/health`, 'The Planner API');
    await assertReachable(api, PLANNER_URL, 'The Planner web app');
    await assertReachable(api, ADMIN_URL, 'The Planner admin console');

    // The tenant refactor introduced a dedicated manager account. Databases
    // seeded before that change do not have it, so detect which seed is active.
    const candidateManager = await tryLogin(
      api,
      ACCOUNTS.seedManager.email,
      ACCOUNTS.seedManager.password,
    );
    const variant: SeedMeta['variant'] = candidateManager ? 'current' : 'legacy';
    const managerAccount = candidateManager ? ACCOUNTS.seedManager : ACCOUNTS.maya;

    const [superadmin, manager, maya, viewer] = await Promise.all([
      login(api, ACCOUNTS.superadmin.email, ACCOUNTS.superadmin.password),
      candidateManager ?? login(api, managerAccount.email, managerAccount.password),
      login(api, ACCOUNTS.maya.email, ACCOUNTS.maya.password),
      login(api, ACCOUNTS.viewer.email, ACCOUNTS.viewer.password),
    ]);

    const [tenantName, workspaceMeta] = await Promise.all([
      firstTenantName(api, superadmin.token),
      mayaWorkspaceMeta(api, maya.token),
    ]);

    const seedMeta: SeedMeta = {
      variant,
      manager: {
        email: managerAccount.email,
        password: managerAccount.password,
        displayName: manager.displayName,
      },
      tenantName,
      mayaGroups: workspaceMeta.mayaGroups,
      mayaRoles: workspaceMeta.mayaRoles,
      mayaWorkspaceIds: workspaceMeta.mayaWorkspaceIds,
    };

    await mkdir(AUTH_DIR, { recursive: true });

    await Promise.all([
      writeState(STORAGE_STATE.plannerManager, plannerState(manager.token)),
      writeState(STORAGE_STATE.plannerMaya, plannerState(maya.token)),
      writeState(STORAGE_STATE.plannerViewer, plannerState(viewer.token)),
      // The super admin uses the same JWT in both applications.
      writeState(STORAGE_STATE.plannerSuperadmin, plannerState(superadmin.token)),
      writeState(STORAGE_STATE.adminSuperadmin, adminState(superadmin.token)),
      writeState(SEED_META_PATH, seedMeta),
    ]);
  } finally {
    await api.dispose();
  }
}
