'use strict';

/* =====================================================================
   Tiện ích chung
   ===================================================================== */
const STORE_KEY = 'kehoach-chitieu-v1'; // giữ nguyên để không mất dữ liệu cũ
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
const weekStart = iso => addDays(iso, -((parseISO(iso).getDay() + 6) % 7)); // Thứ Hai
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => `${Math.round(n).toLocaleString('vi-VN')} đ`;
const moneyShort = n => {
  const a = Math.abs(n);
  if (a >= 1e6) return `${String(+(n / 1e6).toFixed(a >= 1e7 ? 0 : 1)).replace('.', ',')}tr`;
  if (a >= 1e3) return `${Math.round(n / 1e3)}k`;
  return String(Math.round(n));
};
const sumAmt = arr => arr.reduce((s, x) => s + x.amount, 0);
const truncate = (s, n) => (s.length > n ? s.slice(0, n) + '…' : s);
const finePointer = matchMedia('(pointer: fine)').matches;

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
const dayWord = iso => (relName(iso) ? relName(iso).toLowerCase() : `ngày ${shortDate(iso)}`);
function greeting() {
  const h = new Date().getHours();
  return h < 11 ? 'Chào buổi sáng ☀️' : h < 13 ? 'Chào buổi trưa 🌤️' : h < 18 ? 'Chào buổi chiều 🌇' : 'Chào buổi tối 🌙';
}

/* =====================================================================
   Danh mục
   ===================================================================== */
const TASK_CATS = {
  work: ['💼', 'Công việc'], personal: ['🙂', 'Cá nhân'], study: ['📚', 'Học tập'],
  family: ['🏠', 'Gia đình'], health: ['💪', 'Sức khỏe'], other: ['📌', 'Khác'],
};
const PRIO = { high: 'Gấp', med: 'Vừa', low: 'Thấp' };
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
  try { return normalize(JSON.parse(localStorage.getItem(STORE_KEY))); }
  catch { return defaultState(); }
}
function normalize(data) {
  const s = Object.assign(defaultState(), data || {});
  for (const k of ['tasks', 'tx', 'groups']) if (!Array.isArray(s[k])) s[k] = [];
  s.groups.forEach(g => { g.members ||= []; g.expenses ||= []; g.settlements ||= []; });
  // Chuyển dữ liệu việc cũ (chỉ có done) sang dạng có trạng thái + thời gian kết thúc
  s.tasks.forEach(t => {
    t.status ||= t.done ? 'done' : 'todo';
    t.done = t.status === 'done';
    t.endDate ||= '';
    t.endTime ||= '';
  });
  return s;
}
let S = load();
let persistAsked = false;
function save() {
  localStorage.setItem(STORE_KEY, JSON.stringify(S));
  if (!persistAsked) { persistAsked = true; navigator.storage?.persist?.(); }
}
function commit() { save(); render(); }

/** Chụp lại dữ liệu trước khi xóa/sửa để có nút Hoàn tác */
const snapshot = () => JSON.stringify(S);
function undoToast(msg, snap) {
  toast(msg, { label: 'Hoàn tác', fn: () => { S = normalize(JSON.parse(snap)); commit(); toast('Đã hoàn tác'); } });
}

/* =====================================================================
   Giao diện: theme, toast, hộp thoại
   ===================================================================== */
const darkMQ = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const dark = S.theme === 'dark' || (S.theme === 'auto' && darkMQ.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('meta[name=theme-color]').content = dark ? '#0f1117' : '#f5f6fa';
}
darkMQ.addEventListener?.('change', applyTheme);

let toastTimer;
function toast(msg, action) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ''}`;
  if (action) t.querySelector('button').onclick = () => { t.classList.remove('show'); action.fn(); };
  t.classList.toggle('has-action', !!action);
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), action ? 5000 : 2200);
}

let modalSubmit = null;
function openModal(title, body, { submit = 'Lưu', onSubmit, onDelete, deleteLabel = 'Xóa', confirmDelete = false, onOpen, cls = '' } = {}) {
  const f = $('#modalForm');
  f.className = cls;
  f.innerHTML = `
    <div class="sheet-handle"></div>
    <div class="modal-head"><h2>${esc(title)}</h2><button type="button" class="icon-btn" data-close aria-label="Đóng">✕</button></div>
    <div class="modal-body">${body}</div>
    <div class="modal-foot">
      ${onDelete ? `<button type="button" class="btn danger" data-del>🗑 ${deleteLabel}</button>` : ''}
      <span class="spacer"></span>
      ${onSubmit ? `<button type="submit" class="btn primary big">${submit}</button>` : '<button type="button" class="btn" data-close>Đóng</button>'}
    </div>`;
  modalSubmit = onSubmit || null;
  $$('[data-close]', f).forEach(b => { b.onclick = closeModal; });
  const del = $('[data-del]', f);
  if (del) del.onclick = () => {
    if (confirmDelete && !confirm('Bạn chắc chắn muốn xóa?')) return;
    closeModal(); onDelete();
  };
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

/* ---------- Các ô chọn dạng nút bấm ---------- */
const radioChips = (name, items, sel, type = 'radio') => items.map(([v, label]) =>
  `<label class="opt"><input type="${type}" name="${name}" value="${esc(v)}"${(Array.isArray(sel) ? sel.includes(v) : v === sel) ? ' checked' : ''}><span>${label}</span></label>`).join('');

const iconGrid = (cats, sel) => Object.entries(cats).map(([k, [ic, nm]], i) =>
  `<label class="icon-opt"><input type="radio" name="cat" value="${k}"${(sel ? k === sel : i === 0) ? ' checked' : ''}><span class="ic">${ic}</span><span class="nm">${nm}</span></label>`).join('');

/** Ô nhập số tiền cỡ lớn, tự thêm dấu chấm hàng nghìn */
const amountBox = val => `
  <div class="amount-box"><input name="amount" class="amount-input" inputmode="numeric" autocomplete="off" placeholder="0" value="${val ? Number(val).toLocaleString('vi-VN') : ''}" aria-label="Số tiền"><span>đ</span></div>
  <div class="chips amount-chips">${[10, 20, 50, 100, 200, 500].map(k => `<button type="button" class="chip" data-add="${k * 1000}">+${k}k</button>`).join('')}<button type="button" class="chip ghost" data-clear>Xóa</button></div>`;
function wireAmount(f, onChange) {
  const inp = $('[name=amount]', f);
  inp.addEventListener('input', () => {
    if (/^[\d.,\s]*$/.test(inp.value)) {
      const d = inp.value.replace(/\D/g, '').slice(0, 13);
      inp.value = d ? Number(d).toLocaleString('vi-VN') : '';
    }
    onChange?.();
  });
  inp.addEventListener('blur', () => { const v = parseAmount(inp.value); if (v) inp.value = v.toLocaleString('vi-VN'); onChange?.(); });
  $$('[data-add]', f).forEach(b => b.onclick = () => {
    inp.value = ((parseAmount(inp.value) || 0) + Number(b.dataset.add)).toLocaleString('vi-VN');
    onChange?.();
  });
  $('[data-clear]', f).onclick = () => { inp.value = ''; onChange?.(); inp.focus(); };
}

/** Ô chọn ngày: chip nhanh + "Ngày khác" mở lịch */
function dateField(name, base, quick) {
  const items = [];
  const push = (v, l) => { if (!items.some(o => o[0] === v)) items.push([v, l]); };
  if (!quick.some(([v]) => v === base)) push(base, shortDate(base));
  quick.forEach(([v, l]) => push(v, l));
  items.push(['custom', '📅 Ngày khác']);
  return `<div class="opts">${radioChips(`${name}Q`, items, base)}</div>
    <input type="date" name="${name}" value="${base}" class="reveal" hidden>`;
}
function wireReveal(f, radioName, inputName) {
  const input = $(`[name=${inputName}]`, f);
  $$(`[name=${radioName}]`, f).forEach(r => r.addEventListener('change', () => {
    input.hidden = r.value !== 'custom';
    if (r.value === 'custom') { input.focus(); try { input.showPicker(); } catch { /* trình duyệt cũ */ } }
  }));
}
const pickVal = (fd, name) => (fd.get(`${name}Q`) === 'custom' ? fd.get(name) : fd.get(`${name}Q`));

/* =====================================================================
   Điều hướng
   ===================================================================== */
const UI = {
  view: 'day', date: todayISO(), calMonth: todayISO().slice(0, 7),
  taskFilter: 'pending', taskQuery: '', txMonth: todayISO().slice(0, 7), moneyDay: null, groupId: null,
};

const VIEWS = {
  day: { title: greeting, sub: () => `${WD_LONG[new Date().getDay()]}, ${dmy(todayISO())}`, render: renderDay, fab: 'menu' },
  calendar: { title: () => 'Lịch', render: renderCalendar, fab: 'menu' },
  tasks: { title: () => 'Công việc', render: renderTasks, fab: 'menu' },
  money: { title: () => 'Chi tiêu', render: renderMoney, fab: 'menu' },
  groups: {
    title: () => currentGroup()?.name || 'Chi tiêu nhóm',
    sub: () => (currentGroup() ? `${currentGroup().members.length} thành viên` : 'Chia tiền chung, tự tính ai nợ ai'),
    render: renderGroups,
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
  closeFabMenu();
  render();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', readHash);

function render() {
  const V = VIEWS[UI.view];
  $$('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.view === UI.view));
  $('#view').innerHTML = V.render();
  $('#title').textContent = V.title();
  const sub = V.sub?.() || '';
  $('#subtitle').textContent = sub;
  $('#subtitle').hidden = !sub;
  document.title = `${UI.view === 'day' ? 'Hôm nay' : V.title()} · PlanWise`;
  $('#fab').hidden = !V.fab;
}

/* ---------- Nút + (menu nhanh) ---------- */
function defaultDate() { return ['day', 'calendar'].includes(UI.view) ? UI.date : todayISO(); }
function openFabMenu() { $('#fabMenu').hidden = false; $('#fabBackdrop').hidden = false; $('#fab').classList.add('open'); }
function closeFabMenu() { $('#fabMenu').hidden = true; $('#fabBackdrop').hidden = true; $('#fab').classList.remove('open'); }
$('#fab').addEventListener('click', () => {
  const f = VIEWS[UI.view].fab;
  if (f !== 'menu') { f?.(); return; }
  $('#fabMenu').hidden ? openFabMenu() : closeFabMenu();
});
$('#fabBackdrop').addEventListener('click', closeFabMenu);
$('#fabMenu').addEventListener('click', e => {
  const b = e.target.closest('[data-new]');
  if (!b) return;
  closeFabMenu();
  const d = UI.view === 'money' && UI.moneyDay ? UI.moneyDay : defaultDate();
  if (b.dataset.new === 'task') openTaskForm({ date: defaultDate() });
  else openTxForm({ type: b.dataset.new, date: d });
});

/* =====================================================================
   CÔNG VIỆC
   ===================================================================== */
const byDateTime = (a, b) =>
  a.date.localeCompare(b.date) ||
  (a.time || '').localeCompare(b.time || '') ||
  (PRIO_RANK[a.priority] ?? 1) - (PRIO_RANK[b.priority] ?? 1);
/** Việc hiện trên mọi ngày từ ngày bắt đầu tới ngày kết thúc */
const endOf = t => (t.endDate && t.endDate > t.date ? t.endDate : t.date);
const coversDay = (t, iso) => t.date <= iso && iso <= endOf(t);
const tasksOn = iso => S.tasks.filter(t => coversDay(t, iso)).sort(byDateTime);
const CHECK_SVG = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

/* ---------- Trạng thái ---------- */
const STATUS = {
  todo: ['⚪', 'Chưa làm'],
  doing: ['🔵', 'Đang làm'],
  paused: ['⏸️', 'Tạm ngưng'],
  late: ['🔴', 'Trễ hạn'],
  done: ['✅', 'Hoàn thành'],
};
/** Hạn chót: giờ kết thúc, nếu không có thì cuối ngày kết thúc */
const deadlineOf = t => new Date(`${endOf(t)}T${t.endTime || '23:59'}:00`);
/** Trạng thái hiển thị: việc chưa xong, không tạm ngưng mà quá hạn thì tự thành "Trễ hạn" */
function statusOf(t) {
  const st = t.status || (t.done ? 'done' : 'todo');
  if (st === 'done' || st === 'paused') return st;
  if (st === 'late' || deadlineOf(t) < new Date()) return 'late';
  return st;
}
const isLate = t => statusOf(t) === 'late';
const isDone = t => statusOf(t) === 'done';
function setStatus(t, st) {
  if (st === 'done' && t.status !== 'done') t.prevStatus = t.status || 'todo';
  t.status = st;
  t.done = st === 'done';
  t.doneAt = t.done ? (t.doneAt || Date.now()) : null;
}
const statusPill = t => { const st = statusOf(t); const [ic, nm] = STATUS[st]; return `<span class="st-pill st-${st}">${ic} ${nm}</span>`; };

/** Chuỗi thời gian: "08:00 → 17:00", "30/11 08:00 → 02/12" ... */
function timeRange(t, iso) {
  const ddmm = d => { const x = parseISO(d); return `${pad(x.getDate())}/${pad(x.getMonth() + 1)}`; };
  const multi = endOf(t) !== t.date;
  const a = multi ? `${ddmm(t.date)}${t.time ? ' ' + t.time : ''}` : t.time;
  const b = multi ? `${ddmm(endOf(t))}${t.endTime ? ' ' + t.endTime : ''}` : t.endTime;
  if (a && b) return `${a} → ${b}`;
  if (a) return a;
  if (b) return `→ ${b}`;
  return '';
}

function taskItem(t, showDate = false) {
  const st = statusOf(t);
  const [ic, nm] = TASK_CATS[t.cat] || TASK_CATS.other;
  const range = timeRange(t);
  const meta = [
    statusPill(t),
    showDate && endOf(t) === t.date ? `<span>📅 ${shortDate(t.date)}</span>` : '',
    `<span>${ic} ${nm}</span>`,
    t.priority === 'high' ? '<span class="neg">🚩 Gấp</span>' : '',
    t.note ? `<span>📝 ${esc(truncate(t.note, 30))}</span>` : '',
  ].join('');
  return `<div class="task prio-${esc(t.priority)} is-${st}${st === 'done' ? ' done' : ''}" data-id="${t.id}">
    <button class="chk" data-act="toggle" aria-label="${st === 'done' ? 'Bỏ đánh dấu hoàn thành' : 'Đánh dấu hoàn thành'}">${CHECK_SVG}</button>
    <div class="task-body" data-act="edit-task">
      <div class="task-title">${esc(t.title)}</div>
      <div class="task-meta">${meta}</div>
    </div>
    ${range ? `<span class="time-pill${range.length > 6 ? ' wide' : ''}">${range}</span>` : ''}
  </div>`;
}

function openTaskForm(task = {}) {
  const isNew = !task.id;
  const base = task.date || defaultDate();
  const cur = isNew ? 'todo' : (task.status || (task.done ? 'done' : 'todo'));
  const autoLate = !isNew && cur !== 'late' && statusOf(task) === 'late';
  const body = `
    <input class="title-input" name="title" required value="${esc(task.title)}" placeholder="Bạn cần làm gì?" autocomplete="off" aria-label="Tên công việc">
    <div class="field"><div class="field-label">Trạng thái</div>
      <div class="opts status-opts">${radioChips('status', Object.entries(STATUS).map(([k, [i, n]]) => [k, `${i} ${n}`]), cur)}</div>
      ${autoLate ? '<p class="field-hint neg">⚠️ Đã quá thời gian kết thúc nên việc này đang hiện là <b>Trễ hạn</b>.</p>' : ''}</div>
    <div class="field"><div class="field-label">Bắt đầu</div>
      <div class="dt-row">
        <input type="date" name="date" required value="${base}" aria-label="Ngày bắt đầu">
        <input type="time" name="time" value="${task.time || ''}" aria-label="Giờ bắt đầu">
      </div></div>
    <div class="field"><div class="field-label">Kết thúc <span class="muted">(không bắt buộc)</span></div>
      <div class="dt-row">
        <input type="date" name="endDate" value="${task.endDate || ''}" aria-label="Ngày kết thúc">
        <input type="time" name="endTime" value="${task.endTime || ''}" aria-label="Giờ kết thúc">
      </div>
      <p class="field-hint">Để trống giờ là cả ngày. Việc kéo dài nhiều ngày sẽ hiện trên tất cả các ngày đó.</p></div>
    <div class="field"><div class="field-label">Mức ưu tiên</div>
      <div class="opts prio-opts">${radioChips('priority', [['low', '🟢 Thấp'], ['med', '🟡 Vừa'], ['high', '🔴 Gấp']], task.priority || 'med')}</div></div>
    <div class="field"><div class="field-label">Loại việc</div>
      <div class="opts">${radioChips('cat', Object.entries(TASK_CATS).map(([k, [i, n]]) => [k, `${i} ${n}`]), task.cat || 'work')}</div></div>
    <div class="field"><div class="field-label">Ghi chú</div>
      <textarea name="note" rows="2" placeholder="Chi tiết, link, địa điểm…">${esc(task.note)}</textarea></div>`;

  openModal(isNew ? 'Việc mới' : 'Sửa công việc', body, {
    submit: isNew ? 'Thêm việc' : 'Lưu',
    onOpen: f => {
      // Chọn giờ kết thúc mà chưa có ngày kết thúc thì lấy luôn ngày bắt đầu
      const sd = $('[name=date]', f), ed = $('[name=endDate]', f), et = $('[name=endTime]', f);
      et.addEventListener('change', () => { if (et.value && !ed.value) ed.value = sd.value; });
      sd.addEventListener('change', () => { if (ed.value && ed.value < sd.value) ed.value = sd.value; });
      if (isNew && finePointer) $('[name=title]', f).focus();
    },
    onSubmit: fd => {
      const d = {
        title: fd.get('title').trim(), date: fd.get('date'), time: fd.get('time') || '',
        endDate: fd.get('endDate') || '', endTime: fd.get('endTime') || '',
        priority: fd.get('priority'), cat: fd.get('cat'), note: fd.get('note').trim(),
      };
      if (!d.title) return false;
      if (!d.date) { alert('Hãy chọn ngày bắt đầu'); return false; }
      if (d.endTime && !d.endDate) d.endDate = d.date;
      if (d.endDate === d.date && !d.endTime) d.endDate = '';
      if (d.endDate && `${d.endDate}T${d.endTime || '23:59'}` < `${d.date}T${d.time || '00:00'}`) {
        alert('Thời gian kết thúc phải sau thời gian bắt đầu'); return false;
      }
      const target = isNew ? { id: uid(), created: Date.now() } : task;
      Object.assign(target, d);
      setStatus(target, fd.get('status'));
      if (isNew) { S.tasks.push(target); UI.date = d.date; }
      commit();
      toast(isNew ? `Đã thêm việc vào ${dayWord(d.date)}` : 'Đã lưu');
    },
    onDelete: isNew ? null : () => {
      const snap = snapshot();
      S.tasks = S.tasks.filter(x => x !== task);
      commit();
      undoToast('Đã xóa công việc', snap);
    },
  });
}

function toggleTask(id, el) {
  const t = S.tasks.find(x => x.id === id);
  if (!t) return;
  const snap = snapshot();
  const wasDone = isDone(t);
  if (wasDone) setStatus(t, t.prevStatus && t.prevStatus !== 'done' ? t.prevStatus : 'todo');
  else setStatus(t, 'done');
  save();
  const finish = () => {
    render();
    if (wasDone) { undoToast('Đã bỏ đánh dấu hoàn thành', snap); return; }
    const day = ['day', 'calendar'].includes(UI.view) ? UI.date : t.date;
    const left = tasksOn(day).filter(x => !isDone(x)).length;
    if (left === 0) toast(`🎉 Xong hết việc ${dayWord(day)}!`, { label: 'Hoàn tác', fn: () => { S = normalize(JSON.parse(snap)); commit(); } });
    else undoToast(`Hoàn thành · còn ${left} việc`, snap);
  };
  const row = el?.closest('.task');
  if (row && !wasDone) { row.classList.add('done', 'pop'); setTimeout(finish, 280); } else finish();
}

/** Thêm nhanh: "9:00 Họp nhóm", "9h-11h Họp nhóm", "14h30 Gọi khách !" (dấu ! = gấp) */
function quickAdd(text, date) {
  let s = text.trim();
  if (!s) return;
  let time = '', endTime = '', priority = 'med';
  const hm = '(\\d{1,2})(?:[:h](\\d{2})?)';
  const m = s.match(new RegExp(`^${hm}(?:\\s*[-–]\\s*${hm})?\\s+(.+)$`, 'i'));
  const valid = (h, mi) => +h < 24 && (!mi || +mi < 60);
  if (m && valid(m[1], m[2])) {
    time = `${pad(m[1])}:${m[2] || '00'}`;
    if (m[3] && valid(m[3], m[4])) endTime = `${pad(m[3])}:${m[4] || '00'}`;
    s = m[5];
  }
  if (s.endsWith('!')) { priority = 'high'; s = s.replace(/!+$/, '').trim(); }
  S.tasks.push({
    id: uid(), title: s, date, time, endDate: endTime ? date : '', endTime,
    priority, cat: 'work', note: '', status: 'todo', done: false, created: Date.now(),
  });
  commit();
  $(`.quick-add[data-date="${date}"] input`)?.focus();
}

/* =====================================================================
   Khối hiển thị dùng chung
   ===================================================================== */
const emptyState = (icon, title, text, btn = '') =>
  `<div class="empty-state"><div class="es-icon">${icon}</div><b>${title}</b>${text ? `<p>${text}</p>` : ''}${btn}</div>`;

const ring = (p, label) => `<span class="ring" style="--p:${Math.round(p * 100)}">${label}</span>`;

// Giờ của việc trong một ngày: chỉ ngày bắt đầu mới có giờ, các ngày sau tính là cả ngày
const timeOn = (t, iso) => (t.date === iso ? t.time : '');
const SECTIONS = [
  ['allday', '📌 Cả ngày', tm => !tm],
  ['morning', '☀️ Buổi sáng', tm => tm && tm < '12:00'],
  ['afternoon', '🌤️ Buổi chiều', tm => tm >= '12:00' && tm < '18:00'],
  ['evening', '🌙 Buổi tối', tm => tm >= '18:00'],
];

function dayTasksCard(iso) {
  const tasks = tasksOn(iso);
  const done = tasks.filter(isDone).length;
  const body = tasks.length
    ? SECTIONS.map(([, label, fn]) => {
      const list = tasks.filter(t => fn(timeOn(t, iso)));
      return list.length ? `<div class="sec-label">${label}</div>${list.map(t => taskItem(t)).join('')}` : '';
    }).join('')
    : emptyState('🌤️', 'Chưa có việc nào', 'Gõ vào ô phía trên rồi bấm Enter, hoặc bấm nút <b>+</b>.');
  return `<div class="card">
    <div class="card-head"><h3>Việc ${dayWord(iso)}</h3>${tasks.length ? `<span class="count-pill${done === tasks.length ? ' all' : ''}">${done}/${tasks.length} xong</span>` : ''}</div>
    <form class="quick-add" data-date="${iso}">
      <span class="qa-plus">+</span>
      <input name="q" placeholder="Thêm nhanh… vd: 9h Họp nhóm" autocomplete="off" enterkeyhint="done" aria-label="Thêm việc nhanh">
      <button class="btn primary small" type="submit">Thêm</button>
    </form>
    ${body}
  </div>`;
}

function dayMoneyCard(iso) {
  const txs = S.tx.filter(x => x.date === iso).sort((a, b) => (b.created || 0) - (a.created || 0));
  const spent = sumAmt(txs.filter(x => x.type === 'expense'));
  const income = sumAmt(txs.filter(x => x.type === 'income'));
  return `<div class="card">
    <div class="card-head"><h3>Thu chi ${dayWord(iso)}</h3>
      <span>${income ? `<b class="pos">+${money(income)}</b> ` : ''}${spent ? `<b class="neg">−${money(spent)}</b>` : ''}</span></div>
    ${txs.length ? `<div class="list">${txs.map(txItem).join('')}</div>` : emptyState('👛', 'Chưa ghi khoản nào', '')}
    <div class="btn-row two">
      <button class="btn soft-neg" data-act="add-tx" data-type="expense" data-date="${iso}">💸 Ghi khoản chi</button>
      <button class="btn soft-pos" data-act="add-tx" data-type="income" data-date="${iso}">💰 Ghi khoản thu</button>
    </div>
  </div>`;
}

/* =====================================================================
   Trang HÔM NAY
   ===================================================================== */
function weekStrip(iso) {
  // Ngày đang chọn luôn ở chính giữa (3 ngày trước, 3 ngày sau)
  const t = todayISO();
  const days = Array.from({ length: 7 }, (_, i) => addDays(iso, i - 3));
  return `<div class="week">
    <button class="icon-btn step-btn" data-act="day-step" data-step="-1" aria-label="Ngày trước (nhấn giữ để lùi nhanh)">‹</button>
    <div class="week-days">${days.map(d => {
      const ts = S.tasks.filter(x => coversDay(x, d));
      const pending = ts.filter(x => !isDone(x)).length;
      const spent = S.tx.some(x => x.date === d && x.type === 'expense');
      const dd = parseISO(d);
      return `<button class="wd${d === iso ? ' sel' : ''}${d === t ? ' today' : ''}" data-act="pick-day" data-date="${d}" aria-label="${dayTitle(d)}">
        <span class="wd-name">${WD_SHORT[dd.getDay()]}</span>
        <span class="wd-num">${dd.getDate()}</span>
        <span class="wd-dots">${pending ? '<i class="d-task"></i>' : ts.length ? '<i class="d-done"></i>' : ''}${spent ? '<i class="d-spend"></i>' : ''}</span>
      </button>`;
    }).join('')}</div>
    <button class="icon-btn step-btn" data-act="day-step" data-step="1" aria-label="Ngày sau (nhấn giữ để tiến nhanh)">›</button>
  </div>`;
}

function renderDay() {
  const iso = UI.date, t = todayISO();
  const tasks = tasksOn(iso);
  const done = tasks.filter(isDone).length;
  const spentDay = sumAmt(S.tx.filter(x => x.date === iso && x.type === 'expense'));
  const ym = t.slice(0, 7);
  const spentMonth = sumAmt(S.tx.filter(x => x.date.startsWith(ym) && x.type === 'expense'));
  const left = S.budget - spentMonth;
  const overdue = S.tasks.filter(isLate);

  return `
  <div class="tiles">
    <button class="tile" data-act="scroll-tasks">
      ${ring(tasks.length ? done / tasks.length : 0, tasks.length ? `${done}/${tasks.length}` : '0')}
      <span class="tile-text"><span class="tile-label">Việc ${dayWord(iso)}</span><strong>${tasks.length ? (done === tasks.length ? 'Xong hết 🎉' : `Còn ${tasks.length - done} việc`) : 'Trống'}</strong></span>
    </button>
    <button class="tile" data-act="goto" data-view="money">
      <span class="tile-ic neg-bg">💸</span>
      <span class="tile-text"><span class="tile-label">Đã chi ${dayWord(iso)}</span><strong>${spentDay ? money(spentDay) : '0 đ'}</strong></span>
    </button>
    <button class="tile" data-act="${S.budget ? 'goto' : 'set-budget'}" data-view="money">
      <span class="tile-ic ${S.budget && left < 0 ? 'neg-bg' : 'pos-bg'}">🎯</span>
      <span class="tile-text"><span class="tile-label">${S.budget ? 'Ngân sách tháng còn' : 'Ngân sách tháng'}</span>
      <strong class="${S.budget && left < 0 ? 'neg' : ''}">${S.budget ? (left < 0 ? `Vượt ${moneyShort(-left)}` : money(left)) : 'Bấm để đặt'}</strong></span>
    </button>
  </div>

  <div class="card week-card">
    <div class="week-head">
      <label class="month-pick">📅 ${monthLabel(iso.slice(0, 7))} ▾
        <input type="date" class="date-overlay" value="${iso}" data-act="pick-date" aria-label="Chọn ngày bất kỳ"></label>
      ${iso !== t ? '<button class="btn small" data-act="day-today">↩ Về hôm nay</button>' : ''}
    </div>
    ${weekStrip(iso)}
  </div>

  ${overdue.length ? `
  <div class="banner">
    <span>⚠️ <b>${overdue.length} việc trễ hạn</b> chưa hoàn thành</span>
    <span class="banner-actions">
      <button class="btn small" data-act="show-overdue">Xem</button>
      <button class="btn small primary" data-act="move-overdue">Dời sang hôm nay</button>
    </span>
  </div>` : ''}

  <div class="grid2" id="dayTasks">${dayTasksCard(iso)}${dayMoneyCard(iso)}</div>`;
}

/* =====================================================================
   Trang LỊCH
   ===================================================================== */
function renderCalendar() {
  const ym = UI.calMonth;
  const [y, m] = ym.split('-').map(Number);
  const startOffset = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const rows = Math.ceil((startOffset + daysInMonth(ym)) / 7);
  const t = todayISO();

  const taskMap = {}, spendMap = {};
  const first = addDays(`${ym}-01`, -startOffset), last = addDays(first, rows * 7 - 1);
  for (const x of S.tasks) {
    // đánh dấu mọi ngày mà việc kéo dài qua (trong khoảng đang hiển thị)
    let d = x.date < first ? first : x.date;
    const end = endOf(x) > last ? last : endOf(x);
    for (; d <= end; d = addDays(d, 1)) { const o = (taskMap[d] ||= { n: 0, done: 0 }); o.n++; if (isDone(x)) o.done++; }
  }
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
      ${tm ? `<span class="cal-tasks${allDone ? ' all-done' : ''}">${allDone ? '✓' : `${tm.n - tm.done} việc`}</span>` : ''}
      ${sp ? `<span class="cal-spend">−${moneyShort(sp)}</span>` : ''}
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
      </div>
      <div class="cal-grid cal-head">${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(x => `<div>${x}</div>`).join('')}</div>
      <div class="cal-grid">${cells}</div>
      <div class="cal-sum">
        <span>✅ ${mTasks.filter(isDone).length}/${mTasks.length} việc xong</span>
        <span>💸 Đã chi ${money(mSpend)}</span>
        ${ym !== t.slice(0, 7) || UI.date !== t ? '<button class="btn small" data-act="cal-today">Về hôm nay</button>' : ''}
      </div>
    </div>
    <div>
      <h2 class="detail-title">${dayTitle(UI.date)}</h2>
      ${dayTasksCard(UI.date)}
      ${dayMoneyCard(UI.date)}
    </div>
  </div>`;
}

/* =====================================================================
   Trang CÔNG VIỆC
   ===================================================================== */
const TASK_FILTERS = {
  pending: ['Chưa xong', t => !isDone(t)],
  doing: ['🔵 Đang làm', t => statusOf(t) === 'doing'],
  todo: ['⚪ Chưa làm', t => statusOf(t) === 'todo'],
  late: ['🔴 Trễ hạn', isLate],
  paused: ['⏸️ Tạm ngưng', t => statusOf(t) === 'paused'],
  done: ['✅ Hoàn thành', isDone],
  all: ['Tất cả', () => true],
};
function renderTasks() {
  if (!TASK_FILTERS[UI.taskFilter]) UI.taskFilter = 'pending';
  const chips = Object.entries(TASK_FILTERS).map(([k, [label, fn]]) =>
    `<button class="chip${UI.taskFilter === k ? ' active' : ''}${k === 'late' ? ' warn' : ''}" data-act="filter" data-f="${k}">${label}<span class="count">${S.tasks.filter(fn).length}</span></button>`).join('');
  return `
  <div class="toolbar">
    <input type="search" class="search" placeholder="🔍 Tìm công việc…" value="${esc(UI.taskQuery)}" data-act="task-search">
    <div class="chips">${chips}</div>
  </div>
  <div id="taskList">${taskListHTML()}</div>`;
}
function taskListHTML() {
  const q = UI.taskQuery.trim().toLowerCase();
  const list = S.tasks.filter(TASK_FILTERS[UI.taskFilter][1])
    .filter(t => !q || `${t.title} ${t.note || ''}`.toLowerCase().includes(q))
    .sort(byDateTime);
  if (UI.taskFilter === 'done') list.reverse();
  if (!list.length) {
    return `<div class="card">${q ? emptyState('🔍', 'Không tìm thấy', 'Thử từ khóa khác xem.')
      : UI.taskFilter === 'late' ? emptyState('👏', 'Không có việc trễ hạn', 'Bạn đang làm rất tốt!')
      : emptyState('📋', 'Chưa có công việc', 'Bấm nút <b>+</b> để thêm việc đầu tiên.')}</div>`;
  }
  const byDate = {};
  list.forEach(t => (byDate[t.date] ||= []).push(t));
  const t0 = todayISO();
  return `<div class="card">${Object.entries(byDate).map(([d, ts]) => `
    <div class="sec-label${ts.some(isLate) ? ' neg' : ''}"><span>${dayTitle(d)}</span><span>${ts.filter(isDone).length}/${ts.length}</span></div>
    ${ts.map(t => taskItem(t)).join('')}`).join('')}</div>`;
}

/* =====================================================================
   CHI TIÊU CÁ NHÂN
   ===================================================================== */
function txItem(x) {
  const inc = x.type === 'income';
  const [ic, nm] = catOf(x);
  return `<div class="item tx" data-id="${x.id}" data-act="edit-tx">
    <span class="tx-icon ${inc ? 'pos-bg' : ''}">${ic}</span>
    <div class="item-main"><div class="item-title">${esc(x.note || nm)}</div><div class="item-meta">${nm}</div></div>
    <span class="amt ${inc ? 'pos' : 'neg'}">${inc ? '+' : '−'}${money(x.amount)}</span>
  </div>`;
}

function openTxForm(tx = {}) {
  const isNew = !tx.id;
  const type = tx.type || 'expense';
  const t = todayISO();
  const base = tx.date || t;
  const body = `
    <div class="seg type-seg">
      <label class="seg-exp"><input type="radio" name="type" value="expense"${type === 'expense' ? ' checked' : ''}><span>💸 Khoản chi</span></label>
      <label class="seg-inc"><input type="radio" name="type" value="income"${type === 'income' ? ' checked' : ''}><span>💰 Khoản thu</span></label>
    </div>
    ${amountBox(tx.amount)}
    <div class="field"><div class="field-label">Danh mục</div>
      <div class="icon-grid" id="catGrid">${iconGrid(type === 'income' ? INC_CATS : EXP_CATS, tx.cat)}</div></div>
    <div class="field"><div class="field-label">Ngày</div>
      ${dateField('date', base, [[t, 'Hôm nay'], [addDays(t, -1), 'Hôm qua']])}</div>
    <div class="field"><div class="field-label">Ghi chú</div>
      <input name="note" value="${esc(tx.note)}" placeholder="vd: Cà phê với khách" autocomplete="off"></div>`;
  const label = ty => (isNew ? (ty === 'income' ? 'Lưu khoản thu' : 'Lưu khoản chi') : 'Lưu');
  openModal(isNew ? 'Ghi thu chi' : 'Sửa thu chi', body, {
    submit: label(type),
    cls: type === 'income' ? 'is-income' : 'is-expense',
    onOpen: f => {
      wireAmount(f);
      wireReveal(f, 'dateQ', 'date');
      $$('[name=type]', f).forEach(r => r.onchange = () => {
        $('#catGrid', f).innerHTML = iconGrid(r.value === 'income' ? INC_CATS : EXP_CATS);
        f.className = r.value === 'income' ? 'is-income' : 'is-expense';
        $('[type=submit]', f).textContent = label(r.value);
      });
      if (isNew && finePointer) $('[name=amount]', f).focus();
    },
    onSubmit: fd => {
      const amount = parseAmount(fd.get('amount'));
      if (!amount) { alert('Hãy nhập số tiền'); return false; }
      const d = { type: fd.get('type'), amount, cat: fd.get('cat'), date: pickVal(fd, 'date'), note: fd.get('note').trim() };
      if (!d.date) { alert('Hãy chọn ngày'); return false; }
      if (isNew) S.tx.push({ id: uid(), created: Date.now(), ...d }); else Object.assign(tx, d);
      commit();
      toast(isNew ? `Đã ghi ${d.type === 'income' ? '+' : '−'}${money(amount)}` : 'Đã lưu');
    },
    onDelete: isNew ? null : () => {
      const snap = snapshot();
      S.tx = S.tx.filter(x => x !== tx);
      commit();
      undoToast('Đã xóa giao dịch', snap);
    },
  });
}

/** Số tiền kèm dấu: +1.200.000 đ / −75.000 đ / 0 đ */
const signedMoney = n => `${n > 0 ? '+' : n < 0 ? '−' : ''}${money(Math.abs(n))}`;
const signedShort = n => `${n > 0 ? '+' : n < 0 ? '−' : ''}${moneyShort(Math.abs(n))}`;
const signCls = n => (n > 0 ? 'pos' : n < 0 ? 'neg' : 'muted');

function renderMoney() {
  const ym = UI.txMonth, t = todayISO();
  if (!UI.moneyDay || !UI.moneyDay.startsWith(ym)) UI.moneyDay = t.startsWith(ym) ? t : `${ym}-01`;
  const txs = S.tx.filter(x => x.date.startsWith(ym));
  const exp = sumAmt(txs.filter(x => x.type === 'expense'));
  const inc = sumAmt(txs.filter(x => x.type === 'income'));
  const net = inc - exp;

  // Ngân sách
  const budget = S.budget || 0;
  const left = budget - exp;
  const pct = budget ? Math.min(100, (exp / budget) * 100) : 0;
  const budgetTile = budget
    ? `<button class="stat stat-btn" data-act="set-budget">
        <span>🎯 Ngân sách tháng</span><strong>${money(budget)}</strong>
        <div class="progress mini ${pct >= 100 ? 'over' : pct >= 80 ? 'near' : ''}"><span style="width:${pct}%"></span></div>
        <small class="${left < 0 ? 'neg' : 'pos'}">${left < 0 ? `Vượt ${money(-left)}` : `Còn ${money(left)}`}</small>
      </button>`
    : `<button class="stat stat-btn" data-act="set-budget"><span>🎯 Ngân sách tháng</span><strong class="muted">Chưa đặt</strong><small class="link">Bấm để đặt</small></button>`;

  // Tổng kết từng ngày
  const byDay = {};
  for (const x of txs) {
    const o = (byDay[x.date] ||= { inc: 0, exp: 0 });
    o[x.type === 'income' ? 'inc' : 'exp'] += x.amount;
  }
  const [y, m] = ym.split('-').map(Number);
  const offset = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const nDays = daysInMonth(ym);
  let cells = '<span class="mcal-blank"></span>'.repeat(offset);
  for (let day = 1; day <= nDays; day++) {
    const iso = `${ym}-${pad(day)}`;
    const o = byDay[iso];
    const dn = o ? o.inc - o.exp : 0;
    const cls = ['mcal-cell', iso === t && 'today', iso === UI.moneyDay && 'selected', iso > t && 'future', parseISO(iso).getDay() === 0 && 'sun']
      .filter(Boolean).join(' ');
    cells += `<button class="${cls}" data-act="money-pick" data-date="${iso}" aria-label="${dmy(iso)}${o ? ': ' + signedMoney(dn) : ''}">
      <span class="mcal-num">${day}</span>
      ${o ? `<span class="mcal-net ${signCls(dn)}">${signedShort(dn)}</span>` : ''}
    </button>`;
  }

  const sel = UI.moneyDay;
  const so = byDay[sel];
  const selNet = so ? so.inc - so.exp : 0;

  return `
  <div class="month-nav standalone">
    <button class="icon-btn" data-act="tx-prev" aria-label="Tháng trước">‹</button>
    <strong>${monthLabel(ym)}</strong>
    <button class="icon-btn" data-act="tx-next" aria-label="Tháng sau">›</button>
  </div>
  <div class="stats four">
    ${budgetTile}
    <div class="stat"><span>💰 Thu</span><strong class="pos">${inc ? '+' : ''}${money(inc)}</strong></div>
    <div class="stat"><span>💸 Chi</span><strong class="neg">${exp ? '−' : ''}${money(exp)}</strong></div>
    <div class="stat"><span>🧮 Tổng kết</span><strong class="${signCls(net)}">${signedMoney(net)}</strong></div>
  </div>
  <div class="money-layout">
    <div class="card">
      <div class="card-head"><h3>📅 Thu chi theo ngày</h3>
        ${!t.startsWith(ym) ? '<button class="btn small" data-act="tx-today">Về tháng này</button>' : ''}</div>
      <div class="cal-grid cal-head">${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(x => `<div>${x}</div>`).join('')}</div>
      <div class="cal-grid mcal">${cells}</div>
      <div class="mcal-legend"><span><i class="pos-dot"></i>Thu nhiều hơn chi</span><span><i class="neg-dot"></i>Chi nhiều hơn thu</span></div>
    </div>
    <div id="moneyDay">
      <h2 class="detail-title">${dayTitle(sel)}${so ? ` <span class="${signCls(selNet)}">${signedMoney(selNet)}</span>` : ''}</h2>
      ${dayMoneyCard(sel)}
    </div>
  </div>`;
}

function openBudgetForm() {
  openModal('Ngân sách mỗi tháng', `
    <p class="muted small" style="margin-top:0">Số tiền tối đa bạn muốn chi trong một tháng. Để trống để tắt.</p>
    ${amountBox(S.budget)}`, {
    submit: 'Lưu ngân sách',
    onOpen: f => {
      $('.amount-chips', f).innerHTML = [3, 5, 8, 10, 15, 20].map(n => `<button type="button" class="chip" data-set="${n * 1e6}">${n}tr</button>`).join('') +
        '<button type="button" class="chip ghost" data-clear>Xóa</button>';
      wireAmount(f);
      $$('[data-set]', f).forEach(b => b.onclick = () => { $('[name=amount]', f).value = Number(b.dataset.set).toLocaleString('vi-VN'); });
    },
    onSubmit: fd => {
      const v = fd.get('amount').trim();
      if (!v) { S.budget = 0; commit(); toast('Đã tắt ngân sách'); return; }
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
const initial = name => esc((String(name).trim()[0] || '?').toUpperCase());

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
  const cards = S.groups.map(g => {
    const { bal } = groupBalances(g);
    const open = Object.values(bal).filter(v => Math.abs(v) > 0.5).length;
    return `<button class="card group-card" data-id="${g.id}" data-act="open-group">
      <span class="ava-stack">${g.members.slice(0, 4).map(m => `<i>${initial(m.name)}</i>`).join('')}</span>
      <span class="group-info"><span class="g-name">${esc(g.name)}</span>
        <span class="muted small">${g.members.length} người · ${g.expenses.length} khoản · ${money(sumAmt(g.expenses))}</span></span>
      <span class="g-status ${open ? 'neg' : 'pos'}">${open ? 'Chưa trả hết' : 'Đã xong ✓'}</span>
    </button>`;
  }).join('');
  return `
    ${S.groups.length ? cards : emptyState('👥', 'Chia tiền nhóm thật dễ',
      'Đi chơi, ở ghép, ăn chung… Ghi ai đã trả, app tự tính ai nợ ai và cách trả nhanh nhất. Gửi link cho cả nhóm cùng xem.')}
    <button class="btn primary block big" data-act="new-group">+ Tạo nhóm mới</button>`;
}

function renderGroupDetail(g) {
  const { bal, paid } = groupBalances(g);
  const sugg = settleUp(bal);
  const total = sumAmt(g.expenses);

  const members = g.members.map(m => {
    const b = bal[m.id] || 0;
    const status = b > 0.5 ? `<span class="amt pos">Được nhận<br>${money(b)}</span>`
      : b < -0.5 ? `<span class="amt neg">Cần trả<br>${money(-b)}</span>`
      : '<span class="amt muted">Đã xong ✓</span>';
    return `<div class="item static">
      <span class="avatar">${initial(m.name)}</span>
      <div class="item-main"><div class="item-title">${esc(m.name)}</div><div class="item-meta">Đã trả ${money(paid[m.id] || 0)}</div></div>
      ${status}</div>`;
  }).join('');

  const settleHTML = sugg.map(s => `
    <div class="settle">
      <span class="avatar sm">${initial(memberName(g, s.from))}</span>
      <div class="item-main"><b>${esc(memberName(g, s.from))}</b> trả <b>${esc(memberName(g, s.to))}</b><div class="neg"><b>${money(s.amount)}</b></div></div>
      <button class="btn small primary" data-act="settle" data-from="${s.from}" data-to="${s.to}" data-amount="${s.amount}">✓ Đã trả</button>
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
      <span class="tx-icon pos-bg">🤝</span>
      <div class="item-main"><div class="item-title">${esc(memberName(g, h.from))} đã trả ${esc(memberName(g, h.to))}</div>
        <div class="item-meta">${shortDate(h.date)} · bấm để hủy</div></div>
      <span class="amt pos">${money(h.amount)}</span>
    </div>`).join('');

  return `
  <div class="group-actions">
    <button class="btn small" data-act="groups-back">‹ Các nhóm</button>
    <span class="spacer"></span>
    <button class="btn small" data-act="share-group">🔗 Gửi cho nhóm</button>
    <button class="btn small" data-act="edit-group">✏️ Sửa</button>
  </div>
  <div class="stats two">
    <div class="stat"><span>Tổng chi của nhóm</span><strong>${money(total)}</strong></div>
    <div class="stat"><span>Trung bình mỗi người</span><strong>${money(g.members.length ? total / g.members.length : 0)}</strong></div>
  </div>
  <div class="money-layout">
    <div>
      <div class="card"><div class="card-head"><h3>💡 Cần trả</h3></div>
        ${settleHTML || emptyState('🎉', 'Không ai nợ ai', g.expenses.length ? 'Cả nhóm đã thanh toán xong.' : 'Bấm nút <b>+</b> để ghi khoản chi đầu tiên.')}</div>
      <div class="card"><div class="card-head"><h3>👥 Thành viên</h3></div><div class="list">${members}</div></div>
    </div>
    <div class="card"><div class="card-head"><h3>🧾 Lịch sử</h3></div>
      ${histHTML ? `<div class="list">${histHTML}</div>` : emptyState('🧾', 'Chưa có khoản chi', '')}</div>
  </div>`;
}

function openGroupForm(g) {
  const isNew = !g;
  const used = id => g && (g.expenses.some(e => e.payer === id || e.split.includes(id)) || g.settlements.some(s => s.from === id || s.to === id));
  const body = `
    <input class="title-input" name="name" required value="${esc(g?.name)}" placeholder="Tên nhóm (vd: Du lịch Đà Lạt)" autocomplete="off" aria-label="Tên nhóm">
    ${g ? `<div class="field"><div class="field-label">Thành viên hiện tại</div>
      ${g.members.map(m => `<div class="member-edit"><span class="avatar sm">${initial(m.name)}</span><input type="text" name="m_${m.id}" value="${esc(m.name)}">
        ${used(m.id) ? '<span class="muted small">có giao dịch</span>' : `<label class="opt"><input type="checkbox" name="rm_${m.id}"><span>Xóa</span></label>`}</div>`).join('')}</div>` : ''}
    <div class="field"><div class="field-label">${g ? 'Thêm thành viên' : 'Thành viên'} <span class="muted">(mỗi dòng một tên)</span></div>
      <textarea name="newMembers" rows="4" placeholder="Tôi&#10;An&#10;Bình">${g ? '' : 'Tôi\n'}</textarea></div>`;
  openModal(isNew ? 'Tạo nhóm mới' : 'Sửa nhóm', body, {
    submit: isNew ? 'Tạo nhóm' : 'Lưu',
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
        toast('Đã tạo nhóm. Bấm + để ghi khoản chi.');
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
    confirmDelete: true,
    onDelete: isNew ? null : () => {
      const snap = snapshot();
      S.groups = S.groups.filter(x => x !== g);
      save();
      go('groups');
      undoToast('Đã xóa nhóm', snap);
    },
  });
}

function openGExpForm(g, e) {
  const isNew = !e;
  const cur = e || { date: todayISO(), split: g.members.map(m => m.id), payer: g.members[0]?.id };
  const t = todayISO();
  const people = (type, name, sel) => g.members.map(m =>
    `<label class="opt person"><input type="${type}" name="${name}" value="${m.id}"${(type === 'radio' ? m.id === sel : sel.includes(m.id)) ? ' checked' : ''}><span><i>${initial(m.name)}</i>${esc(m.name)}</span></label>`).join('');
  const body = `
    <input class="title-input" name="title" required value="${esc(cur.title)}" placeholder="Chi cho việc gì? (vd: Ăn tối)" autocomplete="off" aria-label="Nội dung">
    ${amountBox(cur.amount)}
    <div class="field"><div class="field-label">Ai trả tiền?</div><div class="opts">${people('radio', 'payer', cur.payer)}</div></div>
    <div class="field"><div class="field-label" style="display:flex;justify-content:space-between;align-items:center">Chia đều cho ai?
      <button type="button" class="chip" data-all>Chọn tất cả</button></div>
      <div class="opts">${people('checkbox', 'split', cur.split)}</div></div>
    <div class="preview" id="splitPreview"></div>
    <div class="field"><div class="field-label">Ngày</div>${dateField('date', cur.date, [[t, 'Hôm nay'], [addDays(t, -1), 'Hôm qua']])}</div>`;
  openModal(isNew ? 'Ghi khoản chi nhóm' : 'Sửa khoản chi', body, {
    submit: isNew ? 'Thêm khoản chi' : 'Lưu',
    onOpen: f => {
      const upd = () => {
        const n = $$('[name=split]:checked', f).length;
        const a = parseAmount($('[name=amount]', f).value);
        $('#splitPreview', f).innerHTML = n && a ? `👉 Mỗi người <b>${money(a / n)}</b> (${n} người)` : 'Nhập số tiền và chọn người để xem mỗi người trả bao nhiêu';
      };
      wireAmount(f, upd);
      wireReveal(f, 'dateQ', 'date');
      $$('[name=split]', f).forEach(c => c.onchange = upd);
      $('[data-all]', f).onclick = () => {
        const boxes = $$('[name=split]', f);
        const allOn = boxes.every(b => b.checked);
        boxes.forEach(b => { b.checked = !allOn; });
        upd();
      };
      upd();
      if (isNew && finePointer) $('[name=title]', f).focus();
    },
    onSubmit: fd => {
      const amount = parseAmount(fd.get('amount'));
      const split = fd.getAll('split');
      if (!amount) { alert('Hãy nhập số tiền'); return false; }
      if (!split.length) { alert('Chọn ít nhất 1 người để chia'); return false; }
      const d = { title: fd.get('title').trim(), amount, payer: fd.get('payer'), date: pickVal(fd, 'date'), split };
      if (isNew) g.expenses.push({ id: uid(), created: Date.now(), ...d }); else Object.assign(e, d);
      commit();
      toast(isNew ? 'Đã thêm khoản chi' : 'Đã lưu');
    },
    onDelete: isNew ? null : () => {
      const snap = snapshot();
      g.expenses = g.expenses.filter(x => x !== e);
      commit();
      undoToast('Đã xóa khoản chi', snap);
    },
  });
}

/* ---------- Chia sẻ nhóm qua link (không cần server) ---------- */
const b64url = bytes => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64url = str => Uint8Array.from(atob(str.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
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
    <div class="field"><div class="field-label">Giao diện</div>
      <div class="opts">${radioChips('theme', [['auto', '🌗 Theo máy'], ['light', '☀️ Sáng'], ['dark', '🌙 Tối']], S.theme)}</div></div>
    ${installPrompt ? `<div class="settings-section"><h3>📲 Cài app</h3>
      <p>Cài lên máy để mở nhanh như app thật, dùng được cả khi không có mạng.</p>
      <button type="button" class="btn primary" data-s="install">Cài đặt app</button></div>` : ''}
    <div class="settings-section"><h3>💾 Sao lưu dữ liệu</h3>
      <p>Dữ liệu chỉ lưu trên trình duyệt của máy này (${counts}). Nên sao lưu định kỳ.
      Muốn chuyển sang máy khác: tải file sao lưu ở máy này, rồi khôi phục ở máy kia.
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
    onOpen: f => {
      $$('[name=theme]', f).forEach(r => r.onchange = () => { S.theme = r.value; save(); applyTheme(); });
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
  a.download = `planwise-backup-${todayISO()}.json`;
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
$('#btnSettings').addEventListener('click', openSettings);

$('#view').addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const id = el.closest('[data-id]')?.dataset.id;
  const g = currentGroup();
  switch (act) {
    case 'toggle': toggleTask(id, el); break;
    case 'edit-task': openTaskForm(S.tasks.find(x => x.id === id)); break;
    case 'add-tx': openTxForm({ type: el.dataset.type || 'expense', date: el.dataset.date || defaultDate() }); break;
    case 'edit-tx': openTxForm(S.tx.find(x => x.id === id)); break;
    case 'pick-date': try { el.showPicker?.(); } catch { /* trình duyệt cũ */ } break;
    case 'pick-day': UI.date = el.dataset.date; render(); break;
    // Chuột/cảm ứng đã xử lý ở pointerdown (nhấn giữ); click từ bàn phím (detail = 0) thì bước 1 ngày
    case 'day-step': if (e.detail === 0) { UI.date = addDays(UI.date, Number(el.dataset.step)); render(); } break;
    case 'day-today': UI.date = todayISO(); render(); break;
    case 'scroll-tasks': $('#dayTasks')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); break;
    case 'goto': go(el.dataset.view); break;
    case 'show-overdue': UI.taskFilter = 'late'; go('tasks'); break;
    case 'move-overdue': {
      // Dời hạn của việc trễ sang cuối ngày hôm nay
      const t = todayISO(), snap = snapshot();
      let n = 0;
      S.tasks.filter(isLate).forEach(x => {
        if (x.date > t) x.date = t;
        if (x.date < t && endOf(x) <= t) { x.date = t; x.time = ''; }
        x.endDate = endOf(x) > t ? x.endDate : '';
        x.endTime = '';
        if (x.status === 'late') x.status = 'todo';
        n++;
      });
      UI.date = t;
      commit();
      undoToast(`Đã dời ${n} việc sang hôm nay`, snap);
      break;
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
    case 'tx-prev': UI.txMonth = addMonths(UI.txMonth, -1); UI.moneyDay = null; render(); break;
    case 'tx-next': UI.txMonth = addMonths(UI.txMonth, 1); UI.moneyDay = null; render(); break;
    case 'tx-today': UI.txMonth = todayISO().slice(0, 7); UI.moneyDay = null; render(); break;
    case 'money-pick':
      UI.moneyDay = el.dataset.date;
      render();
      if (innerWidth < 1000) $('#moneyDay')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      break;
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
      const snap = snapshot();
      g.settlements.push({ id: uid(), from, to, amount, date: todayISO(), created: Date.now() });
      commit();
      undoToast(`${memberName(g, from)} đã trả ${memberName(g, to)} ${money(amount)}`, snap);
      break;
    }
    case 'del-settle': {
      if (!g) break;
      const s = g.settlements.find(x => x.id === id);
      if (!s) break;
      const snap = snapshot();
      g.settlements = g.settlements.filter(x => x !== s);
      commit();
      undoToast('Đã hủy ghi nhận thanh toán', snap);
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
  if (e.target.matches('.date-overlay') && e.target.value) {
    UI.date = e.target.value;
    UI.calMonth = UI.date.slice(0, 7);
    render();
  }
});
$('#view').addEventListener('input', e => {
  if (e.target.dataset.act === 'task-search') { UI.taskQuery = e.target.value; $('#taskList').innerHTML = taskListHTML(); }
});

// Nút ‹ ›: bấm = 1 ngày, nhấn giữ = chạy liên tục và nhanh dần
let holdTimer = null;
function stopHold() { clearTimeout(holdTimer); holdTimer = null; }
$('#view').addEventListener('pointerdown', e => {
  const b = e.target.closest('[data-act=day-step]');
  if (!b || e.button > 0) return;
  e.preventDefault();
  stopHold();
  const step = Number(b.dataset.step);
  let n = 0;
  const move = () => { UI.date = addDays(UI.date, step); render(); };
  const tick = () => {
    move();
    n++;
    holdTimer = setTimeout(tick, Math.max(50, 220 * Math.pow(0.85, n))); // nhanh dần, tối đa 20 ngày/giây
  };
  move();
  holdTimer = setTimeout(tick, 450);
});
['pointerup', 'pointercancel', 'blur'].forEach(ev => addEventListener(ev, stopHold));
document.addEventListener('visibilitychange', stopHold);
$('#view').addEventListener('contextmenu', e => { if (e.target.closest('[data-act=day-step]')) e.preventDefault(); });

// Vuốt trái/phải trên dải ngày: vuốt càng dài càng nhảy nhiều ngày
let touchX = null;
$('#view').addEventListener('touchstart', e => {
  touchX = e.target.closest('.week-days') ? e.touches[0].clientX : null;
}, { passive: true });
$('#view').addEventListener('touchend', e => {
  if (touchX === null) return;
  const dx = e.changedTouches[0].clientX - touchX;
  touchX = null;
  if (Math.abs(dx) > 40) {
    const days = Math.max(1, Math.round(Math.abs(dx) / 45));
    UI.date = addDays(UI.date, dx < 0 ? days : -days);
    render();
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeFabMenu();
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
