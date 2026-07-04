import { Controller, Post, Get, Param, Query, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser, CurrentUserPayload } from '../../common/decorators/current-user.decorator';
import { BatchImportService } from './batch-import.service';
import { CreateBatchImportDto } from './dto';

@ApiTags('batch-import')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('EMPLOYER', 'ADMIN')
@Controller('batch-import')
export class BatchImportController {
  constructor(private readonly svc: BatchImportService) {}

  @Post()
  @ApiOperation({ summary: 'Start a bulk job import (async — runs in background via BullMQ)' })
  start(@CurrentUser() user: CurrentUserPayload, @Body() dto: CreateBatchImportDto) {
    return this.svc.startImport(user.userId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all imports for the current employer' })
  list(@CurrentUser() user: CurrentUserPayload, @Query('page') page?: string, @Query('limit') limit?: string) {
    return this.svc.listImports(user.userId, Number(page) || 1, Number(limit) || 20);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get import status with progress counters' })
  status(@Param('id') id: string, @CurrentUser() user: CurrentUserPayload) {
    return this.svc.getStatus(id, user.userId);
  }
}
