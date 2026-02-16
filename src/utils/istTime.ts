
/**
 * Returns a Date object in IST (Asia/Kolkata) timezone.
 * If a date is provided, it will be converted to IST.
 * If no date is provided, returns the current IST date.
 */
export function getISTDate(date?: Date | string | number): Date {
  // Always use UTC base, then add IST offset
  let d = date ? new Date(date) : new Date();
  // Get UTC time + IST offset (5:30)
  const utc = d.getTime() + d.getTimezoneOffset() * 60000;
  // IST is UTC+5:30
  return new Date(utc + 5.5 * 60 * 60 * 1000);
}

/**
 * Returns an ISO string in IST (Asia/Kolkata) timezone (YYYY-MM-DDTHH:mm:ss.sssZ)
 * This is useful for sending to backend or storing in DB.
 */
export function toISTISOString(date?: Date | string | number): string {
  const istDate = getISTDate(date);
  // Format as YYYY-MM-DDTHH:mm:ss.sss+05:30
  // toISOString() returns UTC, so we need to manually format
  const pad = (n: number) => n.toString().padStart(2, '0');
  const year = istDate.getFullYear();
  const month = pad(istDate.getMonth() + 1);
  const day = pad(istDate.getDate());
  const hour = pad(istDate.getHours());
  const min = pad(istDate.getMinutes());
  const sec = pad(istDate.getSeconds());
  const ms = istDate.getMilliseconds().toString().padStart(3, '0');
  return `${year}-${month}-${day}T${hour}:${min}:${sec}.${ms}+05:30`;
}

/**
 * Format a date for display in IST (e.g. DD-MM-YYYY HH:mm)
 */
export function formatISTDisplay(date?: Date | string | number): string {
  const istDate = getISTDate(date);
  return istDate.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
}
