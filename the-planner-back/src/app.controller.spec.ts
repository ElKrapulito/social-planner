import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller.js';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  it('reports a healthy API', () => {
    const health = appController.health();
    expect(health.status).toBe('ok');
    expect(health.service).toBe('the-planner-api');
  });
});
