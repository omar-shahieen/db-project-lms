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
  Req,
} from '@nestjs/common';
import {
  createMemberSchema,
  updateMemberSchema,
  type CreateMemberDto,
  type UpdateMemberDto,
} from '@library-lms/shared';
import type { AuthenticatedRequest } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { MembersService } from './members.service';

@Controller('members')
export class MembersController {
  constructor(
    @Inject(MembersService) private readonly membersService: MembersService,
  ) {}

  @Get()
  @Roles('staff', 'admin')
  listMembers(@Query('q') q?: string) {
    return this.membersService.listMembers(q);
  }

  @Get(':id')
  getMember(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.membersService.getMemberById(id, req.user);
  }

  @Post()
  @Roles('staff', 'admin')
  createMember(
    @Body(new ZodValidationPipe(createMemberSchema)) dto: CreateMemberDto,
  ) {
    return this.membersService.createMember(dto);
  }

  @Patch(':id')
  @Roles('staff', 'admin')
  updateMember(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(updateMemberSchema)) dto: UpdateMemberDto,
  ) {
    return this.membersService.updateMember(id, dto);
  }

  @Delete(':id')
  @Roles('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteMember(@Param('id', ParseIntPipe) id: number): Promise<void> {
    await this.membersService.softDeleteMember(id);
  }

  @Post(':id/reset-password')
  @Roles('staff', 'admin')
  @HttpCode(HttpStatus.OK)
  resetPassword(@Param('id', ParseIntPipe) id: number) {
    return this.membersService.resetPassword(id);
  }
}
