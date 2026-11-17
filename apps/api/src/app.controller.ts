import {
  Controller,
  Get,
  Inject,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Public } from './auth/roles.decorator';
import { DatabaseService } from './database/database.module';

@Controller()
export class AppController {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {}

  @Public()
  @Get()
  getRoot() {
    return {
      service: 'Library Management System API',
      status: 'ok',
      health: '/api/health',
    };
  }

  @Public()
  @Get('health')
  async getHealth() {
    try {
      await this.db.query('SELECT 1');
      return {
        status: 'ok',
        database: 'up',
        timestamp: new Date().toISOString(),
      };
    } catch {
      throw new ServiceUnavailableException({
        status: 'error',
        database: 'down',
        timestamp: new Date().toISOString(),
      });
    }
  }
}
