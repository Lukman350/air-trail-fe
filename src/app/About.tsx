import { language, setLanguage, t, type Language } from '@/shared/lib/i18n';

// Each in its own language, to be found by who cannot read the other
const LANGUAGES: Record<Language, string> = { id: 'Bahasa Indonesia', en: 'English' };

/** What Air Trail is and where its data comes from, for a visitor of the portfolio, and the choice of language. */
export default function About() {
  return (
    <div className="grid gap-3 text-sm leading-relaxed">
      <p>{t('Air Trail shows the aircraft over Indonesia live, with their routes, flight history and the traffic at each airport.')}</p>
      <p className="text-muted-foreground">{t('Positions come from ADS-B, from radar, and from the ground radar at Soekarno-Hatta. They update every few seconds.')}</p>
      <fieldset className="flex flex-wrap gap-x-4 gap-y-2">
        <legend className="mb-1 text-xs text-muted-foreground">{t('Language')}</legend>
        {(Object.keys(LANGUAGES) as Language[]).map((id) => (
          <label key={id} lang={id} className="flex items-center gap-2">
            <input type="radio" name="language" value={id} checked={language === id} onChange={() => setLanguage(id)} className="size-4 accent-signal" />
            {LANGUAGES[id]}
          </label>
        ))}
      </fieldset>
      <a href="https://github.com/Lukman350" target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-2 font-medium text-ink underline-offset-4 hover:underline">
        {/* From lucide, which drops brand icons in 1.0 */}
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
          <path d="M9 18c-4.51 2-5-2-7-2" />
        </svg>
        github.com/Lukman350
      </a>
    </div>
  );
}
