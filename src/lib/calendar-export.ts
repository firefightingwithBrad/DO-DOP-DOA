/** Native builds use real notifications instead, so the calendar file is web only. */
export const calendarExportSupported = false;

export function exportCalendarFile(_ics: string, _filename: string): void {}

export function appUrl(): string | undefined {
  return undefined;
}
