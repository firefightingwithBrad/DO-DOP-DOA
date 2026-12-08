/** Hands the .ics file to the browser; iPhone Safari offers "Add All" to Calendar for it. */
export const calendarExportSupported = true;

export function exportCalendarFile(ics: string, filename: string): void {
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** The app's own address (this screen lives one level below the app root). */
export function appUrl(): string {
  return new URL('./', window.location.href).href;
}
