/** Tomorrow at 00:00 in the organizer's local time, formatted for datetime-local. */
export function earliestEventDate(now: Date): string {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const date = [tomorrow.getFullYear(), String(tomorrow.getMonth() + 1).padStart(2, "0"), String(tomorrow.getDate()).padStart(2, "0")].join("-");
  return `${date}T00:00`;
}
