/* Vehicle Service Centre UI - plain JavaScript, no build step. */
const API = '/api';

const money = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(Number(n) || 0);
const dateText = (v) => (v ? new Date(v).toLocaleString() : '—');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const badge = (s) => `<span class="badge ${esc(s)}">${esc(String(s).replace('_', ' '))}</span>`;
const options = (pairs, current) =>
  pairs.map(([v, l]) => `<option value="${esc(v)}"${String(current) === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join('');

let token = localStorage.getItem('lg7.token');
let user = JSON.parse(localStorage.getItem('lg7.user') || 'null');
const state = {
  view: 'jobcards', step: Number(localStorage.getItem('lg7.step') || 0), tipsOpen: localStorage.getItem('lg7.tips') !== 'off',
  jobCardId: null, jcFilters: {}, lastImport: null, log: [], probe: null,
};

const ROLE_LABEL = { manager: 'Manager (admin)', mechanic: 'Mechanic (staff)', customer: 'Customer' };

// Rights as the API enforces them in src/routes/*.routes.js
const RIGHTS = [
  ['Sign in and read own profile', 'GET /api/auth/login, /me', 1, 1, 1],
  ['See the job card list', 'GET /api/job-cards', 1, 1, 1],
  ['Create, edit or delete a job card', 'POST/PUT/DELETE /api/job-cards', 1, 0, 0],
  ['Start, complete, reopen or cancel a job card', 'PATCH /api/job-cards/:id/status', 1, 1, 0],
  ['Assign a mechanic, close a job card', 'PATCH /api/job-cards/:id/assign, /close', 1, 0, 0],
  ['Add labour tasks and parts used', 'POST /api/job-cards/:id/tasks, /parts', 1, 1, 0],
  ['See the parts list', 'GET /api/parts', 1, 1, 0],
  ['Add parts or import the CSV price list', 'POST /api/parts, /import', 1, 0, 0],
  ['See all customers', 'GET /api/customers', 1, 0, 0],
  ['Add or delete a customer', 'POST/DELETE /api/customers', 1, 0, 0],
  ['See vehicles', 'GET /api/vehicles', 1, 0, 1],
  ['Create an invoice, mark it paid, delete it', 'POST/PUT/DELETE /api/invoices', 1, 0, 0],
  ['See and download invoices', 'GET /api/invoices', 1, 0, 1],
  ['Add a staff member (manager or mechanic)', 'POST /api/auth/staff', 1, 0, 0],
];

/* The demo flow. Each step says which page to open and what happens there. */
const FLOW = [
  {
    id: 'signin',
    label: 'Sign in',
    view: 'jobcards',
    points: [
      'You type an email and a password. The page sends them with <code>POST /api/auth/login</code>.',
      'The server reads the user row and compares the password with the stored bcrypt hash. A wrong password returns <b>401</b>.',
      'The server signs a token (JWT) with your id, your role and an expiry time. The page keeps the token in <code>localStorage</code>.',
      'Every later call carries <code>Authorization: Bearer &lt;token&gt;</code>. The server trusts the token, not the browser.',
    ],
  },
  {
    label: 'Add the customer',
    view: 'customers',
    points: [
      'The form sends <code>POST /api/customers</code> with the name and a 10 digit mobile number.',
      'Middleware <code>auth</code> checks the token first. No token gives <b>401</b>.',
      'Middleware <code>authorize(\'manager\')</code> checks the role. A mechanic or a customer gets <b>403</b>.',
      'The validator checks the fields. A bad field gives <b>400</b> with the field name.',
      'The server writes one row in the <code>customers</code> table and answers <b>201</b>.',
    ],
  },
  {
    label: 'Add the vehicle',
    view: 'vehicles',
    points: [
      'The form sends <code>POST /api/vehicles</code> with the owner, the registration, make, model, year and fuel type.',
      'The registration number must be new. A used number gives <b>409</b>.',
      'The row goes in the <code>vehicles</code> table with <code>customer_id</code>. One customer can have many vehicles.',
      'A customer sees only their own vehicles, because the server filters the list by the id in the token.',
    ],
  },
  {
    label: 'Open a job card',
    view: 'jobcards',
    points: [
      'The manager picks a vehicle, writes the complaint and the odometer. The page sends <code>POST /api/job-cards</code>.',
      'The server makes a card number (JC-0001), sets the status to <b>open</b> and saves who opened it.',
      'The list call <code>GET /api/job-cards</code> is filtered by role: manager sees all, mechanic only assigned cards, customer only own cards.',
      'The filters (registration, status, mechanic, sort) go in the query string, for example <code>?status=open&amp;sortBy=amount</code>.',
    ],
  },
  {
    label: 'Assign the mechanic',
    view: 'jobcard',
    points: [
      'Open a card, then choose a mechanic. The page sends <code>PATCH /api/job-cards/:id/assign</code>. Manager only.',
      'The row gets <code>mechanic_id</code> and the status becomes <b>assigned</b>.',
      'The card now appears in that mechanic\'s list. The other mechanics do not see it.',
      'The mechanic can start the work. The mechanic cannot assign, close or delete a card.',
    ],
  },
  {
    label: 'Do the work: tasks and parts',
    view: 'jobcard',
    points: [
      '<b>Start work</b> sends <code>PATCH /api/job-cards/:id/status</code> with <code>in_progress</code>.',
      '<b>Add task</b> sends <code>POST /api/job-cards/:id/tasks</code>. <b>Done</b> sends <code>PUT /api/job-cards/:id/tasks/:taskId</code>.',
      '<b>Add part</b> sends <code>POST /api/job-cards/:id/parts</code>. The server reads the price from the <code>parts</code> table and lowers <code>stock_qty</code>.',
      'The bill amount is the sum of the labour charges plus the sum of the part line totals. It changes after each add or remove.',
      'A customer has no right to add tasks or parts, so the server answers <b>403</b>.',
    ],
  },
  {
    label: 'Close the card and make the invoice',
    view: 'jobcard',
    points: [
      'The card must be <b>completed</b> first. Then the manager presses <b>Close job card &amp; make invoice</b>: <code>PATCH /api/job-cards/:id/close</code>.',
      'The server adds up the labour and the parts, makes the invoice number (IN-0001) and writes a <code>.txt</code> file in <code>storage/invoices</code>.',
      'The card goes to <b>invoice_generated</b>. It is now frozen: no new task and no new part.',
      'The invoice keeps its own copy of the totals. A later change to a part price does not change a finished invoice.',
    ],
  },
  {
    label: 'Invoice: download and mark paid',
    view: 'invoices',
    points: [
      '<code>GET /api/invoices</code> lists the invoices: manager sees all, customer only their own.',
      '<b>Download</b> calls <code>GET /api/invoices/:id/download</code>. The server sends the text file it wrote at close time.',
      '<b>Mark paid</b> sends <code>PUT /api/invoices/:id</code> with <code>paymentStatus: paid</code>. A paid invoice cannot be deleted.',
      'Every call on this page is in the request log on <b>Access &amp; roles</b>, with the reply code.',
    ],
  },
];

function logRequest(method, path, status, note) {
  state.log.unshift({ at: new Date(), method, path, status, role: user ? user.role : 'guest', note: note || '' });
  state.log = state.log.slice(0, 30);
  const box = document.querySelector('[data-log-box]');
  if (box) box.innerHTML = logTable();
  const last = document.querySelector('[data-last-action]');
  if (last) last.innerHTML = lastActionHtml();
}

function lastActionHtml() {
  const l = state.log[0];
  if (!l) return '<b>Nothing sent yet.</b> The calls appear here as you go.';
  return `<b>Last call:</b> <code>${esc(l.method)} ${esc(l.path)}</code> → <span class="status ${statusClass(l.status)}">${esc(statusText(l.status))}</span>${l.note ? ` <span class="muted">${esc(l.note)}</span>` : ''}`;
}

const statusText = (s) => (s === 401 ? '401 not signed in' : s === 403 ? '403 role not allowed' : s >= 400 ? `${s} error` : s === 0 ? 'failed' : `${s} ok`);
const statusClass = (s) => (s === 401 ? 'warn' : s === 403 ? 'warn' : s >= 400 ? 'err' : 'good');

function logTable() {
  if (!state.log.length) return '<p class="muted">No calls yet.</p>';
  return `<table class="log"><thead><tr><th>Time</th><th>Role</th><th>Request</th><th>Result</th><th>Note</th></tr></thead><tbody>
    ${state.log.map((l) => `<tr>
      <td>${l.at.toLocaleTimeString()}</td>
      <td>${esc(l.role)}</td>
      <td><code>${esc(l.method)} ${esc(l.path)}</code></td>
      <td><span class="status ${statusClass(l.status)}">${esc(statusText(l.status))}</span></td>
      <td class="muted">${esc(l.note)}</td>
    </tr>`).join('')}
  </tbody></table>`;
}

function tokenPayload() {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(decodeURIComponent(escape(atob(part))));
  } catch (err) {
    return null;
  }
}
const $ = (sel) => document.querySelector(sel);
const content = $('#content');

/* ---------- API ---------- */
async function api(path, { method = 'GET', body, file, note } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (file) {
    // Multipart upload: the browser sets Content-Type with the boundary itself
    payload = new FormData();
    payload.append('file', file);
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(API + path, { method, headers, body: payload });
  logRequest(method, path.split('?')[0], res.status, note);
  if (res.status === 401 && path !== '/auth/login') {
    signOut('Your session ended. Please sign in again.');
    throw new Error('Please sign in again');
  }
  if (res.status === 204) return null;
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = json.error || {};
    const details = (err.details || []).join(', ');
    throw new Error(details ? `${err.message}: ${details}` : err.message || 'Request failed');
  }
  return json.data;
}

const loadStaff = () => api('/auth/staff');
const loadParts = () => api('/parts');
const loadCustomers = () => api('/customers');
const loadVehicles = () => api('/vehicles');

/* ---------- shell ---------- */
let toastTimer;
function toast(message, kind = 'ok') {
  const t = $('#toast');
  t.textContent = message;
  t.className = `toast show ${kind === 'err' ? 'err' : ''}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = 'toast'; }, 3600);
}

async function run(fn) {
  try { await fn(); } catch (err) { toast(err.message, 'err'); }
}

function signOut(message) {
  localStorage.removeItem('lg7.token');
  localStorage.removeItem('lg7.user');
  token = null;
  user = null;
  state.log = [];
  state.probe = null;
  state.step = 0;
  $('#guide').innerHTML = '';
  $('#app').classList.add('hidden');
  $('#auth').classList.remove('hidden');
  $('#loginForm').reset();
  if (message) toast(message, 'err');
}

const NAV = {
  manager: [['jobcards', 'Job cards'], ['customers', 'Customers'], ['vehicles', 'Vehicles'], ['parts', 'Parts'], ['invoices', 'Invoices'], ['staff', 'Staff'], ['access', 'Access & roles']],
  mechanic: [['jobcards', 'My job cards'], ['parts', 'Parts'], ['access', 'Access & roles']],
  customer: [['jobcards', 'My job cards'], ['vehicles', 'My vehicles'], ['invoices', 'My invoices'], ['access', 'Access & roles']],
};

function renderNav() {
  $('#nav').innerHTML = NAV[user.role]
    .map(([view, label]) => `<button type="button" class="navlink${state.view === view || (view === 'jobcards' && state.view === 'jobcard') ? ' active' : ''}" data-action="view" data-view="${view}">${label}</button>`)
    .join('');
}

function showApp() {
  $('#auth').classList.add('hidden');
  $('#app').classList.remove('hidden');
  $('#who').textContent = `${user.name} · ${user.role}`;
  renderNav();
  setView('jobcards');
}

function setView(view) {
  state.view = view;
  // Keep the step when it belongs to this page. Else jump to the page's first step.
  const cur = FLOW[state.step].view;
  const sameStep = view === 'jobcard' ? cur === 'jobcard' : cur === view;
  if (!sameStep) {
    const idx = FLOW.findIndex((f) => f.view === view && f.id !== 'signin');
    if (idx >= 0) state.step = idx;
  }
  localStorage.setItem('lg7.step', String(state.step));
  // Keep the page in the address bar, so a refresh stays on the same page
  const hash = view === 'jobcard' ? `#jobcard/${state.jobCardId}` : `#${view}`;
  if (location.hash !== hash) history.replaceState(null, '', hash);
  renderNav();
  render();
}

/* ---------- demo guide bar ---------- */
function goToStep(i) {
  state.step = Math.max(0, Math.min(FLOW.length - 1, i));
  localStorage.setItem('lg7.step', String(state.step));
  const s = FLOW[state.step];
  // A job card step needs an open card. Without one, show the list.
  state.view = s.view === 'jobcard' && !state.jobCardId ? 'jobcards' : s.view;
  renderNav();
  render();
}

function renderGuide() {
  const box = $('#guide');
  if (!box) return;
  if (!user) { box.innerHTML = ''; return; }
  const step = FLOW[state.step];
  const at = state.step;
  const dots = FLOW.map((f, i) => `<button type="button" class="dot${i === at ? ' active' : i < at ? ' done' : ''}" data-action="goto-step" data-step="${i}" title="${esc(f.label)}">${i + 1}</button>`).join('');
  box.innerHTML = `<div class="guide">
    <div class="guide-card">
      <div class="guide-row">
        <span class="muted small">Demo step ${at + 1} of ${FLOW.length}</span>
        <div class="dots">${dots}</div>
        <b class="guide-title">${esc(step.label)}</b>
        <span class="guide-spacer"></span>
        <button type="button" class="btn small" data-action="goto-step" data-step="${at - 1}" ${at === 0 ? 'disabled' : ''}>← Prev</button>
        <button type="button" class="btn small primary" data-action="goto-step" data-step="${at + 1}" ${at === FLOW.length - 1 ? 'disabled' : ''}>Next →</button>
        <button type="button" class="btn small ghost" data-action="toggle-tips">${state.tipsOpen ? 'Hide what happens' : 'Show what happens'}</button>
      </div>
      ${state.tipsOpen ? `<div class="guide-body">
        <ol class="steps">${step.points.map((p) => `<li>${p}</li>`).join('')}</ol>
        <div class="last-action" data-last-action>${lastActionHtml()}</div>
      </div>` : ''}
    </div>
  </div>`;
}

async function render() {
  const views = {
    jobcards: viewJobCards,
    jobcard: viewJobCardDetail,
    customers: viewCustomers,
    vehicles: viewVehicles,
    parts: viewParts,
    invoices: viewInvoices,
    staff: viewStaff,
    access: viewAccess,
  };
  renderGuide();
  await run(views[state.view] || viewJobCards);
}


/* ---------- job cards ---------- */
function jobCardQuery(filters) {
  const p = new URLSearchParams({ limit: '50', sortBy: filters.sortBy || 'date', order: filters.order || 'desc' });
  ['regNumber', 'status', 'mechanicId'].forEach((k) => { if (filters[k]) p.set(k, filters[k]); });
  return p.toString();
}

async function viewJobCards() {
  content.innerHTML = '<p class="muted">Loading…</p>';
  const isManager = user.role === 'manager';
  const [cards, staff, vehicles] = await Promise.all([
    api(`/job-cards?${jobCardQuery(state.jcFilters)}`),
    isManager ? loadStaff() : Promise.resolve([]),
    isManager ? loadVehicles() : Promise.resolve([]),
  ]);
  const mechanics = staff.filter((s) => s.role === 'mechanic');
  const f = state.jcFilters;

  const rows = cards.length
    ? cards.map((jc) => `<tr>
        <td>${esc(jc.jobCardNumber || `#${jc.id}`)}</td>
        <td><b>${esc(jc.vehicle.regNumber)}</b><div class="muted">${esc(jc.vehicle.make)} ${esc(jc.vehicle.model)}</div></td>
        <td>${esc(jc.customer.name)}</td>
        <td>${jc.mechanic ? esc(jc.mechanic.name) : '<span class="muted">Unassigned</span>'}</td>
        <td>${badge(jc.status)}</td>
        <td>${dateText(jc.openedAt)}</td>
        <td class="num">${money(jc.billAmount)}</td>
        <td><button type="button" class="btn small" data-action="open-jc" data-id="${jc.id}">Open</button></td>
      </tr>`).join('')
    : `<tr><td colspan="8" class="empty">No job cards yet.</td></tr>`;

  content.innerHTML = `
    <div class="page-head">
      <div><h1>Job cards</h1><p class="muted">${cards.length} card(s) shown</p></div>
    </div>

    <form class="card form-row" data-form="jc-filter">
      <label>Registration <input name="regNumber" placeholder="TS09EA1234" value="${esc(f.regNumber || '')}"></label>
      <label>Status
        <select name="status">${options([['', 'Any'], ['open', 'Open'], ['assigned', 'Assigned'], ['in_progress', 'In progress'], ['completed', 'Completed'], ['invoice_generated', 'Invoice generated'], ['cancelled', 'Cancelled']], f.status || '')}</select>
      </label>
      ${isManager ? `<label>Mechanic
        <select name="mechanicId">${options([['', 'Any']].concat(mechanics.map((m) => [m.id, m.name])), f.mechanicId || '')}</select>
      </label>` : ''}
      <label>Sort by
        <select name="sortBy">${options([['date', 'Date opened'], ['amount', 'Bill amount']], f.sortBy || 'date')}</select>
      </label>
      <label>Order
        <select name="order">${options([['desc', 'Descending'], ['asc', 'Ascending']], f.order || 'desc')}</select>
      </label>
      <button class="btn primary" type="submit">Apply</button>
    </form>

    ${isManager ? `<details class="card">
      <summary>+ New job card</summary>
      <form data-form="create-jc" class="grid-2">
        <label>Vehicle
          <select name="vehicleId" required>
            ${options([['', 'Choose a vehicle']].concat(vehicles.map((v) => [v.id, `${v.regNumber} - ${v.make} ${v.model} (${v.ownerName})`])), '')}
          </select>
        </label>
        <label>Mechanic (can be assigned later)
          <select name="mechanicId">${options([['', 'Unassigned']].concat(mechanics.map((m) => [m.id, m.name])), '')}</select>
        </label>
        <label style="grid-column: 1 / -1">Complaint
          <textarea name="complaint" required minlength="3" maxlength="500" placeholder="What the customer reported"></textarea>
        </label>
        <label>Odometer (km) <input name="odometerKm" type="number" min="0" required></label>
        <div class="actions"><button class="btn primary" type="submit">Create job card</button></div>
      </form>
    </details>` : ''}

    <div class="card table-wrap">
      <table>
        <thead><tr><th>#</th><th>Vehicle</th><th>Customer</th><th>Mechanic</th><th>Status</th><th>Opened</th><th class="num">Bill</th><th></th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

async function viewJobCardDetail() {
  content.innerHTML = '<p class="muted">Loading…</p>';
  const jc = await api(`/job-cards/${state.jobCardId}`);
  // /auth/staff is manager only, so a mechanic never asks for it
  const staff = user.role === 'manager' ? await loadStaff() : [];
  const parts = user.role !== 'customer' ? await loadParts() : [];
  const mechanics = staff.filter((s) => s.role === 'mechanic');
  const staffRole = user.role !== 'customer';
  // Invoice generated, closed and cancelled job cards are frozen
  const locked = ['closed', 'invoice_generated', 'cancelled'].includes(jc.status);
  const editable = staffRole && ['open', 'assigned', 'in_progress'].includes(jc.status);

  const statusButtons = [];
  if (user.role === 'manager') {
    if (jc.status === 'assigned') statusButtons.push(['in_progress', 'Start work', 'primary'], ['cancelled', 'Cancel', 'danger']);
    if (jc.status === 'in_progress') statusButtons.push(['completed', 'Mark completed', 'primary'], ['cancelled', 'Cancel', 'danger']);
    if (jc.status === 'completed') statusButtons.push(['in_progress', 'Reopen', '']);
  } else if (user.role === 'mechanic') {
    if (jc.status === 'assigned') statusButtons.push(['in_progress', 'Start work', 'primary']);
    if (jc.status === 'in_progress') statusButtons.push(['completed', 'Mark completed', 'primary']);
  }

  const tasks = jc.tasks.length
    ? `<table><thead><tr><th>Work</th><th class="num">Labour</th><th>Status</th><th></th></tr></thead><tbody>
        ${jc.tasks.map((t) => `<tr>
          <td>${esc(t.description)}</td>
          <td class="num">${money(t.labourCharge)}</td>
          <td>${badge(t.status)}</td>
          <td>${staffRole && t.status === 'pending' && !locked
            ? `<button type="button" class="btn small" data-action="task-done" data-jc="${jc.id}" data-task="${t.id}">Done</button>` : ''}</td>
        </tr>`).join('')}
      </tbody></table>`
    : '<p class="muted">No tasks yet.</p>';

  const partLines = jc.parts.length
    ? `<table><thead><tr><th>Part</th><th class="num">Qty</th><th class="num">Unit price</th><th class="num">Line total</th><th></th></tr></thead><tbody>
        ${jc.parts.map((p) => `<tr>
          <td>${esc(p.partCode)} - ${esc(p.name)}</td>
          <td class="num">${p.quantity}</td>
          <td class="num">${money(p.unitPrice)}</td>
          <td class="num">${money(p.lineTotal)}</td>
          <td>${editable ? `<button type="button" class="btn small danger" data-action="remove-partline" data-jc="${jc.id}" data-part="${p.partId}">Remove</button>` : ''}</td>
        </tr>`).join('')}
      </tbody></table>`
    : '<p class="muted">No parts used yet.</p>';

  content.innerHTML = `
    <div class="page-head">
      <div>
        <button type="button" class="btn small" data-action="view" data-view="jobcards">← Back</button>
        <h1 style="margin-top:10px">Job card ${esc(jc.jobCardNumber || `#${jc.id}`)} ${badge(jc.status)}</h1>
      </div>
      <div class="actions">
        ${statusButtons.map(([s, label, cls]) => `<button type="button" class="btn ${cls}" data-action="jc-status" data-id="${jc.id}" data-status="${s}">${label}</button>`).join('')}
        ${user.role === 'manager' && jc.status === 'completed'
          ? `<button type="button" class="btn primary" data-action="jc-close" data-id="${jc.id}">Close job card &amp; make invoice</button>` : ''}
        ${user.role === 'manager' && !locked
          ? `<button type="button" class="btn danger" data-action="jc-delete" data-id="${jc.id}">Delete</button>` : ''}
      </div>
    </div>

    <div class="card">
      <div class="detail-grid">
        <div class="field">Vehicle <b>${esc(jc.vehicle.regNumber)}</b>${esc(jc.vehicle.make)} ${esc(jc.vehicle.model)}</div>
        <div class="field">Customer <b>${esc(jc.customer.name)}</b>${esc(jc.customer.phone)}</div>
        <div class="field">Mechanic <b>${jc.mechanic ? esc(jc.mechanic.name) : 'Unassigned'}</b></div>
        <div class="field">Odometer <b>${jc.odometerKm} km</b></div>
        <div class="field">Opened <b>${dateText(jc.openedAt)}</b></div>
        <div class="field">Closed <b>${dateText(jc.closedAt)}</b></div>
      </div>
      <div class="section"><div class="field">Complaint <b>${esc(jc.complaint)}</b></div></div>
      <div class="section actions">
        <div class="field" style="flex:1">Bill amount <div class="total">${money(jc.billAmount)}</div></div>
        ${jc.invoice ? `<div class="field">Invoice <b>${esc(jc.invoice.invoiceNumber)}</b>${badge(jc.invoice.paymentStatus)}
          <div><button type="button" class="btn small" data-action="download-invoice" data-id="${jc.invoice.id}" data-number="${esc(jc.invoice.invoiceNumber)}">Download file</button></div></div>` : ''}
      </div>
      ${user.role === 'manager' && ['open', 'assigned', 'in_progress'].includes(jc.status) ? `
        <form class="section form-row" data-form="assign-mechanic" data-id="${jc.id}">
          <label>Assign mechanic
            <select name="mechanicId">${options([['', 'Unassigned']].concat(mechanics.map((m) => [m.id, m.name])), jc.mechanic ? jc.mechanic.id : '')}</select>
          </label>
          <button class="btn" type="submit">Save</button>
        </form>` : ''}
    </div>

    <div class="card">
      <div class="section" style="margin-top:0"><h3>Labour tasks</h3></div>
      ${tasks}
      ${editable ? `
        <form class="form-row" style="margin-top:12px" data-form="add-task" data-id="${jc.id}">
          <label>Description <input name="description" required minlength="3" maxlength="200" placeholder="e.g. Replace front brake pads"></label>
          <label>Labour charge <input name="labourCharge" type="number" min="0" step="0.01" required></label>
          <button class="btn primary" type="submit">Add task</button>
        </form>` : ''}
    </div>

    <div class="card">
      <div class="section" style="margin-top:0"><h3>Parts used</h3></div>
      ${partLines}
      ${editable ? `
        <form class="form-row" style="margin-top:12px" data-form="add-part" data-id="${jc.id}">
          <label>Part
            <select name="partId" required>${options([['', 'Choose a part']].concat(parts.map((p) => [p.id, `${p.partCode} - ${p.name} (${p.stockQty} in stock)`])), '')}</select>
          </label>
          <label>Quantity <input name="quantity" type="number" min="1" max="100" value="1" required></label>
          <button class="btn primary" type="submit">Add part</button>
        </form>` : ''}
    </div>`;
}

/* ---------- customers ---------- */
async function viewCustomers() {
  const customers = await loadCustomers();
  const rows = customers.length
    ? customers.map((c) => `<tr>
        <td>#${c.id}</td><td>${esc(c.name)}</td><td>${esc(c.phone)}</td>
        <td>${esc(c.email || '—')}</td><td>${esc(c.address || '—')}</td><td class="num">${c.vehicleCount}</td>
        <td><button type="button" class="btn small danger" data-action="delete-customer" data-id="${c.id}">Delete</button></td>
      </tr>`).join('')
    : '<tr><td colspan="7" class="empty">No customers yet.</td></tr>';

  content.innerHTML = `
    <div class="page-head"><h1>Customers</h1></div>
    <details class="card">
      <summary>+ New customer</summary>
      <form data-form="create-customer" class="grid-2">
        <label>Name <input name="name" required minlength="2" maxlength="60"></label>
        <label>Mobile number <input name="phone" required pattern="[6-9][0-9]{9}" placeholder="9876543210"></label>
        <label>Email (optional) <input name="email" type="email" maxlength="100"></label>
        <label>Address (optional) <input name="address" maxlength="200"></label>
        <div class="actions" style="grid-column: 1 / -1"><button class="btn primary" type="submit">Add customer</button></div>
      </form>
    </details>
    <div class="card table-wrap">
      <table>
        <thead><tr><th>#</th><th>Name</th><th>Phone</th><th>Email</th><th>Address</th><th class="num">Vehicles</th><th></th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

/* ---------- vehicles ---------- */
async function viewVehicles() {
  const isManager = user.role === 'manager';
  const [vehicles, customers] = await Promise.all([loadVehicles(), isManager ? loadCustomers() : Promise.resolve([])]);
  const rows = vehicles.length
    ? vehicles.map((v) => `<tr>
        <td>#${v.id}</td><td><b>${esc(v.regNumber)}</b></td>
        <td>${esc(v.make)} ${esc(v.model)}</td><td>${v.year}</td><td>${esc(v.fuelType)}</td>
        <td>${esc(v.ownerName || '')}</td>
        <td>${isManager ? `<button type="button" class="btn small danger" data-action="delete-vehicle" data-id="${v.id}">Delete</button>` : ''}</td>
      </tr>`).join('')
    : '<tr><td colspan="7" class="empty">No vehicles yet.</td></tr>';

  content.innerHTML = `
    <div class="page-head"><h1>Vehicles</h1></div>
    <details class="card">
      <summary>+ New vehicle</summary>
      <form data-form="create-vehicle" class="grid-3">
        ${isManager ? `<label>Owner
          <select name="customerId" required>${options([['', 'Choose a customer']].concat(customers.map((c) => [c.id, `${c.name} (${c.phone})`])), '')}</select>
        </label>` : ''}
        <label>Registration <input name="regNumber" required placeholder="TS09EA1234" maxlength="20"></label>
        <label>Make <input name="make" required maxlength="40" placeholder="Maruti"></label>
        <label>Model <input name="model" required maxlength="40" placeholder="Swift"></label>
        <label>Year <input name="year" type="number" required min="1980" max="${new Date().getFullYear() + 1}" value="${new Date().getFullYear()}"></label>
        <label>Fuel type
          <select name="fuelType" required>${options([['petrol', 'Petrol'], ['diesel', 'Diesel'], ['cng', 'CNG'], ['electric', 'Electric'], ['hybrid', 'Hybrid']], 'petrol')}</select>
        </label>
        <div class="actions"><button class="btn primary" type="submit">Add vehicle</button></div>
      </form>
    </details>
    <div class="card table-wrap">
      <table>
        <thead><tr><th>#</th><th>Registration</th><th>Vehicle</th><th>Year</th><th>Fuel</th><th>Owner</th><th></th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

/* ---------- parts ---------- */
async function viewParts() {
  const isManager = user.role === 'manager';
  const parts = await loadParts();
  const rows = parts.length
    ? parts.map((p) => `<tr>
        <td>${esc(p.partCode)}</td><td>${esc(p.name)}</td>
        <td class="num">${money(p.unitPrice)}</td><td class="num">${p.stockQty}</td>
        <td>${isManager ? `<button type="button" class="btn small danger" data-action="delete-part" data-id="${p.id}">Delete</button>` : ''}</td>
      </tr>`).join('')
    : '<tr><td colspan="5" class="empty">No parts yet.</td></tr>';

  const report = state.lastImport;
  content.innerHTML = `
    <div class="page-head"><h1>Parts</h1></div>
    ${isManager ? `
      <details class="card">
        <summary>+ New part</summary>
        <form data-form="create-part" class="grid-3">
          <label>Part code <input name="partCode" required maxlength="30" placeholder="BRK-001"></label>
          <label>Name <input name="name" required maxlength="100" placeholder="Brake pad set"></label>
          <label>Unit price <input name="unitPrice" type="number" min="0" step="0.01" required></label>
          <label>Stock quantity <input name="stockQty" type="number" min="0" value="0" required></label>
          <div class="actions"><button class="btn primary" type="submit">Add part</button></div>
        </form>
      </details>
      <div class="card">
        <h3>Import price list (CSV)</h3>
        <p class="muted">Columns: part_code, name, price, stock (unit_price and quantity also work). New codes are added; for an existing code the new price and stock replace the stored values.</p>
        <input type="file" accept=".csv,text/csv" data-csv-input>
        ${report ? `<div style="margin-top:12px">
          <p><b>${report.processed}</b> row(s) read, <b>${report.inserted}</b> new, <b>${report.updated}</b> updated (stock replaced), <b>${report.rejected}</b> rejected.</p>
          ${report.errors.length ? `<ul>${report.errors.map((e) => `<li>Line ${e.line}: ${esc(e.reason)}</li>`).join('')}</ul>` : ''}
        </div>` : ''}
      </div>` : ''}
    <div class="card table-wrap">
      <table>
        <thead><tr><th>Code</th><th>Name</th><th class="num">Unit price</th><th class="num">In stock</th><th></th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

/* ---------- invoices ---------- */
async function viewInvoices() {
  const invoices = await api('/invoices');
  const isManager = user.role === 'manager';
  const rows = invoices.length
    ? invoices.map((i) => `<tr>
        <td>${esc(i.invoiceNumber)}</td><td>${esc(i.regNumber)}</td><td>${esc(i.customerName)}</td>
        <td class="num">${money(i.labourTotal)}</td><td class="num">${money(i.partsTotal)}</td>
        <td class="num"><b>${money(i.total)}</b></td><td>${badge(i.paymentStatus)}</td>
        <td class="actions">
          <button type="button" class="btn small" data-action="download-invoice" data-id="${i.id}" data-number="${esc(i.invoiceNumber)}">Download</button>
          ${isManager ? `<button type="button" class="btn small" data-action="invoice-paid" data-id="${i.id}" data-status="${i.paymentStatus}">${i.paymentStatus === 'paid' ? 'Mark unpaid' : 'Mark paid'}</button>` : ''}
          ${isManager && i.paymentStatus !== 'paid' ? `<button type="button" class="btn small danger" data-action="invoice-delete" data-id="${i.id}">Delete</button>` : ''}
        </td>
      </tr>`).join('')
    : '<tr><td colspan="8" class="empty">No invoices yet.</td></tr>';

  content.innerHTML = `
    <div class="page-head"><div><h1>Invoices</h1><p class="muted">An invoice is created from a completed job card and writes a text file.</p></div></div>
    <div class="card table-wrap">
      <table>
        <thead><tr><th>Number</th><th>Vehicle</th><th>Customer</th><th class="num">Labour</th><th class="num">Parts</th><th class="num">Total</th><th>Payment</th><th></th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

/* ---------- staff ---------- */
async function viewStaff() {
  const staff = await loadStaff();
  const rows = staff.map((s) => `<tr><td>#${s.id}</td><td>${esc(s.name)}</td><td>${esc(s.email)}</td><td>${badge(s.role)}</td></tr>`).join('');
  content.innerHTML = `
    <div class="page-head"><h1>Staff</h1></div>
    <details class="card">
      <summary>+ New staff member</summary>
      <form data-form="create-staff" class="grid-2">
        <label>Name <input name="name" required minlength="2" maxlength="60"></label>
        <label>Email <input name="email" type="email" required></label>
        <label>Password <input name="password" type="password" required minlength="8" maxlength="72"></label>
        <label>Role <select name="role" required>${options([['mechanic', 'Mechanic'], ['manager', 'Manager']], 'mechanic')}</select></label>
        <div class="actions" style="grid-column: 1 / -1"><button class="btn primary" type="submit">Add staff</button></div>
      </form>
    </details>
    <div class="card table-wrap">
      <table><thead><tr><th>#</th><th>Name</th><th>Email</th><th>Role</th></tr></thead><tbody>${rows}</tbody></table>
    </div>`;
}

/* ---------- access and roles ---------- */
async function probe(method, path, withToken) {
  const headers = {};
  if (withToken && token) headers.Authorization = `Bearer ${token}`;
  let status = 0;
  let message = '';
  try {
    const res = await fetch(API + path, { method, headers });
    status = res.status;
    const text = await res.text();
    try {
      const json = JSON.parse(text);
      const err = json.error || {};
      message = err.details && err.details.length ? `${err.message}: ${err.details.join(', ')}`
        : err.message || (json.data ? 'The server returned data.' : '');
    } catch (err) {
      message = '';
    }
  } catch (err) {
    message = 'The server did not answer. Is it running?';
  }
  logRequest(method, path, status, 'test button on Access page');
  const meaning = status === 401 ? '401 means the server does not know who you are: the token is missing, wrong or expired.'
    : status === 403 ? '403 means the server knows you, but your role is not allowed to use this route.'
      : status >= 400 ? 'The request failed for another reason. Read the message.'
        : status ? 'Allowed. Your role has this right.' : 'No answer from the server.';
  return { status, message, meaning, path, method, auth: withToken };
}

function probeResult() {
  const p = state.probe;
  if (!p) return '<p class="muted">No test yet. Press a button above.</p>';
  return `<div class="probe ${statusClass(p.status)}">
    <b>${esc(p.method)} ${esc(p.path)} (${p.auth ? 'with your token' : 'with no token'}) → <span class="status ${statusClass(p.status)}">${p.status || 'no answer'}</span></b>
    <p>${esc(p.message || 'No message in the reply.')}</p>
    <p class="muted">${esc(p.meaning)}</p>
  </div>`;
}

async function viewAccess() {
  content.innerHTML = '<p class="muted">Loading…</p>';
  const me = await api('/auth/me');
  const payload = tokenPayload();
  const role = user.role;
  const mark = (v, mine) => (v ? `<span class="status good">yes</span>` : `<span class="status ${mine ? 'warn' : 'off'}">no</span>`);

  const rightRows = RIGHTS.map(([label, ep, m, k, c]) => `<tr>
    <td>${esc(label)}<div class="muted small"><code>${esc(ep)}</code></div></td>
    <td class="${role === 'manager' ? 'mine' : ''}">${mark(m, role === 'manager')}</td>
    <td class="${role === 'mechanic' ? 'mine' : ''}">${mark(k, role === 'mechanic')}</td>
    <td class="${role === 'customer' ? 'mine' : ''}">${mark(c, role === 'customer')}</td>
  </tr>`).join('');

  const payloadText = payload
    ? JSON.stringify({ id: payload.id, role: payload.role, iat: new Date(payload.iat * 1000).toLocaleString(), exp: new Date(payload.exp * 1000).toLocaleString() }, null, 2)
    : 'The token could not be read.';

  content.innerHTML = `
    <div class="page-head">
      <div><h1>Access &amp; roles</h1><p class="muted">How this app signs you in, and what your role may do. Use this page to show the flow.</p></div>
    </div>

    <div class="card">
      <h3>1. Who you are now</h3>
      <div class="detail-grid">
        <div class="field">Name <b>${esc(me.name)}</b></div>
        <div class="field">Email <b>${esc(me.email)}</b></div>
        <div class="field">Role <b>${esc(ROLE_LABEL[role] || role)}</b></div>
        <div class="field">Customer record <b>${me.customerId ? `#${me.customerId}` : 'not linked'}</b></div>
      </div>
      <p class="muted small">The server takes your id from the token. It does not trust the browser for the role.</p>
    </div>

    <div class="card">
      <h3>2. Authentication: password to token</h3>
      <ol class="steps">
        <li>The page sends your email and password to <code>POST /api/auth/login</code>.</li>
        <li>The server compares the password with the stored bcrypt hash. A wrong password returns <b>401</b> with the same message for every email, so nobody learns which emails exist.</li>
        <li>The server signs a JSON Web Token with <code>JWT_SECRET</code>. The token holds your id, your role and an expiry time.</li>
        <li>This browser keeps the token in <code>localStorage</code> under <code>lg7.token</code>, then sends it on every call as <code>Authorization: Bearer &lt;token&gt;</code>.</li>
        <li>The server checks the signature and the expiry. A missing, changed or expired token returns <b>401</b>, and the app sends you back to sign-in.</li>
      </ol>
      <h4>Token in this browser</h4>
      <pre class="code">${esc(token ? `${token.slice(0, 48)}…` : 'no token')}</pre>
      <h4>What the token says (readable, but signed)</h4>
      <pre class="code">${esc(payloadText)}</pre>
      <p class="muted small">Anyone can read these fields. Nobody can change them: the server checks the signature with the secret key.</p>
    </div>

    <div class="card">
      <h3>3. Authorization: what each role may do</h3>
      <p class="muted">These rules live in <code>src/routes/*.routes.js</code> as <code>authorize(...roles)</code>. The column of your role has a green header.</p>
      <div class="table-wrap">
        <table class="rights">
          <thead><tr><th>Action</th><th class="${role === 'manager' ? 'mine' : ''}">Manager (admin)</th><th class="${role === 'mechanic' ? 'mine' : ''}">Mechanic (staff)</th><th class="${role === 'customer' ? 'mine' : ''}">Customer</th></tr></thead>
          <tbody>${rightRows}</tbody>
        </table>
      </div>
      <div class="hint">The customer and mechanic lists are also filtered in the data layer: a mechanic sees only job cards assigned to them, a customer only their own vehicles and invoices.</div>
    </div>

    <div class="card">
      <h3>4. Test it live</h3>
      <p class="muted">Each button sends a real request. The reply shows if your role passed the check.</p>
      <div class="actions">
        <button type="button" class="btn" data-action="probe" data-path="/auth/me" data-method="GET">Own profile, with token</button>
        <button type="button" class="btn" data-action="probe" data-path="/auth/staff" data-method="GET">Manager only (GET /api/auth/staff)</button>
        <button type="button" class="btn" data-action="probe" data-path="/parts" data-method="GET">Manager or mechanic (GET /api/parts)</button>
        <button type="button" class="btn danger" data-action="probe" data-path="/auth/me" data-method="GET" data-noauth="1">No token (GET /api/auth/me)</button>
      </div>
      <div style="margin-top:12px" data-probe-box>${probeResult()}</div>
    </div>

    <div class="card">
      <h3>5. Request log</h3>
      <p class="muted">Every call this page made, with the reply code.</p>
      <div class="table-wrap" data-log-box>${logTable()}</div>
    </div>`;
}

/* ---------- forms ---------- */
const value = (form, name) => {
  const v = form.elements[name]?.value?.trim();
  return v ? v : '';
};

async function handleForm(kind, form) {
  switch (kind) {
    case 'jc-filter': {
      state.jcFilters = {
        regNumber: value(form, 'regNumber'),
        status: value(form, 'status'),
        mechanicId: value(form, 'mechanicId'),
        sortBy: value(form, 'sortBy') || 'date',
        order: value(form, 'order') || 'desc',
      };
      await render();
      return;
    }
    case 'create-jc': {
      const body = { vehicleId: Number(value(form, 'vehicleId')), complaint: value(form, 'complaint'), odometerKm: Number(value(form, 'odometerKm')) };
      if (value(form, 'mechanicId')) body.mechanicId = Number(value(form, 'mechanicId'));
      const jc = await api('/job-cards', { method: 'POST', body, note: 'Token checked, role checked, vehicle found, card number made, status open.' });
      toast(`Job card ${jc.jobCardNumber} created`);
      state.jobCardId = jc.id;
      setView('jobcard');
      return;
    }
    case 'assign-mechanic': {
      const id = form.dataset.id;
      const raw = value(form, 'mechanicId');
      if (!raw) throw new Error('Choose a mechanic to assign');
      await api(`/job-cards/${id}/assign`, { method: 'PATCH', body: { mechanicId: Number(raw) }, note: 'Mechanic saved on the card, status is now assigned.' });
      toast('Mechanic assigned');
      await render();
      return;
    }
    case 'add-task': {
      await api(`/job-cards/${form.dataset.id}/tasks`, {
        method: 'POST',
        body: { description: value(form, 'description'), labourCharge: Number(value(form, 'labourCharge')) },
        note: 'Task row added. The bill amount went up by the labour charge.',
      });
      toast('Task added');
      await render();
      return;
    }
    case 'add-part': {
      await api(`/job-cards/${form.dataset.id}/parts`, {
        method: 'POST',
        body: { partId: Number(value(form, 'partId')), quantity: Number(value(form, 'quantity')) },
        note: 'Price read from the parts table, line added, stock lowered.',
      });
      toast('Part added to the job card');
      await render();
      return;
    }
    case 'create-customer': {
      const body = { name: value(form, 'name'), phone: value(form, 'phone') };
      if (value(form, 'email')) body.email = value(form, 'email');
      if (value(form, 'address')) body.address = value(form, 'address');
      await api('/customers', { method: 'POST', body, note: 'Manager role passed the check, fields were valid, one customer row saved.' });
      toast('Customer added');
      await render();
      return;
    }
    case 'create-vehicle': {
      const body = {
        regNumber: value(form, 'regNumber'), make: value(form, 'make'), model: value(form, 'model'),
        year: Number(value(form, 'year')), fuelType: value(form, 'fuelType'),
      };
      if (value(form, 'customerId')) body.customerId = Number(value(form, 'customerId'));
      await api('/vehicles', { method: 'POST', body, note: 'Registration was free, vehicle row saved under the customer.' });
      toast('Vehicle added');
      await render();
      return;
    }
    case 'create-part': {
      await api('/parts', {
        method: 'POST',
        body: { partCode: value(form, 'partCode'), name: value(form, 'name'), unitPrice: Number(value(form, 'unitPrice')), stockQty: Number(value(form, 'stockQty')) },
        note: 'Part row saved. This price is used when a part goes on a job card.',
      });
      toast('Part added');
      await render();
      return;
    }
    case 'create-staff': {
      await api('/auth/staff', {
        method: 'POST',
        body: { name: value(form, 'name'), email: value(form, 'email'), password: value(form, 'password'), role: value(form, 'role') },
        note: 'Password hashed with bcrypt, staff user row saved with the role.',
      });
      toast('Staff member added');
      await render();
      return;
    }
  }
}

/* ---------- invoice file ---------- */
async function downloadInvoice(id, number) {
  const res = await fetch(`${API}/invoices/${id}/download`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error('Could not download the invoice file');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${number || 'invoice'}.txt`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoking the URL at once can cancel the download in some browsers
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/* ---------- events ---------- */
document.addEventListener('submit', (event) => {
  const form = event.target.closest('form[data-form]');
  if (!form) return;
  event.preventDefault();
  const submit = form.querySelector('[type="submit"]');
  if (submit) submit.disabled = true;
  run(async () => {
    try { await handleForm(form.dataset.form, form); } finally { if (submit) submit.disabled = false; }
  });
});

document.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (!el) return;
  const a = el.dataset.action;

  if (a === 'goto-step') return goToStep(Number(el.dataset.step));
  if (a === 'toggle-tips') {
    state.tipsOpen = !state.tipsOpen;
    localStorage.setItem('lg7.tips', state.tipsOpen ? 'on' : 'off');
    return renderGuide();
  }
  if (a === 'view') return setView(el.dataset.view);
  if (a === 'logout') return signOut();
  if (a === 'open-jc') {
    state.jobCardId = Number(el.dataset.id);
    return setView('jobcard');
  }
  if (a === 'jc-status') {
    const status = el.dataset.status;
    if (status === 'cancelled' && !confirm('Cancel this job card? Parts used go back to stock.')) return;
    return run(async () => {
      await api(`/job-cards/${el.dataset.id}/status`, { method: 'PATCH', body: { status }, note: `Status changed to ${status.replace('_', ' ')}.` });
      toast(`Status is now ${status.replace('_', ' ')}`);
      await render();
    });
  }
  if (a === 'jc-delete') {
    if (!confirm('Delete this job card?')) return;
    return run(async () => {
      await api(`/job-cards/${el.dataset.id}`, { method: 'DELETE', note: 'Card removed. Only a manager can delete one.' });
      toast('Job card deleted');
      setView('jobcards');
    });
  }
  if (a === 'jc-close') {
    return run(async () => {
      const jc = await api(`/job-cards/${el.dataset.id}/close`, { method: 'PATCH', note: 'Labour and parts added up, invoice number made, text file written, card frozen.' });
      toast(`Job card closed. Invoice ${jc.invoice.invoiceNumber} saved as a text file.`);
      await render();
    });
  }
  if (a === 'task-done') {
    return run(async () => {
      await api(`/job-cards/${el.dataset.jc}/tasks/${el.dataset.task}`, { method: 'PUT', body: { status: 'done' }, note: 'Task marked done.' });
      toast('Task marked done');
      await render();
    });
  }
  if (a === 'remove-partline') {
    return run(async () => {
      await api(`/job-cards/${el.dataset.jc}/parts/${el.dataset.part}`, { method: 'DELETE', note: 'Line removed and the stock went back up.' });
      toast('Part removed and returned to stock');
      await render();
    });
  }
  if (a === 'probe') {
    return run(async () => {
      state.probe = null;
      const box = document.querySelector('[data-probe-box]');
      if (box) box.innerHTML = '<p class="muted">Sending…</p>';
      const withToken = el.dataset.noauth !== '1';
      state.probe = await probe(el.dataset.method || 'GET', el.dataset.path, withToken);
      if (box) box.innerHTML = probeResult();
    });
  }
  if (a === 'download-invoice') return run(() => downloadInvoice(el.dataset.id, el.dataset.number));
  if (a === 'invoice-paid') {
    return run(async () => {
      const next = el.dataset.status === 'paid' ? 'unpaid' : 'paid';
      await api(`/invoices/${el.dataset.id}`, { method: 'PUT', body: { paymentStatus: next }, note: `Payment status saved as ${next}.` });
      toast(`Invoice marked ${next}`);
      await render();
    });
  }
  if (a === 'invoice-delete') {
    if (!confirm('Delete this invoice? The job card returns to completed.')) return;
    return run(async () => {
      await api(`/invoices/${el.dataset.id}`, { method: 'DELETE', note: 'Invoice removed. The card went back to completed.' });
      toast('Invoice deleted');
      await render();
    });
  }
  if (a === 'delete-customer') {
    if (!confirm('Delete this customer?')) return;
    return run(async () => {
      await api(`/customers/${el.dataset.id}`, { method: 'DELETE', note: 'Customer deleted. A customer with vehicles or cards cannot be deleted.' });
      toast('Customer deleted');
      await render();
    });
  }
  if (a === 'delete-vehicle') {
    if (!confirm('Delete this vehicle?')) return;
    return run(async () => {
      await api(`/vehicles/${el.dataset.id}`, { method: 'DELETE', note: 'Vehicle deleted.' });
      toast('Vehicle deleted');
      await render();
    });
  }
  if (a === 'delete-part') {
    if (!confirm('Delete this part?')) return;
    return run(async () => {
      await api(`/parts/${el.dataset.id}`, { method: 'DELETE', note: 'Part deleted.' });
      toast('Part deleted');
      await render();
    });
  }
});

document.addEventListener('change', (event) => {
  const input = event.target.closest('[data-csv-input]');
  if (!input || !input.files.length) return;
  const file = input.files[0];
  run(async () => {
    state.lastImport = await api('/parts/import', { method: 'POST', file, note: 'CSV read line by line: new codes added, old codes updated, bad lines rejected.' });
    toast('Price list imported');
    await render();
  });
});

/* ---------- auth screens ---------- */
document.querySelectorAll('[data-demo]').forEach((button) => {
  button.addEventListener('click', () => {
    const [email, password] = button.dataset.demo.split('|');
    document.querySelector('[data-auth-tab="login"]').click();
    $('#loginForm').email.value = email;
    $('#loginForm').password.value = password;
    $('#loginForm').email.focus();
  });
});

document.querySelectorAll('[data-auth-tab]').forEach((tab) => {
  tab.addEventListener('click', () => {
    const name = tab.dataset.authTab;
    document.querySelectorAll('[data-auth-tab]').forEach((t) => t.classList.toggle('active', t === tab));
    $('#loginForm').classList.toggle('hidden', name !== 'login');
    $('#registerForm').classList.toggle('hidden', name !== 'register');
  });
});

$('#loginForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.target;
  run(async () => {
    const data = await api('/auth/login', { method: 'POST', body: { email: form.email.value.trim(), password: form.password.value }, note: 'Password checked with the hash, token signed with your id and role.' });
    token = data.token;
    user = data.user;
    localStorage.setItem('lg7.token', token);
    localStorage.setItem('lg7.user', JSON.stringify(user));
    state.step = 0;
    showApp();
    toast(`Welcome, ${user.name}`);
  });
});

$('#registerForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.target;
  run(async () => {
    const body = { name: value(form, 'name'), email: value(form, 'email'), password: form.password.value, phone: value(form, 'phone') };
    if (value(form, 'address')) body.address = value(form, 'address');
    await api('/auth/register', { method: 'POST', body, note: 'Password hashed, customer user and customer row saved together.' });
    toast('Account created. Now sign in.');
    form.reset();
    document.querySelector('[data-auth-tab="login"]').click();
    $('#loginForm').email.value = body.email;
    $('#loginForm').password.value = body.password;
  });
});

/* ---------- boot ---------- */
if (token && user) {
  run(async () => {
    const me = await api('/auth/me');
    user = { ...user, ...me };
    localStorage.setItem('lg7.user', JSON.stringify(user));
    // Read the link before showApp writes the address bar
    const hash = location.hash.replace('#', '');
    showApp();
    // A link like #customers or #jobcard/3 opens that page
    if (hash.startsWith('jobcard/')) { state.jobCardId = Number(hash.split('/')[1]); setView('jobcard'); }
    else if (hash && NAV[user.role].some(([v]) => v === hash)) setView(hash);
  });
} else {
  $('#auth').classList.remove('hidden');
}
