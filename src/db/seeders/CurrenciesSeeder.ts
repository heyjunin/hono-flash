import { db } from '../client';
import { currencies } from '../schema';
import { BaseSeeder } from './BaseSeeder';

export class CurrenciesSeeder extends BaseSeeder {
  name = 'CurrenciesSeeder';

  async run(): Promise<void> {
    const currenciesData = [
      { code: 'BRL', symbol: 'R$', name: 'Real Brasileiro' },
      { code: 'USD', symbol: '$', name: 'US Dollar' },
      { code: 'EUR', symbol: '€', name: 'Euro' },
      { code: 'GBP', symbol: '£', name: 'British Pound' },
      { code: 'JPY', symbol: '¥', name: 'Japanese Yen' },
      { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar' },
      { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
      { code: 'CHF', symbol: 'Fr', name: 'Swiss Franc' },
      { code: 'CNY', symbol: '¥', name: 'Chinese Yuan' },
      { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
      { code: 'MXN', symbol: '$', name: 'Mexican Peso' },
      { code: 'ARS', symbol: '$', name: 'Argentine Peso' },
      { code: 'CLP', symbol: '$', name: 'Chilean Peso' },
      { code: 'COP', symbol: '$', name: 'Colombian Peso' },
      { code: 'PEN', symbol: 'S/', name: 'Peruvian Sol' },
    ];

    for (const currency of currenciesData) {
      await db
        .insert(currencies)
        .values(currency)
        .onConflictDoUpdate({
          target: currencies.code,
          set: {
            symbol: currency.symbol,
            name: currency.name,
            updatedAt: new Date(),
          },
        });
    }
  }
}

