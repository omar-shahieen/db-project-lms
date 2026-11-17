import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { RolesGuard } from './auth/roles.guard';
import { CatalogModule } from './catalog/catalog.module';
import { PgExceptionFilter } from './common/pg-exception.filter';
import { DatabaseModule } from './database/database.module';
import { FinesModule } from './fines/fines.module';
import { LoansModule } from './loans/loans.module';
import { MembersModule } from './members/members.module';
import { ReportsAdminModule } from './reports-admin/reports-admin.module';
import { ReservationsModule } from './reservations/reservations.module';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    CatalogModule,
    MembersModule,
    LoansModule,
    FinesModule,
    ReservationsModule,
    ReportsAdminModule,
  ],
  controllers: [AppController],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_FILTER, useClass: PgExceptionFilter },
  ],
})
export class AppModule {}
