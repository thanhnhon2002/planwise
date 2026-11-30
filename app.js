'use strict';

/* =====================================================================
   Tiện ích chung
   ===================================================================== */
const STORE_KEY = 'kehoach-chitieu-v1';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const pad = n => String(n).padStart(2, '0');
const toISO = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const todayISO = () => toISO(new Date());
const addDays = (iso, n) => { const d = parseISO(iso); d.setDate(d.getDate() + n); return toISO(d); };
const addMonthsISO = (iso, n) => {
  const d = parseISO(iso);
  const t = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  t.setDate(Math.min(d.getDate(), last));
  return toISO(t);
};
const addMonths = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const daysInMonth = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => `${Math.round(n).toLocaleString('vi-VN')} đ`;
const moneyShort = n => {
  const a = Math.abs(n);
  if (a >= 1e6) return `${+(n / 1e6).toFixed(a >= 1e7 ? 0 : 1)}tr`;
  if (a >= 1e3) return `${Math.round(n / 1e3)}k`;
  return String(Math.round(n));
};
const sumAmt = arr => arr.reduce((s, x) => s + x.amount, 0);
const empty = msg => `<div class="empty">${msg}</div>`;

/** Hiểu được: 50000, 50.000, 50k, 1.5tr, 2m, 1 triệu */
function parseAmount(str) {
  let s = String(str ?? '').trim().toLowerCase().replace(/\s|đ|vnd/g, '');
  let mult = 1;
  if (/(triệu|tr|m)$/.test(s)) { mult = 1e6; s = s.replace(/(triệu|tr|m)$/, ''); }
  else if (/(nghìn|ngàn|k|n)$/.test(s)) { mult = 1e3; s = s.replace(/(nghìn|ngàn|k|n)$/, ''); }
  s = mult > 1 ? s.replace(',', '.') : s.replace(/[.,]/g, '');
  const v = parseFloat(s) * mult;
  return Number.isFinite(v) && v > 0 ? Math.round(v) : NaN;
}

const WD_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const WD_LONG = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const dmy = iso => { const d = parseISO(iso); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; };
const shortDate = iso => { const d = parseISO(iso); return `${WD_SHORT[d.getDay()]} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`; };
const monthLabel = ym => { const [y, m] = ym.split('-'); return `Tháng ${+m}/${y}`; };
function relName(iso) {
  const t = todayISO();
  if (iso === t) return 'Hôm nay';
  if (iso === addDays(t, 1)) return 'Ngày mai';
  if (iso === addDays(t, -1)) return 'Hôm qua';
  return null;
}
const dayTitle = iso => relName(iso) ? `${relName(iso)} · ${shortDate(iso)}` : `${WD_LONG[parseISO(iso).getDay()]}, ${dmy(iso)}`;

/* =====================================================================
   Danh mục
   ===================================================================== */
const TASK_CATS = {
  work: ['💼', 'Công việc'], personal: ['🙂', 'Cá nhân'], study: ['📚', 'Học tập'],
  family: ['🏠', 'Gia đình'], health: ['💪', 'Sức khỏe'], other: ['📌', 'Khác'],
};
const PRIO = { high: 'Cao', med: 'Trung bình', low: 'Thấp' };
const PRIO_RANK = { high: 0, med: 1, low: 2 };
const EXP_CATS = {
  food: ['🍜', 'Ăn uống'], transport: ['🛵', 'Đi lại'], shopping: ['🛍️', 'Mua sắm'],
  bills: ['💡', 'Hóa đơn'], home: ['🏠', 'Nhà cửa'], health: ['💊', 'Sức khỏe'],
  fun: ['🎮', 'Giải trí'], study: ['📚', 'Học tập'], family: ['👨‍👩‍👧', 'Gia đình'],
  gift: ['🎁', 'Quà tặng'], other: ['📦', 'Khác'],
};
const INC_CATS = {
  salary: ['💼', 'Lương'], bonus: ['🎉', 'Thưởng'], sales: ['💰', 'Bán hàng'],
  invest: ['📈', 'Đầu tư'], other: ['➕', 'Khác'],
};
const catOf = x => (x.type === 'income' ? INC_CATS : EXP_CATS)[x.cat] || ['📦', 'Khác'];
const opts = (obj, sel) => Object.entries(obj)
  .map(([k, v]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${esc(Array.isArray(v) ? v.join(' ') : v)}</option>`).join('');

/* =====================================================================
   Dữ liệu (lưu trong trình duyệt)
   ===================================================================== */
const defaultState = () => ({ tasks: [], tx: [], groups: [], budget: 0, theme: 'auto', lastBackup: null });
function load() {
  try {
    const data = JSON.parse(localStorage.getItem(STORE_KEY));
    return normalize(data);
  } catch { return defaultState(); }
}
function normalize(data) {
  const s = Object.assign(defaultState(), data || {});
  for (const k of ['tasks', 'tx', 'groups']) if (!Array.isArray(s[k])) s[k] = [];
  s.groups.forEach(g => { g.members ||= []; g.expenses ||= []; g.settlements ||= []; });
  return s;
}
let S = load();
let persistAsked = false;
function save() {
  localStorage.setItem(STORE_KEY, JSON.stringify(S));
  if (!persistAsked) { persistAsked = true; navigator.storage?.persist?.(); }
}
function commit() { save(); render(); }

/* =====================================================================
   Giao diện: theme, toast, hộp thoại
   ===================================================================== */
const darkMQ = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const dark = S.theme === 'dark' || (S.theme === 'auto' && darkMQ.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('meta[name=theme-color]').content = dark ? '#0f1117' : '#4f46e5';
}
darkMQ.addEventListener?.('change', applyTheme);

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

let modalSubmit = null;
function openModal(title, body, { submit = 'Lưu', onSubmit, onDelete, deleteLabel = 'Xóa', onOpen } = {}) {
  const f = $('#modalForm');
  f.innerHTML = `
    <div class="modal-head"><h2>${esc(title)}</h2><button type="button" class="icon-btn" data-close aria-label="Đóng">✕</button></div>
    <div class="modal-body">${body}</div>
    <div class="modal-foot">
      ${onDelete ? `<button type="button" class="btn danger" data-del>${deleteLabel}</button>` : ''}
      <span class="spacer"></span>
      <button type="button" class="btn" data-close>${onSubmit ? 'Hủy' : 'Đóng'}</button>
      ${onSubmit ? `<button type="submit" class="btn primary">${submit}</button>` : ''}
    </div>`;
  modalSubmit = onSubmit || null;
  $$('[data-close]', f).forEach(b => { b.onclick = closeModal; });
  const del = $('[data-del]', f);
  if (del) del.onclick = () => { if (confirm('Bạn chắc chắn muốn xóa?')) { closeModal(); onDelete(); } };
  $('#modal').showModal();
  $('.modal-body', f).scrollTop = 0;
  onOpen?.(f);
}
function closeModal() { $('#modal').close(); }
$('#modalForm').addEventListener('submit', e => {
  e.preventDefault();
  if (!modalSubmit) return;
  if (modalSubmit(new FormData(e.target), e.target) !== false) closeModal();
});
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

/** Nút gợi ý số tiền nhanh (+10k, +50k...) */
const amountChips = () => `<div class="chips amount-chips">${[10, 20, 50, 100, 200, 500]
  .map(k => `<button type="button" class="chip" data-add="${k * 1000}">+${k}k</button>`).join('')}</div>`;
function wireAmountChips(f, onChange) {
  const input = $('[name=amount]', f);
  $$('[data-add]', f).forEach(b => b.onclick = () => {
    input.value = (parseAmount(input.value) || 0) + Number(b.dataset.add);
    onChange?.();
  });
  input.addEventListener('input', () => onChange?.());
}

/* =====================================================================
   Điều hướng
   ===================================================================== */
const UI = {
  view: 'day', date: todayISO(), calMonth: todayISO().slice(0, 7),
  taskFilter: 'pending', taskQuery: '', txMonth: todayISO().slice(0, 7), groupId: null,
};

const VIEWS = {
  day: { title: () => (UI.date === todayISO() ? 'Hôm nay' : 'Theo ngày'), render: renderDay, fab: () => openTaskForm({ date: UI.date }) },
  calendar: { title: () => 'Lịch', render: renderCalendar, fab: () => openTaskForm({ date: UI.date }) },
  tasks: { title: () => 'Công việc', render: renderTasks, fab: () => openTaskForm({ date: todayISO() }) },
  money: {
    title: () => 'Chi tiêu cá nhân', render: renderMoney,
    fab: () => openTxForm({ date: UI.txMonth === todayISO().slice(0, 7) ? todayISO() : `${UI.txMonth}-01` }),
  },
  groups: {
    title: () => currentGroup()?.name || 'Chi tiêu nhóm', render: renderGroups,
    fab: () => (currentGroup() ? openGExpForm(currentGroup()) : openGroupForm()),
  },
};
const currentGroup = () => (UI.groupId ? S.groups.find(g => g.id === UI.groupId) : null);

function go(view, param) {
  const h = param ? `${view}/${param}` : view;
  if (location.hash === `#${h}`) readHash();
  else location.hash = h;
}
function readHash() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith('import=')) { importFromLink(h.slice(7)); return; }
  const [v, p] = h.split('/');
  UI.view = VIEWS[v] ? v : 'day';
  UI.groupId = UI.view === 'groups' ? (p || null) : null;
  render();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', readHash);

function render() {
  const V = VIEWS[UI.view];
  $$('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.view === UI.view));
  $('#view').innerHTML = V.render();
  $('#title').textContent = V.title();
  document.title = `${V.title()} · Kế Hoạch & Chi Tiêu`;
  $('#fab').hidden = !V.fab;
}

/* =====================================================================
   CÔNG VIỆC (task)
   ===================================================================== */
const byDateTime = (a, b) =>
  a.date.localeCompare(b.date) ||
  (a.time || '99:99').localeCompare(b.time || '99:99') ||
  (PRIO_RANK[a.priority] ?? 1) - (PRIO_RANK[b.priority] ?? 1);
const tasksOn = iso => S.tasks.filter(t => t.date === iso).sort(byDateTime);

function taskItem(t, showDate = false) {
  const overdue = !t.done && t.date < todayISO();
  const [ic, nm] = TASK_CATS[t.cat] || TASK_CATS.other;
  const meta = [
    showDate ? `📅 ${shortDate(t.date)}${overdue ? ' (quá hạn)' : ''}` : '',
    t.time ? `⏰ ${t.time}` : '',
    `${ic} ${nm}`,
    t.note ? `📝 ${esc(t.note.length > 40 ? t.note.slice(0, 40) + '…' : t.note)}` : '',
  ].filter(Boolean).join(' · ');
  return `<div class="item task prio-${esc(t.priority)}${t.done ? ' done' : ''}${overdue ? ' overdue' : ''}" data-id="${t.id}">
    <button class="chk" data-act="toggle" aria-label="Đánh dấu hoàn thành">${t.done ? '✓' : ''}</button>
    <div class="item-main" data-act="edit-task">
      <div class="item-title">${esc(t.title)}</div>
      <div class="item-meta">${meta}</div>
    </div>
    <span class="prio-dot" title="Ưu tiên ${PRIO[t.priority] || ''}"></span>
  </div>`;
}

function openTaskForm(task = {}) {
  const isNew = !task.id;
  const body = `
    <label>Tên công việc<input name="title" required value="${esc(task.title)}" placeholder="vd: Gửi báo cáo tuần" autocomplete="off"></label>
    <div class="row">
      <label>Ngày<input type="date" name="date" required value="${task.date || UI.date}"></label>
      <label>Giờ (không bắt buộc)<input type="time" name="time" value="${task.time || ''}"></label>
    </div>
    <div class="row">
      <label>Ưu tiên<select name="priority">${opts(PRIO, task.priority || 'med')}</select></label>
      <label>Loại<select name="cat">${opts(TASK_CATS, task.cat || 'work')}</select></label>
    </div>
    <label>Ghi chú<textarea name="note" rows="3" placeholder="Chi tiết, link, địa điểm…">${esc(task.note)}</textarea></label>
    ${isNew ? `
    <div class="row">
      <label>Lặp lại<select name="repeat">${opts({ none: 'Không lặp', daily: 'Hằng ngày', weekdays: 'Ngày làm việc (T2–T6)', weekly: 'Hằng tuần', monthly: 'Hằng tháng' }, 'none')}</select></label>
      <label>Số lần<input type="text" inputmode="numeric" name="times" value="4"></label>
    </div>` : `<label class="check"><input type="checkbox" name="done"${task.done ? ' checked' : ''}> Đã hoàn thành</label>`}`;

  openModal(isNew ? 'Thêm công việc' : 'Sửa công việc', body, {
    onSubmit: fd => {
      const d = {
        title: fd.get('title').trim(), date: fd.get('date'), time: fd.get('time'),
        priority: fd.get('priority'), cat: fd.get('cat'), note: fd.get('note').trim(),
      };
      if (!d.title || !d.date) return false;
      if (isNew) {
        const dates = repeatDates(d.date, fd.get('repeat'), parseInt(fd.get('times'), 10) || 1);
        dates.forEach(date => S.tasks.push({ id: uid(), done: false, created: Date.now(), ...d, date }));
        toast(dates.length > 1 ? `Đã thêm ${dates.length} công việc` : 'Đã thêm công việc');
      } else {
        Object.assign(task, d, { done: fd.get('done') === 'on' });
        toast('Đã lưu');
      }
      commit();
    },
    onDelete: isNew ? null : () => { S.tasks = S.tasks.filter(x => x !== task); commit(); toast('Đã xóa'); },
  });
}

function repeatDates(start, mode, times) {
  times = Math.min(Math.max(times, 1), 366);
  if (mode === 'none' || !mode) return [start];
  const out = [];
  let d = start, i = 0;
  while (out.length < times && i++ < 1000) {
    if (mode === 'weekdays') {
      const wd = parseISO(d).getDay();
      if (wd !== 0 && wd !== 6) out.push(d);
      d = addDays(d, 1);
    } else {
      out.push(d);
      d = mode === 'daily' ? addDays(d, 1) : mode === 'weekly' ? addDays(d, 7) : addMonthsISO(start, out.length);
    }
  }
  return out;
}

function toggleTask(id) {
  const t = S.tasks.find(x => x.id === id);
  if (!t) return;
  t.done = !t.done;
  t.doneAt = t.done ? Date.now() : null;
  commit();
}

/** Thêm nhanh: "9:00 Họp nhóm", "14h30 Gọi khách !" (dấu ! = ưu tiên cao) */
function quickAdd(text, date) {
  let s = text.trim();
  if (!s) return;
  let time = '', priority = 'med';
  const m = s.match(/^(\d{1,2})(?:[:h](\d{2})?)\s+(.+)$/i);
  if (m && +m[1] < 24 && (!m[2] || +m[2] < 60)) { time = `${pad(m[1])}:${m[2] || '00'}`; s = m[3]; }
  if (s.endsWith('!')) { priority = 'high'; s = s.replace(/!+$/, '').trim(); }
  S.tasks.push({ id: uid(), title: s, date, time, priority, cat: 'work', note: '', done: false, created: Date.now() });
  commit();
  const input = $(`.quick-add[data-date="${date}"] input`);
  input?.focus();
}

/* =====================================================================
   Panel một ngày (dùng cho trang Ngày + Lịch)
   ===================================================================== */
function dayPanel(iso) {
  const tasks = tasksOn(iso);
  const done = tasks.filter(t => t.done).length;
  const txs = S.tx.filter(x => x.date === iso).sort((a, b) => (b.created || 0) - (a.created || 0));
  const spent = sumAmt(txs.filter(x => x.type === 'expense'));
  const income = sumAmt(txs.filter(x => x.type === 'income'));
  return `
  <div class="card">
    <div class="card-head"><h3>📋 Công việc <span class="muted small">${done}/${tasks.length} xong</span></h3></div>
    ${tasks.length ? `<div class="progress"><span style="width:${(done / tasks.length) * 100}%"></span></div>` : ''}
    <form class="quick-add" data-date="${iso}">
      <input name="q" placeholder="Thêm nhanh… vd: 9:00 Họp nhóm" autocomplete="off" aria-label="Thêm việc nhanh">
      <button class="btn primary" type="submit">Thêm</button>
    </form>
    <div class="list">${tasks.map(t => taskItem(t)).join('') || empty('Chưa có việc nào cho ngày này')}</div>
  </div>
  <div class="card">
    <div class="card-head"><h3>💸 Thu chi trong ngày</h3><button class="btn small" data-act="add-tx" data-date="${iso}">+ Thêm</button></div>
    ${txs.length ? `<div class="day-money"><span class="neg">Chi: ${money(spent)}</span>${income ? `<span class="pos">Thu: ${money(income)}</span>` : ''}</div>` : ''}
    <div class="list">${txs.map(txItem).join('') || empty('Chưa có khoản thu chi nào')}</div>
  </div>`;
}

/* =====================================================================
   Trang NGÀY
   ===================================================================== */
function renderDay() {
  const iso = UI.date, t = todayISO();
  const overdue = iso === t ? S.tasks.filter(x => !x.done && x.date < t).sort(byDateTime) : [];
  const d = parseISO(iso);
  return `
  <div class="day-nav">
    <button class="icon-btn" data-act="day-prev" aria-label="Ngày trước">‹</button>
    <div class="day-label">
      <strong>${relName(iso) || WD_LONG[d.getDay()]}</strong>
      <span class="muted">${relName(iso) ? WD_LONG[d.getDay()] + ', ' : ''}${dmy(iso)} ▾</span>
      <input type="date" class="date-overlay" value="${iso}" data-act="pick-date" aria-label="Chọn ngày">
    </div>
    <button class="icon-btn" data-act="day-next" aria-label="Ngày sau">›</button>
    ${iso !== t ? '<button class="btn small" data-act="day-today">Hôm nay</button>' : ''}
  </div>
  ${overdue.length ? `
  <div class="card warn">
    <div class="card-head"><h3>⚠️ Việc quá hạn (${overdue.length})</h3>
      <button class="btn small" data-act="move-overdue">Dời hết sang hôm nay</button></div>
    <div class="list">${overdue.map(x => taskItem(x, true)).join('')}</div>
  </div>` : ''}
  <div class="grid2">${dayPanel(iso)}</div>`;
}

/* =====================================================================
   Trang LỊCH
   ===================================================================== */
function renderCalendar() {
  const ym = UI.calMonth;
  const [y, m] = ym.split('-').map(Number);
  const startOffset = (new Date(y, m - 1, 1).getDay() + 6) % 7; // tuần bắt đầu từ Thứ Hai
  const rows = Math.ceil((startOffset + daysInMonth(ym)) / 7);
  const t = todayISO();

  const taskMap = {}, spendMap = {};
  for (const x of S.tasks) { const o = (taskMap[x.date] ||= { n: 0, done: 0 }); o.n++; if (x.done) o.done++; }
  for (const x of S.tx) if (x.type === 'expense') spendMap[x.date] = (spendMap[x.date] || 0) + x.amount;

  let cells = '';
  for (let i = 0; i < rows * 7; i++) {
    const d = new Date(y, m - 1, 1 - startOffset + i);
    const iso = toISO(d);
    const tm = taskMap[iso], sp = spendMap[iso];
    const cls = ['cal-cell', d.getMonth() !== m - 1 && 'other', iso === t && 'today', iso === UI.date && 'selected', d.getDay() === 0 && 'sun']
      .filter(Boolean).join(' ');
    const allDone = tm && tm.done === tm.n;
    cells += `<button class="${cls}" data-act="cal-pick" data-date="${iso}" aria-label="${dmy(iso)}">
      <span class="cal-num">${d.getDate()}</span>
      ${tm ? `<span class="cal-tasks${allDone ? ' all-done' : ''}" title="${tm.n - tm.done} việc chưa xong">${allDone ? '✓' : tm.n - tm.done}</span>` : ''}
      ${sp ? `<span class="cal-spend">${moneyShort(sp)}</span>` : ''}
    </button>`;
  }
  const mTasks = S.tasks.filter(x => x.date.startsWith(ym));
  const mSpend = sumAmt(S.tx.filter(x => x.type === 'expense' && x.date.startsWith(ym)));

  return `
  <div class="cal-layout">
    <div class="card">
      <div class="month-nav">
        <button class="icon-btn" data-act="cal-prev" aria-label="Tháng trước">‹</button>
        <strong>${monthLabel(ym)}</strong>
        <button class="icon-btn" data-act="cal-next" aria-label="Tháng sau">›</button>
        <button class="btn small" data-act="cal-today">Hôm nay</button>
      </div>
      <div class="cal-grid cal-head">${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(x => `<div>${x}</div>`).join('')}</div>
      <div class="cal-grid">${cells}</div>
      <div class="cal-sum muted">
        <span>📋 ${mTasks.filter(x => x.done).length}/${mTasks.length} việc hoàn thành</span>
        <span>💸 Đã chi ${money(mSpend)}</span>
      </div>
    </div>
    <div>
      <h2 class="detail-title">${dayTitle(UI.date)}</h2>
      ${dayPanel(UI.date)}
    </div>
  </div>`;
}

/* =====================================================================
   Trang CÔNG VIỆC
   ===================================================================== */
const TASK_FILTERS = {
  pending: ['Chưa xong', t => !t.done],
  overdue: ['Quá hạn', t => !t.done && t.date < todayISO()],
  done: ['Đã xong', t => t.done],
  all: ['Tất cả', () => true],
};
function renderTasks() {
  const chips = Object.entries(TASK_FILTERS).map(([k, [label, fn]]) =>
    `<button class="chip${UI.taskFilter === k ? ' active' : ''}" data-act="filter" data-f="${k}">${label}<span class="count">${S.tasks.filter(fn).length}</span></button>`).join('');
  return `
  <div class="toolbar">
    <div class="chips">${chips}</div>
    <input type="search" class="search" placeholder="🔍 Tìm công việc…" value="${esc(UI.taskQuery)}" data-act="task-search">
  </div>
  <div id="taskList">${taskListHTML()}</div>`;
}
function taskListHTML() {
  const q = UI.taskQuery.trim().toLowerCase();
  const list = S.tasks.filter(TASK_FILTERS[UI.taskFilter][1])
    .filter(t => !q || `${t.title} ${t.note || ''}`.toLowerCase().includes(q))
    .sort(byDateTime);
  if (UI.taskFilter === 'done') list.reverse();
  if (!list.length) return `<div class="card">${empty(q ? 'Không tìm thấy công việc phù hợp' : 'Không có công việc nào ở đây 🎉')}</div>`;
  const byDate = {};
  list.forEach(t => (byDate[t.date] ||= []).push(t));
  return `<div class="card"><div class="list">${Object.entries(byDate).map(([d, ts]) => `
    <div class="group-head"><span>${dayTitle(d)}</span><span>${ts.filter(x => x.done).length}/${ts.length}</span></div>
    ${ts.map(t => taskItem(t)).join('')}`).join('')}</div></div>`;
}

/* =====================================================================
   CHI TIÊU CÁ NHÂN
   ===================================================================== */
function txItem(x) {
  const inc = x.type === 'income';
  const [ic, nm] = catOf(x);
  return `<div class="item tx" data-id="${x.id}" data-act="edit-tx">
    <span class="tx-icon">${ic}</span>
    <div class="item-main"><div class="item-title">${esc(x.note || nm)}</div><div class="item-meta">${nm}</div></div>
    <span class="amt ${inc ? 'pos' : 'neg'}">${inc ? '+' : '−'}${money(x.amount)}</span>
  </div>`;
}

function openTxForm(tx = {}) {
  const isNew = !tx.id;
  const type = tx.type || 'expense';
  const body = `
    <div class="seg">
      <label><input type="radio" name="type" value="expense"${type === 'expense' ? ' checked' : ''}><span>💸 Khoản chi</span></label>
      <label><input type="radio" name="type" value="income"${type === 'income' ? ' checked' : ''}><span>💰 Khoản thu</span></label>
    </div>
    <label>Số tiền<input name="amount" required inputmode="numeric" autocomplete="off" value="${tx.amount || ''}" placeholder="vd: 50000 hoặc 50k, 1.5tr"></label>
    ${amountChips()}
    <div class="row">
      <label>Danh mục<select name="cat">${opts(type === 'income' ? INC_CATS : EXP_CATS, tx.cat)}</select></label>
      <label>Ngày<input type="date" name="date" required value="${tx.date || todayISO()}"></label>
    </div>
    <label>Ghi chú<input name="note" value="${esc(tx.note)}" placeholder="vd: Cà phê với khách" autocomplete="off"></label>`;
  openModal(isNew ? 'Thêm thu chi' : 'Sửa thu chi', body, {
    onOpen: f => {
      wireAmountChips(f);
      $$('[name=type]', f).forEach(r => r.onchange = () => {
        $('[name=cat]', f).innerHTML = opts(r.value === 'income' ? INC_CATS : EXP_CATS);
      });
    },
    onSubmit: fd => {
      const amount = parseAmount(fd.get('amount'));
      if (!amount) { alert('Số tiền không hợp lệ'); return false; }
      const d = { type: fd.get('type'), amount, cat: fd.get('cat'), date: fd.get('date'), note: fd.get('note').trim() };
      if (isNew) S.tx.push({ id: uid(), created: Date.now(), ...d }); else Object.assign(tx, d);
      commit();
      toast(isNew ? `Đã thêm ${d.type === 'income' ? 'khoản thu' : 'khoản chi'} ${money(amount)}` : 'Đã lưu');
    },
    onDelete: isNew ? null : () => { S.tx = S.tx.filter(x => x !== tx); commit(); toast('Đã xóa'); },
  });
}

function renderMoney() {
  const ym = UI.txMonth;
  const txs = S.tx.filter(x => x.date.startsWith(ym));
  const exp = sumAmt(txs.filter(x => x.type === 'expense'));
  const inc = sumAmt(txs.filter(x => x.type === 'income'));
  const diff = inc - exp;

  // Ngân sách
  const budget = S.budget || 0;
  let budgetHTML;
  if (budget > 0) {
    const pct = Math.min(100, (exp / budget) * 100);
    const left = budget - exp;
    const isCur = ym === todayISO().slice(0, 7);
    const daysLeft = isCur ? daysInMonth(ym) - new Date().getDate() + 1 : 0;
    budgetHTML = `<div class="card">
      <div class="card-head"><h3>🎯 Ngân sách tháng</h3><button class="btn small" data-act="set-budget">Sửa</button></div>
      <div class="progress big ${pct >= 100 ? 'over' : pct >= 80 ? 'near' : ''}"><span style="width:${pct}%"></span></div>
      <div class="budget-line"><span>Đã chi ${money(exp)} / ${money(budget)}</span>
        <strong class="${left < 0 ? 'neg' : 'pos'}">${left < 0 ? `Vượt ${money(-left)}` : `Còn ${money(left)}`}</strong></div>
      ${isCur && left > 0 ? `<div class="muted small">≈ ${money(left / daysLeft)}/ngày cho ${daysLeft} ngày còn lại</div>` : ''}
    </div>`;
  } else {
    budgetHTML = `<div class="card hint"><span>🎯 Đặt ngân sách tháng để biết mình còn được chi bao nhiêu</span>
      <button class="btn small primary" data-act="set-budget">Đặt ngân sách</button></div>`;
  }

  // Theo danh mục
  const byCat = {};
  txs.filter(x => x.type === 'expense').forEach(x => { byCat[x.cat] = (byCat[x.cat] || 0) + x.amount; });
  const catRows = Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => {
    const [ic, nm] = EXP_CATS[c] || EXP_CATS.other;
    const p = (v / exp) * 100;
    return `<div class="cat-row"><span>${ic} ${nm}</span><div class="bar"><span style="width:${p}%"></span></div>
      <span class="cat-val">${money(v)} <span class="muted small">${p.toFixed(0)}%</span></span></div>`;
  }).join('');

  // Danh sách theo ngày
  const byDate = {};
  [...txs].sort((a, b) => b.date.localeCompare(a.date) || (b.created || 0) - (a.created || 0))
    .forEach(x => (byDate[x.date] ||= []).push(x));
  const listHTML = Object.entries(byDate).map(([d, xs]) => {
    const dayExp = sumAmt(xs.filter(x => x.type === 'expense'));
    return `<div class="group-head"><span>${dayTitle(d)}</span><span>${dayExp ? '−' + money(dayExp) : ''}</span></div>${xs.map(txItem).join('')}`;
  }).join('');

  return `
  <div class="month-nav">
    <button class="icon-btn" data-act="tx-prev" aria-label="Tháng trước">‹</button>
    <strong>${monthLabel(ym)}</strong>
    <button class="icon-btn" data-act="tx-next" aria-label="Tháng sau">›</button>
  </div>
  <div class="stats">
    <div class="stat"><span>Thu</span><strong class="pos">${money(inc)}</strong></div>
    <div class="stat"><span>Chi</span><strong class="neg">${money(exp)}</strong></div>
    <div class="stat"><span>Còn lại</span><strong class="${diff < 0 ? 'neg' : ''}">${money(diff)}</strong></div>
  </div>
  <div class="money-layout">
    <div>
      ${budgetHTML}
      <div class="card"><h3 style="margin-bottom:8px">📊 Chi theo danh mục</h3>${catRows || empty('Chưa có khoản chi trong tháng')}</div>
    </div>
    <div class="card"><h3>🧾 Giao dịch</h3><div class="list">${listHTML || empty('Chưa có giao dịch. Bấm nút + để thêm.')}</div></div>
  </div>`;
}

function openBudgetForm() {
  openModal('Ngân sách chi tiêu mỗi tháng', `
    <label>Số tiền tối đa muốn chi mỗi tháng<input name="amount" inputmode="numeric" autocomplete="off" value="${S.budget || ''}" placeholder="vd: 8tr hoặc 8000000"></label>
    <p class="muted small">Để trống để tắt ngân sách.</p>`, {
    onSubmit: fd => {
      const v = fd.get('amount').trim();
      if (!v) { S.budget = 0; commit(); return; }
      const a = parseAmount(v);
      if (!a) { alert('Số tiền không hợp lệ'); return false; }
      S.budget = a;
      commit();
      toast(`Ngân sách: ${money(a)}/tháng`);
    },
  });
}

/* =====================================================================
   CHI TIÊU NHÓM
   ===================================================================== */
const memberName = (g, id) => g.members.find(m => m.id === id)?.name || '(đã xóa)';

function groupBalances(g) {
  const bal = {}, paid = {};
  g.members.forEach(m => { bal[m.id] = 0; paid[m.id] = 0; });
  for (const e of g.expenses) {
    const share = e.amount / e.split.length;
    bal[e.payer] = (bal[e.payer] || 0) + e.amount;
    paid[e.payer] = (paid[e.payer] || 0) + e.amount;
    e.split.forEach(id => { bal[id] = (bal[id] || 0) - share; });
  }
  for (const s of g.settlements) {
    bal[s.from] = (bal[s.from] || 0) + s.amount;
    bal[s.to] = (bal[s.to] || 0) - s.amount;
  }
  return { bal, paid };
}

/** Gợi ý ít lần chuyển tiền nhất để cả nhóm về 0 */
function settleUp(bal) {
  const debt = Object.entries(bal).filter(([, v]) => v < -0.5).map(([id, v]) => ({ id, v: -v })).sort((a, b) => b.v - a.v);
  const cred = Object.entries(bal).filter(([, v]) => v > 0.5).map(([id, v]) => ({ id, v })).sort((a, b) => b.v - a.v);
  const res = [];
  let i = 0, j = 0;
  while (i < debt.length && j < cred.length) {
    const x = Math.min(debt[i].v, cred[j].v);
    if (Math.round(x) > 0) res.push({ from: debt[i].id, to: cred[j].id, amount: Math.round(x) });
    debt[i].v -= x; cred[j].v -= x;
    if (debt[i].v < 0.5) i++;
    if (cred[j].v < 0.5) j++;
  }
  return res;
}

function renderGroups() {
  const g = currentGroup();
  if (g) return renderGroupDetail(g);
  const cards = S.groups.map(g => `
    <div class="card group-card" data-id="${g.id}" data-act="open-group">
      <div class="g-name">👥 ${esc(g.name)}</div>
      <div class="muted small">${g.members.length} thành viên · ${g.expenses.length} khoản chi · Tổng ${money(sumAmt(g.expenses))}</div>
    </div>`).join('');
  return `
    ${cards}
    <div class="card hint">
      <span>${S.groups.length ? 'Tạo thêm nhóm mới' : '👥 Chia tiền đi chơi, tiền nhà, ăn uống chung… App tự tính ai nợ ai và gợi ý cách trả nhanh nhất.'}</span>
      <button class="btn primary" data-act="new-group">+ Tạo nhóm</button>
    </div>`;
}

function renderGroupDetail(g) {
  const { bal, paid } = groupBalances(g);
  const sugg = settleUp(bal);
  const total = sumAmt(g.expenses);

  const members = g.members.map(m => {
    const b = bal[m.id] || 0;
    const status = b > 0.5 ? `<span class="amt pos">Được nhận ${money(b)}</span>`
      : b < -0.5 ? `<span class="amt neg">Cần trả ${money(-b)}</span>`
      : `<span class="amt muted">Đã xong ✓</span>`;
    return `<div class="item" style="cursor:default">
      <span class="avatar">${esc((m.name.trim()[0] || '?').toUpperCase())}</span>
      <div class="item-main"><div class="item-title">${esc(m.name)}</div><div class="item-meta">Đã trả ${money(paid[m.id] || 0)}</div></div>
      ${status}</div>`;
  }).join('');

  const settleHTML = sugg.map(s => `
    <div class="settle">
      <div class="item-main"><strong>${esc(memberName(g, s.from))}</strong> → <strong>${esc(memberName(g, s.to))}</strong>
        <span class="neg" style="font-weight:600"> ${money(s.amount)}</span></div>
      <button class="btn small" data-act="settle" data-from="${s.from}" data-to="${s.to}" data-amount="${s.amount}">Đã trả</button>
    </div>`).join('');

  const history = [
    ...g.expenses.map(e => ({ ...e, kind: 'exp' })),
    ...g.settlements.map(s => ({ ...s, kind: 'set' })),
  ].sort((a, b) => b.date.localeCompare(a.date) || (b.created || 0) - (a.created || 0));

  const histHTML = history.map(h => h.kind === 'exp' ? `
    <div class="item" data-id="${h.id}" data-act="edit-gexp">
      <span class="tx-icon">🧾</span>
      <div class="item-main"><div class="item-title">${esc(h.title)}</div>
        <div class="item-meta">${shortDate(h.date)} · ${esc(memberName(g, h.payer))} trả · chia ${h.split.length === g.members.length ? 'cả nhóm' : h.split.length + ' người'}</div></div>
      <span class="amt">${money(h.amount)}</span>
    </div>` : `
    <div class="item" data-id="${h.id}" data-act="del-settle">
      <span class="tx-icon">🤝</span>
      <div class="item-main"><div class="item-title">${esc(memberName(g, h.from))} đã trả ${esc(memberName(g, h.to))}</div>
        <div class="item-meta">${shortDate(h.date)} · thanh toán nợ</div></div>
      <span class="amt pos">${money(h.amount)}</span>
    </div>`).join('');

  return `
  <div class="group-actions">
    <button class="btn small" data-act="groups-back">‹ Tất cả nhóm</button>
    <span style="flex:1"></span>
    <button class="btn small" data-act="share-group">🔗 Chia sẻ</button>
    <button class="btn small" data-act="edit-group">✏️ Sửa nhóm</button>
  </div>
  <div class="stats" style="grid-template-columns:repeat(2, minmax(0, 1fr))">
    <div class="stat"><span>Tổng chi của nhóm</span><strong>${money(total)}</strong></div>
    <div class="stat"><span>Trung bình mỗi người</span><strong>${money(g.members.length ? total / g.members.length : 0)}</strong></div>
  </div>
  <div class="money-layout">
    <div>
      <div class="card"><h3 style="margin-bottom:4px">👥 Thành viên</h3><div class="list">${members}</div></div>
      <div class="card"><h3 style="margin-bottom:4px">💡 Cách trả nợ nhanh nhất</h3>
        ${settleHTML || empty('Mọi người đã hòa, không ai nợ ai 🎉')}</div>
    </div>
    <div class="card"><h3>🧾 Lịch sử</h3><div class="list">${histHTML || empty('Chưa có khoản chi. Bấm nút + để thêm.')}</div></div>
  </div>`;
}

function openGroupForm(g) {
  const isNew = !g;
  const used = id => g && (g.expenses.some(e => e.payer === id || e.split.includes(id)) || g.settlements.some(s => s.from === id || s.to === id));
  const body = `
    <label>Tên nhóm<input name="name" required value="${esc(g?.name)}" placeholder="vd: Phòng trọ 302, Du lịch Đà Lạt" autocomplete="off"></label>
    ${g ? `<div class="field-label">Thành viên hiện tại</div>
      ${g.members.map(m => `<div class="member-edit"><input type="text" name="m_${m.id}" value="${esc(m.name)}">
        ${used(m.id) ? '<span class="muted small">có giao dịch</span>' : `<label class="check small"><input type="checkbox" name="rm_${m.id}"> Xóa</label>`}</div>`).join('')}` : ''}
    <label>${g ? 'Thêm thành viên mới' : 'Thành viên'} <span class="muted">(mỗi dòng một tên)</span>
      <textarea name="newMembers" rows="4" placeholder="Tôi&#10;An&#10;Bình">${g ? '' : 'Tôi\n'}</textarea></label>`;
  openModal(isNew ? 'Tạo nhóm mới' : 'Sửa nhóm', body, {
    onSubmit: fd => {
      const name = fd.get('name').trim();
      const newNames = fd.get('newMembers').split('\n').map(s => s.trim()).filter(Boolean);
      if (!name) return false;
      if (isNew) {
        if (newNames.length < 2) { alert('Nhóm cần ít nhất 2 thành viên'); return false; }
        const ng = { id: uid(), name, created: Date.now(), members: newNames.map(n => ({ id: uid(), name: n })), expenses: [], settlements: [] };
        S.groups.push(ng);
        save();
        go('groups', ng.id);
        toast('Đã tạo nhóm');
      } else {
        const members = g.members
          .filter(m => fd.get(`rm_${m.id}`) !== 'on')
          .map(m => ({ ...m, name: (fd.get(`m_${m.id}`) || '').trim() || m.name }))
          .concat(newNames.map(n => ({ id: uid(), name: n })));
        if (members.length < 2) { alert('Nhóm cần ít nhất 2 thành viên'); return false; }
        g.name = name;
        g.members = members;
        commit();
        toast('Đã lưu');
      }
    },
    deleteLabel: 'Xóa nhóm',
    onDelete: isNew ? null : () => { S.groups = S.groups.filter(x => x !== g); save(); go('groups'); toast('Đã xóa nhóm'); },
  });
}

function openGExpForm(g, e) {
  const isNew = !e;
  const cur = e || { date: todayISO(), split: g.members.map(m => m.id), payer: g.members[0]?.id };
  const body = `
    <label>Nội dung<input name="title" required value="${esc(cur.title)}" placeholder="vd: Ăn tối, tiền điện tháng 11" autocomplete="off"></label>
    <label>Số tiền<input name="amount" required inputmode="numeric" autocomplete="off" value="${cur.amount || ''}" placeholder="vd: 600k"></label>
    ${amountChips()}
    <div class="row">
      <label>Người trả<select name="payer">${g.members.map(m => `<option value="${m.id}"${m.id === cur.payer ? ' selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>
      <label>Ngày<input type="date" name="date" required value="${cur.date}"></label>
    </div>
    <div class="field-label" style="display:flex;justify-content:space-between">Chia đều cho
      <button type="button" class="chip" data-all>Chọn tất cả</button></div>
    <div class="split-list">${g.members.map(m => `<label class="check"><input type="checkbox" name="split" value="${m.id}"${cur.split.includes(m.id) ? ' checked' : ''}> ${esc(m.name)}</label>`).join('')}</div>
    <div class="preview" id="splitPreview"></div>`;
  openModal(isNew ? `Thêm khoản chi · ${g.name}` : 'Sửa khoản chi', body, {
    onOpen: f => {
      const upd = () => {
        const n = $$('[name=split]:checked', f).length;
        const a = parseAmount($('[name=amount]', f).value);
        $('#splitPreview', f).textContent = n && a ? `Mỗi người: ${money(a / n)} (${n} người)` : 'Nhập số tiền và chọn người để xem mỗi người trả bao nhiêu';
      };
      wireAmountChips(f, upd);
      $$('[name=split]', f).forEach(c => c.onchange = upd);
      $('[data-all]', f).onclick = () => {
        const boxes = $$('[name=split]', f);
        const allOn = boxes.every(b => b.checked);
        boxes.forEach(b => { b.checked = !allOn; });
        upd();
      };
      upd();
    },
    onSubmit: fd => {
      const amount = parseAmount(fd.get('amount'));
      const split = fd.getAll('split');
      if (!amount) { alert('Số tiền không hợp lệ'); return false; }
      if (!split.length) { alert('Chọn ít nhất 1 người để chia'); return false; }
      const d = { title: fd.get('title').trim(), amount, payer: fd.get('payer'), date: fd.get('date'), split };
      if (isNew) g.expenses.push({ id: uid(), created: Date.now(), ...d }); else Object.assign(e, d);
      commit();
      toast(isNew ? 'Đã thêm khoản chi' : 'Đã lưu');
    },
    onDelete: isNew ? null : () => { g.expenses = g.expenses.filter(x => x !== e); commit(); toast('Đã xóa'); },
  });
}

/* ---------- Chia sẻ nhóm qua link (không cần server) ---------- */
const b64url = bytes => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64url = str => {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, c => c.charCodeAt(0));
};
async function packData(obj) {
  const raw = new TextEncoder().encode(JSON.stringify(obj));
  if ('CompressionStream' in window) {
    try {
      const z = await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer();
      return 'z' + b64url(new Uint8Array(z));
    } catch { /* dùng bản không nén */ }
  }
  return 'p' + b64url(raw);
}
async function unpackData(str) {
  let bytes = unb64url(str.slice(1));
  if (str[0] === 'z') {
    bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

async function shareGroup(g) {
  const url = `${location.href.split('#')[0]}#import=${await packData({ v: 1, group: g })}`;
  const text = `Dữ liệu chi tiêu nhóm "${g.name}". Mở link để xem và cập nhật vào app.`;
  if (navigator.share) {
    try { await navigator.share({ title: `Nhóm ${g.name}`, text, url }); return; }
    catch (err) { if (err.name === 'AbortError') return; }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast('Đã sao chép link. Dán vào Zalo/Messenger để gửi cho nhóm.');
  } catch {
    prompt('Sao chép link này để gửi cho nhóm:', url);
  }
}

async function importFromLink(payload) {
  history.replaceState(null, '', location.pathname + location.search + '#groups');
  try {
    const { group } = await unpackData(payload);
    if (!group?.id || !Array.isArray(group.members) || !Array.isArray(group.expenses)) throw new Error('bad');
    const nG = normalize({ groups: [group] }).groups[0];
    const idx = S.groups.findIndex(x => x.id === nG.id);
    const msg = idx >= 0
      ? `Cập nhật nhóm "${nG.name}" bằng dữ liệu từ link?\n(Dữ liệu nhóm này trên máy bạn sẽ được thay bằng bản trong link: ${nG.expenses.length} khoản chi.)`
      : `Thêm nhóm "${nG.name}" (${nG.members.length} thành viên, ${nG.expenses.length} khoản chi) vào app?`;
    if (confirm(msg)) {
      if (idx >= 0) S.groups[idx] = nG; else S.groups.push(nG);
      save();
      toast('Đã nhập dữ liệu nhóm');
      go('groups', nG.id);
      return;
    }
  } catch {
    alert('Link không hợp lệ hoặc đã bị cắt mất một phần.');
  }
  readHash();
}

/* =====================================================================
   CÀI ĐẶT · Sao lưu
   ===================================================================== */
let installPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });

function openSettings() {
  const counts = `${S.tasks.length} công việc · ${S.tx.length} giao dịch · ${S.groups.length} nhóm`;
  const body = `
    <label>Giao diện<select name="theme">${opts({ auto: 'Tự động theo hệ thống', light: 'Sáng', dark: 'Tối' }, S.theme)}</select></label>
    ${installPrompt ? `<div class="settings-section"><h3>📲 Cài app</h3>
      <p>Cài lên máy để mở nhanh như app thật, dùng được cả khi không có mạng.</p>
      <button type="button" class="btn primary" data-s="install">Cài đặt app</button></div>` : ''}
    <div class="settings-section"><h3>💾 Sao lưu dữ liệu</h3>
      <p>Dữ liệu chỉ lưu trên trình duyệt của máy này (${counts}). Nên sao lưu định kỳ.
      Muốn chuyển dữ liệu sang máy khác thì tải file sao lưu ở máy này, rồi khôi phục ở máy kia.
      ${S.lastBackup ? `<br>Lần sao lưu gần nhất: ${new Date(S.lastBackup).toLocaleString('vi-VN')}` : ''}</p>
      <div class="btn-row">
        <button type="button" class="btn" data-s="export">⬇️ Tải file sao lưu</button>
        <button type="button" class="btn" data-s="import">⬆️ Khôi phục từ file</button>
        <input type="file" accept=".json,application/json" hidden id="importFile">
      </div></div>
    <div class="settings-section"><h3>🗑️ Xóa dữ liệu</h3>
      <p>Xóa toàn bộ công việc, chi tiêu và nhóm trên máy này.</p>
      <button type="button" class="btn danger" data-s="wipe">Xóa toàn bộ dữ liệu</button></div>`;
  openModal('Cài đặt', body, {
    submit: 'Xong',
    onSubmit: fd => { S.theme = fd.get('theme'); save(); applyTheme(); },
    onOpen: f => {
      $('[name=theme]', f).onchange = e => { S.theme = e.target.value; save(); applyTheme(); };
      $('[data-s=export]', f).onclick = exportData;
      $('[data-s=import]', f).onclick = () => $('#importFile', f).click();
      $('#importFile', f).onchange = e => importFile(e.target.files[0]);
      $('[data-s=wipe]', f).onclick = () => {
        if (confirm('Xóa TOÀN BỘ dữ liệu? Không thể hoàn tác.') && confirm('Bạn chắc chắn chứ?')) {
          S = defaultState(); commit(); applyTheme(); closeModal(); toast('Đã xóa toàn bộ dữ liệu');
        }
      };
      const ins = $('[data-s=install]', f);
      if (ins) ins.onclick = async () => { installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; closeModal(); };
    },
  });
}

function exportData() {
  S.lastBackup = Date.now();
  save();
  const blob = new Blob([JSON.stringify({ app: 'kehoach-chitieu', version: 1, exported: new Date().toISOString(), data: S }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `sao-luu-ke-hoach-${todayISO()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('Đã tải file sao lưu');
}

async function importFile(file) {
  if (!file) return;
  try {
    const obj = JSON.parse(await file.text());
    const data = obj.data || obj;
    if (!Array.isArray(data.tasks) && !Array.isArray(data.tx)) throw new Error('bad');
    const n = normalize(data);
    if (!confirm(`Khôi phục ${n.tasks.length} công việc, ${n.tx.length} giao dịch, ${n.groups.length} nhóm?\nDữ liệu hiện tại trên máy sẽ bị thay thế.`)) return;
    S = n;
    commit();
    applyTheme();
    closeModal();
    toast('Đã khôi phục dữ liệu');
  } catch {
    alert('File không hợp lệ.');
  }
}

/* =====================================================================
   Xử lý sự kiện chung
   ===================================================================== */
$('.sidebar').addEventListener('click', e => {
  const b = e.target.closest('.nav-btn');
  if (b) go(b.dataset.view);
});
$('#fab').addEventListener('click', () => VIEWS[UI.view].fab?.());
$('#btnSettings').addEventListener('click', openSettings);

$('#view').addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const id = el.closest('[data-id]')?.dataset.id;
  const g = currentGroup();
  switch (act) {
    case 'toggle': toggleTask(id); break;
    case 'edit-task': openTaskForm(S.tasks.find(x => x.id === id)); break;
    case 'add-tx': openTxForm({ date: el.dataset.date }); break;
    case 'edit-tx': openTxForm(S.tx.find(x => x.id === id)); break;
    case 'pick-date': try { el.showPicker?.(); } catch { /* trình duyệt cũ */ } break;
    case 'day-prev': UI.date = addDays(UI.date, -1); render(); break;
    case 'day-next': UI.date = addDays(UI.date, 1); render(); break;
    case 'day-today': UI.date = todayISO(); render(); break;
    case 'move-overdue': {
      const t = todayISO();
      S.tasks.forEach(x => { if (!x.done && x.date < t) x.date = t; });
      commit(); toast('Đã dời việc quá hạn sang hôm nay'); break;
    }
    case 'cal-prev': UI.calMonth = addMonths(UI.calMonth, -1); render(); break;
    case 'cal-next': UI.calMonth = addMonths(UI.calMonth, 1); render(); break;
    case 'cal-today': UI.date = todayISO(); UI.calMonth = UI.date.slice(0, 7); render(); break;
    case 'cal-pick':
      UI.date = el.dataset.date;
      UI.calMonth = UI.date.slice(0, 7);
      render();
      if (innerWidth < 1000) $('.detail-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      break;
    case 'filter': UI.taskFilter = el.dataset.f; render(); break;
    case 'tx-prev': UI.txMonth = addMonths(UI.txMonth, -1); render(); break;
    case 'tx-next': UI.txMonth = addMonths(UI.txMonth, 1); render(); break;
    case 'set-budget': openBudgetForm(); break;
    case 'new-group': openGroupForm(); break;
    case 'open-group': go('groups', id); break;
    case 'groups-back': go('groups'); break;
    case 'edit-group': if (g) openGroupForm(g); break;
    case 'share-group': if (g) shareGroup(g); break;
    case 'edit-gexp': if (g) openGExpForm(g, g.expenses.find(x => x.id === id)); break;
    case 'settle': {
      if (!g) break;
      const { from, to } = el.dataset, amount = Number(el.dataset.amount);
      if (confirm(`Xác nhận ${memberName(g, from)} đã trả ${memberName(g, to)} ${money(amount)}?`)) {
        g.settlements.push({ id: uid(), from, to, amount, date: todayISO(), created: Date.now() });
        commit(); toast('Đã ghi nhận thanh toán');
      }
      break;
    }
    case 'del-settle': {
      if (!g) break;
      const s = g.settlements.find(x => x.id === id);
      if (s && confirm(`Hủy ghi nhận "${memberName(g, s.from)} đã trả ${memberName(g, s.to)} ${money(s.amount)}"?`)) {
        g.settlements = g.settlements.filter(x => x !== s);
        commit();
      }
      break;
    }
  }
});

$('#view').addEventListener('submit', e => {
  if (!e.target.matches('.quick-add')) return;
  e.preventDefault();
  quickAdd(e.target.q.value, e.target.dataset.date);
});
$('#view').addEventListener('change', e => {
  if (e.target.matches('.date-overlay') && e.target.value) { UI.date = e.target.value; render(); }
});
$('#view').addEventListener('input', e => {
  if (e.target.dataset.act === 'task-search') { UI.taskQuery = e.target.value; $('#taskList').innerHTML = taskListHTML(); }
});

// Khi mở lại app sang ngày mới thì "Hôm nay" tự cập nhật
let lastToday = todayISO();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && todayISO() !== lastToday) {
    if (UI.date === lastToday) UI.date = todayISO();
    lastToday = todayISO();
    render();
  }
});

// Đồng bộ khi mở app ở nhiều tab
window.addEventListener('storage', e => { if (e.key === STORE_KEY) { S = load(); render(); } });

/* =====================================================================
   Khởi động
   ===================================================================== */
applyTheme();
readHash();
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
