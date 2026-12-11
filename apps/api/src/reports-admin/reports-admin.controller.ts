import {
  Body,
  ConflictException,
  Controller,
  Get,
  Inject,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import {
  createStaffSchema,
  updateAccountSchema,
  type CreateStaffDto,
  type UpdateAccountDto,
} from '@library-lms/shared';
import type { AuthenticatedRequest } from '../auth/jwt-auth.guard';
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
    @Req() req: AuthenticatedRequest,
  ) {
    if (
      id === req.user.userId &&
      (dto.isActive === false || (dto.role && dto.role !== 'admin'))
    ) {
      throw new ConflictException('You cannot deactivate or demote your own account.');
    }
    return this.service.updateAccount(id, dto);
  }
}
