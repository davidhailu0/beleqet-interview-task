import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { QUEUE_NAMES, BATCH_IMPORT_JOBS } from '../queues/queues.constants';

interface ProcessRowPayload {
  importId: string;
  rowIndex: number;
  row: Record<string, unknown>;
  companyId: string;
}

interface FinalizePayload {
  importId: string;
}

@Processor(QUEUE_NAMES.BATCH_IMPORT)
export class BatchImportProcessor extends WorkerHost {
  private readonly logger = new Logger(BatchImportProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    super();
  }

  async process(job: Job): Promise<void> {
    switch (job.name) {
      case BATCH_IMPORT_JOBS.PROCESS_ROW:
        return this.processRow(job as Job<ProcessRowPayload>);
      case BATCH_IMPORT_JOBS.FINALIZE:
        return this.finalize(job as Job<FinalizePayload>);
      default:
        this.logger.warn(`Unknown job name: ${job.name}`);
    }
  }

  private async processRow(job: Job<ProcessRowPayload>) {
    const { importId, rowIndex, row, companyId } = job.data;
    const logCtx = { importId, row: rowIndex + 1 };

    try {
      const category = await this.resolveCategory(row.category as string);

      await this.prisma.job.create({
        data: {
          title: row.title as string,
          description: row.description as string,
          requirements: (row.requirements as string) || undefined,
          location: (row.location as string) || 'Remote',
          type: (this.mapJobType(row.type as string) || 'FULL_TIME') as never,
          categoryId: category?.id || (await this.defaultCategory()).id,
          companyId,
          salaryMin: row.salaryMin ? parseInt(row.salaryMin as string, 10) : undefined,
          salaryMax: row.salaryMax ? parseInt(row.salaryMax as string, 10) : undefined,
          currency: (row.currency as string) || 'ETB',
          deadline: row.deadline ? new Date(row.deadline as string) : undefined,
          experienceLevel: (row.experienceLevel as string) || undefined,
          qualification: (row.qualification as string) || undefined,
          vacancies: row.vacancies ? parseInt(row.vacancies as string, 10) : 1,
          tags: Array.isArray(row.tags) ? row.tags : [],
          status: 'PUBLISHED' as never,
        },
      });

      await this.prisma.batchImport.update({
        where: { id: importId },
        data: { successCount: { increment: 1 } },
      });

      this.logger.debug(`Row ${rowIndex + 1} imported OK`);
    } catch (err) {
      const message = (err as Error).message;
      this.logger.warn(`Row ${rowIndex + 1} failed: ${message}`);

      const current = await this.prisma.batchImport.findUnique({ where: { id: importId } });
      const errors = (current?.errors as { row: number; message: string }[]) || [];
      errors.push({ row: rowIndex + 1, message });

      await this.prisma.batchImport.update({
        where: { id: importId },
        data: {
          failCount: { increment: 1 },
          errors: errors as never,
        },
      });
    }
  }

  private async finalize(job: Job<FinalizePayload>) {
    const { importId } = job.data;
    const imp = await this.prisma.batchImport.findUnique({ where: { id: importId } });
    if (!imp) return;

    const status = imp.failCount > 0 && imp.successCount > 0 ? 'PARTIAL'
      : imp.failCount > 0 ? 'FAILED'
      : 'COMPLETED';

    await this.prisma.batchImport.update({
      where: { id: importId },
      data: { status: status as never, completedAt: new Date() },
    });

    this.logger.log(`Import ${importId} finalized: ${imp.successCount} OK, ${imp.failCount} failed → ${status}`);
  }

  private async resolveCategory(slug?: string) {
    if (!slug) return null;
    return this.prisma.jobCategory.findUnique({ where: { slug } });
  }

  private async defaultCategory() {
    let cat = await this.prisma.jobCategory.findFirst();
    if (!cat) {
      cat = await this.prisma.jobCategory.create({
        data: { slug: 'other', label: 'Other' },
      });
    }
    return cat;
  }

  private mapJobType(type?: string): string | undefined {
    if (!type) return undefined;
    const map: Record<string, string> = {
      'full-time': 'FULL_TIME',
      'part-time': 'PART_TIME',
      remote: 'REMOTE',
      hybrid: 'HYBRID',
      contract: 'CONTRACT',
    };
    return map[type.toLowerCase()] ?? undefined;
  }
}
