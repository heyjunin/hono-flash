import { db } from '../client';
import { languages } from '../schema';
import { BaseSeeder } from './BaseSeeder';

export class LanguagesSeeder extends BaseSeeder {
  name = 'LanguagesSeeder';

  async run(): Promise<void> {
    const languagesData = [
      { code: 'pt', name: 'Portuguese', nativeName: 'Português' },
      { code: 'pt-BR', name: 'Portuguese (Brazil)', nativeName: 'Português (Brasil)' },
      { code: 'pt-PT', name: 'Portuguese (Portugal)', nativeName: 'Português (Portugal)' },
      { code: 'en', name: 'English', nativeName: 'English' },
      { code: 'en-US', name: 'English (US)', nativeName: 'English (US)' },
      { code: 'en-GB', name: 'English (UK)', nativeName: 'English (UK)' },
      { code: 'es', name: 'Spanish', nativeName: 'Español' },
      { code: 'es-ES', name: 'Spanish (Spain)', nativeName: 'Español (España)' },
      { code: 'es-MX', name: 'Spanish (Mexico)', nativeName: 'Español (México)' },
      { code: 'es-AR', name: 'Spanish (Argentina)', nativeName: 'Español (Argentina)' },
      { code: 'fr', name: 'French', nativeName: 'Français' },
      { code: 'de', name: 'German', nativeName: 'Deutsch' },
      { code: 'it', name: 'Italian', nativeName: 'Italiano' },
      { code: 'ja', name: 'Japanese', nativeName: '日本語' },
      { code: 'zh', name: 'Chinese', nativeName: '中文' },
      { code: 'ru', name: 'Russian', nativeName: 'Русский' },
    ];

    for (const lang of languagesData) {
      await db
        .insert(languages)
        .values(lang)
        .onConflictDoUpdate({
          target: languages.code,
          set: {
            name: lang.name,
            nativeName: lang.nativeName,
            updatedAt: new Date(),
          },
        });
    }
  }
}

