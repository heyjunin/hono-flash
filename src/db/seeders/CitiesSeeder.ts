import { db } from '../client';
import { cities, states } from '../schema';
import { eq } from 'drizzle-orm';
import { BaseSeeder } from './BaseSeeder';

export class CitiesSeeder extends BaseSeeder {
  name = 'CitiesSeeder';

  async run(): Promise<void> {
    // Busca estados brasileiros
    const sp = await db.query.states.findFirst({
      where: eq(states.code, 'SP'),
    });
    const rj = await db.query.states.findFirst({
      where: eq(states.code, 'RJ'),
    });
    const mg = await db.query.states.findFirst({
      where: eq(states.code, 'MG'),
    });

    if (sp) {
      const spCities = [
        { name: 'São Paulo', latitude: '-23.5505', longitude: '-46.6333' },
        { name: 'Campinas', latitude: '-22.9056', longitude: '-47.0608' },
        { name: 'Guarulhos', latitude: '-23.4538', longitude: '-46.5331' },
      ];

      for (const city of spCities) {
        await db
          .insert(cities)
          .values({
            stateId: sp.id,
            name: city.name,
            latitude: city.latitude,
            longitude: city.longitude,
          })
          .onConflictDoNothing();
      }
    }

    if (rj) {
      const rjCities = [
        { name: 'Rio de Janeiro', latitude: '-22.9068', longitude: '-43.1729' },
        { name: 'Niterói', latitude: '-22.8833', longitude: '-43.1036' },
      ];

      for (const city of rjCities) {
        await db
          .insert(cities)
          .values({
            stateId: rj.id,
            name: city.name,
            latitude: city.latitude,
            longitude: city.longitude,
          })
          .onConflictDoNothing();
      }
    }

    if (mg) {
      const mgCities = [
        { name: 'Belo Horizonte', latitude: '-19.9167', longitude: '-43.9345' },
      ];

      for (const city of mgCities) {
        await db
          .insert(cities)
          .values({
            stateId: mg.id,
            name: city.name,
            latitude: city.latitude,
            longitude: city.longitude,
          })
          .onConflictDoNothing();
      }
    }
  }
}

