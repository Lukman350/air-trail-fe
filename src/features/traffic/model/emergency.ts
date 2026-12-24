import type { Cat021 } from './cat021';
import { t } from '@/shared/lib/i18n';

const emergencies: Record<string, string> = {
  '7500': t('Hijack'),
  '7600': t('Radio failure'),
  '7700': t('Emergency'),
};

/** What an emergency squawk means, or undefined for any other. */
export const getEmergency = ({ mode3A }: Pick<Cat021, 'mode3A'>) => (mode3A ? emergencies[mode3A] : undefined);
