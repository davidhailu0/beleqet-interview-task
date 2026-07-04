import { DynamicModule, Module, Provider } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { QUEUE_NAMES } from '../queues/queues.constants';
import { BatchImportController } from './batch-import.controller';
import { BatchImportService } from './batch-import.service';
import { BatchImportProcessor } from './batch-import.processor';

export interface BatchImportModuleOptions {
  maxBatchSize?: number;
  allowedSources?: string[];
}

@Module({})
export class BatchImportModule {
  static register(options?: BatchImportModuleOptions): DynamicModule {
    const providers: Provider[] = [
      BatchImportService,
      BatchImportProcessor,
      {
        provide: 'BATCH_IMPORT_OPTIONS',
        useValue: {
          maxBatchSize: options?.maxBatchSize ?? 500,
          allowedSources: options?.allowedSources ?? ['csv', 'json'],
        },
      },
    ];

    return {
      module: BatchImportModule,
      imports: [
        BullModule.registerQueue({ name: QUEUE_NAMES.BATCH_IMPORT }),
      ],
      controllers: [BatchImportController],
      providers,
      exports: [BatchImportService],
    };
  }
}
