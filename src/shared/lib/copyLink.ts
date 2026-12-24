import { t } from './i18n';

/** Copies a link. False when the browser does not allow that; then it is shown, to copy by hand. */
export async function copyLink(url: string) {
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    // No clipboard on http, or not allowed
    window.prompt(t('Copy this link'), url);
    return false;
  }
}
