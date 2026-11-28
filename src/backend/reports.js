import {requireAdmin} from './auth.js';
import {db} from './database.js';
import {HttpError, json} from './errors.js';

function parseFilters(body) {
  if (body == null) return {serviceId: null, from: null, to: null};
  if (typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Report filters must be a JSON object.');
  }
  const serviceId = body.serviceId || null;
  const from = body.from ? new Date(`${body.from}T00:00:00.000Z`) : null;
  const to = body.to ? new Date(`${body.to}T23:59:59.999Z`) : null;
  if (serviceId != null && (typeof serviceId !== 'string' || serviceId.length > 100)) {
    throw new HttpError(400, 'Choose a valid service.');
  }
  if ((body.from && !Number.isFinite(from?.getTime())) || (body.to && !Number.isFinite(to?.getTime()))) {
    throw new HttpError(400, 'Choose valid report dates.');
  }
  if (from && to && from > to) throw new HttpError(400, 'The start date must be before the end date.');
  if (serviceId && !db.prepare('SELECT 1 FROM Service WHERE service_id = ?').get(serviceId)) {
    throw new HttpError(400, 'Choose a valid service.');
  }
  return {serviceId, from: from?.toISOString() ?? null, to: to?.toISOString() ?? null};
}

function entriesForReport(filters) {
  const conditions = ["c.role = 'user'"];
  const values = [];
  if (filters.serviceId) { conditions.push('q.service_id = ?'); values.push(filters.serviceId); }
  if (filters.from) { conditions.push('e.joined_at >= ?'); values.push(filters.from); }
  if (filters.to) { conditions.push('e.joined_at <= ?'); values.push(filters.to); }
  return db.prepare(`SELECT e.entry_id, e.user_id, p.full_name, c.email,
      q.service_id, s.name AS service_name, e.priority, e.position, e.joined_at,
      e.status, h.outcome, h.finished_at
    FROM QueueEntry e
    JOIN UserCredentials c ON c.user_id = e.user_id
    LEFT JOIN UserProfile p ON p.user_id = e.user_id
    JOIN Queue q ON q.queue_id = e.queue_id
    JOIN Service s ON s.service_id = q.service_id
    LEFT JOIN VisitHistory h ON h.entry_id = e.entry_id
    WHERE ${conditions.join(' AND ')} ORDER BY e.joined_at DESC`).all(...values).map(row => ({
      id: row.entry_id, userId: row.user_id, name: row.full_name || 'Unknown user', email: row.email,
      serviceId: row.service_id, serviceName: row.service_name, priority: row.priority,
      position: row.position, joinedAt: row.joined_at,
      status: row.outcome || (row.status === 'waiting' ? 'Waiting' : row.status),
      finishedAt: row.finished_at,
      waitMinutes: row.finished_at == null ? null : Math.max(0,
        Math.round((Date.parse(row.finished_at) - Date.parse(row.joined_at)) / 60000 * 10) / 10)
    }));
}

export function generateReport(token, body) {
  requireAdmin(token);
  const filters = parseFilters(body);
  const entries = entriesForReport(filters);
  const served = entries.filter(entry => entry.status === 'Served');
  const completedWaits = served.map(entry => entry.waitMinutes).filter(Number.isFinite);
  const services = db.prepare(`SELECT s.service_id, s.name, s.description, s.expected_duration,
      s.priority, q.status FROM Service s JOIN Queue q ON q.service_id = s.service_id
      ${filters.serviceId ? 'WHERE s.service_id = ?' : ''} ORDER BY s.name`)
    .all(...(filters.serviceId ? [filters.serviceId] : [])).map(service => {
      const activity = entries.filter(entry => entry.serviceId === service.service_id);
      return {
        id: service.service_id, name: service.name, description: service.description,
        expectedDuration: service.expected_duration, priority: service.priority,
        queueStatus: service.status, totalVisits: activity.length,
        served: activity.filter(entry => entry.status === 'Served').length,
        leftQueue: activity.filter(entry => entry.status === 'Left queue').length,
        waiting: activity.filter(entry => entry.status === 'Waiting').length
      };
    });
  return json(200, {
    generatedAt: new Date().toISOString(), filters,
    statistics: {
      totalParticipations: entries.length,
      uniqueUsers: new Set(entries.map(entry => entry.userId)).size,
      usersServed: served.length,
      averageWaitMinutes: completedWaits.length
        ? Math.round(completedWaits.reduce((sum, value) => sum + value, 0) / completedWaits.length * 10) / 10
        : null
    },
    services, entries
  });
}
