import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { waiveFineSchema, type WaiveFineDto } from '@library-lms/shared';
import type { AuthenticatedRequest } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { FinesService } from './fines.service';

@Controller('fines')
export class FinesController {
  constructor(@Inject(FinesService) private readonly finesService: FinesService) {}

  @Get()
  listFines(
    @Req() req: AuthenticatedRequest,
    @Query('unpaidOnly') unpaidOnly?: string,
  ) {
    return this.finesService.listFines(req.user, unpaidOnly === 'true');
  }

  @Post(':id/pay')
  @Roles('staff', 'admin')
  @HttpCode(HttpStatus.OK)
  payFine(@Param('id', ParseIntPipe) id: number) {
    return this.finesService.payFine(id);
  }

  @Patch(':id/waive')
  @Roles('admin')
  waiveFine(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(waiveFineSchema)) dto: WaiveFineDto,
  ) {
    return this.finesService.waiveOrAdjustFine(id, dto);
  }
}
