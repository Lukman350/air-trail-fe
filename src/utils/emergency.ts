import type { Cat021 } from '@/services/useCat021';

const emergencies: Record<string, string> = {
  '7500': 'Hijack',
  '7600': 'Radio failure',
  '7700': 'Emergency',
};

/** What an emergency squawk means, or undefined for any other. */
export const getEmergency = ({ mode3A }: Pick<Cat021, 'mode3A'>) => (mode3A ? emergencies[mode3A] : undefined);
