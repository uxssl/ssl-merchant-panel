// =====================================================================
// Campaign Calendar
// A merchant has only a few campaigns, so the page offers two views of them:
// - Tab view (default): one tab per campaign (name, duration, start – end date, status). The
//   selected tab shows that campaign's details beside the list.
// - Calendar view: a full-width month calendar with each campaign as a bar.
// Clicking a bar on the calendar opens that campaign in the Tab view.
// =====================================================================
const cal = { month: new Date(NOW.getFullYear(), NOW.getMonth(), 1), view: 'tabs', sel: null };
const CAL_COLOR = { partner: '#295cab', merchant: '#eb6834' };
const CAL_SOFT = { partner: 'background:#eef3fa;color:#1e4785;border-left:3px solid #295cab', merchant: 'background:#fdf0ea;color:#a8461f;border-left:3px solid #eb6834' };
const CAL_KIND = { partner: 'Partnership', merchant: 'My campaign' };
const CAL_STATUS_CLS = { Ongoing: 'bg-emerald-50 text-emerald-700', Upcoming: 'bg-sky-50 text-sky-700', Completed: 'bg-slate-100 text-slate-500' };
const CAL_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const calStatus = (i) => NOW < i.start ? 'Upcoming' : NOW > i.end ? 'Completed' : 'Ongoing';
const calDays = (a, b) => Math.round((startOfDay(b) - startOfDay(a)) / 864e5);
const calDuration = (i) => calDays(i.start, i.end) + 1;
const calRange = (i) => `${fmtShort(i.start)} – ${fmtDate(i.end)}`;

function calendarItems() {
  const items = [
    ...PARTNER_CAMPAIGNS.map(c => ({ kind: 'partner', c, id: c.id, name: c.name, start: c.start, end: c.end, deadline: partnerEditable(c) ? c.last : null })),
    ...MERCHANT_CAMPAIGNS.filter(c => c.status !== 'Canceled').map(c => ({ kind: 'merchant', c, id: c.id, name: c.name, start: c.start, end: c.end, deadline: null })),
  ].map(i => ({ ...i, status: calStatus(i) }));
  // Running campaigns first, then the next to start, then the most recently finished.
  const rank = { Ongoing: 0, Upcoming: 1, Completed: 2 };
  return items.sort((a, b) => rank[a.status] - rank[b.status] || (a.status === 'Completed' ? b.end - a.end : a.start - b.start));
}

const calSelected = (items) => items.find(i => i.id === cal.sel) || items[0] || null;

// ---------------------------------------------------------------- Calendar view

function calMonthView(items) {
  const first = cal.month;
  const gridStart = addDays(first, -first.getDay()); // weeks start on Sunday
  const MAX_LANES = 3;
  const weeks = [];
  for (let w = 0; w < 6; w++) {
    const ws = addDays(gridStart, w * 7), we = endOfDay(addDays(ws, 6));
    if (w > 3 && ws.getMonth() !== first.getMonth()) break;
    const lanes = [];
    const bars = items.filter(i => i.start <= we && i.end >= ws).sort((a, b) => a.start - b.start).map(i => {
      const s = Math.max(0, calDays(ws, i.start));
      const e = Math.min(6, calDays(ws, i.end));
      let lane = lanes.findIndex(end => end < s);
      if (lane === -1) { lane = lanes.length; lanes.push(e); } else lanes[lane] = e;
      return { ...i, s, e, lane, cutL: i.start < ws, cutR: i.end > we };
    });
    weeks.push({ ws, bars, deadlines: items.filter(i => i.deadline && i.deadline >= ws && i.deadline <= we) });
  }
  return `
    <div class="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
      <div class="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-2">
          <button data-action="cal-nav" data-value="-1" class="p-1.5 rounded-md border border-slate-200 hover:bg-slate-50" title="Previous month" aria-label="Previous month">${ic('chevron-left', 'w-4 h-4')}</button>
          <button data-action="cal-nav" data-value="1" class="p-1.5 rounded-md border border-slate-200 hover:bg-slate-50" title="Next month" aria-label="Next month">${ic('chevron-right', 'w-4 h-4')}</button>
          <h2 class="ml-1 text-base font-semibold text-slate-900">${CAL_MONTHS[first.getMonth()]} ${first.getFullYear()}</h2>
          <button data-action="cal-nav" data-value="0" class="ml-1 px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-md hover:bg-slate-50">Today</button>
        </div>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
          <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm" style="background:${CAL_COLOR.partner}"></span>Partnership</span>
          <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm" style="background:${CAL_COLOR.merchant}"></span>My campaign</span>
          <span class="inline-flex items-center gap-1.5"><span class="w-2 h-2 rounded-full bg-amber-500"></span>Last participation date</span>
        </div>
      </div>
      <div class="grid grid-cols-7 border-b border-slate-200 bg-slate-50">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => `<div class="px-2 py-2 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">${d}</div>`).join('')}</div>
      ${weeks.map(({ ws, bars, deadlines }) => `
        <div class="relative border-b border-slate-100 last:border-0">
          <div class="grid grid-cols-7">
            ${Array.from({ length: 7 }, (_, d) => {
              const day = addDays(ws, d);
              const isToday = +startOfDay(day) === +TODAY;
              const out = day.getMonth() !== first.getMonth();
              const dl = deadlines.filter(x => +startOfDay(x.deadline) === +startOfDay(day));
              const more = bars.filter(b => b.lane >= MAX_LANES && b.s <= d && b.e >= d).length;
              return `<div class="relative min-h-[112px] border-r border-slate-100 last:border-0 p-1.5 ${out ? 'bg-slate-50/70' : ''}">
                <div class="flex items-center justify-between gap-1">
                  <span class="text-xs font-semibold w-6 h-6 inline-flex items-center justify-center rounded-full ${isToday ? 'bg-primary-600 text-white' : out ? 'text-slate-300' : 'text-slate-700'}">${day.getDate()}</span>
                  ${dl.length ? `<span class="w-2 h-2 rounded-full bg-amber-500" title="${dl.map(x => `Last participation date: ${esc(x.name)}`).join(', ')}"></span>` : ''}
                </div>
                ${more ? `<p class="absolute bottom-1 left-1.5 text-[10px] font-medium text-slate-500">+${more} more</p>` : ''}
              </div>`;
            }).join('')}
          </div>
          <div class="absolute inset-x-0 top-8 grid grid-cols-7 gap-y-1 px-0.5 pointer-events-none">
            ${bars.filter(b => b.lane < MAX_LANES).map(b => `
              <button data-action="cal-select" data-value="${b.id}"
                class="pointer-events-auto mx-0.5 h-6 px-2 text-left text-[11px] font-medium truncate hover:brightness-95 ${b.cutL ? '' : 'rounded-l'} ${b.cutR ? '' : 'rounded-r'}"
                style="grid-column:${b.s + 1} / ${b.e + 2};grid-row:${b.lane + 1};${b.status === 'Completed' ? CAL_SOFT[b.kind] : `background:${CAL_COLOR[b.kind]};color:#fff`}"
                title="${esc(b.name)} · ${calRange(b)} · ${b.status}">${esc(b.name)}</button>`).join('')}
          </div>
        </div>`).join('')}
    </div>`;
}

// ---------------------------------------------------------------- Tab view

// One tab per campaign: name, status, start – end date and duration. The selected one is solid blue.
function calTab(i, on) {
  const days = calDuration(i);
  return `
    <button type="button" role="tab" id="cal-tab-${i.id}" aria-selected="${on}" aria-controls="cal-panel" data-action="cal-select" data-value="${i.id}"
      class="w-full text-left rounded-md border-l-4 px-3 py-2.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${on ? 'bg-primary-600 text-white' : 'hover:bg-slate-50'}"
      style="border-left-color:${on ? '#1e4785' : CAL_COLOR[i.kind]}">
      <span class="flex items-start justify-between gap-2">
        <span class="text-sm font-semibold leading-snug ${on ? 'text-white' : 'text-slate-900'}">${esc(i.name)}</span>
        <span class="${STATUS_BADGE} shrink-0 ${on ? 'bg-white/20 text-white' : CAL_STATUS_CLS[i.status]}">${i.status}</span>
      </span>
      <span class="mt-1 flex items-center justify-between gap-2 text-xs ${on ? 'text-white/85' : 'text-slate-500'}">
        <span>${calRange(i)}</span>
        <span class="font-medium tabular-nums">${days} day${days === 1 ? '' : 's'}</span>
      </span>
    </button>`;
}

function calProgress(i) {
  const total = calDuration(i);
  const day = i.status === 'Upcoming' ? 0 : i.status === 'Completed' ? total : Math.min(total, calDays(i.start, NOW) + 1);
  const n = i.status === 'Upcoming' ? calDays(NOW, i.start) : calDays(i.end, NOW);
  const label = i.status === 'Ongoing' ? `Day ${day} of ${total}` : i.status === 'Upcoming' ? (n === 1 ? 'Starts tomorrow' : `Starts in ${n} days`) : (n === 0 ? 'Ended today' : n === 1 ? 'Ended yesterday' : `Ended ${n} days ago`);
  const right = i.status === 'Ongoing' ? (total - day ? `${plural(total - day, 'day')} left` : 'Last day') : '';
  return `
    <div>
      <div class="flex items-baseline justify-between text-xs"><span class="font-semibold text-slate-700">${label}</span><span class="text-slate-500">${right}</span></div>
      <div class="mt-1.5 h-1.5 rounded-full bg-slate-100 overflow-hidden"><div class="h-full rounded-full ${i.status === 'Completed' ? 'bg-slate-300' : 'bg-emerald-500'}" style="width:${Math.round(day / total * 100)}%"></div></div>
    </div>`;
}

function calDetail(i) {
  const c = i.c;
  const stores = joinedStores(c);
  const fact = (label, value) => `<div><dt class="text-xs text-slate-500">${label}</dt><dd class="mt-0.5 text-sm font-semibold text-slate-900">${value}</dd></div>`;
  const channels = i.kind === 'merchant' ? [...c.banks, ...c.mfs, ...c.ib].length : 0;
  const extra = i.kind === 'partner'
    ? [fact('Bank', esc(c.bank || 'All banks')), fact('Last participation', `<span class="${i.deadline ? 'text-amber-700' : ''}">${fmtDate(c.last)}</span>`)]
    : [fact('Payment channels', channels ? plural(channels, 'channel') : 'Selected BINs'), fact('Communicated by', esc(c.communicator))];
  return `
    <div id="cal-panel" role="tabpanel" aria-labelledby="cal-tab-${i.id}" class="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
      <div class="h-1" style="background:${CAL_COLOR[i.kind]}"></div>
      <div class="p-5 space-y-5">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0">
            <p class="text-xs font-medium text-slate-500">${CAL_KIND[i.kind]}</p>
            <h2 class="mt-0.5 text-xl font-bold text-slate-900 leading-snug">${esc(i.name)}</h2>
          </div>
          <span class="${STATUS_BADGE} ${CAL_STATUS_CLS[i.status]}">${i.status}</span>
        </div>
        ${calProgress(i)}
        <dl class="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4">
          ${fact('Start date', fmtDate(i.start))}
          ${fact('End date', fmtDate(i.end))}
          ${fact('Duration', plural(calDuration(i), 'day'))}
          ${fact('Campaign status', campaignBadge(c.status))}
          ${extra.join('')}
        </dl>
        <div>
          <h3 class="text-sm font-semibold text-slate-900 mb-2">Participating stores</h3>
          ${stores.length ? `
          <div class="rounded-md border border-slate-200 overflow-hidden">
            <table class="w-full text-left text-sm">
              <thead class="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500"><tr><th class="px-3 py-2">Store</th><th class="px-3 py-2 text-right">Discount</th><th class="px-3 py-2 text-right">Min order</th><th class="px-3 py-2 text-right">Max per txn</th></tr></thead>
              <tbody class="divide-y divide-slate-100">${stores.map(id => { const d = c.discounts[id]; return `<tr><td class="px-3 py-2 font-medium text-slate-800">${esc(storeName(id))}</td><td class="px-3 py-2 text-right tabular-nums">${d.pct}%</td><td class="px-3 py-2 text-right tabular-nums">${fmtBDT(d.minOrder)}</td><td class="px-3 py-2 text-right tabular-nums">${fmtBDT(d.maxPerTxn)}</td></tr>`; }).join('')}</tbody>
            </table>
          </div>` : `<p class="rounded-md bg-slate-50 px-3 py-3 text-sm text-slate-500">No stores have joined this campaign yet.</p>`}
        </div>
        ${i.deadline ? `<p class="flex items-center gap-2 rounded-md bg-amber-50 px-3 py-2.5 text-xs text-amber-800">${ic('clock', 'w-4 h-4 shrink-0')}<span>Add or update your store discounts by <strong>${fmtDate(i.deadline)}</strong>.</span></p>` : ''}
      </div>
      <div class="px-5 py-3 border-t border-slate-100 bg-slate-50/60 flex justify-end">
        <button data-action="${i.kind === 'partner' ? 'open-partner' : 'open-mc'}" data-value="${i.id}" class="${BTN_PRIMARY}">View full details${ic('chevron-right', 'w-4 h-4')}</button>
      </div>
    </div>`;
}

function calTabView(items) {
  const sel = calSelected(items);
  return `
    <div class="grid grid-cols-1 lg:grid-cols-[340px_minmax(0,1fr)] gap-5 items-start">
      <div role="tablist" aria-orientation="vertical" aria-label="Campaigns" class="bg-white rounded-lg border border-slate-200 shadow-sm p-2 space-y-1">
        ${items.map(i => calTab(i, i.id === sel.id)).join('')}
      </div>
      ${calDetail(sel)}
    </div>`;
}

// ---------------------------------------------------------------- Page

function renderCampaignCalendar() {
  const items = calendarItems();
  const count = (st) => items.filter(i => i.status === st).length;
  const viewBtn = (key, icon, label) => {
    const on = cal.view === key;
    return `<button data-action="cal-view" data-value="${key}" aria-pressed="${on}" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${on ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-800'}">${ic(icon, 'w-4 h-4')}${label}</button>`;
  };
  return `
    <div class="space-y-5">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">Campaign Calendar</h1>
          <p class="text-slate-500 text-sm">${plural(count('Ongoing'), 'ongoing campaign')} · ${count('Upcoming')} upcoming · ${count('Completed')} completed</p>
        </div>
        <div class="flex gap-1 p-1 rounded-lg bg-slate-100">${viewBtn('tabs', 'list', 'Tab view')}${viewBtn('calendar', 'calendar-days', 'Calendar view')}</div>
      </div>
      ${!items.length ? `<div class="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500">No campaigns yet.</div>`
        : cal.view === 'tabs' ? calTabView(items) : calMonthView(items)}
    </div>`;
}
