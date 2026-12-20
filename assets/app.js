'use strict';

/* ============================================================
   Кабинет покупателя · логика прототипа (без зависимостей).
   Одна модель состояния, рендер из неё, все суммы — из копеек.
   ============================================================ */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtNum = (k) => (k / 100).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtMoney = (k) => `${fmtNum(k)}\u00A0₽`;
const norm = (s) => String(s).toLowerCase().replace(/ё/g, 'е').replace(/ду/g, 'dn').replace(/×/g, 'x').replace(/\s+/g, ' ').trim();
const icon = (id, cls = 'ic') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

/* ---------- Сценарии демо: обработка и оплата — независимые треки ---------- */
const SCENARIOS = {
  received: {
    label: 'Получена', step: 0, procLabel: 'Заявка получена', procClass: 'c-info', pulse: true,
    payment: 'none', invoice: false, matchesVisible: false, needAction: false,
    now: 'Заявка зарегистрирована в учётной системе. Менеджер проверяет состав и реквизиты.',
    next: 'Начнём подбор товаров поставщиков по каждой из 10 позиций.',
    you: 'Ничего не требуется — сообщим, когда появятся первые предложения.',
    totalNote: 'Итог появится, когда менеджер оценит позиции заявки.',
    journalNext: 'Дальше: начало подбора товаров'
  },
  matching: {
    label: 'Подбор', step: 1, procLabel: 'Идёт подбор товаров', procClass: 'c-teal', pulse: true,
    payment: 'none', invoice: false, matchesVisible: true, needAction: false,
    now: 'Менеджер подбирает товары поставщиков: 9 из 10 позиций уже оценены.',
    next: 'Завершим подбор позиции №10 и выставим счёт на полную сумму.',
    you: 'Пока ничего. Если сроки критичны — напишите менеджеру.',
    totalNote: 'Сумма предварительная: позиция №10 ещё не оценена, итог может измениться.',
    journalNext: 'Дальше: завершение подбора и выставление счёта'
  },
  partial: {
    label: 'Предложение + счёт', step: 2, procLabel: 'Предложение готово · 9 из 10', procClass: 'c-amber', pulse: true,
    payment: 'unpaid', invoice: true, matchesVisible: true, needAction: false,
    now: 'Предложение готово частично: 9 позиций подобраны и оценены, счёт DEMO-853933 выставлен.',
    next: 'Подберём позицию №10 и обновим предложение — итог может измениться.',
    you: 'Скачайте счёт и оплатите его сейчас — или дождитесь полного подбора. Оба варианта нормальны.',
    totalNote: 'Итог может измениться: позиция №10 ещё не оценена. Финальную сумму зафиксируем в счёте после полного подбора.',
    journalNext: 'Дальше: подбор позиции №10 и обновление счёта'
  },
  clarify: {
    label: 'Уточнение', step: 1, procLabel: 'Нужно ваше уточнение', procClass: 'c-orange', pulse: true,
    payment: 'none', invoice: false, matchesVisible: true, needAction: true,
    now: 'По позиции №10 нужно ваше решение: поставщик предлагает аналог с отгрузкой 7–10 рабочих дней.',
    next: 'После вашего ответа завершим подбор и выставим итоговый счёт.',
    you: 'Ответьте на вопрос менеджера в блоке «Нужно ваше решение» выше.',
    totalNote: 'Сумма предварительная: по позиции №10 ждём вашего решения, итог может измениться.',
    journalNext: 'Дальше: ваш ответ → завершение подбора'
  },
  shipped: {
    label: 'Оплачено', step: 3, procLabel: 'Передана в отгрузку', procClass: 'c-green', pulse: false,
    payment: 'paid', invoice: true, matchesVisible: true, needAction: false,
    now: 'Оплата получена, заявка передана в комплектацию и отгрузку.',
    next: 'Отгрузка подобранных позиций по указанным срокам. Позицию №10 продолжим подбирать отдельным предложением.',
    you: 'Ничего не требуется. При изменении сроков менеджер свяжется с вами.',
    totalNote: 'Оплачена подобранная часть. Позиция №10 будет оформлена отдельным предложением и счётом.',
    journalNext: 'Дальше: отгрузка по указанным срокам'
  }
};
const SC_IDS = Object.keys(SCENARIOS);
const PAY_CHIPS = {
  none: { label: 'Счёт не выставлен', cls: 'c-muted' },
  unpaid: { label: 'Ожидает оплаты', cls: 'c-amber' },
  paid: { label: 'Оплачено', cls: 'c-green' }
};

/* ---------- Состояние (единственный источник правды) ---------- */
const state = {
  scenario: 'partial',
  filter: 'all',
  query: '',
  sort: 'idx',
  expanded: new Set(),
  answer: null,          // { choice: 'accept'|'search', comment, at: Date }
  busyInvoice: false,
  shownTotal: 0,
  rafTotal: 0
};

/* ---------- Журнал ---------- */
const JOURNAL = [
  { id: 'reg', at: '18.12 · 10:24', type: 'info', text: 'Заявка №853933 получена и зарегистрирована в учётной системе.', sc: SC_IDS },
  { id: 'start', at: '18.12 · 11:02', type: 'info', text: 'Менеджер приступил к подбору товаров поставщиков.', sc: ['matching', 'partial', 'clarify', 'shipped'] },
  { id: 'nine', at: '19.12 · 16:40', type: 'success', text: 'Подобрано 9 из 10 позиций. Позиция №10 (Тройник DN160/110 45°) ещё в подборе.', sc: ['matching', 'partial', 'clarify', 'shipped'] },
  { id: 'inv', at: '19.12 · 17:05', type: 'success', text: 'Выставлен счёт DEMO-853933 на 131 786,00 ₽ — по 9 подобранным позициям.', sc: ['partial', 'shipped'] },
  { id: 'ask', at: '19.12 · 17:20', type: 'action', text: 'По позиции №10 запрошено уточнение у покупателя.', sc: ['clarify'] },
  { id: 'paid', at: '20.12 · 09:12', type: 'success', text: 'Оплата по счёту DEMO-853933 получена.', sc: ['shipped'] },
  { id: 'ship', at: '20.12 · 09:30', type: 'info', text: 'Заявка передана в комплектацию и отгрузку.', sc: ['shipped'] }
];

/* ---------- Производные данные ---------- */
const sc = () => SCENARIOS[state.scenario];

function effectiveItems() {
  if (sc().matchesVisible) return ORDER.items;
  // Сценарий «только получена»: имитируем момент до начала подбора.
  return ORDER.items.map((it) => ({ ...it, status: 'pending', supplierName: null, supplierSku: null, unitPriceKopecks: null, lineTotalKopecks: null, shippingEta: null }));
}
const matchedOf = (items) => items.filter((i) => i.status === 'matched');
const sumOf = (items) => matchedOf(items).reduce((a, i) => a + i.lineTotalKopecks, 0);

/* ---------- Тосты ---------- */
function toast(type, msg) {
  const box = $('#toasts');
  const el = document.createElement('div');
  el.className = `toast t-${type}`;
  const ic = { success: 'i-check', info: 'i-info', warn: 'i-alert', error: 'i-alert' }[type] || 'i-info';
  el.innerHTML = `${icon(ic)}<p>${esc(msg)}</p><button type="button" class="t-close" aria-label="Закрыть уведомление">×</button>`;
  box.append(el);
  requestAnimationFrame(() => el.classList.add('show'));
  const kill = () => { el.classList.remove('show'); setTimeout(() => el.remove(), 320); };
  $('.t-close', el).addEventListener('click', kill);
  setTimeout(kill, 4800);
  while (box.children.length > 3) box.firstChild.remove();
}

/* ---------- Рендер: демо-панель, шапка, статусы ---------- */
function renderDemobar() {
  $$('#demobar [data-sc]').forEach((b) => {
    const on = b.dataset.sc === state.scenario;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
}

function setChip(el, label, cls, pulse) {
  el.className = `chip ${cls}${pulse ? ' pulse' : ''}`;
  $('.chip-tx', el).textContent = label;
}

function renderHero(items) {
  const s = sc();
  setChip($('#chipProc'), s.procLabel, s.procClass, s.pulse);
  const pay = PAY_CHIPS[s.payment];
  setChip($('#chipPay'), `Оплата: ${pay.label.toLowerCase()}`, pay.cls, false);
  $('#heroMeta').textContent = `создана ${ORDER.createdAt} · ${items.length} позиций · подобрано ${matchedOf(items).length} · валюта RUB (₽)`;
}

function renderClarify() {
  const box = $('#clarify');
  if (state.scenario !== 'clarify') { box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  if (state.answer) {
    const choice = state.answer.choice === 'accept' ? 'Подтвердить аналог' : 'Продолжить поиск';
    box.className = 'clarify answered';
    box.innerHTML = `
      <div class="clarify-title">${icon('i-check')}Ваш ответ отправлен</div>
      <p>«${esc(choice)}»${state.answer.comment ? ` — ${esc(state.answer.comment)}` : ''}. Менеджер учитывает его при подборе позиции №10.</p>
      <div class="clarify-controls"><button type="button" class="btn btn-ghost-dark btn-sm" data-answer-edit>${icon('i-reset')}Изменить ответ</button></div>`;
  } else {
    box.className = 'clarify';
    box.innerHTML = `
      <div class="clarify-title">${icon('i-alert')}Нужно ваше решение по позиции №10</div>
      <p>Поставщик готов предложить тройник DN160/110 45° другого производителя: отгрузка 7–10 рабочих дней после оплаты, цена может быть выше ожидаемой. Подтвердить такой аналог или продолжить поиск?</p>
      <div class="clarify-controls">
        <button type="button" class="btn btn-amber btn-sm" data-answer="accept">${icon('i-check')}Подтвердить аналог</button>
        <button type="button" class="btn btn-ghost-dark btn-sm" data-answer="search">${icon('i-search')}Продолжить поиск</button>
        <input type="text" id="clarifyComment" maxlength="300" placeholder="Комментарий менеджеру (необязательно)" aria-label="Комментарий менеджеру">
      </div>`;
  }
}

function renderSteps() {
  const s = sc();
  const steps = $('#steps');
  steps.style.setProperty('--flow', `${(s.step / 3) * 100}%`);
  steps.classList.toggle('done', state.scenario === 'shipped');
  $$('.step', steps).forEach((li) => {
    const i = Number(li.dataset.step);
    const cls = i < s.step ? 'done' : i === s.step ? 'current' : 'todo';
    li.className = `step ${cls}`;
    if (cls === 'current') li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    $('.node-ic', li).innerHTML = cls === 'done' ? icon('i-check') : cls === 'todo' ? String(i + 1) : '';
  });
}

function renderAction() {
  const s = sc();
  let now = s.now;
  if (state.scenario === 'matching' && state.answer) {
    now = 'Менеджер завершает подбор с учётом вашего ответа по позиции №10.';
  }
  $('#actNow').textContent = now;
  $('#actNext').textContent = s.next;
  $('#actYou').textContent = s.you;
  $('#actYouCard').classList.toggle('need', s.needAction && !state.answer);
}

/* ---------- Рендер: позиции ---------- */
function rowHtml(it) {
  const matched = it.status === 'matched';
  const open = state.expanded.has(it.id);
  const dash = '<span class="dash" title="Появится после подбора">—</span>';
  const sup = matched
    ? `<div class="nm"><span class="tag t-sup">${icon('i-corner')}Предложение поставщика</span><p class="nm-supplier">${esc(it.supplierName)} <code class="sku">${esc(it.supplierSku)}</code></p></div>`
    : `<div class="nm"><span class="tag t-pending">${icon('i-clock')}Ожидает подбора</span><p class="nm-pending">Менеджер ищет товар у поставщиков. Цена и срок появятся после подбора; позиция не включена в итог и счёт.</p></div>`;
  const detail = matched
    ? `<div class="d-grid">
        <div><span class="d-l">Артикул</span><code>${esc(it.supplierSku)}</code></div>
        <div><span class="d-l">Срок отгрузки</span><span class="d-v">${esc(it.shippingEta)}</span></div>
        <div><span class="d-l">Расчёт суммы</span><code>${it.quantity} × ${fmtNum(it.unitPriceKopecks)} = ${fmtNum(it.lineTotalKopecks)} ₽</code></div>
      </div>
      <p class="d-note">${icon('i-info')}<span>${esc(it.matchNote)}</span></p>`
    : `<p class="d-note">${icon('i-info')}<span>${esc(it.matchNote || 'Позиция ожидает подбора: предложение, цена и срок появятся позже.')}</span></p>`;
  return `
  <li class="row${matched ? '' : ' is-pending'}${open ? ' open' : ''}" data-id="${it.id}">
    <div class="cell c-num"><span class="num">${it.id}</span></div>
    <span class="row-chip chip ${matched ? 'c-green' : 'c-amber'}"><span class="dot"></span>${matched ? 'Подобрано' : 'Ожидает'}</span>
    <div class="cell c-names">
      <div class="nm"><span class="tag">Ваша позиция</span><p class="nm-client">${esc(it.clientName)}</p></div>
      ${sup}
    </div>
    <div class="cell c-qty" data-l="Кол-во"><span class="v">${it.quantity} <small>${esc(it.unit)}</small></span></div>
    <div class="cell c-price" data-l="Цена">${matched ? fmtMoney(it.unitPriceKopecks) : dash}</div>
    <div class="cell c-sum" data-l="Сумма">${matched ? fmtMoney(it.lineTotalKopecks) : dash}</div>
    <div class="cell c-eta" data-l="Отгрузка">${matched ? `${icon('i-clock')}<span>${esc(it.shippingEta)}</span>` : dash}</div>
    <div class="cell c-toggle"><button type="button" class="expand" data-toggle aria-expanded="${open}" aria-label="Подробности позиции №${it.id}">${icon('i-chev')}</button></div>
    <div class="detail"><div class="detail-in"><div class="detail-pad">${detail}</div></div></div>
  </li>`;
}

function renderItems() {
  const items = effectiveItems();
  const matched = matchedOf(items).length;
  const pending = items.length - matched;

  $('#itemsTotalBadge').textContent = `${items.length} позиций`;
  $('#itemsProgressFill').style.width = `${(matched / items.length) * 100}%`;
  $('#itemsProgressLabel').textContent = `${matched} из ${items.length} подобрано`;
  $('#itemsProgress').setAttribute('aria-valuenow', String(matched));
  $('#cAll').textContent = items.length;
  $('#cMatched').textContent = matched;
  $('#cPending').textContent = pending;
  $$('#filterChips [data-filter]').forEach((b) => {
    const on = b.dataset.filter === state.filter;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
  $('#sortSelect').value = state.sort;

  const q = norm(state.query);
  let list = items.filter((it) => state.filter === 'all' || it.status === state.filter);
  if (q) {
    list = list.filter((it) => norm(`${it.id} ${it.clientName} ${it.supplierName || ''} ${it.supplierSku || ''}`).includes(q));
  }
  if (state.sort === 'desc') list = [...list].sort((a, b) => (b.lineTotalKopecks ?? -1) - (a.lineTotalKopecks ?? -1));
  if (state.sort === 'asc') list = [...list].sort((a, b) => (a.lineTotalKopecks ?? Number.MAX_SAFE_INTEGER) - (b.lineTotalKopecks ?? Number.MAX_SAFE_INTEGER));
  if (state.sort === 'idx') list = [...list].sort((a, b) => a.id - b.id);

  $('#rows').innerHTML = list.map(rowHtml).join('');
  $('#shownInfo').textContent = `Показано ${list.length} из ${items.length}`;

  const empty = $('#empty');
  if (list.length === 0) {
    empty.hidden = false;
    $('#emptyText').textContent = q
      ? `По запросу «${state.query.trim()}» ничего не найдено.`
      : state.filter === 'matched' ? 'На этом этапе ещё нет подобранных позиций.' : 'Все позиции подобраны — ожидающих нет.';
  } else empty.hidden = true;
}

/* ---------- Рендер: итог и оплата ---------- */
function animateTotal(target) {
  cancelAnimationFrame(state.rafTotal);
  const el = $('#totalAmount');
  if (target === null) { el.textContent = '—'; state.shownTotal = 0; return; }
  if (REDUCED || state.shownTotal === target) { el.textContent = fmtMoney(target); state.shownTotal = target; return; }
  const from = state.shownTotal, t0 = performance.now(), dur = 520;
  const tick = (t) => {
    const p = Math.min(1, (t - t0) / dur);
    const e = 1 - Math.pow(1 - p, 3);
    const val = Math.round(from + (target - from) * e);
    el.textContent = fmtMoney(val);
    if (p < 1) state.rafTotal = requestAnimationFrame(tick);
    else state.shownTotal = target;
  };
  state.rafTotal = requestAnimationFrame(tick);
}

function renderTotal(items) {
  const matched = matchedOf(items).length;
  const total = matched > 0 ? sumOf(items) : null;
  animateTotal(total);
  $('#totalSub').textContent = matched > 0 ? `по ${matched} оценённым позициям из ${items.length}` : 'позиции ещё не оценены';
  $('#totalNote').textContent = sc().totalNote;
  $('#bdMatched').textContent = matched;
  $('#bdPending').textContent = items.length - matched;
  $('#totalProgressFill').style.width = `${(matched / items.length) * 100}%`;
  $('#totalProgressLabel').textContent = `оценено ${matched} из ${items.length} позиций`;
}

function renderPayment(items) {
  const s = sc();
  const pay = PAY_CHIPS[s.payment];
  setChip($('#payChip'), pay.label, pay.cls, false);
  const total = sumOf(items);
  const wrap = $('#payAmountWrap');
  if (s.payment === 'none') {
    wrap.hidden = true;
    $('#payInvoiceRow').hidden = true;
    $('#payPaidRow').hidden = true;
    $('#payHint').textContent = 'Счёт появится, когда предложение будет готово. Мы сообщим об этом в журнале заявки.';
  } else {
    wrap.hidden = false;
    $('#payAmountLabel').textContent = s.payment === 'paid' ? 'Оплачено по счёту' : 'К оплате по счёту';
    $('#payAmount').textContent = fmtMoney(total);
    $('#payInvoiceRow').hidden = false;
    $('#payInvoiceMeta').textContent = `Счёт ${ORDER.invoice.number} · от ${ORDER.invoice.issuedAt} · 9 позиций`;
    $('#payPaidRow').hidden = s.payment !== 'paid';
    $('#payHint').textContent = s.payment === 'paid'
      ? 'Позиция №10 будет оформлена отдельным предложением и счётом после подбора.'
      : 'Оплата не блокирует подбор: можно оплатить сейчас или дождаться позиции №10 — тогда выставим дополненный счёт.';
  }
  const label = $('#payBtn .btn-label');
  if (label) label.textContent = s.payment === 'paid' ? 'Скачать копию счёта' : 'Скачать счёт PDF';
}

function renderInvoiceButtons() {
  const s = sc();
  $$('[data-invoice]').forEach((b) => {
    b.disabled = !s.invoice || state.busyInvoice;
    b.classList.toggle('loading', state.busyInvoice);
    b.title = s.invoice ? `Скачать ${ORDER.invoice.number} (PDF, учебный)` : 'Счёт ещё не выставлен';
  });
}

/* ---------- Рендер: журнал ---------- */
function renderJournal() {
  const s = state.scenario;
  const rows = JOURNAL.filter((e) => e.sc.includes(s)).map((e) => ({ ...e }));
  if (state.answer && (s === 'clarify' || s === 'matching')) {
    const d = state.answer.at;
    const pad = (n) => String(n).padStart(2, '0');
    const choice = state.answer.choice === 'accept' ? 'Подтвердить аналог' : 'Продолжить поиск';
    rows.push({
      id: 'answer',
      at: `${pad(d.getDate())}.${pad(d.getMonth() + 1)} · ${pad(d.getHours())}:${pad(d.getMinutes())}`,
      type: 'success',
      text: `Покупатель ответил: «${choice}»${state.answer.comment ? ` — ${state.answer.comment}` : ''}.`
    });
  }
  $('#journalList').innerHTML =
    rows.map((e) => `<li class="j-item j-${e.type}"><time>${esc(e.at)}</time><p>${esc(e.text)}</p></li>`).join('') +
    `<li class="j-next"><p>${icon('i-clock')}${esc(SCENARIOS[s].journalNext)}</p></li>`;
}

/* ---------- Полный рендер ---------- */
function render() {
  const items = effectiveItems();
  renderDemobar();
  renderHero(items);
  renderClarify();
  renderSteps();
  renderAction();
  renderItems();
  renderTotal(items);
  renderPayment(items);
  renderJournal();
  renderInvoiceButtons();
}

function switchScenario(id, { silentHash = false } = {}) {
  if (!SCENARIOS[id]) return;
  state.scenario = id;
  if (!silentHash) {
    try { history.replaceState(null, '', `#${id}`); } catch { location.hash = id; }
  }
  render();
}

/* ---------- Скачивание счёта ---------- */
function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

async function fetchStaticPdf() {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(ORDER.invoice.url, { signal: ctrl.signal, cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const head = new Uint8Array(await blob.slice(0, 5).arrayBuffer());
    const isPdf = head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46 && head[4] === 0x2d; // %PDF-
    if (!isPdf || blob.size < 500) throw new Error('Файл не является PDF');
    return blob;
  } finally { clearTimeout(timer); }
}

/* Резервный путь: собираем корректный PDF сами (canvas → JPEG → PDF),
   чтобы кнопка работала даже без файла в materials/ и при file://. */
function pdfFromJpeg(jpeg, wPt, hPt, imgW, imgH) {
  const enc = new TextEncoder();
  const chunks = [];
  let offset = 0;
  const offsets = [];
  const push = (part) => {
    const bytes = typeof part === 'string' ? enc.encode(part) : part;
    chunks.push(bytes);
    offset += bytes.length;
  };
  push('%PDF-1.4\n');
  offsets[1] = offset; push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  offsets[2] = offset; push('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
  offsets[3] = offset; push(`3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`);
  offsets[4] = offset; push(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);
  push(jpeg);
  push('\nendstream\nendobj\n');
  const content = `q ${wPt} 0 0 ${hPt} 0 0 cm /Im0 Do Q`;
  offsets[5] = offset; push(`5 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`);
  const xrefStart = offset;
  let xref = 'xref\n0 6\n0000000000 65535 f \n';
  for (let i = 1; i <= 5; i++) xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  push(xref);
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`);
  return new Blob(chunks, { type: 'application/pdf' });
}

async function buildFallbackPdf() {
  try { await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]); } catch { /* шрифты не критичны */ }
  const W = 1190, H = 1684, m = 70; // A4 @2x: 595×842 pt
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  if (!x) throw new Error('Canvas 2D недоступен');
  const F = (w, s) => `${w} ${s}px "Golos Text", Arial, sans-serif`;
  x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, W, H);
  x.textAlign = 'left';

  const wrap = (text, font, maxW) => {
    x.font = font;
    const out = []; let cur = '';
    for (const word of String(text).split(' ')) {
      const test = cur ? `${cur} ${word}` : word;
      if (x.measureText(test).width > maxW && cur) { out.push(cur); cur = word; } else cur = test;
    }
    if (cur) out.push(cur);
    return out;
  };
  const put = (text, font, color, px, py, align = 'left') => {
    x.font = font; x.fillStyle = color; x.textAlign = align; x.fillText(text, px, py);
  };

  let y = m;
  put('УЧЕБНЫЙ ДОКУМЕНТ · ВЫМЫШЛЕННЫЕ РЕКВИЗИТЫ · НЕ ДЛЯ РЕАЛЬНЫХ ПЛАТЕЖЕЙ', F(600, 17), '#8A6D1F', m, y); y += 46;
  put('УЧЕБНЫЙ СЧЁТ', F(700, 46), '#0F4C5C', m, y); y += 34;
  put(`${ORDER.invoice.number} · Заявка №${ORDER.number} · копия, сформированная демо-приложением`, F(500, 20), '#333333', m, y); y += 42;

  put('ПОСТАВЩИК', F(700, 15), '#5C7076', m, y); y += 24;
  put('ООО «Учебный поставщик» (вымышленная организация)', F(500, 20), '#111111', m, y); y += 36;
  put('ПЛАТЕЛЬЩИК', F(700, 15), '#5C7076', m, y); y += 24;
  for (const line of wrap(`${ORDER.payer.name} · ИНН ${ORDER.payer.inn} · КПП ${ORDER.payer.kpp}`, F(500, 20), W - 2 * m)) { put(line, F(500, 20), '#111111', m, y); y += 26; }
  for (const line of wrap(`${ORDER.payer.address} · ${ORDER.payer.email} · банковские реквизиты не указаны: документ учебный`, F(400, 18), W - 2 * m)) { put(line, F(400, 18), '#444444', m, y); y += 24; }
  y += 22;

  // Таблица
  const xQty = m + 735, xPrice = m + 905, xSum = W - m;
  x.fillStyle = '#EEE8D8'; x.fillRect(m, y, W - 2 * m, 34);
  put('№', F(700, 17), '#3E5A61', m + 10, y + 23);
  put('Товар поставщика', F(700, 17), '#3E5A61', m + 50, y + 23);
  put('Кол-во', F(700, 17), '#3E5A61', xQty, y + 23, 'right');
  put('Цена, руб.', F(700, 17), '#3E5A61', xPrice, y + 23, 'right');
  put('Сумма, руб.', F(700, 17), '#3E5A61', xSum, y + 23, 'right');
  y += 44;

  const matched = ORDER.items.filter((i) => i.status === 'matched');
  matched.forEach((it, idx) => {
    const lines = wrap(it.supplierName, F(400, 19), 560);
    const rowH = lines.length * 25 + 14;
    if (idx % 2 === 1) { x.fillStyle = '#F6F3EC'; x.fillRect(m, y - 4, W - 2 * m, rowH); }
    put(String(it.id), F(500, 18), '#111111', m + 10, y + 18);
    lines.forEach((ln, li) => put(ln, F(400, 19), '#111111', m + 50, y + 18 + li * 25));
    put(`${it.quantity} ${it.unit}`, F(400, 18), '#111111', xQty, y + 18, 'right');
    put(fmtNum(it.unitPriceKopecks), F(400, 18), '#111111', xPrice, y + 18, 'right');
    put(fmtNum(it.lineTotalKopecks), F(600, 18), '#111111', xSum, y + 18, 'right');
    y += rowH;
    x.strokeStyle = '#DDD6C6'; x.lineWidth = 1;
    x.beginPath(); x.moveTo(m, y - 6); x.lineTo(W - m, y - 6); x.stroke();
  });

  y += 26;
  put(`Итого к оплате: ${fmtNum(ORDER.totalKopecks)} руб.`, F(700, 26), '#0F4C5C', xSum, y, 'right'); y += 34;
  const notes = [
    'Учебная сумма; отдельное начисление НДС не предусмотрено.',
    'Позиция 10: Тройник DN160/110 45°, 4 шт. — ожидает подбора, в счёт и итог не включена.',
    'В счёт включены только 9 подобранных позиций.',
    `Статус оплаты: ${sc().payment === 'paid' ? 'оплачено (демо)' : 'не оплачено'}.`
  ];
  for (const n of notes) {
    for (const line of wrap(n, F(400, 18), W - 2 * m)) { put(line, F(400, 18), '#444444', m, y); y += 24; }
    y += 4;
  }
  const now = new Date();
  put(`Сформировано демо-приложением: ${now.toLocaleString('ru-RU')}`, F(400, 15), '#8B8574', m, y + 6);
  x.strokeStyle = '#C6BCA4'; x.beginPath(); x.moveTo(m, H - 92); x.lineTo(W - m, H - 92); x.stroke();
  put('Учебный документ. Не предназначен для реальных платежей.', F(700, 19), '#8A6D1F', m, H - 60);

  const b64 = c.toDataURL('image/jpeg', 0.92).split(',')[1];
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return pdfFromJpeg(bytes, 595, 842, W, H);
}

async function downloadInvoice() {
  if (state.busyInvoice || !sc().invoice) return;
  state.busyInvoice = true;
  renderInvoiceButtons();
  try {
    let blob = null, generated = false;
    try { blob = await fetchStaticPdf(); } catch { blob = null; }
    if (!blob) { blob = await buildFallbackPdf(); generated = true; }
    saveBlob(blob, `Счёт ${ORDER.invoice.number} (учебный).pdf`);
    toast(generated ? 'info' : 'success', generated
      ? 'Счёт сохранён. Оригинальный PDF не найден в materials/ — сформирована учебная копия.'
      : `Счёт ${ORDER.invoice.number} сохранён. Документ учебный, не для оплаты.`);
  } catch (err) {
    console.error('Ошибка подготовки счёта:', err);
    toast('error', 'Не удалось подготовить счёт. Обновите страницу и попробуйте ещё раз.');
  } finally {
    state.busyInvoice = false;
    renderInvoiceButtons();
  }
}

/* ---------- Копирование реквизитов ---------- */
async function copyText(text, label) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
      document.body.append(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (!ok) throw new Error('execCommand copy failed');
    }
    toast('success', `${label} скопирован: ${text}`);
  } catch {
    toast('warn', `Не удалось скопировать автоматически. Значение: ${text}`);
  }
}

/* ---------- Проверка данных при загрузке ---------- */
function validateData() {
  const problems = [];
  const matched = ORDER.items.filter((i) => i.status === 'matched');
  const sum = matched.reduce((a, i) => a + i.lineTotalKopecks, 0);
  if (sum !== ORDER.totalKopecks) problems.push(`сумма строк ${fmtNum(sum)} ₽ ≠ итогу ${fmtNum(ORDER.totalKopecks)} ₽`);
  if (matched.length !== ORDER.processedCount) problems.push('число подобранных позиций не совпадает с processedCount');
  if (ORDER.items.length !== ORDER.totalCount) problems.push('число позиций не совпадает с totalCount');
  for (const it of matched) {
    if (it.quantity * it.unitPriceKopecks !== it.lineTotalKopecks) problems.push(`строка №${it.id}: количество × цена ≠ сумме`);
  }
  if (problems.length) {
    console.warn('Самопроверка данных:', problems);
    $('#dataWarn').hidden = false;
    $('#dataWarnText').textContent = `Внимание: самопроверка данных нашла расхождения — ${problems.join('; ')}.`;
  } else {
    console.info(`Самопроверка данных OK: ${matched.length}/${ORDER.items.length} подобрано, итог ${fmtNum(sum)} ₽.`);
  }
}

/* ---------- Привязка событий ---------- */
function bind() {
  $('#demobar').addEventListener('click', (e) => {
    const b = e.target.closest('[data-sc]');
    if (b) switchScenario(b.dataset.sc);
  });
  $('#demoReset').addEventListener('click', () => {
    state.answer = null;
    state.filter = 'all';
    state.query = '';
    state.sort = 'idx';
    state.expanded.clear();
    $('#searchInput').value = '';
    switchScenario('partial');
    toast('success', 'Демо сброшено к исходному состоянию: 9 из 10 подобрано, счёт выставлен.');
  });

  $('#searchInput').addEventListener('input', (e) => { state.query = e.target.value; renderItems(); });
  $('#filterChips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-filter]');
    if (b) { state.filter = b.dataset.filter; renderItems(); }
  });
  $('#sortSelect').addEventListener('change', (e) => { state.sort = e.target.value; renderItems(); });
  $('#emptyReset').addEventListener('click', () => {
    state.filter = 'all'; state.query = ''; $('#searchInput').value = ''; renderItems();
  });
  $('#printBtn').addEventListener('click', () => window.print());

  $('#rows').addEventListener('click', (e) => {
    const b = e.target.closest('[data-toggle]');
    if (!b) return;
    const li = b.closest('.row');
    const id = Number(li.dataset.id);
    const open = li.classList.toggle('open');
    b.setAttribute('aria-expanded', String(open));
    if (open) state.expanded.add(id); else state.expanded.delete(id);
  });

  $('#clarify').addEventListener('click', (e) => {
    const ans = e.target.closest('[data-answer]');
    if (ans) {
      const comment = ($('#clarifyComment')?.value || '').trim().slice(0, 300);
      state.answer = { choice: ans.dataset.answer, comment, at: new Date() };
      toast('success', 'Ответ отправлен менеджеру (демо). Подбор продолжается с учётом вашего решения.');
      switchScenario('matching');
      return;
    }
    if (e.target.closest('[data-answer-edit]')) { state.answer = null; render(); }
  });

  $$('[data-invoice]').forEach((b) => b.addEventListener('click', downloadInvoice));
  $$('[data-copy]').forEach((b) => b.addEventListener('click', () => copyText(b.dataset.copy, b.dataset.copyLabel || 'Значение')));

  window.addEventListener('hashchange', () => {
    const id = location.hash.replace('#', '');
    if (SCENARIOS[id] && id !== state.scenario) switchScenario(id, { silentHash: true });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '')) {
      e.preventDefault();
      $('#searchInput').focus();
    }
  });
}

/* ---------- Появление секций при скролле ---------- */
function initReveal() {
  const els = $$('.reveal');
  if (REDUCED || !('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('in')); return; }
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    }
  }, { threshold: 0.1 });
  els.forEach((el, i) => { el.style.setProperty('--d', `${(i % 5) * 70}ms`); io.observe(el); });
}

/* ---------- Старт ---------- */
function init() {
  try {
    validateData();
    const id = location.hash.replace('#', '');
    if (SCENARIOS[id]) state.scenario = id;
    bind();
    render();
    initReveal();
  } catch (err) {
    console.error('Ошибка инициализации:', err);
    const warn = $('#dataWarn');
    if (warn) {
      warn.hidden = false;
      $('#dataWarnText').textContent = 'Не удалось инициализировать интерфейс. Обновите страницу; подробности — в консоли браузера.';
    }
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
