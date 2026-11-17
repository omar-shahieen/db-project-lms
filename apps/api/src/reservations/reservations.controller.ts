import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseIntPipe,
  Post,
  Req,
} from '@nestjs/common';
import {
  createReservationSchema,
  type CreateReservationDto,
} from '@library-lms/shared';
import type { AuthenticatedRequest } from '../auth/jwt-auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ReservationsService } from './reservations.service';

@Controller('reservations')
export class ReservationsController {
  constructor(
    @Inject(ReservationsService)
    private readonly reservationsService: ReservationsService,
  ) {}

  @Get()
  listReservations(@Req() req: AuthenticatedRequest) {
    return this.reservationsService.listReservations(req.user);
  }

  @Post()
  createReservation(
    @Body(new ZodValidationPipe(createReservationSchema))
    dto: CreateReservationDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.reservationsService.createReservation(dto, req.user);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async cancelReservation(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    await this.reservationsService.cancelReservation(id, req.user);
  }
}
