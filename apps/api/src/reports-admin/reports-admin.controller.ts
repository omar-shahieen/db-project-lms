import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  createStaffSchema,
  updateAccountSchema,
  type CreateStaffDto,
  type UpdateAccountDto,
} from '@library-lms/shared';
import { Roles } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ReportsAdminService } from './reports-admin.service';

@Controller()
export class ReportsAdminController {
  constructor(
    @Inject(ReportsAdminService) private readonly service: ReportsAdminService,
  ) {}

  @Get('reports/overdue')
  @Roles('staff', 'admin')
  getOverdueReport() {
    return this.service.getOverdueReport();
  }

  @Get('reports/availability')
  @Roles('staff', 'admin')
  getAvailabilityReport() {
    return this.service.getAvailabilityReport();
  }

  @Get('reports/dashboard')
  @Roles('admin')
  getDashboard() {
    return this.service.getDashboard();
  }

  @Get('admin/accounts')
  @Roles('admin')
  listStaffAccounts() {
    return this.service.listStaffAccounts();
  }

  @Post('admin/staff')
  @Roles('admin')
  createStaff(
    @Body(new ZodValidationPipe(createStaffSchema)) dto: CreateStaffDto,
  ) {
    return this.service.createStaff(dto);
  }

  @Patch('admin/accounts/:id')
  @Roles('admin')
  updateAccount(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(updateAccountSchema)) dto: UpdateAccountDto,
  ) {
    return this.service.updateAccount(id, dto);
  }
}
