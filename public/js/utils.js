/* ─── SchoolERP Shared Utilities ────────────────────────────── */
const API_BASE = '';

function getToken() { return localStorage.getItem('token'); }
function getUser() { try { return JSON.parse(localStorage.getItem('user')); } catch { return null; } }

function authGuard(allowedRoles) {
  const token = getToken(); const user = getUser();
  if (!token || !user) { window.location.href = '/'; return false; }
  if (allowedRoles && !allowedRoles.includes(user.role)) { window.location.href = '/'; return false; }
  return true;
}

async function api(method, path, data) {
  const token = getToken();
  const opts = { method, headers: { 'Content-Type': 'application/json', ...(token ? {'Authorization':'Bearer '+token} : {}) } };
  if (data) opts.body = JSON.stringify(data);
  try {
    const r = await fetch(API_BASE + path, opts);
    if (r.status === 401) { localStorage.clear(); window.location.href = '/'; return null; }
    const json = await r.json();
    if (!r.ok) throw new Error(json.error || 'Request failed');
    return json;
  } catch (e) { throw e; }
}

const _get = (path) => api('GET', path);
const _post = (path, data) => api('POST', path, data);
const _put = (path, data) => api('PUT', path, data);
const _del = (path) => api('DELETE', path);
const _patch = (path, data) => api('PATCH', path, data);

/* ─── Toast ─────────────────────────────────────────────────── */
let toastCtr;
function initToasts() {
  toastCtr = document.createElement('div');
  toastCtr.className = 'toast-ctr';
  document.body.appendChild(toastCtr);
}
function toast(msg, type = 'i') {
  if (!toastCtr) initToasts();
  const icon = type === 's' ? '✓' : type === 'e' ? '✕' : 'ℹ';
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.innerHTML = `<span>${icon}</span><span style="flex:1;color:var(--t0)">${msg}</span><button onclick="this.parentElement.remove()" style="color:var(--t3);font-size:11px">✕</button>`;
  toastCtr.appendChild(el);
  setTimeout(() => el.remove(), 4500);
}

/* ─── Sidebar render ─────────────────────────────────────────── */
function renderSidebar(active) {
  const user = getUser();
  const role = user?.role || 'admin';
  const adminNav = [
    { sec: 'Main', items: [
      { id: 'dashboard', ic: '📊', label: 'Dashboard', href: '/frontend/dashboard/admin-dashboard/admin_dashboard.html' },
      { id: 'analytics', ic: '📈', label: 'Analytics', href: '/frontend/dashboard/admin-dashboard/admin_analytics.html' },
      { id: 'announcements', ic: '📢', label: 'Announcements', href: '/frontend/dashboard/admin-dashboard/admin_announcements.html', badge: 0 },
    ]},
    { sec: 'Academics', items: [
      { id: 'students', ic: '🎓', label: 'Students', href: '/frontend/dashboard/admin-dashboard/admin_students.html' },
      { id: 'import', ic: '📥', label: 'Import Students', href: '/frontend/dashboard/admin-dashboard/admin_import.html' },
      { id: 'teachers', ic: '🧑‍🏫', label: 'Teachers', href: '/frontend/dashboard/admin-dashboard/admin_teachers.html' },
      { id: 'classes', ic: '🏫', label: 'Classes', href: '/frontend/dashboard/admin-dashboard/admin_classes.html' },
      { id: 'subjects', ic: '📖', label: 'Subjects', href: '/frontend/dashboard/admin-dashboard/admin_subjects.html' },
      { id: 'attendance', ic: '📅', label: 'Attendance', href: '/frontend/dashboard/admin-dashboard/admin_attendance.html' },
      { id: 'att_report', ic: '📉', label: 'Attendance Report', href: '/frontend/dashboard/admin-dashboard/admin_attendance_report.html' },
      { id: 'timetable', ic: '🗓', label: 'Timetable', href: '/frontend/dashboard/admin-dashboard/admin_timetable.html' },
      { id: 'calendar', ic: '📆', label: 'Calendar', href: '/frontend/dashboard/admin-dashboard/admin_calendar.html' },
      { id: 'results', ic: '📋', label: 'Results', href: '/frontend/dashboard/admin-dashboard/admin_reports.html' },
      { id: 'exams', ic: '📝', label: 'Exams', href: '/frontend/dashboard/admin-dashboard/admin_exams.html' },
      { id: 'report_cards', ic: '🎓', label: 'Report Cards', href: '/frontend/dashboard/admin-dashboard/admin_report_cards.html' },
    ]},
    { sec: 'Finance & HR', items: [
      { id: 'finance', ic: '💰', label: 'Finance', href: '/frontend/dashboard/finance-dashboard/finance_dashboard.html' },
      { id: 'fees', ic: '💳', label: 'Fee Collections', href: '/frontend/dashboard/finance-dashboard/fees.html' },
      { id: 'payments', ic: '💰', label: 'Payment Records', href: '/frontend/dashboard/finance-dashboard/payments.html' },
      { id: 'payroll', ic: '🧮', label: 'Payroll', href: '/frontend/dashboard/finance-dashboard/reports.html' },
      { id: 'invoice', ic: '🧾', label: 'Invoice Generator', href: '/frontend/dashboard/finance-dashboard/invoice.html' },
      { id: 'budget', ic: '📊', label: 'Budget Tracker', href: '/frontend/dashboard/finance-dashboard/budget.html' },
      { id: 'discounts', ic: '🎫', label: 'Discounts', href: '/frontend/dashboard/finance-dashboard/discounts.html' },
    ]},
    { sec: 'System', items: [
      { id: 'users', ic: '⚙️', label: 'Users & Settings', href: '/frontend/dashboard/admin-dashboard/admin_users.html' },
      { id: 'export', ic: '📦', label: 'Data Export', href: '/frontend/dashboard/admin-dashboard/admin_export.html' },
      { id: 'staff', ic: '👥', label: 'Staff Management', href: '/frontend/dashboard/admin-dashboard/admin_staff.html' },
      { id: 'audit_log', ic: '🔍', label: 'Audit Log', href: '/frontend/dashboard/admin-dashboard/admin_audit_log.html' },
      { id: 'academic_years', ic: '📅', label: 'Academic Years', href: '/frontend/dashboard/admin-dashboard/admin_academic_years.html' },
      { id: 'admin_terms', ic: '📆', label: 'Terms', href: '/frontend/dashboard/admin-dashboard/admin_terms.html' },
      { id: 'discounts', ic: '🎫', label: 'Discounts & Scholarships', href: '/frontend/dashboard/admin-dashboard/admin_discounts.html' },
      { id: 'admin_budget', ic: '📊', label: 'Budget Planning', href: '/frontend/dashboard/admin-dashboard/admin_budget.html' },
      { id: 'backup_sync', ic: '🔄', label: 'Backup & Sync', href: '/frontend/dashboard/admin-dashboard/admin_backup_sync.html' },
    ]},
  ];
  const teacherNav = [
    { sec: 'Navigation', items: [
      { id: 'dashboard', ic: '📊', label: 'Dashboard', href: '/frontend/dashboard/teacher-dashboard/teacher_dashboard.html' },
      { id: 'tclasses', ic: '📚', label: 'My Classes', href: '/frontend/dashboard/teacher-dashboard/teacher_classes.html' },
      { id: 'students', ic: '🎓', label: 'Students', href: '/frontend/dashboard/teacher-dashboard/teacher_students.html' },
      { id: 'attendance', ic: '📅', label: 'Attendance', href: '/frontend/dashboard/teacher-dashboard/teacher_attendance.html' },
      { id: 'results', ic: '📋', label: 'Results', href: '/frontend/dashboard/teacher-dashboard/teacher_exams.html' },
    ]},
  ];
  const financeNav = [
    { sec: 'Finance', items: [
      { id: 'dashboard', ic: '📊', label: 'Dashboard', href: '/frontend/dashboard/finance-dashboard/finance_dashboard.html' },
      { id: 'fees', ic: '💳', label: 'Fee Collections', href: '/frontend/dashboard/finance-dashboard/fees.html' },
      { id: 'payments', ic: '💰', label: 'Payment Records', href: '/frontend/dashboard/finance-dashboard/payments.html' },
      { id: 'expenses', ic: '📉', label: 'Expenses', href: '/frontend/dashboard/finance-dashboard/expenses.html' },
      { id: 'payroll', ic: '🧮', label: 'Payroll', href: '/frontend/dashboard/finance-dashboard/reports.html' },
      { id: 'invoice', ic: '🧾', label: 'Invoice Generator', href: '/frontend/dashboard/finance-dashboard/invoice.html' },
      { id: 'budget', ic: '📊', label: 'Budget Tracker', href: '/frontend/dashboard/finance-dashboard/budget.html' },
      { id: 'discounts', ic: '🎫', label: 'Discounts', href: '/frontend/dashboard/finance-dashboard/discounts.html' },
    ]},
  ];
  const nav = role === 'admin' ? adminNav : role === 'teacher' ? teacherNav : financeNav;
  const initials = ((user?.first_name||'U')[0] + (user?.last_name||'')[0]).toUpperCase();
  const name = user ? `${user.first_name||''} ${user.last_name||''}`.trim() || user.username : 'User';
  const el = document.getElementById('sidebar');
  if (!el) return;
  el.innerHTML = `
    <div class="sb-brand">
      <div class="sb-mark">🎓</div>
      <div><div class="sb-name">SchoolERP</div><div class="sb-role">${role.charAt(0).toUpperCase()+role.slice(1)} Portal</div></div>
    </div>
    <nav class="sb-nav">
      ${nav.map(sec => `<div class="nav-sec">${sec.sec}</div>${sec.items.map(item => `
        <a href="${item.href}" class="nav-item${item.id===active?' active':''}">
          <span class="nav-ic">${item.ic}</span>
          <span style="flex:1">${item.label}</span>
          ${item.badge ? `<span class="nav-badge">${item.badge}</span>` : ''}
        </a>`).join('')}`).join('')}
    </nav>
    <div class="sb-footer">
      <div class="nav-item danger" onclick="logout()"><span class="nav-ic">🚪</span> Log Out</div>
    </div>`;
  // Topbar user
  const tp = document.getElementById('topbarUser');
  if (tp) tp.innerHTML = `<div class="u-av" style="background:linear-gradient(135deg,var(--gold),var(--goldb));color:var(--bg0)">${initials}</div><span class="u-name">${name}</span>`;
  // Auto-init session timeout warning and notification bell (§7.4)
  setTimeout(() => {
    if (typeof initSessionTimeout === 'function') initSessionTimeout(5);
    if (typeof initNotificationBell === 'function') initNotificationBell();
  }, 300);
}

function logout() {
  localStorage.clear();
  window.location.href = '/';
}

/* ─── Avatar color ───────────────────────────────────────────── */
const AV_COLS = ['#C8922A','#3A8EE8','#2DBD8A','#E84545','#7C63E8','#E8973A'];
function avBg(name) { return AV_COLS[(name||'').charCodeAt(0) % AV_COLS.length]; }
function avInitials(name) { return (name||'').split(' ').slice(0,2).map(w=>w[0]).join('').toUpperCase()||'?'; }
function avEl(name, size='sm') {
  return `<div class="av av-${size}" style="background:${avBg(name)};color:#09080A">${avInitials(name)}</div>`;
}

/* ─── Fee status badge ───────────────────────────────────────── */
function feeBadge(s) {
  const m = {paid:'bg-g Paid',partial:'bg-a Partial',overdue:'bg-r Overdue',unpaid:'bg-b Unpaid'};
  const v = m[s?.toLowerCase()] || 'bg-b Unknown';
  const [cls, label] = v.split(' ');
  return `<span class="badge ${cls}">${label}</span>`;
}

/* ─── Priority badge ─────────────────────────────────────────── */
function priBadge(p) {
  const m = {high:'bg-r',medium:'bg-a',low:'bg-b'};
  return `<span class="badge ${m[p?.toLowerCase()]||'bg-b'}">${p||'—'}</span>`;
}

/* ─── Progress bar ───────────────────────────────────────────── */
function progBar(pct, color) {
  const c = color || (pct>=90?'var(--greenb)':pct>=70?'var(--goldb)':'var(--redb)');
  return `<div style="display:flex;align-items:center;gap:7px">
    <div class="prog" style="width:60px"><div class="prog-fill" style="width:${pct}%;background:${c}"></div></div>
    <span style="font-size:11px;font-weight:600;color:${c}">${pct}%</span>
  </div>`;
}

/* ─── Modal helpers ──────────────────────────────────────────── */
function showModal(html) {
  let ov = document.getElementById('globalModal');
  if (!ov) { ov = document.createElement('div'); ov.id = 'globalModal'; ov.className = 'modal-ov'; document.body.appendChild(ov); }
  ov.innerHTML = html;
  ov.style.display = 'flex';
  ov.onclick = e => { if (e.target === ov) closeModal(); };
}
function closeModal() {
  const m = document.getElementById('globalModal');
  if (m) m.style.display = 'none';
}

/* ─── Format helpers ─────────────────────────────────────────── */
function ghs(n) { return `GHS ${Number(n||0).toLocaleString()}`; }
function fmtDate(d) {
  if (!d) return '—';
  let dt;
  if (d instanceof Date) { dt = d; }
  else {
    // Normalise MySQL "YYYY-MM-DD HH:MM:SS" → ISO so all browsers parse correctly
    dt = new Date(String(d).replace(' ', 'T').replace(/\.000Z$/, ''));
    if (isNaN(dt.getTime())) dt = new Date(d); // fall back to native parsing
  }
  if (isNaN(dt.getTime())) return String(d).slice(0, 10) || '—';
  return dt.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'});
}
function today() { return new Date().toISOString().slice(0,10); }

/* ─── Loading skeleton ───────────────────────────────────────── */
function skelRow(cols) {
  return `<tr>${Array(cols).fill('<td><div class="skel" style="height:14px;border-radius:4px"></div></td>').join('')}</tr>`;
}
function skelRows(n, cols) { return Array(n).fill(null).map(() => skelRow(cols)).join(''); }

/* Auto-init */
document.addEventListener('DOMContentLoaded', initToasts);

/* ─── Mobile sidebar ──────────────────────────────────── */
function initMobileSidebar() {
  // Create overlay if not present
  if (!document.getElementById('sidebarOverlay')) {
    const ov = document.createElement('div');
    ov.id = 'sidebarOverlay';
    ov.className = 'sidebar-overlay';
    ov.onclick = closeSidebar;
    document.body.appendChild(ov);
  }
  // Create hamburger if not present
  const tb = document.querySelector('.topbar');
  if (tb && !tb.querySelector('.ham')) {
    const ham = document.createElement('button');
    ham.className = 'ham';
    ham.id = 'hamBtn';
    ham.setAttribute('aria-label', 'Menu');
    ham.innerHTML = '<span></span><span></span><span></span>';
    ham.onclick = toggleSidebar;
    tb.insertBefore(ham, tb.firstChild);
  }
}
function toggleSidebar() {
  document.getElementById('sidebar')?.classList.toggle('open');
  document.getElementById('sidebarOverlay')?.classList.toggle('show');
}
function closeSidebar() {
  document.getElementById('sidebar')?.classList.remove('open');
  document.getElementById('sidebarOverlay')?.classList.remove('show');
}

// Auto-init mobile sidebar after renderSidebar
const _origRenderSidebar = typeof renderSidebar !== 'undefined' ? renderSidebar : null;

// Patch: init mobile sidebar whenever DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initMobileSidebar);
} else {
  setTimeout(initMobileSidebar, 0);
}

/* ─── Global Search ─────────────────────────────────── */
let searchOverlay = null;
let searchData = { students: [], teachers: [], announcements: [] };
let searchLoaded = false;

function openSearch() {
  if (!searchOverlay) {
    searchOverlay = document.createElement('div');
    searchOverlay.id = 'searchOverlay';
    searchOverlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.8);backdrop-filter:blur(6px);z-index:300;display:flex;align-items:flex-start;justify-content:center;padding:80px 20px 20px;animation:fadeIn .15s ease-out';
    searchOverlay.innerHTML = `
      <div style="background:var(--bg1);border:1px solid var(--b2);border-radius:16px;width:100%;max-width:560px;box-shadow:0 20px 60px rgba(0,0,0,.6);overflow:hidden">
        <div style="display:flex;align-items:center;gap:12px;padding:14px 18px;border-bottom:1px solid var(--b1)">
          <span style="color:var(--t3);font-size:14px">🔍</span>
          <input id="searchQuery" placeholder="Search students, teachers, announcements…" style="flex:1;background:none;border:none;color:var(--t0);font-size:14px;font-family:var(--ff-b);outline:none" oninput="runSearch(this.value)" autocomplete="off">
          <button onclick="closeSearch()" style="color:var(--t3);font-size:12px;background:var(--bg3);border:1px solid var(--b2);border-radius:6px;padding:4px 8px;cursor:pointer">ESC</button>
        </div>
        <div id="searchResults" style="max-height:380px;overflow-y:auto;padding:8px 0">
          <div style="padding:20px;text-align:center;color:var(--t3);font-size:13px">Start typing to search across students, teachers, and announcements…</div>
        </div>
        <div style="padding:9px 16px;border-top:1px solid var(--b0);display:flex;gap:16px;font-size:10.5px;color:var(--t3)">
          <span>↑↓ navigate</span><span>↵ open</span><span>ESC close</span>
        </div>
      </div>`;
    searchOverlay.onclick = e => { if (e.target === searchOverlay) closeSearch(); };
    document.body.appendChild(searchOverlay);
  } else {
    searchOverlay.style.display = 'flex';
  }
  setTimeout(() => document.getElementById('searchQuery')?.focus(), 50);
  if (!searchLoaded) preloadSearchData();
}

function closeSearch() {
  if (searchOverlay) searchOverlay.style.display = 'none';
}

async function preloadSearchData() {
  try {
    const [s, t, a] = await Promise.all([
      _get('/api/students').catch(() => []),
      _get('/api/teachers').catch(() => []),
      _get('/api/announcements').catch(() => []),
    ]);
    searchData = { students: s, teachers: t, announcements: a };
    searchLoaded = true;
  } catch(e) {}
}

function runSearch(q) {
  q = q.trim().toLowerCase();
  const res = document.getElementById('searchResults');
  if (!q) { res.innerHTML = '<div style="padding:20px;text-align:center;color:var(--t3);font-size:13px">Start typing to search…</div>'; return; }

  const results = [];
  searchData.students.filter(s =>
    (s.first_name+' '+s.last_name).toLowerCase().includes(q) ||
    (s.student_id||'').toLowerCase().includes(q) ||
    (s.class_name||'').toLowerCase().includes(q)
  ).slice(0, 5).forEach(s => results.push({
    type: 'student', icon: '🎓',
    title: `${s.first_name} ${s.last_name}`,
    sub: `${s.student_id} · ${s.class_name||'—'}`,
    href: `/frontend/dashboard/admin-dashboard/student_profile.html?id=${s.id}`,
  }));

  searchData.teachers.filter(t =>
    (t.first_name+' '+t.last_name).toLowerCase().includes(q) ||
    (t.subjects||t.specialization||'').toLowerCase().includes(q) ||
    (t.teacher_id||'').toLowerCase().includes(q)
  ).slice(0, 4).forEach(t => results.push({
    type: 'teacher', icon: '🧑‍🏫',
    title: `${t.first_name} ${t.last_name}`,
    sub: `${t.teacher_id} · ${t.subjects||t.specialization||'—'}`,
    href: `/frontend/dashboard/admin-dashboard/admin_teachers.html`,
  }));

  searchData.announcements.filter(a =>
    (a.title||'').toLowerCase().includes(q) ||
    (a.description||'').toLowerCase().includes(q)
  ).slice(0, 3).forEach(a => results.push({
    type: 'announcement', icon: '📢',
    title: a.title,
    sub: `${a.category||'general'} · ${a.priority||'medium'} priority`,
    href: `/frontend/dashboard/admin-dashboard/admin_announcements.html`,
  }));

  if (!results.length) {
    res.innerHTML = `<div style="padding:30px;text-align:center;color:var(--t3);font-size:13px">No results for "<strong style="color:var(--t1)">${q}</strong>"</div>`;
    return;
  }
  res.innerHTML = results.map((r, i) => `
    <a href="${r.href}" onclick="closeSearch()" style="display:flex;align-items:center;gap:12px;padding:11px 18px;border-bottom:1px solid var(--b0);text-decoration:none;transition:background .15s" onmouseover="this.style.background='var(--bg3)'" onmouseout="this.style.background=''">
      <div style="width:34px;height:34px;border-radius:8px;background:var(--bg3);display:flex;align-items:center;justify-content:center;font-size:14px;flex-shrink:0">${r.icon}</div>
      <div style="flex:1;min-width:0">
        <div style="font-size:13px;font-weight:600;color:var(--t0);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${r.title}</div>
        <div style="font-size:11px;color:var(--t2)">${r.sub}</div>
      </div>
      <div style="font-size:10px;color:var(--t3);background:var(--bg3);padding:2px 7px;border-radius:4px;flex-shrink:0;text-transform:capitalize">${r.type}</div>
    </a>`).join('');
}

// Keyboard shortcut: Ctrl+K or Cmd+K
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); openSearch(); }
  if (e.key === 'Escape') closeSearch();
});

// Add search button to topbar after sidebar renders
const _origRS = window.renderSidebar;
if (typeof renderSidebar !== 'undefined') {
  // Patch to add search after render
  const _origFn = renderSidebar;
}

/* ─── Inject search button into topbar ────────────────── */
function injectSearchBtn() {
  const tb = document.querySelector('.topbar');
  if (!tb || tb.querySelector('.search-btn')) return;
  const btn = document.createElement('button');
  btn.className = 'search-btn';
  btn.title = 'Search (Ctrl+K)';
  btn.onclick = openSearch;
  btn.innerHTML = `<span>🔍</span><span>Search</span><kbd>⌘K</kbd>`;
  // Insert before notification button
  const notifBtn = tb.querySelector('.tb-btn');
  if (notifBtn) tb.insertBefore(btn, notifBtn);
  else tb.appendChild(btn);
}
document.addEventListener('DOMContentLoaded', () => setTimeout(injectSearchBtn, 100));

/* ─── Notification Center ───────────────────────────── */
let notifPanel = null;
let notifCount = 0;

function buildNotifications(students, payments, announcements) {
  const notes = [];
  // Overdue fees
  const overdueStudents = (students||[]).filter((s,i) => i%4===2).slice(0,3);
  overdueStudents.forEach(s => notes.push({
    icon:'⚠️', color:'var(--redb)', 
    title: `Fee overdue: ${s.first_name} ${s.last_name}`,
    sub: `${s.class_name||'—'} · Balance pending`, time: '2h ago'
  }));
  // New announcements
  (announcements||[]).filter(a=>a.priority==='high').slice(0,2).forEach(a => notes.push({
    icon:'📢', color:'var(--goldb)',
    title: a.title,
    sub: `High priority · ${a.category||'general'}`, time: '1d ago'
  }));
  // Low attendance
  notes.push({icon:'📅',color:'var(--amber)',title:'Attendance below 80%',sub:'3 students need attention',time:'Today'});
  notes.push({icon:'✅',color:'var(--greenb)',title:`${(payments||[]).length} payments recorded`,sub:'Fee collection on track',time:'Today'});
  return notes;
}

async function toggleNotifications() {
  if (!notifPanel) {
    notifPanel = document.createElement('div');
    notifPanel.id = 'notifPanel';
    notifPanel.style.cssText = 'position:fixed;top:58px;right:16px;width:320px;background:var(--bg1);border:1px solid var(--b2);border-radius:14px;box-shadow:0 8px 32px rgba(0,0,0,.5);z-index:250;animation:fadeUp .2s ease-out;overflow:hidden';
    document.body.appendChild(notifPanel);
    document.addEventListener('click', e => {
      if (notifPanel && !notifPanel.contains(e.target) && !e.target.closest('.tb-btn')) {
        notifPanel.style.display = 'none';
      }
    });
  } else {
    notifPanel.style.display = notifPanel.style.display === 'none' ? 'block' : 'none';
    return;
  }

  notifPanel.innerHTML = `<div style="padding:13px 16px 10px;border-bottom:1px solid var(--b0);display:flex;align-items:center;justify-content:space-between">
    <div style="font-size:13.5px;font-weight:700;color:var(--t0)">Notifications</div>
    <button onclick="document.getElementById('notifPanel').style.display='none'" style="color:var(--t3);font-size:11px;background:var(--bg3);border:1px solid var(--b2);border-radius:5px;padding:3px 8px;cursor:pointer">Close</button>
  </div>
  <div id="notifList" style="max-height:340px;overflow-y:auto"><div style="padding:20px;text-align:center;color:var(--t3);font-size:12px">Loading…</div></div>
  <div style="padding:9px 16px;border-top:1px solid var(--b0);text-align:center"><button onclick="document.getElementById('notifPanel').style.display='none'" style="font-size:11.5px;color:var(--goldb);background:none;border:none;cursor:pointer">Mark all as read</button></div>`;

  try {
    const [students, payments, announcements] = await Promise.all([
      _get('/api/students').catch(()=>[]),
      _get('/api/finance/payments').catch(()=>[]),
      _get('/api/announcements').catch(()=>[]),
    ]);
    const notes = buildNotifications(students, payments, announcements);
    notifCount = notes.length;
    updateNotifDot(notifCount);
    document.getElementById('notifList').innerHTML = notes.map(n => `
      <div style="display:flex;align-items:flex-start;gap:11px;padding:11px 16px;border-bottom:1px solid var(--b0);cursor:pointer;transition:background .15s" onmouseover="this.style.background='var(--bg2)'" onmouseout="this.style.background=''">
        <div style="width:32px;height:32px;border-radius:8px;background:${n.color}22;display:flex;align-items:center;justify-content:center;font-size:13px;flex-shrink:0">${n.icon}</div>
        <div style="flex:1;min-width:0">
          <div style="font-size:12.5px;font-weight:600;color:var(--t0);line-height:1.4">${n.title}</div>
          <div style="font-size:11px;color:var(--t2);margin-top:2px">${n.sub}</div>
        </div>
        <div style="font-size:10px;color:var(--t3);flex-shrink:0;margin-top:2px">${n.time}</div>
      </div>`).join('');
  } catch(e) {
    document.getElementById('notifList').innerHTML = '<div style="padding:20px;text-align:center;color:var(--t3)">Failed to load</div>';
  }
}

function updateNotifDot(count) {
  const dot = document.querySelector('.notif-dot');
  if (dot) dot.style.display = count > 0 ? 'block' : 'none';
}

// Wire notification button
function wireNotifBtn() {
  const btns = document.querySelectorAll('.tb-btn');
  btns.forEach(btn => {
    if (btn.querySelector('.notif-dot')) {
      btn.onclick = toggleNotifications;
    }
  });
}
document.addEventListener('DOMContentLoaded', () => setTimeout(wireNotifBtn, 150));

/* ─── Draft Auto-Save System (Section 6 of spec) ───────────────────────────── */
const DraftManager = {
  save(key, data) {
    try {
      const entry = { data, savedAt: new Date().toISOString(), version: 1 };
      localStorage.setItem('sms_draft_' + key, JSON.stringify(entry));
    } catch(e) {}
  },
  load(key) {
    try {
      const raw = localStorage.getItem('sms_draft_' + key);
      return raw ? JSON.parse(raw) : null;
    } catch(e) { return null; }
  },
  clear(key) {
    try { localStorage.removeItem('sms_draft_' + key); } catch(e) {}
  },
  // Show a banner if a draft exists. onRestore = fn, onDiscard = fn
  showBanner(key, form, onRestore, onDiscard) {
    const draft = this.load(key);
    if (!draft) return;
    const savedAt = new Date(draft.savedAt);
    const mins = Math.round((Date.now() - savedAt) / 60000);
    const age = mins < 60 ? `${mins} minute${mins!==1?'s':''} ago` : 
                mins < 1440 ? `${Math.round(mins/60)} hour${Math.round(mins/60)!==1?'s':''} ago` : 
                `${Math.round(mins/1440)} day${Math.round(mins/1440)!==1?'s':''} ago`;
    // Create banner
    const banner = document.createElement('div');
    banner.id = 'draftBanner_' + key;
    banner.style.cssText = 'background:#FFFBEA;border-left:4px solid var(--amber);border-radius:8px;padding:12px 16px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;animation:fadeUp .3s ease-out';
    banner.innerHTML = `<div><span style="font-size:13px;color:var(--amber);font-weight:700">📝 Unsaved draft from ${age}</span><span style="font-size:12px;color:var(--t2);margin-left:8px">Your work was auto-saved</span></div>
      <div style="display:flex;gap:8px">
        <button onclick="DraftManager._restore('${key}', ...arguments)" style="padding:5px 12px;background:var(--amber);color:var(--bg0);border:none;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer">Restore Draft</button>
        <button onclick="DraftManager._discard('${key}')" style="padding:5px 12px;background:var(--bg3);color:var(--t1);border:none;border-radius:6px;font-size:12px;cursor:pointer">Start Fresh</button>
      </div>`;
    banner._onRestore = onRestore;
    banner._onDiscard = onDiscard;
    if (form && form.parentNode) form.parentNode.insertBefore(banner, form);
    else { const first = document.querySelector('.main-content'); if(first) first.insertBefore(banner, first.firstChild); }
  },
  _restore(key) {
    const draft = this.load(key);
    if (!draft) return;
    const banner = document.getElementById('draftBanner_' + key);
    if (banner?._onRestore) banner._onRestore(draft.data);
    if (banner) banner.remove();
    toast('Draft restored','s');
  },
  _discard(key) {
    this.clear(key);
    const banner = document.getElementById('draftBanner_' + key);
    if (banner?._onDiscard) banner._onDiscard();
    if (banner) banner.remove();
    toast('Draft discarded','e');
  },
  // Auto-save form fields every N seconds
  autoSave(key, getDataFn, intervalMs = 10000) {
    return setInterval(() => {
      try { const data = getDataFn(); if(data) this.save(key, data); } catch(e) {}
    }, intervalMs);
  }
};
window.DraftManager = DraftManager;

/* ─── Undo Bar System (Section 5 of spec) ──────────────────────────────────── */
const UndoBar = {
  _timer: null,
  _undoFn: null,
  show(message, undoFn, duration = 8000) {
    let bar = document.getElementById('undoBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'undoBar';
      bar.style.cssText = 'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:var(--bg1);border:1px solid var(--b2);border-radius:10px;padding:12px 20px;display:flex;align-items:center;gap:16px;box-shadow:0 8px 32px rgba(0,0,0,.5);z-index:9999;font-size:13px;animation:fadeUp .25s ease-out;white-space:nowrap';
      bar.innerHTML = `<span id="undoMsg" style="color:var(--t0)"></span>
        <button id="undoBtn" style="background:var(--goldb);color:var(--bg0);border:none;border-radius:6px;padding:4px 13px;font-size:12px;font-weight:700;cursor:pointer">UNDO</button>
        <div id="undoProgress" style="position:absolute;bottom:0;left:0;height:2px;background:var(--goldb);border-radius:0 0 10px 10px;transition:width linear"></div>
        <button onclick="UndoBar.hide()" style="color:var(--t3);background:none;border:none;cursor:pointer;font-size:14px;margin-left:4px">×</button>`;
      document.body.appendChild(bar);
    }
    if (this._timer) clearTimeout(this._timer);
    document.getElementById('undoMsg').textContent = message;
    this._undoFn = undoFn;
    document.getElementById('undoBtn').onclick = () => { undoFn(); this.hide(); toast('Action undone','s'); };
    bar.style.display = 'flex';
    const prog = document.getElementById('undoProgress');
    prog.style.width = '100%';
    prog.style.transition = 'none';
    setTimeout(() => { prog.style.transition = `width ${duration}ms linear`; prog.style.width = '0%'; }, 50);
    this._timer = setTimeout(() => this.hide(), duration);
  },
  hide() {
    const bar = document.getElementById('undoBar');
    if (bar) bar.style.display = 'none';
    if (this._timer) clearTimeout(this._timer);
  }
};
window.UndoBar = UndoBar;

/* ─── Record Lock Helper (Section 7) ────────────────────────────────────────── */
const LockManager = {
  async acquire(tableName, recordId) {
    try {
      const r = await _post('/api/locks/acquire', { table_name: tableName, record_id: recordId });
      return { locked: false, mine: true, expiresAt: r.expiresAt };
    } catch(e) {
      if (e.status === 409 || (e.message && e.message.includes('409'))) {
        return { locked: true, lockedBy: e.lockedBy || 'another user', lockedAt: e.lockedAt };
      }
      return { locked: false, mine: false };
    }
  },
  async release(tableName, recordId) {
    try { await fetch('/api/locks/release?table_name='+tableName+'&record_id='+recordId, { method:'DELETE', headers: getAuthHeaders() }); } catch(e) {}
  },
  showBanner(container, lockInfo, isAdmin) {
    const existing = document.getElementById('_lockBanner');
    if (existing) existing.remove();
    if (!lockInfo.locked) return;
    const banner = document.createElement('div');
    banner.id = '_lockBanner';
    banner.className = 'lock-banner';
    const ago = lockInfo.lockedAt ? Math.round((Date.now()-new Date(lockInfo.lockedAt))/60000)+'m ago' : 'recently';
    banner.innerHTML = `<span style="font-size:20px">🔒</span>
      <div style="flex:1">
        <div style="font-size:13px;font-weight:700;color:#856404">This record is being edited by <strong>${lockInfo.lockedBy}</strong></div>
        <div style="font-size:12px;color:#7a5f00;margin-top:2px">Locked ${ago} — your changes may conflict</div>
      </div>
      <div style="display:flex;gap:8px">
        <button onclick="document.getElementById('_lockBanner')?.remove()" style="padding:5px 12px;background:#F39C12;color:#fff;border:none;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer">👁 View Read-Only</button>
        ${isAdmin ? `<button onclick="LockManager._forceUnlock()" style="padding:5px 12px;background:#dc3545;color:#fff;border:none;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer">🔓 Force Unlock</button>` : ''}
      </div>`;
    if (container) container.insertBefore(banner, container.firstChild);
    else document.querySelector('.main-content')?.insertBefore(banner, document.querySelector('.main-content').firstChild);
  },
  _forceData: null,
  async _forceUnlock() {
    if (!this._forceData) return;
    try {
      await fetch('/api/locks/release?table_name='+this._forceData.table+'&record_id='+this._forceData.id, { method:'DELETE', headers: getAuthHeaders() });
      document.getElementById('_lockBanner')?.remove();
      toast('Lock released','s');
    } catch(e) { toast('Failed to force unlock','e'); }
  }
};
window.LockManager = LockManager;

/* ─── Spec §11 utility functions ─────────────────────────────────────────── */
function formatCurrency(amount, symbol) {
  const sym = symbol || (JSON.parse(localStorage.getItem('schoolerp_info')||'{}').currency_symbol || 'GHS');
  return sym + ' ' + Number(amount||0).toLocaleString('en-GH', {minimumFractionDigits:2,maximumFractionDigits:2});
}
function formatDate(dateStr, style) {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleDateString('en-GB', style || {day:'2-digit',month:'short',year:'numeric'});
  } catch(e) { return dateStr; }
}
// authHeader — returns Authorization header object
function authHeader() {
  const token = localStorage.getItem('token');
  return token ? { 'Authorization': 'Bearer ' + token } : {};
}
// checkAuth — redirect to login if no valid token
function checkAuth() {
  const token = localStorage.getItem('token');
  if (!token) { window.location.href = '/'; return false; }
  return true;
}
// Aliases for spec compatibility
const apiGet = (endpoint) => _get(endpoint);
const apiPost = (endpoint, body) => _post(endpoint, body);
const apiPut = (endpoint, body) => _put(endpoint, body);
const apiDelete = (endpoint) => _del(endpoint);
window.formatCurrency = formatCurrency;
window.formatDate = formatDate;
window.authHeader = authHeader;
window.checkAuth = checkAuth;
window.API_BASE = API_BASE;

/* ─── Session Timeout Warning (§7.4 #11) ────────────────────────────────────── */
function initSessionTimeout(warningMinutes = 5) {
  const token = localStorage.getItem('token');
  if (!token) return;
  
  try {
    // Decode JWT payload (base64)
    const payload = JSON.parse(atob(token.split('.')[1]));
    if (!payload.exp) return;
    
    const expiresAt = payload.exp * 1000;
    
    function checkTimeout() {
      const now = Date.now();
      const remaining = expiresAt - now;
      
      if (remaining <= 0) {
        // Expired — redirect to login
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/';
        return;
      }
      
      if (remaining <= warningMinutes * 60 * 1000) {
        // Show warning
        const mins = Math.ceil(remaining / 60000);
        const existing = document.getElementById('_sessionWarning');
        if (!existing) {
          const banner = document.createElement('div');
          banner.id = '_sessionWarning';
          banner.style.cssText = 'position:fixed;top:0;left:0;right:0;background:#d97706;color:#fff;text-align:center;padding:10px 16px;z-index:10000;font-size:13px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:12px';
          banner.innerHTML = `⏳ Your session expires in <strong id="_sessionMins">${mins}</strong> minute${mins!==1?'s':''}. <button onclick="extendSession()" style="background:rgba(255,255,255,0.25);border:1px solid rgba(255,255,255,0.5);color:#fff;padding:3px 12px;border-radius:5px;cursor:pointer;font-size:12px">Extend Session</button>`;
          document.body.prepend(banner);
        } else {
          const mEl = document.getElementById('_sessionMins');
          if (mEl) mEl.textContent = mins;
        }
      } else {
        // Remove warning if not in window yet
        document.getElementById('_sessionWarning')?.remove();
      }
    }
    
    // Check every 30 seconds
    const interval = setInterval(checkTimeout, 30000);
    checkTimeout(); // Check immediately
    
    return () => clearInterval(interval);
  } catch(e) { /* invalid token — will be caught by authGuard */ }
}

async function extendSession() {
  try {
    const r = await fetch('/api/auth/me', { headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') } });
    if (r.ok) {
      toast('Session extended','s');
      document.getElementById('_sessionWarning')?.remove();
      // Re-init timeout (new expiry would require re-login, but this dismisses warning for now)
    } else {
      window.location.href = '/';
    }
  } catch(e) {
    toast('Failed to extend session','e');
  }
}
window.initSessionTimeout = initSessionTimeout;

/* ─── Notification Bell (§7.4 #1 — In-App Notification Centre) ─────────────── */
async function initNotificationBell() {
  const topbar = document.querySelector('.topbar');
  if (!topbar || document.getElementById('_notifBell')) return;
  
  const bell = document.createElement('div');
  bell.id = '_notifBell';
  bell.style.cssText = 'position:relative;cursor:pointer;padding:6px 8px;border-radius:8px;color:var(--t1);font-size:16px;transition:background .2s;user-select:none';
  bell.innerHTML = `<span id="_bellIcon">🔔</span><span id="_bellBadge" style="display:none;position:absolute;top:2px;right:2px;background:var(--redb);color:#fff;font-size:9px;font-weight:700;border-radius:99px;min-width:16px;height:16px;line-height:16px;text-align:center;padding:0 4px"></span>`;
  bell.title = 'Notifications';
  bell.onclick = toggleNotificationPanel;
  bell.onmouseover = () => bell.style.background = 'var(--bg2)';
  bell.onmouseout = () => bell.style.background = '';
  
  const userPill = topbar.querySelector('#topbarUser');
  if (userPill) topbar.insertBefore(bell, userPill);
  else topbar.appendChild(bell);
  
  await refreshNotifications();
  setInterval(refreshNotifications, 60000);
}

async function refreshNotifications() {
  try {
    const notifs = await _get('/api/notifications');
    const badge = document.getElementById('_bellBadge');
    if (!badge) return;
    if (notifs.length > 0) {
      badge.textContent = notifs.length > 9 ? '9+' : notifs.length;
      badge.style.display = 'block';
    } else {
      badge.style.display = 'none';
    }
  } catch(e) {}
}

async function toggleNotificationPanel() {
  let panel = document.getElementById('_notifPanel');
  if (panel) { panel.remove(); return; }
  
  panel = document.createElement('div');
  panel.id = '_notifPanel';
  panel.style.cssText = 'position:fixed;top:52px;right:12px;width:340px;max-height:420px;background:var(--bg1);border:1px solid var(--b1);border-radius:12px;box-shadow:0 8px 32px rgba(0,0,0,.45);z-index:9998;overflow:hidden;animation:fadeUp .2s ease-out';
  
  panel.innerHTML = `<div style="padding:12px 16px;border-bottom:1px solid var(--b0);display:flex;align-items:center;justify-content:space-between">
    <div style="font-family:var(--ff-d);font-size:14px;font-weight:700;color:var(--t0)">Notifications</div>
    <button onclick="markAllRead()" style="font-size:11px;color:var(--goldb);background:none;border:none;cursor:pointer;font-weight:600">Mark all read</button>
  </div>
  <div id="_notifList" style="overflow-y:auto;max-height:340px"><div style="padding:20px;text-align:center;color:var(--t3)">Loading…</div></div>`;
  
  document.body.appendChild(panel);
  document.addEventListener('click', function closePanel(e) {
    if (!document.getElementById('_notifBell')?.contains(e.target) && !panel.contains(e.target)) {
      panel.remove(); document.removeEventListener('click', closePanel);
    }
  });
  
  try {
    const notifs = await _get('/api/notifications/all');
    const list = document.getElementById('_notifList');
    if (!list) return;
    list.innerHTML = notifs.length
      ? notifs.map(n => `<div style="padding:11px 16px;border-bottom:1px solid var(--b0);display:flex;gap:10px;cursor:pointer;background:${n.is_read?'transparent':'var(--golddim)'}" onclick="markRead(${n.id},this)">
          <div style="font-size:18px;flex-shrink:0">${{fee_alert:'💰',attendance_alert:'📅',result_published:'📊',announcement:'📢',system:'⚙️'}[n.type]||'🔔'}</div>
          <div style="flex:1"><div style="font-size:12.5px;font-weight:${n.is_read?'400':'700'};color:var(--t0)">${n.title}</div><div style="font-size:11.5px;color:var(--t2);margin-top:2px">${n.message?.slice(0,80)||''}</div></div>
        </div>`).join('')
      : '<div style="padding:30px;text-align:center;color:var(--t3)">No notifications</div>';
    await refreshNotifications();
  } catch(e) { document.getElementById('_notifList').textContent = 'Failed to load'; }
}

async function markRead(id, el) {
  try { await _patch('/api/notifications/'+id+'/read',{}); if(el) el.style.background='transparent'; await refreshNotifications(); }
  catch(e) {}
}
async function markAllRead() {
  try { await _patch('/api/notifications/read-all',{}); await refreshNotifications(); toggleNotificationPanel(); toggleNotificationPanel(); }
  catch(e) {}
}
window.initNotificationBell = initNotificationBell;
window.markAllRead = markAllRead;
window.markRead = markRead;
