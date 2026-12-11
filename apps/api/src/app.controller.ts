import {
  Controller,
  Get,
  Inject,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { LibraryPolicy } from '@library-lms/shared';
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

  @Get('policy')
  async getPolicy(): Promise<LibraryPolicy> {
    const { rows } = await this.db.query<{
      loan_period_days: number;
      renewal_period_days: number;
      max_active_loans: number;
      max_renewals: number;
      fine_per_day_egp: string;
      fine_cap_egp: string;
      hold_pickup_days: number;
      membership_term_months: number;
    }>('SELECT * FROM library_policy()');
    const p = rows[0];
    return {
      loanPeriodDays: p.loan_period_days,
      renewalPeriodDays: p.renewal_period_days,
      maxActiveLoans: p.max_active_loans,
      maxRenewals: p.max_renewals,
      finePerDayEgp: Number(p.fine_per_day_egp),
      fineCapEgp: Number(p.fine_cap_egp),
      holdPickupDays: p.hold_pickup_days,
      membershipTermMonths: p.membership_term_months,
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
