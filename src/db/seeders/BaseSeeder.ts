import { db } from '../client';
import { logger } from '../../utils/logger';

export abstract class BaseSeeder {
  abstract name: string;

  abstract run(): Promise<void>;

  async execute(): Promise<void> {
    logger.info(`Running seeder: ${this.name}`);
    try {
      await this.run();
      logger.info(`Seeder completed: ${this.name}`);
    } catch (error) {
      logger.error({ error, seeder: this.name }, 'Seeder failed');
      throw error;
    }
  }
}

