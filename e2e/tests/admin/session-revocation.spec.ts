import { expect, test } from '@playwright/test';
import { ACCOUNTS, API_URL } from '../../support/accounts';

interface LoginBody {
  accessToken: string;
  user: { id: string };
}

interface AdminUserBody {
  id: string;
}

test.describe('session revocation', () => {
  test('rejects the old token after an admin password reset', async ({ request }) => {
    const adminLogin = await request.post(`${API_URL}/auth/login`, {
      data: ACCOUNTS.superadmin,
    });
    expect(adminLogin.ok()).toBeTruthy();
    const { accessToken: adminToken } = (await adminLogin.json()) as LoginBody;
    const adminHeaders = { Authorization: `Bearer ${adminToken}` };

    const suffix = `${Date.now().toString(36)}.${Math.random().toString(36).slice(2, 8)}`;
    const email = `revoke.${suffix}@theplanner.dev`;
    const initialPassword = 'Original123!';
    const rotatedPassword = 'Rotated123!';

    const created = await request.post(`${API_URL}/admin/users`, {
      headers: adminHeaders,
      data: {
        email,
        displayName: `Revoke ${suffix}`,
        password: initialPassword,
        globalRole: 'worker',
      },
    });
    expect(created.status()).toBe(201);
    const worker = (await created.json()) as AdminUserBody;

    try {
      const workerLogin = await request.post(`${API_URL}/auth/login`, {
        data: { email, password: initialPassword },
      });
      expect(workerLogin.ok()).toBeTruthy();
      const { accessToken: oldToken } = (await workerLogin.json()) as LoginBody;

      const beforeReset = await request.get(`${API_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${oldToken}` },
      });
      expect(beforeReset.status()).toBe(200);

      const reset = await request.patch(
        `${API_URL}/admin/users/${worker.id}`,
        {
          headers: adminHeaders,
          data: { password: rotatedPassword },
        },
      );
      expect(reset.status()).toBe(200);

      const staleToken = await request.get(`${API_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${oldToken}` },
      });
      expect(staleToken.status()).toBe(401);
      const staleBody = (await staleToken.json()) as { message: string };
      expect(staleBody.message).toMatch(/session is no longer valid/i);

      const freshLogin = await request.post(`${API_URL}/auth/login`, {
        data: { email, password: rotatedPassword },
      });
      expect(freshLogin.ok()).toBeTruthy();
      const { accessToken: freshToken } =
        (await freshLogin.json()) as LoginBody;

      const afterReset = await request.get(`${API_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${freshToken}` },
      });
      expect(afterReset.status()).toBe(200);
    } finally {
      const disabled = await request.patch(
        `${API_URL}/admin/users/${worker.id}`,
        {
          headers: adminHeaders,
          data: { active: false },
        },
      );
      expect(disabled.ok()).toBeTruthy();
    }
  });
});
