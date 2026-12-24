// No map imports here, so tests can run without a browser
import type { Cat021 } from '@/features/traffic/model/cat021';
import { getEmergency } from '@/features/traffic/model/emergency';
import { nameOf } from '@/features/traffic/model/proximity';
import { t } from '@/shared/lib/i18n';

export type AlertKind = 'appeared' | 'descent' | 'emergency' | 'holding' | 'goAround' | 'near';

/** What is remembered of a watched aircraft between two reports. */
export interface WatchState {
  /** Server time of its last report, unix ms; 0 when it was never seen. */
  seenAt: number;
  /** Whether it has been high enough to come down again. */
  isHigh: boolean;
  emergency?: string;
  /** The last maneuver, and when it was last reported, unix ms */
  maneuver?: { kind: 'holding' | 'goAround'; at: number };
  /** The last aircraft it was close to, and when, unix ms */
  near?: { icaoAddress: string; at: number };
}

// Aircraft drop out of the stream for minutes at a time. Only a longer absence is another flight.
const MIN_ABSENCE = 30 * 60_000;
// Flight levels. Far enough apart that levelling off at 10,000 ft is not a descent.
const HIGH = 120;
const LOW = 100;
// The mark of a holding can go out for a while on a long lap, and that of a close pair too
const SAME_MANEUVER = 10 * 60_000;

/**
 * Compares a watched aircraft with what was known of it. The first look only sets the state, so opening
 * the page or adding an aircraft that is already flying is no news.
 */
export function checkPlane(plane: Cat021 | undefined, before?: WatchState): { state: WatchState; alerts: AlertKind[] } {
  if (!plane) return { state: before ?? { seenAt: 0, isHigh: false }, alerts: [] };

  // Not the browser's clock: in a hidden tab, aircraft that are gone stay in the store
  const seenAt = new Date(plane.updateTimestamp).getTime();
  const hasAppeared = !!before && seenAt - before.seenAt > MIN_ABSENCE;
  const known = hasAppeared ? undefined : before;
  // 0 can also be an unknown altitude
  const isLow = plane.flightLevel > 0 && plane.flightLevel < LOW;
  const emergency = getEmergency(plane);
  const maneuver = plane.maneuver ? { kind: plane.maneuver, at: seenAt } : known?.maneuver;
  const isSame = maneuver?.kind === known?.maneuver?.kind && seenAt - (known?.maneuver?.at ?? 0) < SAME_MANEUVER;
  const near = plane.near ? { icaoAddress: plane.near.icaoAddress, at: seenAt } : known?.near;
  const isSameNear = near?.icaoAddress === known?.near?.icaoAddress && seenAt - (known?.near?.at ?? 0) < SAME_MANEUVER;
  const alerts: AlertKind[] = [];

  if (hasAppeared) alerts.push('appeared');
  if (known?.isHigh && isLow) alerts.push('descent');
  if (before && emergency && emergency !== known?.emergency) alerts.push('emergency');
  if (before && plane.maneuver && !isSame) alerts.push(plane.maneuver);
  if (before && plane.near && !isSameNear) alerts.push('near');

  return { state: { seenAt, isHigh: plane.flightLevel >= HIGH || (!!known?.isHigh && !isLow), emergency, maneuver, near }, alerts };
}

/** The text of an alert, after the name of the aircraft. other is the aircraft it is close to. */
export function describeAlert(kind: AlertKind, plane: Cat021, other?: Cat021) {
  if (kind === 'emergency') return t('squawks {code}: {emergency}', { code: plane.mode3A ?? '', emergency: getEmergency(plane) ?? '' });

  return {
    appeared: t('is on the map'),
    descent: t('has come down below 10,000 ft'),
    holding: t('is holding'),
    goAround: t('is going around'),
    near: t('is getting close to {other}', { other: other ? nameOf(other) : t('another aircraft') }),
  }[kind];
}
