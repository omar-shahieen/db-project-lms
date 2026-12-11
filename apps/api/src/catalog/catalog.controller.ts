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
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  createBookSchema,
  updateBookSchema,
  updateCopySchema,
  type CreateBookDto,
  type UpdateBookDto,
  type UpdateCopyDto,
} from '@library-lms/shared';
import { Public, Roles } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { CatalogService } from './catalog.service';

@Controller()
export class CatalogController {
  constructor(
    @Inject(CatalogService) private readonly catalogService: CatalogService,
  ) {}

  @Get('books')
  listBooks(
    @Query('q') q?: string,
    @Query('categoryId') categoryId?: string,
    @Query('availableOnly') availableOnly?: string,
  ) {
    return this.catalogService.listBooks({
      q,
      categoryId: categoryId ? Number(categoryId) : undefined,
      availableOnly: availableOnly === 'true',
    });
  }

  @Public()
  @Get('books/featured')
  listFeaturedBooks() {
    return this.catalogService.listFeaturedBooks();
  }

  @Get('books/meta')
  getMetadata() {
    return this.catalogService.getMetadata();
  }

  @Get('copies')
  @Roles('staff', 'admin')
  lookupCopies(@Query('q') q?: string) {
    return this.catalogService.lookupCopies(q);
  }

  @Get('books/:id')
  getBook(@Param('id', ParseIntPipe) id: number) {
    return this.catalogService.getBookById(id);
  }

  @Post('books')
  @Roles('staff', 'admin')
  createBook(@Body(new ZodValidationPipe(createBookSchema)) dto: CreateBookDto) {
    return this.catalogService.createBook(dto);
  }

  @Patch('books/:id')
  @Roles('staff', 'admin')
  updateBook(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(updateBookSchema)) dto: UpdateBookDto,
  ) {
    return this.catalogService.updateBook(id, dto);
  }

  @Delete('books/:id')
  @Roles('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteBook(@Param('id', ParseIntPipe) id: number): Promise<void> {
    await this.catalogService.softDeleteBook(id);
  }

  @Post('books/:id/copies')
  @Roles('staff', 'admin')
  addCopy(
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.catalogService.addCopy(id);
  }

  @Patch('copies/:id')
  @Roles('staff', 'admin')
  updateCopy(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(updateCopySchema)) dto: UpdateCopyDto,
  ) {
    return this.catalogService.updateCopy(id, dto);
  }
}
