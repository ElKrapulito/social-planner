import { expect, test, type BrowserContext } from '@playwright/test';
import { ACCOUNTS, API_URL, PLANNER_URL } from '../../support/accounts';
import { uniqueId } from '../../support/helpers';

interface WorkspaceRow {
  id: string;
  name: string;
  groups: Array<{ id: string; name: string }>;
}

interface RoleRow {
  id: string;
  key: string;
  tenantId: string | null;
}

test.describe('access freshness', () => {
  test('refreshes workspace permissions on focus without reloading', async ({
    browser,
    request,
  }) => {
    const suffix = uniqueId('E2E Refresh').replace(/\s+/g, '.');
    const email = `${suffix.toLowerCase()}@theplanner.dev`;
    const displayName = `Refresh ${suffix}`;
    const password = 'Playwright123!';

    const adminLogin = await request.post(`${API_URL}/auth/login`, {
      data: ACCOUNTS.superadmin,
    });
    expect(adminLogin.ok()).toBeTruthy();
    const { accessToken: adminToken } = (await adminLogin.json()) as { accessToken: string };
    const adminHeaders = { Authorization: `Bearer ${adminToken}` };

    const [workspacesResponse, rolesResponse] = await Promise.all([
      request.get(`${API_URL}/admin/workspaces`, { headers: adminHeaders }),
      request.get(`${API_URL}/admin/roles`, { headers: adminHeaders }),
    ]);
    expect(workspacesResponse.ok()).toBeTruthy();
    expect(rolesResponse.ok()).toBeTruthy();

    const workspaces = (await workspacesResponse.json()) as WorkspaceRow[];
    const roles = (await rolesResponse.json()) as RoleRow[];
    const workspace =
      workspaces.find((entry) => entry.name === 'Northlight Studio') ?? workspaces[0];
    const viewers = workspace?.groups.find((group) => group.name === 'Viewers');
    const creators = workspace?.groups.find((group) => group.name === 'Creators');
    const workerRole = roles.find((role) => role.key === 'worker' && role.tenantId === null);
    test.skip(
      !workspace || !viewers || !creators || !workerRole,
      'Seeded access data unavailable',
    );

    let userId: string | undefined;
    let context: BrowserContext | undefined;

    try {
      const created = await request.post(`${API_URL}/admin/users`, {
        headers: adminHeaders,
        data: {
          email,
          displayName,
          password,
          roleId: workerRole!.id,
          workspaceAssignments: [{ workspaceId: workspace!.id, groupId: viewers!.id }],
        },
      });
      expect(created.ok()).toBeTruthy();
      userId = ((await created.json()) as { id: string }).id;

      const userLogin = await request.post(`${API_URL}/auth/login`, {
        data: { email, password },
      });
      expect(userLogin.ok()).toBeTruthy();
      const { accessToken } = (await userLogin.json()) as { accessToken: string };

      context = await browser.newContext({ baseURL: PLANNER_URL });
      // The init script is serialized, so the storage key is repeated here.
      await context.addInitScript((token: string) => {
        window.localStorage.setItem('the-planner.token', token);
        window.localStorage.setItem('the-planner.locale', 'en');
      }, accessToken);

      const page = await context.newPage();
      await page.goto('/calendar');
      await expect(page.getByText('Calendar / month view')).toBeVisible();

      const access = page.locator('.sidebar__workspace-meta');
      await expect(access).toContainText('Viewers');
      await expect(page.getByRole('button', { name: 'New post' })).toHaveCount(0);

      // Change the membership group through the admin API while the planner
      // tab stays open, then simulate returning to the tab.
      const updated = await request.patch(`${API_URL}/admin/users/${userId}`, {
        headers: adminHeaders,
        data: {
          roleId: workerRole!.id,
          workspaceAssignments: [{ workspaceId: workspace!.id, groupId: creators!.id }],
        },
      });
      expect(updated.ok()).toBeTruthy();

      await page.evaluate(() => window.dispatchEvent(new Event('focus')));

      await expect(access).toContainText('Creators');
      await expect(page.getByRole('button', { name: 'New post' })).toBeVisible();
    } finally {
      if (userId) {
        await request
          .patch(`${API_URL}/admin/users/${userId}`, {
            headers: adminHeaders,
            data: {
              roleId: workerRole!.id,
              workspaceAssignments: [],
              active: false,
            },
          })
          .catch(() => undefined);
      }
      await context?.close();
    }
  });
});
