import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';

@Injectable()
export class AppBootstrap implements OnApplicationBootstrap {
  private readonly logger = new Logger(AppBootstrap.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async onApplicationBootstrap(): Promise<void> {
    try {
      const tables = await this.dataSource.query('SHOW TABLES');
      this.logger.debug('=== Database Tables ===');
      tables.forEach((table: any) => {
        const tableName = Object.values(table)[0];
        this.logger.debug(`- ${tableName}`);
      });
      this.logger.debug('=====================');
    } catch (error) {
      this.logger.error('Failed to fetch table names:', error);
    }
  }
}
