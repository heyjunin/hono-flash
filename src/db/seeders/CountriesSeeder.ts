import { db } from '../client';
import { countries, currencies } from '../schema';
import { eq } from 'drizzle-orm';
import { BaseSeeder } from './BaseSeeder';

export class CountriesSeeder extends BaseSeeder {
  name = 'CountriesSeeder';

  async run(): Promise<void> {
    // Busca moedas primeiro
    const brl = await db.query.currencies.findFirst({
      where: eq(currencies.code, 'BRL'),
    });
    const usd = await db.query.currencies.findFirst({
      where: eq(currencies.code, 'USD'),
    });
    const eur = await db.query.currencies.findFirst({
      where: eq(currencies.code, 'EUR'),
    });
    const gbp = await db.query.currencies.findFirst({
      where: eq(currencies.code, 'GBP'),
    });
    const jpy = await db.query.currencies.findFirst({
      where: eq(currencies.code, 'JPY'),
    });
    const cad = await db.query.currencies.findFirst({
      where: eq(currencies.code, 'CAD'),
    });
    const aud = await db.query.currencies.findFirst({
      where: eq(currencies.code, 'AUD'),
    });
    const mxn = await db.query.currencies.findFirst({
      where: eq(currencies.code, 'MXN'),
    });
    const ars = await db.query.currencies.findFirst({
      where: eq(currencies.code, 'ARS'),
    });
    const clp = await db.query.currencies.findFirst({
      where: eq(currencies.code, 'CLP'),
    });
    const cop = await db.query.currencies.findFirst({
      where: eq(currencies.code, 'COP'),
    });
    const pen = await db.query.currencies.findFirst({
      where: eq(currencies.code, 'PEN'),
    });

    const countriesData = [
      { code: 'BR', code3: 'BRA', name: 'Brazil', currencyId: brl?.id },
      { code: 'US', code3: 'USA', name: 'United States', currencyId: usd?.id },
      { code: 'GB', code3: 'GBR', name: 'United Kingdom', currencyId: gbp?.id },
      { code: 'CA', code3: 'CAN', name: 'Canada', currencyId: cad?.id },
      { code: 'AU', code3: 'AUS', name: 'Australia', currencyId: aud?.id },
      { code: 'JP', code3: 'JPN', name: 'Japan', currencyId: jpy?.id },
      { code: 'MX', code3: 'MEX', name: 'Mexico', currencyId: mxn?.id },
      { code: 'AR', code3: 'ARG', name: 'Argentina', currencyId: ars?.id },
      { code: 'CL', code3: 'CHL', name: 'Chile', currencyId: clp?.id },
      { code: 'CO', code3: 'COL', name: 'Colombia', currencyId: cop?.id },
      { code: 'PE', code3: 'PER', name: 'Peru', currencyId: pen?.id },
      // Países da Europa com EUR
      { code: 'DE', code3: 'DEU', name: 'Germany', currencyId: eur?.id },
      { code: 'FR', code3: 'FRA', name: 'France', currencyId: eur?.id },
      { code: 'IT', code3: 'ITA', name: 'Italy', currencyId: eur?.id },
      { code: 'ES', code3: 'ESP', name: 'Spain', currencyId: eur?.id },
      { code: 'PT', code3: 'PRT', name: 'Portugal', currencyId: eur?.id },
      { code: 'NL', code3: 'NLD', name: 'Netherlands', currencyId: eur?.id },
      { code: 'BE', code3: 'BEL', name: 'Belgium', currencyId: eur?.id },
      { code: 'AT', code3: 'AUT', name: 'Austria', currencyId: eur?.id },
      { code: 'CH', code3: 'CHE', name: 'Switzerland', currencyId: eur?.id },
      { code: 'IE', code3: 'IRL', name: 'Ireland', currencyId: eur?.id },
    ];

    for (const country of countriesData) {
      if (!country.currencyId) continue;

      await db
        .insert(countries)
        .values({
          code: country.code,
          code3: country.code3,
          name: country.name,
          defaultCurrencyId: country.currencyId,
        })
        .onConflictDoUpdate({
          target: countries.code,
          set: {
            name: country.name,
            code3: country.code3,
            defaultCurrencyId: country.currencyId,
            updatedAt: new Date(),
          },
        });
    }
  }
}

