import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { DatabaseError } from 'pg';

interface PgMappedError {
  status: number;
  message: string;
}

const PG_ERROR_MAP: Record<string, PgMappedError> = {
  P0001: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message:
      "This member's membership has expired. Renew the membership before issuing a copy.",
  },
  P0002: {
    status: HttpStatus.CONFLICT,
    message: 'This member already has 5 active loans. Return a copy first.',
  },
  P0003: {
    status: HttpStatus.CONFLICT,
    message:
      'This copy is currently unavailable (loaned, reserved for another member, or lost).',
  },
  P0004: {
    status: HttpStatus.CONFLICT,
    message:
      'This loan cannot be renewed (already renewed once, overdue, or reserved by another member).',
  },
  P0005: {
    status: HttpStatus.CONFLICT,
    message:
      'A copy of this title is currently available on the shelf; issue it directly instead of reserving.',
  },
  '23505': {
    status: HttpStatus.CONFLICT,
    message: 'A record with this unique identifier (ISBN or email) already exists.',
  },
  '23514': {
    status: HttpStatus.BAD_REQUEST,
    message: 'The provided data violates a validation rule.',
  },
  '23503': {
    status: HttpStatus.BAD_REQUEST,
    message: 'Referenced record does not exist.',
  },
};

@Catch(DatabaseError)
export class PgExceptionFilter implements ExceptionFilter {
  catch(exception: DatabaseError, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const code = exception.code ?? '';
    const mapped = PG_ERROR_MAP[code];

    if (mapped) {
      response.status(mapped.status).json({
        statusCode: mapped.status,
        code,
        message: mapped.message,
      });
      return;
    }

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'An unexpected database error occurred.',
    });
  }
}
