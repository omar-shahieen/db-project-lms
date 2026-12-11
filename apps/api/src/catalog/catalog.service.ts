import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.module';
import type {
  BookCopy,
  BookDetail,
  BookSummary,
  CreateBookDto,
  FeaturedBook,
  UpdateBookDto,
  UpdateCopyDto,
} from '@library-lms/shared';

@Injectable()
export class CatalogService {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {}

  async listBooks(filters: {
    q?: string;
    categoryId?: number;
    availableOnly?: boolean;
  }): Promise<BookSummary[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.q && filters.q.trim().length > 0) {
      params.push(`%${filters.q.trim()}%`);
      const idx = params.length;
      conditions.push(
        `(ab.title ILIKE $${idx} OR ab.authors ILIKE $${idx} OR ab.isbn ILIKE $${idx})`,
      );
    }

    if (filters.categoryId) {
      params.push(filters.categoryId);
      conditions.push(`ab.category_id = $${params.length}`);
    }

    if (filters.availableOnly) {
      conditions.push(`ab.available_copies > 0`);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const { rows } = await this.db.query<{
      book_id: number;
      isbn: string;
      title: string;
      publication_year: number | null;
      category_id: number;
      category_name: string;
      publisher_id: number;
      publisher_name: string;
      authors: string;
      total_copies: string;
      available_copies: string;
      description: string | null;
      page_count: number | null;
      language: string | null;
      edition: string | null;
      rating: string | null;
    }>(
      `SELECT
         ab.*,
         bk.description,
         bk.page_count,
         bk.language,
         bk.edition,
         bk.rating
       FROM available_books ab
       JOIN book bk ON bk.book_id = ab.book_id
       ${whereClause}
       ORDER BY ab.title ASC`,
      params,
    );

    return rows.map((r) => ({
      bookId: r.book_id,
      isbn: r.isbn,
      title: r.title,
      publicationYear: r.publication_year,
      categoryId: r.category_id,
      categoryName: r.category_name,
      publisherId: r.publisher_id,
      publisherName: r.publisher_name,
      authors: r.authors,
      totalCopies: Number(r.total_copies),
      availableCopies: Number(r.available_copies),
      description: r.description,
      pageCount: r.page_count,
      language: r.language,
      edition: r.edition,
      rating: r.rating === null ? null : Number(r.rating),
    }));
  }

  /** Most borrowed titles, shown on the public sign-in page. */
  async listFeaturedBooks(): Promise<FeaturedBook[]> {
    const { rows } = await this.db.query<{
      book_id: number;
      isbn: string;
      title: string;
    }>(
      `SELECT b.book_id, b.isbn, b.title
         FROM book b
         LEFT JOIN copy cp ON cp.book_id = b.book_id
         LEFT JOIN loan l ON l.copy_id = cp.copy_id
        WHERE b.deleted_at IS NULL
        GROUP BY b.book_id
        ORDER BY COUNT(l.loan_id) DESC, b.title ASC
        LIMIT 4`,
    );

    return rows.map((r) => ({
      bookId: r.book_id,
      isbn: r.isbn,
      title: r.title,
    }));
  }

  async getMetadata(): Promise<{
    categories: { categoryId: number; name: string }[];
    publishers: { publisherId: number; name: string }[];
    authors: { authorId: number; name: string }[];
  }> {
    const [categoriesRes, publishersRes, authorsRes] = await Promise.all([
      this.db.query<{ category_id: number; name: string }>(
        `SELECT category_id, name FROM category ORDER BY name ASC`,
      ),
      this.db.query<{ publisher_id: number; name: string }>(
        `SELECT publisher_id, name FROM publisher ORDER BY name ASC`,
      ),
      this.db.query<{ author_id: number; name: string }>(
        `SELECT author_id, name FROM author WHERE deleted_at IS NULL ORDER BY name ASC`,
      ),
    ]);

    return {
      categories: categoriesRes.rows.map((c) => ({
        categoryId: c.category_id,
        name: c.name,
      })),
      publishers: publishersRes.rows.map((p) => ({
        publisherId: p.publisher_id,
        name: p.name,
      })),
      authors: authorsRes.rows.map((a) => ({
        authorId: a.author_id,
        name: a.name,
      })),
    };
  }

  async getBookById(bookId: number): Promise<BookDetail> {
    const { rows } = await this.db.query<{
      book_id: number;
      isbn: string;
      title: string;
      publication_year: number | null;
      category_id: number;
      category_name: string;
      publisher_id: number;
      publisher_name: string;
      authors: string;
      total_copies: string;
      available_copies: string;
      description: string | null;
      page_count: number | null;
      language: string | null;
      edition: string | null;
      rating: string | null;
    }>(
      `SELECT ab.*, bk.description, bk.page_count, bk.language, bk.edition, bk.rating
         FROM available_books ab
         JOIN book bk ON bk.book_id = ab.book_id
        WHERE ab.book_id = $1`,
      [bookId],
    );

    const book = rows[0];
    if (!book) {
      throw new NotFoundException(`Book ${bookId} not found.`);
    }

    const [copiesRes, authorsRes] = await Promise.all([
      this.db.query<{
        copy_id: number;
        book_id: number;
        status: BookCopy['status'];
      }>(
        `SELECT copy_id, book_id, status
           FROM copy
          WHERE book_id = $1 AND deleted_at IS NULL
          ORDER BY copy_id ASC`,
        [bookId],
      ),
      this.db.query<{ author_id: number }>(
        `SELECT author_id FROM book_author WHERE book_id = $1`,
        [bookId],
      ),
    ]);

    return {
      bookId: book.book_id,
      isbn: book.isbn,
      title: book.title,
      publicationYear: book.publication_year,
      categoryId: book.category_id,
      categoryName: book.category_name,
      publisherId: book.publisher_id,
      publisherName: book.publisher_name,
      authors: book.authors,
      totalCopies: Number(book.total_copies),
      availableCopies: Number(book.available_copies),
      description: book.description,
      pageCount: book.page_count,
      language: book.language,
      edition: book.edition,
      rating: book.rating === null ? null : Number(book.rating),
      copies: copiesRes.rows.map((c) => ({
        copyId: c.copy_id,
        bookId: c.book_id,
        status: c.status,
      })),
      authorIds: authorsRes.rows.map((a) => a.author_id),
    };
  }

  async createBook(dto: CreateBookDto): Promise<BookDetail> {
    const bookId = await this.db.withTransaction(async (client) => {
      const inserted = await client.query<{ book_id: number }>(
        `INSERT INTO book (isbn, title, publication_year, category_id, publisher_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING book_id`,
        [
          dto.isbn,
          dto.title,
          dto.publicationYear ?? null,
          dto.categoryId,
          dto.publisherId,
        ],
      );
      const newBookId = inserted.rows[0].book_id;

      for (const authorId of dto.authorIds) {
        await client.query(
          `INSERT INTO book_author (book_id, author_id) VALUES ($1, $2)`,
          [newBookId, authorId],
        );
      }

      await client.query(
        `INSERT INTO copy (book_id, status)
         SELECT $1, 'available' FROM generate_series(1, $2::INT)`,
        [newBookId, dto.initialCopyCount ?? 0],
      );

      return newBookId;
    });

    return this.getBookById(bookId);
  }

  async updateBook(bookId: number, dto: UpdateBookDto): Promise<BookDetail> {
    await this.db.withTransaction(async (client) => {
      const existing = await client.query<{ book_id: number }>(
        `SELECT book_id FROM book WHERE book_id = $1 AND deleted_at IS NULL`,
        [bookId],
      );
      if (existing.rowCount === 0) {
        throw new NotFoundException(`Book ${bookId} not found.`);
      }

      await client.query(
        `UPDATE book
            SET title = COALESCE($1, title),
                publication_year = COALESCE($2, publication_year),
                category_id = COALESCE($3, category_id),
                publisher_id = COALESCE($4, publisher_id)
          WHERE book_id = $5`,
        [
          dto.title ?? null,
          dto.publicationYear === undefined ? null : dto.publicationYear,
          dto.categoryId ?? null,
          dto.publisherId ?? null,
          bookId,
        ],
      );

      if (dto.authorIds) {
        await client.query(`DELETE FROM book_author WHERE book_id = $1`, [
          bookId,
        ]);
        for (const authorId of dto.authorIds) {
          await client.query(
            `INSERT INTO book_author (book_id, author_id) VALUES ($1, $2)`,
            [bookId, authorId],
          );
        }
      }
    });

    return this.getBookById(bookId);
  }

  async softDeleteBook(bookId: number): Promise<void> {
    const res = await this.db.query(
      `UPDATE book SET deleted_at = NOW() WHERE book_id = $1 AND deleted_at IS NULL`,
      [bookId],
    );
    if (res.rowCount === 0) {
      throw new NotFoundException(`Book ${bookId} not found.`);
    }
  }

  async addCopy(bookId: number): Promise<BookCopy> {
    const bookCheck = await this.db.query(
      `SELECT 1 FROM book WHERE book_id = $1 AND deleted_at IS NULL`,
      [bookId],
    );
    if (bookCheck.rowCount === 0) {
      throw new NotFoundException(`Book ${bookId} not found.`);
    }

    const { rows } = await this.db.query<{
      copy_id: number;
      book_id: number;
      status: BookCopy['status'];
    }>(
      `INSERT INTO copy (book_id, status)
       VALUES ($1, 'available')
       RETURNING copy_id, book_id, status`,
      [bookId],
    );

    return {
      copyId: rows[0].copy_id,
      bookId: rows[0].book_id,
      status: rows[0].status,
    };
  }

  async updateCopy(copyId: number, dto: UpdateCopyDto): Promise<BookCopy> {
    const { rows } = await this.db.query<{
      copy_id: number;
      book_id: number;
      status: BookCopy['status'];
    }>(
      `UPDATE copy
          SET status = $1
        WHERE copy_id = $2 AND deleted_at IS NULL
        RETURNING copy_id, book_id, status`,
      [dto.status, copyId],
    );

    if (!rows[0]) {
      throw new NotFoundException(`Copy ${copyId} not found.`);
    }

    return {
      copyId: rows[0].copy_id,
      bookId: rows[0].book_id,
      status: rows[0].status,
    };
  }

  async lookupCopies(q?: string): Promise<
    {
      copyId: number;
      bookId: number;
      title: string;
      isbn: string;
      status: BookCopy['status'];
      activeLoanId: number | null;
      borrowerName: string | null;
      dueDate: string | null;
      daysLate: number | null;
      projectedFineEgp: number;
    }[]
  > {
    const params: unknown[] = [];
    let filter = '';
    if (q && q.trim().length > 0) {
      params.push(`%${q.trim()}%`);
      filter = `AND (CAST(cp.copy_id AS TEXT) ILIKE $1 OR b.title ILIKE $1 OR b.isbn ILIKE $1)`;
    }

    const { rows } = await this.db.query<{
      copy_id: number;
      book_id: number;
      title: string;
      isbn: string;
      status: BookCopy['status'];
      active_loan_id: number | null;
      borrower_name: string | null;
      due_date: string | null;
      days_late: number | null;
      projected_fine_egp: string;
    }>(
      `SELECT
         cp.copy_id,
         cp.book_id,
         b.title,
         b.isbn,
         cp.status,
         l.loan_id AS active_loan_id,
         m.name AS borrower_name,
         TO_CHAR(l.due_date, 'YYYY-MM-DD') AS due_date,
         CASE
           WHEN l.loan_id IS NOT NULL AND l.due_date < CURRENT_DATE
           THEN (CURRENT_DATE - l.due_date)
           ELSE 0
         END AS days_late,
         CASE
           WHEN l.loan_id IS NOT NULL THEN calculate_fine(l.loan_id)
           ELSE 0
         END AS projected_fine_egp
       FROM copy cp
       JOIN book b ON b.book_id = cp.book_id AND b.deleted_at IS NULL
       LEFT JOIN loan l ON l.copy_id = cp.copy_id AND l.return_date IS NULL
       LEFT JOIN member m ON m.member_id = l.member_id
       WHERE cp.deleted_at IS NULL
         ${filter}
       ORDER BY cp.copy_id ASC`,
      params,
    );

    return rows.map((r) => ({
      copyId: r.copy_id,
      bookId: r.book_id,
      title: r.title,
      isbn: r.isbn,
      status: r.status,
      activeLoanId: r.active_loan_id,
      borrowerName: r.borrower_name,
      dueDate: r.due_date,
      daysLate: r.days_late,
      projectedFineEgp: Number(r.projected_fine_egp),
    }));
  }
}
