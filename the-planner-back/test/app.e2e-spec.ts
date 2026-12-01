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
    expect(published.body.history.map((entry: { action: string }) => entry.action)).toEqual(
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
});
