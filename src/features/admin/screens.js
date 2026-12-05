import {state} from '../../shared/state.js';
import {session, adminQueue} from '../../data/store.js';
import {SERVICES} from '../../data/services.js';
import {escapeHTML} from '../../shared/format.js';


function sidebar(){
  const items=[['admin-dashboard','◫','Dashboard'],['admin-services','⚙','Service Management'],['admin-queue','☷','Queue Management'],['admin-reports','▥','Reports']];
  return `<aside class="sidebar"><div class="brand"><span class="brand-mark">Q</span> Queue<b>Smart</b></div><nav class="nav" aria-label="Admin navigation">${items.map(([id,icon,label])=>`<button data-page="${id}" class="${state.page===id?'active':''}" ${state.page===id?'aria-current="page"':''}><span class="icon" aria-hidden="true">${icon}</span>${label}</button>`).join('')}</nav><div class="sidebar-bottom"><strong>${escapeHTML(session().name)}</strong><small>${escapeHTML(session().email)}</small><button class="logout" id="logout">↪ &nbsp;Log out</button></div></aside>`;
}

function reportDate(value) {
  return value ? new Date(value).toLocaleString(undefined, {dateStyle:'medium', timeStyle:'short'}) : '—';
}

export function reportingModule() {
  const report = state.report;
  const serviceOptions = SERVICES.map(service =>
    `<option value="${escapeHTML(service.id)}">${escapeHTML(service.name)}</option>`).join('');
  const entryRows = report?.entries.map(entry => `<tr>
    <td><div class="queue-person"><strong>${escapeHTML(entry.name)}</strong><small>${escapeHTML(entry.email)}</small></div></td>
    <td>${escapeHTML(entry.serviceName)}</td><td>${reportDate(entry.joinedAt)}</td>
    <td>${escapeHTML(entry.status)}</td><td>${entry.waitMinutes == null ? '—' : `${entry.waitMinutes} min`}</td>
  </tr>`).join('') || '';
  const serviceRows = report?.services.map(service => `<tr><td><strong>${escapeHTML(service.name)}</strong><br><small>${escapeHTML(service.description)}</small></td>
    <td>${escapeHTML(service.queueStatus)}</td><td>${service.totalVisits}</td><td>${service.served}</td><td>${service.leftQueue}</td><td>${service.waiting}</td></tr>`).join('') || '';
  const stats = report?.statistics;
  return shell(`<div class="page"><div class="page-header"><div><div class="eyebrow">ADMIN PORTAL</div><h1>Reports</h1>
    <p class="muted">Review customer participation, service activity, and queue usage.</p></div></div>
    <form id="report-form" class="card report-filters"><div class="field"><label for="report-from">From</label><input id="report-from" name="from" type="date"></div>
      <div class="field"><label for="report-to">To</label><input id="report-to" name="to" type="date"></div>
      <div class="field"><label for="report-service">Service</label><select id="report-service" name="serviceId"><option value="">All services</option>${serviceOptions}</select></div>
      <button class="btn btn-primary" type="submit">Generate report</button></form>
    ${report ? `<div class="report-heading"><p class="muted">Generated ${reportDate(report.generatedAt)}</p><button class="btn btn-outline" type="button" data-action="export-report">Export CSV</button></div>
      <div class="grid grid-3 report-stats"><div class="card"><div class="stat-label">USERS SERVED</div><div class="stat-value">${stats.usersServed}</div></div>
      <div class="card"><div class="stat-label">UNIQUE USERS</div><div class="stat-value">${stats.uniqueUsers}</div><div class="stat-sub">${stats.totalParticipations} queue participations</div></div>
      <div class="card"><div class="stat-label">AVERAGE WAIT</div><div class="stat-value">${stats.averageWaitMinutes == null ? '—' : `${stats.averageWaitMinutes} min`}</div></div></div>
      <div class="section-heading"><h2>Service details and queue activity</h2></div><div class="card table-wrap"><table class="table"><thead><tr><th>Service</th><th>Status</th><th>Visits</th><th>Served</th><th>Left</th><th>Waiting</th></tr></thead><tbody>${serviceRows}</tbody></table></div>
      <div class="section-heading"><h2>User participation history</h2></div>${report.entries.length ? `<div class="card table-wrap"><table class="table"><thead><tr><th>Customer</th><th>Service</th><th>Joined</th><th>Outcome</th><th>Wait</th></tr></thead><tbody>${entryRows}</tbody></table></div>` : '<div class="card empty"><h2>No queue activity found</h2><p>Try a wider date range or another service.</p></div>'}`
      : '<div class="card empty report-empty"><div class="empty-icon">▥</div><h2>Generate a report</h2><p>Select optional filters above, then generate a current report.</p></div>'}</div>`);
}

function shell(content){
  const pageTitles = {
    'admin-dashboard': 'Admin dashboard',
    'admin-services': 'Service Management',
    'admin-queue': 'Queue Management',
    'admin-reports': 'Reports'
  };
  const pageTitle = pageTitles[state.page] || 'Admin dashboard';
  return `<div class="shell">${sidebar()}<main class="main"><header class="topbar"><span class="topbar-title">QueueSmart / ${pageTitle}</span><div class="top-actions"><span class="avatar" title="${escapeHTML(session().name)}">${escapeHTML(session().name.slice(0,1).toUpperCase())}</span></div></header>${content}</main></div>${state.toast?`<div class="toast" role="status">${escapeHTML(state.toast)}</div>`:''}`;
}

export function adminDashboard() {
  const serviceCards = SERVICES.map(service => {
    return `
      <div class="card">
        <h2>${escapeHTML(service.name)}</h2>

        <p>
          Queue length:
          <strong>${adminQueue(service.id).length}</strong>
        </p>

        <p>
          Status:
          <strong>${service.open ? 'Open' : 'Closed'}</strong>
        </p>

        <button
          class="btn"
          data-action="toggle-service"
          data-service-id="${service.id}"
        >
          ${service.open ? 'Close Queue' : 'Open Queue'}
        </button>
      </div>
    `;
  }).join('');

  return shell(`
    <div class="page">
      <div class="page-header">
        <div>
          <div class="eyebrow">ADMIN PORTAL</div>
          <h1>Dashboard</h1>
          <p class="muted">
            Monitor services and queue activity.
          </p>
        </div>
      </div>

      <div class="grid grid-2">
        ${serviceCards}
      </div>
    </div>
  `);
}

function serviceForm() {
  if (!state.serviceForm) return '';

  const service = SERVICES.find(item => item.id === state.serviceForm.id);
  const editing = Boolean(service);
  const values = state.serviceForm.values ?? service ?? {};
  const priority = values.priority ?? 'medium';
  const errors = state.serviceForm.errors ?? {};
  const fieldStatus = key => `aria-invalid="${Boolean(errors[key])}"`;
  const fieldError = key => `<span class="error" id="service-${key}-error" aria-live="polite">${escapeHTML(errors[key] ?? '')}</span>`;

  return `
    <section class="card admin-service-form" aria-labelledby="service-form-title">
      <h2 id="service-form-title">${editing ? 'Edit Service' : 'Create Service'}</h2>
      <p class="muted" id="service-form-note">Click Save to store your changes. Saved changes remain available after server restarts.</p>
      <form id="service-form" novalidate aria-describedby="service-form-note">
        <div class="field">
          <label for="service-name">Service Name</label>
          <input id="service-name" name="name" required ${fieldStatus('name')} aria-describedby="service-name-error" value="${escapeHTML(values.name ?? '')}">
          ${fieldError('name')}
        </div>
        <div class="field">
          <label for="service-description">Description</label>
          <textarea id="service-description" name="description" rows="3" required ${fieldStatus('description')} aria-describedby="service-description-error">${escapeHTML(values.description ?? '')}</textarea>
          ${fieldError('description')}
        </div>
        <div class="grid grid-2">
          <div class="field">
            <label for="service-duration">Expected Duration (minutes)</label>
            <input id="service-duration" name="expectedDuration" type="number" step="any" required ${fieldStatus('expectedDuration')} aria-describedby="service-expectedDuration-error" value="${escapeHTML(values.expectedDuration ?? '')}">
            ${fieldError('expectedDuration')}
          </div>
          <div class="field">
            <label for="service-priority">Priority Level</label>
            <select id="service-priority" name="priority" required ${fieldStatus('priority')} aria-describedby="service-priority-error">
              ${['low', 'medium', 'high'].map(value => `<option value="${value}" ${priority === value ? 'selected' : ''}>${value[0].toUpperCase() + value.slice(1)}</option>`).join('')}
            </select>
            ${fieldError('priority')}
          </div>
        </div>
        <div class="admin-service-form-actions">
          <button class="btn btn-primary" type="submit">Save</button>
          <button class="btn btn-outline" type="button" data-action="cancel-service-form">Cancel</button>
        </div>
      </form>
    </section>
  `;
}

export function serviceManagement() {
  const rows = SERVICES.map(service => `
    <tr>
      <td><strong>${escapeHTML(service.name)}</strong></td>
      <td>${escapeHTML(service.description)}</td>
      <td>${escapeHTML(service.expectedDuration)} min</td>
      <td>${escapeHTML(service.priority)}</td>
      <td><button class="btn btn-outline btn-small" type="button" data-action="edit-service" data-service-id="${escapeHTML(service.id)}" aria-label="Edit ${escapeHTML(service.name)}">Edit</button></td>
    </tr>
  `).join('');

  return shell(`
    <div class="page">
      <div class="page-header admin-services-header">
        <div>
          <div class="eyebrow">ADMIN PORTAL</div>
          <h1>Service Management</h1>
          <p class="muted">Create services and update their details.</p>
        </div>
        <button class="btn btn-primary" type="button" data-action="create-service">+ Create Service</button>
      </div>
      ${serviceForm()}
      <div class="card table-wrap">
        <table class="table">
          <caption class="admin-service-caption">Existing services</caption>
          <thead><tr><th scope="col">Service Name</th><th scope="col">Description</th><th scope="col">Expected Duration</th><th scope="col">Priority</th><th scope="col">Actions</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>
  `);
}

export function queueManagement() {
  const selectedService =
    SERVICES.find(
      service =>
        service.id === state.adminSelected
    ) || SERVICES[0];

  const queue =
    adminQueue(selectedService.id);

  const serviceButtons =
    SERVICES.map(service => {

      const length =
        adminQueue(service.id).length;

      const selected =
        service.id === selectedService.id;

      return `
        <button
          class="admin-service-tab ${selected ? 'selected' : ''}"
          data-admin-service="${service.id}"
          aria-pressed="${selected}"
        >
          <span>
            ${escapeHTML(service.name)}
          </span>

          <small>
            ${length} waiting
          </small>
        </button>
      `;
    }).join('');

  const queueRows =
    queue.map((user, index) => {

      return `
        <tr>
          <td>
            <strong>
              #${index + 1}
            </strong>
          </td>

          <td>
            <div class="queue-person">
              <strong>
                ${escapeHTML(user.name)}
              </strong>

              <small>
                ${escapeHTML(user.email)}
              </small>
            </div>
          </td>

          <td>
            ${new Date(
              user.joinedAt
            ).toLocaleTimeString(
              undefined,
              {
                hour: 'numeric',
                minute: '2-digit'
              }
            )}
          </td>

          <td>${escapeHTML(user.priority)}</td>
        </tr>
      `;
    }).join('');

  return shell(`
    <div class="page">

      <div class="page-header">
        <div>
          <div class="eyebrow">
            ADMIN PORTAL
          </div>

          <h1>
            Queue Management
          </h1>

          <p class="muted">
            View and manage users waiting for each service.
          </p>
        </div>
      </div>

      <div class="admin-service-tabs">
        ${serviceButtons}
      </div>

      <div class="grid grid-3 admin-queue-summary">

        <div class="card">
          <div class="stat-label">
            SELECTED SERVICE
          </div>

          <div class="stat-value admin-stat-text">
            ${escapeHTML(selectedService.name)}
          </div>
        </div>

        <div class="card">
          <div class="stat-label">
            CURRENT QUEUE
          </div>

          <div class="stat-value">
            ${queue.length}
          </div>

          <div class="stat-sub">
            People currently waiting
          </div>
        </div>

        <div class="card">
          <div class="stat-label">
            QUEUE STATUS
          </div>

          <div class="stat-value admin-stat-text">
            ${
              selectedService.open
                ? 'Open'
                : 'Closed'
            }
          </div>
        </div>

      </div>

      <div class="queue-toolbar">

        <div>
          <h2>
            ${escapeHTML(selectedService.name)} Queue
          </h2>

          <p class="muted">
            Users are ordered by priority, then arrival time.
            Serve the next user to complete their visit.
          </p>
        </div>

        <button
          class="btn btn-primary"
          data-action="serve-next"
          data-service-id="${selectedService.id}"
          ${queue.length === 0 ? 'disabled' : ''}
        >
          Serve next user →
        </button>

      </div>

      ${
        queue.length
          ? `
            <div class="card table-wrap">
              <table class="table queue-table">

                <thead>
                  <tr>
                    <th>Position</th>
                    <th>User</th>
                    <th>Joined</th>
                    <th>Priority</th>
                  </tr>
                </thead>

                <tbody>
                  ${queueRows}
                </tbody>

              </table>
            </div>
          `
          : `
            <div class="card empty">

              <div class="empty-icon">
                ✓
              </div>

              <h2>
                No one is waiting
              </h2>

              <p>
                The ${escapeHTML(selectedService.name)}
                queue is currently empty.
              </p>

            </div>
          `
      }

      <p class="muted admin-demo-note">
        Queue updates come from the backend and refresh every five seconds.
      </p>

    </div>
  `);
}

