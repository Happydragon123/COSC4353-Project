import {markApproachingNotified} from './queue-repository.js';
import {requireAuth} from './auth.js';
import {json} from './errors.js';
import {estimateWaitMinutes} from './wait-time.js';
import {addNotification, findUserById, notificationsForUser, markNotificationsRead} from './memory.js';
import {isWithinReminderWindow} from '../shared/reminders.js';

export function notifyQueueEvent(entry, type, text) {
  addNotification(entry.userId, {entryId: entry.id, serviceId: entry.serviceId, type, text});
}

// Send one personalized reminder per visit once the live estimate falls within
// the visitor's preferred warning window. Priority changes are accounted for
// because this runs after every queue mutation.
export function notifyApproaching(queue, service) {
  queue.forEach((entry, index) => {
    if (entry.approachingNotified) return;
    const user = findUserById(entry.userId);
    const leadTime = user?.preferences?.turnReminderMinutes;
    const estimate = estimateWaitMinutes(index + 1, service.expectedDuration);
    if (!isWithinReminderWindow(estimate, leadTime)) return;
    notifyQueueEvent(entry, 'approaching',
      `Smart reminder: your turn at ${service.name} is about ${estimate} minutes away ` +
      `(position #${index + 1}). Please be ready.`);
    markApproachingNotified(entry.id);
  });
}

export function listNotifications(token) {
  const session = requireAuth(token);
  return json(200, {notifications: notificationsForUser(session.userId)});
}

export function readAllNotifications(token) {
  const session = requireAuth(token);
  markNotificationsRead(session.userId);
  return json(200, {notifications: notificationsForUser(session.userId)});
}
