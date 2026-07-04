import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PrismaService } from '../../prisma/prisma.service';
import { QUEUE_NAMES, BATCH_IMPORT_JOBS } from '../queues/queues.constants';
import { CreateBatchImportDto } from './dto';

@Injectable()
export class BatchImportService {
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(QUEUE_NAMES.BATCH_IMPORT) private readonly queue: Queue,
  ) {}

  async startImport(userId: string, dto: CreateBatchImportDto) {
    const company = await this.prisma.company.findUnique({ where: { userId } });
    if (!company) throw new ForbiddenException('Create a company profile first');

    const batch = await this.prisma.batchImport.create({
      data: {
        companyId: company.id,
        userId,
        source: dto.source || 'json',
        totalJobs: dto.jobs.length,
        status: 'PENDING',
        rawData: dto as never,
      },
    });

    await this.prisma.batchImport.update({
      where: { id: batch.id },
      data: { status: 'PROCESSING', startedAt: new Date() },
    });

    const parent = await this.queue.add(BATCH_IMPORT_JOBS.FINALIZE, { importId: batch.id }, { delay: 5_000 });

    for (let i = 0; i < dto.jobs.length; i++) {
      await this.queue.add(
        BATCH_IMPORT_JOBS.PROCESS_ROW,
        { importId: batch.id, rowIndex: i, row: dto.jobs[i] as never, companyId: company.id },
        { parent: { id: parent.id as string, queue: QUEUE_NAMES.BATCH_IMPORT } },
      );
    }

    return batch;
  }

  async getStatus(importId: string, userId: string) {
    const imp = await this.prisma.batchImport.findUnique({ where: { id: importId } });
    if (!imp) throw new NotFoundException(`Import ${importId} not found`);
    if (imp.userId !== userId) throw new ForbiddenException('Access denied');
    return imp;
  }

  async listImports(userId: string, page = 1, limit = 20) {
    const [items, total] = await Promise.all([
      this.prisma.batchImport.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.batchImport.count({ where: { userId } }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }
}
