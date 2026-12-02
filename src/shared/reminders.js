export const DEFAULT_REMINDER_MINUTES = 10;
export const REMINDER_WINDOWS = [5, 10, 15, 20];

export function isWithinReminderWindow(estimate, leadTime) {
  return estimate <= (leadTime ?? DEFAULT_REMINDER_MINUTES);
}
