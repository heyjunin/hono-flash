import { logger } from "../../utils/logger";
import { CitiesSeeder } from "./CitiesSeeder";
import { CountriesSeeder } from "./CountriesSeeder";
import { CurrenciesSeeder } from "./CurrenciesSeeder";
import { LanguagesSeeder } from "./LanguagesSeeder";
import { OrganizationsSeeder } from "./OrganizationsSeeder";
import { StatesSeeder } from "./StatesSeeder";
import { UsersSeeder } from "./UsersSeeder";

const seeders = [
  new CurrenciesSeeder(),
  new CountriesSeeder(),
  new LanguagesSeeder(),
  new StatesSeeder(),
  new CitiesSeeder(),
  new UsersSeeder(), // Criar usuários primeiro
  new OrganizationsSeeder(), // Depois criar organizações e adicionar membros
];

async function runSeeders() {
  logger.info("Starting database seeders...");

  for (const seeder of seeders) {
    await seeder.execute();
  }

  logger.info("All seeders completed successfully!");
}

// Executa se chamado diretamente
// @ts-ignore - import.meta.main is available in Bun
if (import.meta.main) {
  runSeeders()
    .then(() => {
      logger.info("Seeders finished");
      process.exit(0);
    })
    .catch((error) => {
      logger.error({ error }, "Seeders failed");
      process.exit(1);
    });
}

export { runSeeders };
