import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.module';
import type {
  AuthUser,
  CreateReservationDto,
  ReservationRecord,
} from '@library-lms/shared';

@Injectable()
export class ReservationsService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private expiryTimer?: NodeJS.Timeout;

  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {}

  /** Ready holds lapse by time alone, so sweep for them every minute. */
  async onApplicationBootstrap(): Promise<void> {
    await this.expireHolds();
    this.expiryTimer = setInterval(() => void this.expireHolds(), 60_000);
  }

  onModuleDestroy(): void {
    clearInterval(this.expiryTimer);
  }

  private async expireHolds(): Promise<void> {
    try {
      await this.db.query(`SELECT expire_holds()`);
    } catch (err) {
      new Logger(ReservationsService.name).error('Could not expire holds', err);
    }
  }

  async listReservations(requester: AuthUser): Promise<ReservationRecord[]> {
    const params: unknown[] = [];
    let where = '';
    if (requester.role === 'member') {
      params.push(requester.memberId);
      where = `WHERE r.member_id = $1`;
    }

    const { rows } = await this.db.query<{
      reservation_id: number;
      book_id: number;
      book_title: string;
      isbn: string;
      member_id: number;
      member_name: string;
      reservation_date: string;
      ready_at: string | null;
      expires_at: string | null;
      status: ReservationRecord['status'];
    }>(
      `SELECT
         r.reservation_id,
         r.book_id,
         b.title AS book_title,
         b.isbn,
         r.member_id,
         m.name AS member_name,
         r.reservation_date::TEXT,
         r.ready_at::TEXT,
         r.expires_at::TEXT,
         r.status
       FROM reservation r
       JOIN book b ON b.book_id = r.book_id
       JOIN member m ON m.member_id = r.member_id
       ${where}
       ORDER BY r.reservation_date DESC, r.reservation_id DESC`,
      params,
    );

    return rows.map((r) => ({
      reservationId: r.reservation_id,
      bookId: r.book_id,
      bookTitle: r.book_title,
      isbn: r.isbn,
      memberId: r.member_id,
      memberName: r.member_name,
      reservationDate: r.reservation_date,
      readyAt: r.ready_at,
      expiresAt: r.expires_at,
      status: r.status,
    }));
  }

  async createReservation(
    dto: CreateReservationDto,
    requester: AuthUser,
  ): Promise<{ reservationId: number }> {
    const targetMemberId =
      requester.role === 'member' ? requester.memberId : dto.memberId;

    if (!targetMemberId) {
      throw new BadRequestException('memberId is required.');
    }

    const reservationId = await this.db.withTransaction(async (client) => {
      const res = await client.query<{ place_reservation: number }>(
        `SELECT place_reservation($1, $2) AS place_reservation`,
        [dto.bookId, targetMemberId],
      );
      return res.rows[0].place_reservation;
    });

    return { reservationId };
  }

  async cancelReservation(
    reservationId: number,
    requester: AuthUser,
  ): Promise<void> {
    const { rows } = await this.db.query<{
      reservation_id: number;
      member_id: number;
      status: string;
    }>(
      `SELECT reservation_id, member_id, status FROM reservation WHERE reservation_id = $1`,
      [reservationId],
    );

    const existing = rows[0];
    if (!existing) {
      throw new NotFoundException(`Reservation ${reservationId} not found.`);
    }

    if (
      requester.role === 'member' &&
      existing.member_id !== requester.memberId
    ) {
      throw new ForbiddenException(
        'You can only cancel your own reservations.',
      );
    }

    if (existing.status === 'fulfilled') {
      throw new BadRequestException(
        'Cannot delete a fulfilled reservation.',
      );
    }

    await this.db.query(
      `DELETE FROM reservation WHERE reservation_id = $1`,
      [reservationId],
    );
  }
}
