import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';

describe('API (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('/api/health (GET)', () => {
    return request(app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect((response) => {
        expect(response.body.status).toBe('ok');
      });
  });

  it('runs a draft through approval and mock publishing', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'admin@theplanner.dev', password: 'Admin123!' })
      .expect(201);

    const token = login.body.accessToken as string;
    expect(token).toBeTruthy();

    const workspaces = await request(app.getHttpServer())
      .get('/api/workspaces')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const workspaceId = workspaces.body[0].workspace.id as string;
    expect(workspaceId).toBeTruthy();

    const accounts = await request(app.getHttpServer())
      .get(`/api/workspaces/${workspaceId}/social-accounts`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const accountId = accounts.body[0].id as string;
    expect(accountId).toBeTruthy();

    const created = await request(app.getHttpServer())
      .post(`/api/workspaces/${workspaceId}/posts`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        caption: 'Integration test post',
        hashtags: ['#testing', 'theplanner'],
        media: [
          {
            url: '/uploads/demo.svg',
            altText: 'Demo',
            filename: 'demo.svg',
            mimeType: 'image/svg+xml',
            size: 100,
          },
        ],
        targetAccountIds: [accountId],
        scheduledAt: null,
        timezone: 'UTC',
        campaignId: null,
      })
      .expect(201);

    const postId = created.body.id as string;
    expect(created.body.status).toBe('draft');

    const submitted = await request(app.getHttpServer())
      .post(`/api/workspaces/${workspaceId}/posts/${postId}/submit`)
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(201);
    expect(submitted.body.status).toBe('pending_approval');

    const approved = await request(app.getHttpServer())
      .post(`/api/workspaces/${workspaceId}/posts/${postId}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send({ comment: 'Approved in the integration test.' })
      .expect(201);
    expect(approved.body.status).toBe('approved');

    const published = await request(app.getHttpServer())
      .post(`/api/workspaces/${workspaceId}/posts/${postId}/publish`)
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(201);

    expect(published.body.status).toBe('published');
    expect(published.body.publishResults).toHaveLength(1);
    expect(
      published.body.history.map((entry: { action: string }) => entry.action),
    ).toEqual(
      expect.arrayContaining(['created', 'submitted', 'approved', 'published']),
    );
  });

  it('enforces workspace permission groups', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'noah@theplanner.dev', password: 'Planner123!' })
      .expect(201);

    const token = login.body.accessToken as string;
    const workspaces = await request(app.getHttpServer())
      .get('/api/workspaces')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const workspaceId = workspaces.body[0].workspace.id as string;
    expect(workspaces.body[0].group.name).toBe('Viewers');

    await request(app.getHttpServer())
      .get(`/api/workspaces/${workspaceId}/posts`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/workspaces/${workspaceId}/posts`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        caption: 'A viewer cannot do this',
        hashtags: [],
        media: [],
        targetAccountIds: ['missing'],
        scheduledAt: null,
        timezone: 'UTC',
        campaignId: null,
      })
      .expect(403);
  });

  it('gives managers a tenant, custom roles and multiple workspaces', async () => {
    const managerLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'manager@theplanner.dev', password: 'Manager123!' })
      .expect(201);
    const managerToken = managerLogin.body.accessToken as string;

    const managerWorkspaces = await request(app.getHttpServer())
      .get('/api/admin/workspaces')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);
    expect(managerWorkspaces.body).toHaveLength(1);
    const northlightId = managerWorkspaces.body[0].id as string;
    expect(managerWorkspaces.body[0].tenantName).toBe('Mara Studio Group');

    const createdRole = await request(app.getHttpServer())
      .post('/api/admin/roles')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: 'Content lead',
        description: 'Runs the content pipeline for the tenant.',
        permissions: ['platform:access', 'users:view', 'roles:view'],
        workspacePermissions: ['posts:view', 'posts:create'],
      })
      .expect(201);
    const customRoleId = createdRole.body.id as string;
    expect(createdRole.body.tenantId).toBeTruthy();

    const createdUser = await request(app.getHttpServer())
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        email: 'lead@theplanner.dev',
        displayName: 'Lena Lead',
        password: 'Lead12345!',
        roleId: customRoleId,
        workspaceIds: [northlightId],
      })
      .expect(201);
    expect(createdUser.body.tenantId).toBe(createdRole.body.tenantId);
    expect(createdUser.body.permissions).toEqual(
      expect.arrayContaining(['platform:access', 'users:view', 'roles:view']),
    );

    const leadLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'lead@theplanner.dev', password: 'Lead12345!' })
      .expect(201);
    const leadToken = leadLogin.body.accessToken as string;

    const leadWorkspaces = await request(app.getHttpServer())
      .get('/api/workspaces')
      .set('Authorization', `Bearer ${leadToken}`)
      .expect(200);
    expect(leadWorkspaces.body).toHaveLength(1);
    expect(leadWorkspaces.body[0].workspace.id).toBe(northlightId);
    expect(leadWorkspaces.body[0].permissions).toEqual(
      expect.arrayContaining(['posts:view', 'posts:create']),
    );

    const leadUsers = await request(app.getHttpServer())
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${leadToken}`)
      .expect(200);
    expect(leadUsers.body.map((user: { email: string }) => user.email)).toEqual(
      expect.arrayContaining(['lead@theplanner.dev', 'maya@theplanner.dev']),
    );
    expect(
      leadUsers.body.map((user: { email: string }) => user.email),
    ).not.toContain('sofia@theplanner.dev');

    const secondWorkspace = await request(app.getHttpServer())
      .post('/api/admin/workspaces')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: 'Mara Launch Lab',
        description: 'A second tenant workspace.',
      })
      .expect(201);
    expect(secondWorkspace.body.name).toBe('Mara Launch Lab');

    const afterCreate = await request(app.getHttpServer())
      .get('/api/admin/workspaces')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);
    expect(afterCreate.body).toHaveLength(2);

    const managerRoles = await request(app.getHttpServer())
      .get('/api/admin/roles')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);
    const workerRole = managerRoles.body.find(
      (role: { key: string }) => role.key === 'worker',
    ) as { id: string };
    await request(app.getHttpServer())
      .patch(`/api/admin/roles/${workerRole.id}`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ permissions: ['platform:access'] })
      .expect(403);
  });

  it('creates a tenant automatically when a manager is created', async () => {
    const adminLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'admin@theplanner.dev', password: 'Admin123!' })
      .expect(201);
    const adminToken = adminLogin.body.accessToken as string;

    const roles = await request(app.getHttpServer())
      .get('/api/admin/roles')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const managerRole = roles.body.find(
      (role: { key: string; tenantId: string | null }) =>
        role.key === 'manager' && role.tenantId === null,
    ) as { id: string };

    const created = await request(app.getHttpServer())
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: 'second.manager@theplanner.dev',
        displayName: 'Nico Tenant',
        password: 'Manager123!',
        roleId: managerRole.id,
        tenantName: 'Nico Collective',
      })
      .expect(201);
    expect(created.body.tenantId).toBeTruthy();

    const tenants = await request(app.getHttpServer())
      .get('/api/admin/tenants')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const tenant = tenants.body.find(
      (entry: { ownerId: string }) => entry.ownerId === created.body.id,
    );
    expect(tenant.name).toBe('Nico Collective');
    expect(tenant.workspaceCount).toBe(0);
  });
});
