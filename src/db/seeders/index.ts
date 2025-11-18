import { CurrenciesSeeder } from './CurrenciesSeeder';
import { CountriesSeeder } from './CountriesSeeder';
import { LanguagesSeeder } from './LanguagesSeeder';
import { StatesSeeder } from './StatesSeeder';
import { CitiesSeeder } from './CitiesSeeder';
import { logger } from '../../utils/logger';

const seeders = [
  new CurrenciesSeeder(),
  new CountriesSeeder(),
  new LanguagesSeeder(),
  new StatesSeeder(),
  new CitiesSeeder(),
];

async function runSeeders() {
  logger.info('Starting database seeders...');

  for (const seeder of seeders) {
    await seeder.execute();
  }

  logger.info('All seeders completed successfully!');
}

// Executa se chamado diretamente
if (import.meta.main) {
  runSeeders()
    .then(() => {
      logger.info('Seeders finished');
      process.exit(0);
    })
    .catch((error) => {
      logger.error({ error }, 'Seeders failed');
      process.exit(1);
    });
}

export { runSeeders };

