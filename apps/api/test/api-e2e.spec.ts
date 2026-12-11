import 'reflect-metadata';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { Pool } from 'pg';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { AppModule } from '../src/app.module';

const DATABASE_URL =
  process.env.DATABASE_URL ??
  'postgres://lms_user:lms_password@localhost:5432/lms_db';

describe('LMS REST API E2E', () => {
  let app: INestApplication;
  let pool: Pool;

  beforeAll(async () => {
    pool = new Pool({ connectionString: DATABASE_URL });
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  beforeEach(async () => {
    const seedSql = readFileSync(
      resolve(__dirname, '../../../db/seed/seed.sql'),
      'utf8',
    );
    await pool.query(seedSql);
  });

  it('0. Default (/api) and health (/api/health) endpoints are public and report DB status', async () => {
    const rootRes = await request(app.getHttpServer()).get('/api').expect(200);
    expect(rootRes.body.status).toBe('ok');

    const healthRes = await request(app.getHttpServer())
      .get('/api/health')
      .expect(200);
    expect(healthRes.body.status).toBe('ok');
    expect(healthRes.body.database).toBe('up');
  });

  it('0c. Library name is public and comes from the database', async () => {
    const res = await request(app.getHttpServer()).get('/api/library').expect(200);
    expect(res.body.name).toBeTruthy();
  });

  it('0a. Every role can read its own profile', async () => {
    await request(app.getHttpServer()).get('/api/auth/profile').expect(401);

    for (const [email, role] of [
      ['admin@library.edu', 'admin'],
      ['amira.staff@library.edu', 'staff'],
      ['nadia.hassan@example.com', 'member'],
    ]) {
      const agent = request.agent(app.getHttpServer());
      await agent
        .post('/api/auth/login')
        .send({ email, password: 'Library@2026' })
        .expect(200);
      const res = await agent.get('/api/auth/profile').expect(200);
      expect(res.body).toMatchObject({ email, role });
      expect(res.body.name).toBeTruthy();
      expect(res.body.passwordHash).toBeUndefined();
    }
  });

  it('0b. Policy, featured books and book details come from the database', async () => {
    const featured = await request(app.getHttpServer())
      .get('/api/books/featured')
      .expect(200);
    expect(featured.body).toHaveLength(4);
    await request(app.getHttpServer()).get('/api/policy').expect(401);

    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/auth/login')
      .send({ email: 'admin@library.edu', password: 'Library@2026' })
      .expect(200);

    const policy = await agent.get('/api/policy').expect(200);
    expect(policy.body).toMatchObject({ maxActiveLoans: 5, finePerDayEgp: 5 });

    const books = await agent.get('/api/books').expect(200);
    for (const book of books.body) {
      expect(book.pageCount).toBeGreaterThan(0);
      expect(book.description).toBeTruthy();
    }

    const { summary } = (await agent.get('/api/reports/dashboard').expect(200))
      .body;
    expect(summary.totalCopies).toBe(
      summary.availableCopies +
        summary.activeLoans +
        summary.reservedCopies +
        summary.lostCopies,
    );
  });

  it('1. Login sets httpOnly JWT cookie and rejects invalid password with 401', async () => {
    const agent = request.agent(app.getHttpServer());
    const okLogin = await agent
      .post('/api/auth/login')
      .send({ email: 'admin@library.edu', password: 'Library@2026' })
      .expect(200);

    expect(okLogin.body.user.role).toBe('admin');
    expect(okLogin.headers['set-cookie']?.[0]).toContain('HttpOnly');

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'nadia.hassan@example.com', password: 'WrongPassword!' })
      .expect(401);
  });

  it('2. Authenticated users can access /api/books and change their password', async () => {
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/auth/login')
      .send({ email: 'dina.gamil@example.com', password: 'Library@2026' })
      .expect(200);

    await agent.get('/api/books').expect(200);

    await agent
      .post('/api/auth/change-password')
      .send({
        currentPassword: 'Library@2026',
        newPassword: 'NewStrongPassword123',
      })
      .expect(200);

    await agent.get('/api/books').expect(200);
  });

  it('3. Role matrix enforcement: member gets 403 on staff/admin; staff gets 403 on admin routes', async () => {
    const memberAgent = request.agent(app.getHttpServer());
    await memberAgent
      .post('/api/auth/login')
      .send({ email: 'nadia.hassan@example.com', password: 'Library@2026' })
      .expect(200);

    await memberAgent.get('/api/members').expect(403);
    await memberAgent
      .post('/api/loans/issue')
      .send({ memberId: 2, copyId: 18 })
      .expect(403);

    const staffAgent = request.agent(app.getHttpServer());
    await staffAgent
      .post('/api/auth/login')
      .send({ email: 'amira.staff@library.edu', password: 'Library@2026' })
      .expect(200);

    await staffAgent.get('/api/reports/overdue').expect(200);
    await staffAgent.get('/api/reports/dashboard').expect(403);
    await staffAgent.patch('/api/fines/3/waive').send({ amount: 0 }).expect(403);
  });

  it('4. Deactivating an account while its JWT is active immediately blocks subsequent requests (403)', async () => {
    const memberAgent = request.agent(app.getHttpServer());
    await memberAgent
      .post('/api/auth/login')
      .send({ email: 'nadia.hassan@example.com', password: 'Library@2026' })
      .expect(200);

    await memberAgent.get('/api/books').expect(200);

    await pool.query(
      `UPDATE user_account SET is_active = FALSE WHERE email = 'nadia.hassan@example.com'`,
    );

    await memberAgent.get('/api/books').expect(403);
  });

  it('5. Graded report endpoints and SQLSTATE error mapping work accurately', async () => {
    const adminAgent = request.agent(app.getHttpServer());
    await adminAgent
      .post('/api/auth/login')
      .send({ email: 'admin@library.edu', password: 'Library@2026' })
      .expect(200);

    // Seed due dates are fixed, so the overdue count depends on today's date
    const { rows } = await pool.query<{ count: number }>(
      `SELECT COUNT(*)::INT AS count FROM loan
        WHERE return_date IS NULL AND due_date < CURRENT_DATE`,
    );
    const overdueCount = rows[0].count;
    expect(overdueCount).toBeGreaterThanOrEqual(3);

    const overdueRes = await adminAgent.get('/api/reports/overdue').expect(200);
    expect(overdueRes.body.length).toBe(overdueCount);

    const dashRes = await adminAgent.get('/api/reports/dashboard').expect(200);
    expect(dashRes.body.summary.activeLoans).toBe(10);
    expect(dashRes.body.summary.overdueLoans).toBe(overdueCount);
    expect(dashRes.body.topBooks.length).toBeGreaterThan(0);

    // P0002 -> 409 Conflict when issuing 6th loan to Member 1
    await adminAgent
      .post('/api/loans/issue')
      .send({ memberId: 1, copyId: 18 })
      .expect(409);

    // P0005 -> 409 Conflict when reserving a book with available copies (Book 12)
    await adminAgent
      .post('/api/reservations')
      .send({ bookId: 12, memberId: 2 })
      .expect(409);
  });

  it('6. Deleting a member cancels their holds and frees the held copy', async () => {
    const admin = request.agent(app.getHttpServer());
    await admin
      .post('/api/auth/login')
      .send({ email: 'admin@library.edu', password: 'Library@2026' })
      .expect(200);

    // Member 4 holds the ready reservation on Copy 6
    await admin.delete('/api/members/4').expect(409);
    await pool.query(
      `UPDATE loan SET return_date = CURRENT_DATE WHERE member_id = 4 AND return_date IS NULL`,
    );
    await admin.delete('/api/members/4').expect(204);
    const { rows } = await pool.query(
      `SELECT status FROM copy WHERE copy_id = 6`,
    );
    expect(rows[0].status).toBe('available');
  });

  it('7. Admin cannot lock themself out; logout works after deactivation', async () => {
    const admin = request.agent(app.getHttpServer());
    const { body } = await admin
      .post('/api/auth/login')
      .send({ email: 'admin@library.edu', password: 'Library@2026' })
      .expect(200);
    const self = `/api/admin/accounts/${body.user.userId}`;
    await admin.patch(self).send({ isActive: false }).expect(409);
    await admin.patch(self).send({ role: 'staff' }).expect(409);

    const staff = request.agent(app.getHttpServer());
    const res = await staff
      .post('/api/auth/login')
      .send({ email: 'amira.staff@library.edu', password: 'Library@2026' })
      .expect(200);
    await admin
      .patch(`/api/admin/accounts/${res.body.user.userId}`)
      .send({ isActive: false })
      .expect(200);
    await staff.get('/api/members').expect(403);
    await staff.post('/api/auth/logout').expect(200);
  });
});
