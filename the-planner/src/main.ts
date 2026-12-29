import { registerLocaleData } from '@angular/common';
import localeEn from '@angular/common/locales/en';
import localeEs from '@angular/common/locales/es';
import { loadTranslations } from '@angular/localize';
import { bootstrapApplication } from '@angular/platform-browser';
import { applyDocumentLocale, readLocale } from './app/core/locale';

registerLocaleData(localeEn);
registerLocaleData(localeEs);

async function bootstrap(): Promise<void> {
  const locale = readLocale();
  applyDocumentLocale(locale);

  if (locale === 'es') {
    const { ES_TRANSLATIONS } = await import('./locale/messages.es');
    loadTranslations(ES_TRANSLATIONS);
  }

  const [{ appConfig }, { App }] = await Promise.all([
    import('./app/app.config'),
    import('./app/app'),
  ]);

  await bootstrapApplication(App, appConfig);
}

bootstrap().catch((error) => console.error(error));
