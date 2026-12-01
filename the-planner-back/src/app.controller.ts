import { Controller, Get } from '@nestjs/common';
import { Public } from './shared/adapters/http/public.decorator.js';

@Controller()
export class AppController {
  @Public()
  @Get(['health', ''])
  health() {
    return {
      status: 'ok',
      service: 'the-planner-api',
      time: new Date().toISOString(),
    };
  }
}
