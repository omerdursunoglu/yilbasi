/**
 * 01.01.2027 00:00:00 Europe/Istanbul (UTC+03:00, Turkey does not observe DST).
 */
export const COUNTDOWN_TARGET_ISO = '2027-01-01T00:00:00+03:00';
export const COUNTDOWN_TARGET_MS = Date.parse(COUNTDOWN_TARGET_ISO);

export interface CountdownBreakdown {
  isNewYear: boolean;
  totalRemainingMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export function getCountdownBreakdown(nowMs: number, targetMs = COUNTDOWN_TARGET_MS): CountdownBreakdown {
  const diff = targetMs - nowMs;
  if (diff <= 0) {
    return {
      isNewYear: true,
      totalRemainingMs: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    };
  }

  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    isNewYear: false,
    totalRemainingMs: diff,
    days,
    hours,
    minutes,
    seconds,
  };
}
