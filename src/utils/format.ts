import { FINISH, START, clamp } from '../engine/physics';

export const MIN_RACERS = 2;
export const MAX_RACERS = 32;
export const MAX_NAME_LENGTH = 30;
export const DEFAULT_NAMES = ['초코', '두부', '모찌', '감자', '호두', '치즈'] as const;

export function parseNames(rawText: string): string[] {
  return rawText
    .split(/\r?\n/u)
    .map(name => name.trim())
    .filter(Boolean);
}

export function sanitizePreviewNames(names: string[]): string[] {
  return names
    .slice(0, MAX_RACERS)
    .map(name => Array.from(name).slice(0, MAX_NAME_LENGTH).join(''));
}

export function validateNames(names: string[]): string {
  if (names.length < MIN_RACERS) return '이름을 두 개 이상 입력해 주세요.';
  if (names.length > MAX_RACERS) return `한 레이스에 최대 ${MAX_RACERS}명까지 참가할 수 있어요.`;
  if (names.some(name => Array.from(name).length > MAX_NAME_LENGTH)) {
    return `이름은 한 명당 ${MAX_NAME_LENGTH}자까지 입력할 수 있어요.`;
  }
  return '';
}

export function formatTime(seconds: number, precision = 1): string {
  const unit = 10 ** precision;
  const total = Math.floor(Math.max(0, seconds) * unit + 0.00001);
  const minutes = String(Math.floor(total / (60 * unit))).padStart(2, '0');
  const whole = String(Math.floor(total / unit) % 60).padStart(2, '0');
  return `${minutes}:${whole}.${String(total % unit).padStart(precision, '0')}`;
}

export function progressAt(y: number): number {
  return Math.floor(clamp(((y - START) / (FINISH - START)) * 100, 0, 100));
}
