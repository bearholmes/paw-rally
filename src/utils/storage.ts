const STORAGE_KEY = 'paw-rally-entries';

export function loadSavedEntries(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveEntries(value: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    // 스토리지를 사용할 수 없는 환경에서도 현재 참가자 명단은 정상 동작한다.
  }
}
