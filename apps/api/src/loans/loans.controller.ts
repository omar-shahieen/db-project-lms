import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { issueLoanSchema, type IssueLoanDto } from '@library-lms/shared';
import type { AuthenticatedRequest } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { LoansService } from './loans.service';

@Controller('loans')
export class LoansController {
  constructor(@Inject(LoansService) private readonly loansService: LoansService) {}

  @Get()
  listLoans(
    @Req() req: AuthenticatedRequest,
    @Query('memberId') memberId?: string,
    @Query('activeOnly') activeOnly?: string,
  ) {
    return this.loansService.listLoans(req.user, {
      memberId: memberId ? Number(memberId) : undefined,
      activeOnly: activeOnly === 'true',
    });
  }

  @Post('issue')
  @Roles('staff', 'admin')
  @HttpCode(HttpStatus.CREATED)
  issueLoan(
    @Body(new ZodValidationPipe(issueLoanSchema)) dto: IssueLoanDto,
    @Req() req: AuthenticatedRequest,
  ) {
    if (!req.user.staffId) {
      throw new BadRequestException('Only staff accounts can issue loans.');
    }
    return this.loansService.issueLoan(dto, req.user.staffId);
  }

  @Post(':id/return')
  @Roles('staff', 'admin')
  @HttpCode(HttpStatus.OK)
  returnLoan(@Param('id', ParseIntPipe) id: number) {
    return this.loansService.returnLoan(id);
  }

  @Post(':id/renew')
  @HttpCode(HttpStatus.OK)
  renewLoan(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.loansService.renewLoan(id, req.user);
  }
}
