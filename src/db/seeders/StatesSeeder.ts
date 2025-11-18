import { db } from '../client';
import { states, countries } from '../schema';
import { eq } from 'drizzle-orm';
import { BaseSeeder } from './BaseSeeder';

export class StatesSeeder extends BaseSeeder {
  name = 'StatesSeeder';

  async run(): Promise<void> {
    // Busca Brasil
    const brazil = await db.query.countries.findFirst({
      where: eq(countries.code, 'BR'),
    });

    if (!brazil) {
      throw new Error('Brazil not found. Run CountriesSeeder first.');
    }

    // Estados brasileiros principais
    const brazilStates = [
      { code: 'SP', name: 'São Paulo' },
      { code: 'RJ', name: 'Rio de Janeiro' },
      { code: 'MG', name: 'Minas Gerais' },
      { code: 'RS', name: 'Rio Grande do Sul' },
      { code: 'PR', name: 'Paraná' },
      { code: 'SC', name: 'Santa Catarina' },
      { code: 'BA', name: 'Bahia' },
      { code: 'GO', name: 'Goiás' },
      { code: 'PE', name: 'Pernambuco' },
      { code: 'CE', name: 'Ceará' },
      { code: 'DF', name: 'Distrito Federal' },
    ];

    for (const state of brazilStates) {
      await db
        .insert(states)
        .values({
          countryId: brazil.id,
          code: state.code,
          name: state.name,
        })
        .onConflictDoNothing();
    }

    // Estados dos EUA principais
    const usa = await db.query.countries.findFirst({
      where: eq(countries.code, 'US'),
    });

    if (usa) {
      const usaStates = [
        { code: 'CA', name: 'California' },
        { code: 'TX', name: 'Texas' },
        { code: 'FL', name: 'Florida' },
        { code: 'NY', name: 'New York' },
        { code: 'IL', name: 'Illinois' },
        { code: 'PA', name: 'Pennsylvania' },
        { code: 'OH', name: 'Ohio' },
        { code: 'GA', name: 'Georgia' },
        { code: 'NC', name: 'North Carolina' },
        { code: 'MI', name: 'Michigan' },
      ];

      for (const state of usaStates) {
        await db
          .insert(states)
          .values({
            countryId: usa.id,
            code: state.code,
            name: state.name,
          })
          .onConflictDoNothing();
      }
    }
  }
}

