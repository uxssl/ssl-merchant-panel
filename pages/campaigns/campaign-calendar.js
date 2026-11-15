// =====================================================================
// Campaign Calendar
// A merchant usually has only a handful of campaigns, so the page leads with one tab per campaign
// (name, duration, dates, status). The selected tab drives the details panel and is highlighted
// on the month calendar beside it.
// =====================================================================
const cal = { month: new Date(NOW.getFullYear(), NOW.getMonth(), 1), partner: true, merchant: true, filter: 'all', sel: null };
const CAL_COLOR = { partner: '#295cab', merchant: '#eb6834' };
const CAL_KIND = { partner: 'Partnership', merchant: 'My campaign' };
const CAL_STYLE = {
  partner: { on: 'background:#295cab;color:#fff', off: 'background:#f0f4fa;border-left:3px solid #295cab' },
  merchant: { on: 'background:#eb6834;color:#fff', off: 'background:#fdf0ea;border-left:3px solid #eb6834' },
};
const CAL_STATUSES = ['Ongoing', 'Upcoming', 'Completed'];
const CAL_STATUS_CLS = { Ongoing: 'bg-emerald-50 text-emerald-700', Upcoming: 'bg-sky-50 text-sky-700', Completed: 'bg-slate-100 text-slate-500' };
const CAL_STATUS_TEXT = { Ongoing: 'text-emerald-700', Upcoming: 'text-sky-700', Completed: 'text-slate-500' };
const CAL_STATUS_DOT = { Ongoing: 'bg-emerald-500', Upcoming: 'bg-sky-500', Completed: 'bg-slate-400' };
const CAL_STATUS_ICON = { Ongoing: 'circle-play', Upcoming: 'calendar-clock', Completed: 'circle-check' };
const CAL_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const calStatus = (i) => NOW < i.start ? 'Upcoming' : NOW > i.end ? 'Completed' : 'Ongoing';
const calDays = (a, b) => Math.round((startOfDay(b) - startOfDay(a)) / 864e5);
const calDuration = (i) => calDays(i.start, i.end) + 1;
const calStatusBadge = (st) => `<span class="${STATUS_BADGE} inline-flex items-center gap-1 ${CAL_STATUS_CLS[st]}">${ic(CAL_STATUS_ICON[st], 'w-3 h-3')}${st}</span>`;

function calendarItems() {
  const items = [
    ...(cal.partner ? PARTNER_CAMPAIGNS.map(c => ({ kind: 'partner', c, id: c.id, name: c.name, start: c.start, end: c.end, deadline: partnerEditable(c) ? c.last : null })) : []),
    ...(cal.merchant ? MERCHANT_CAMPAIGNS.filter(c => c.status !== 'Canceled').map(c => ({ kind: 'merchant', c, id: c.id, name: c.name, start: c.start, end: c.end, deadline: null })) : []),
  ].map(i => ({ ...i, status: calStatus(i) }));
  // Running campaigns first, then the next to start, then the most recently finished.
  const rank = { Ongoing: 0, Upcoming: 1, Completed: 2 };
  return items.sort((a, b) => rank[a.status] - rank[b.status] || (a.status === 'Completed' ? b.end - a.end : a.start - b.start));
}

// The campaign whose tab is open: the chosen one if still visible, else the first tab.
function calSelected(items) {
  return items.find(i => i.id === cal.sel) || items[0] || null;
}

// A compact tab: the left edge shows the campaign type, the dot its status.
function calTab(i, on) {
  const days = calDuration(i);
  return `
    <button type="button" role="tab" id="cal-tab-${i.id}" aria-selected="${on}" aria-controls="cal-panel" data-action="cal-select" data-value="${i.id}"
      class="min-w-0 text-left rounded-md border border-l-4 px-3 py-2.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${on ? 'bg-primary-50 border-primary-300 shadow-sm' : 'bg-white border-slate-200 hover:bg-slate-50'}"
      style="border-left-color:${CAL_COLOR[i.kind]}">
      <span class="flex items-center justify-between gap-2">
        <span class="text-sm font-semibold truncate ${on ? 'text-primary-700' : 'text-slate-900'}">${esc(i.name)}</span>
        <span class="shrink-0 inline-flex items-center gap-1 text-[11px] font-medium ${CAL_STATUS_TEXT[i.status]}"><span class="w-1.5 h-1.5 rounded-full ${CAL_STATUS_DOT[i.status]}"></span>${i.status}</span>
      </span>
      <span class="block mt-0.5 text-xs text-slate-500 truncate">${fmtShort(i.start)} – ${fmtDate(i.end)} · <span class="font-medium text-slate-700">${days} day${days === 1 ? '' : 's'}</span></span>
    </button>`;
}

// Where the campaign is in its run: a progress bar while it runs, a countdown before, time since after.
function calProgress(i) {
  const total = calDuration(i);
  if (i.status === 'Ongoing') {
    const day = Math.min(total, calDays(i.start, NOW) + 1);
    const left = total - day;
    return `
      <div>
        <div class="flex items-baseline justify-between text-xs"><span class="font-semibold text-slate-800">Day ${day} of ${total}</span><span class="text-slate-500">${left ? `${plural(left, 'day')} left` : 'Last day'}</span></div>
        <div class="mt-1.5 h-2 rounded-full bg-slate-100 overflow-hidden"><div class="h-full rounded-full bg-emerald-500" style="width:${Math.round(day / total * 100)}%"></div></div>
      </div>`;
  }
  const n = i.status === 'Upcoming' ? calDays(NOW, i.start) : calDays(i.end, NOW);
  const text = i.status === 'Upcoming' ? (n === 1 ? 'Starts tomorrow' : `Starts in ${n} days`) : (n === 0 ? 'Ended today' : n === 1 ? 'Ended yesterday' : `Ended ${n} days ago`);
  return `<p class="flex items-center gap-2 text-sm font-medium ${i.status === 'Upcoming' ? 'text-sky-700' : 'text-slate-500'}">${ic(CAL_STATUS_ICON[i.status], 'w-4 h-4')}${text}</p>`;
}

function calDetail(i) {
  if (!i) return '';
  const c = i.c;
  const stores = joinedStores(c);
  const pcts = [...new Set(stores.map(id => c.discounts[id].pct))];
  const discount = stores.length ? `${pcts.join('% / ')}% at ${plural(stores.length, 'store')}` : 'No stores joined yet';
  const row = (label, value) => `<div><dt class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">${label}</dt><dd class="mt-0.5 text-sm font-medium text-slate-800">${value}</dd></div>`;
  const facts = [
    row('Start date', fmtDate(i.start)),
    row('End date', fmtDate(i.end)),
    row('Duration', plural(calDuration(i), 'day')),
    row('Campaign status', campaignBadge(c.status)),
    ...(i.kind === 'partner' ? [
      row('Bank', esc(c.bank || 'All banks')),
      row('Last participation', fmtDate(c.last)),
    ] : [
      row('Payment channels', plural(c.banks.length + c.mfs.length + c.ib.length + (c.bins.length ? 1 : 0), 'channel')),
      row('Communicated by', esc(c.communicator)),
    ]),
  ];
  return `
    <div id="cal-panel" role="tabpanel" aria-labelledby="cal-tab-${i.id}" class="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden flex flex-col">
      <div class="h-1.5" style="background:${CAL_COLOR[i.kind]}"></div>
      <div class="p-5 space-y-5 flex-1">
        <div>
          <div class="flex items-center gap-2 flex-wrap">
            ${calStatusBadge(i.status)}
            <span class="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500"><span class="w-2 h-2 rounded-sm" style="background:${CAL_COLOR[i.kind]}"></span>${CAL_KIND[i.kind]}</span>
          </div>
          <h2 class="mt-2 text-lg font-bold text-slate-900 leading-snug">${esc(i.name)}</h2>
          <p class="text-xs text-slate-500 font-mono mt-0.5">${c.id}</p>
        </div>
        ${calProgress(i)}
        <dl class="grid grid-cols-2 gap-x-4 gap-y-4">${facts.join('')}</dl>
        <div class="rounded-md bg-slate-50 px-3 py-2.5 flex items-center gap-2.5">
          ${ic('percent', 'w-4 h-4 text-slate-400 shrink-0')}
          <div class="min-w-0"><p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Your discount</p><p class="text-sm font-medium text-slate-800">${discount}</p></div>
        </div>
        ${i.deadline ? `<p class="flex items-start gap-2 rounded-md bg-amber-50 px-3 py-2.5 text-xs text-amber-800">${ic('clock', 'w-4 h-4 shrink-0')}<span>Add or update your store discounts by <strong>${fmtDate(i.deadline)}</strong>.</span></p>` : ''}
      </div>
      <div class="px-5 py-3 border-t border-slate-100 bg-slate-50/60">
        <button data-action="${i.kind === 'partner' ? 'open-partner' : 'open-mc'}" data-value="${i.id}" class="${BTN_PRIMARY} w-full justify-center">${ic('panel-right-open', 'w-4 h-4')}View full details</button>
      </div>
    </div>`;
}

function calMonthGrid(items, sel) {
  const first = cal.month;
  const gridStart = addDays(first, -first.getDay()); // weeks start on Sunday
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MAX_LANES = 2;
  const weeks = [];
  for (let w = 0; w < 6; w++) {
    const ws = addDays(gridStart, w * 7), we = endOfDay(addDays(ws, 6));
    if (w > 3 && ws.getMonth() !== first.getMonth()) break;
    // The selected campaign always takes the top lane so it is never hidden behind "+N more".
    const inWeek = items.filter(i => i.start <= we && i.end >= ws).sort((a, b) => (b.id === sel?.id) - (a.id === sel?.id));
    const lanes = [];
    const bars = inWeek.map(i => {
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
      <div class="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-3">
        <h2 class="text-base font-semibold text-slate-900">${CAL_MONTHS[first.getMonth()]} ${first.getFullYear()}</h2>
        <div class="flex items-center gap-1.5">
          <button data-action="cal-nav" data-value="0" class="px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-md hover:bg-slate-50">Today</button>
          <button data-action="cal-nav" data-value="-1" class="p-1.5 rounded-md border border-slate-200 hover:bg-slate-50" title="Previous month" aria-label="Previous month">${ic('chevron-left', 'w-4 h-4')}</button>
          <button data-action="cal-nav" data-value="1" class="p-1.5 rounded-md border border-slate-200 hover:bg-slate-50" title="Next month" aria-label="Next month">${ic('chevron-right', 'w-4 h-4')}</button>
        </div>
      </div>
      <div class="grid grid-cols-7 border-b border-slate-200 bg-slate-50">${DAYS.map(d => `<div class="px-2 py-1.5 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">${d}</div>`).join('')}</div>
      ${weeks.map(({ ws, bars, deadlines }) => `
        <div class="relative border-b border-slate-100 last:border-0">
          <div class="grid grid-cols-7">
            ${Array.from({ length: 7 }, (_, d) => {
              const day = addDays(ws, d);
              const isToday = +startOfDay(day) === +TODAY;
              const out = day.getMonth() !== first.getMonth();
              const dl = deadlines.filter(x => +startOfDay(x.deadline) === +startOfDay(day));
              const more = bars.filter(b => b.lane >= MAX_LANES && b.s <= d && b.e >= d).length;
              return `<div class="relative min-h-[84px] border-r border-slate-100 last:border-0 p-1.5 ${out ? 'bg-slate-50/70' : ''}">
                <div class="flex items-center justify-between gap-1">
                  <span class="text-xs font-semibold w-6 h-6 inline-flex items-center justify-center rounded-full ${isToday ? 'bg-primary-600 text-white' : out ? 'text-slate-300' : 'text-slate-700'}">${day.getDate()}</span>
                  ${dl.length ? `<span class="w-2 h-2 rounded-full bg-amber-500" title="${dl.map(x => `Last participation date: ${esc(x.name)}`).join(', ')}"></span>` : ''}
                </div>
                ${more ? `<p class="absolute bottom-1 left-1.5 text-[10px] font-medium text-slate-500">+${more} more</p>` : ''}
              </div>`;
            }).join('')}
          </div>
          <div class="absolute inset-x-0 top-8 grid grid-cols-7 gap-y-1 px-0.5 pointer-events-none">
            ${bars.filter(b => b.lane < MAX_LANES).map(b => {
              const on = b.id === sel?.id;
              return `<button data-action="cal-select" data-value="${b.id}"
                class="pointer-events-auto mx-0.5 h-6 px-1.5 text-left text-[11px] font-medium truncate transition ${on ? 'shadow-sm' : 'text-slate-700 opacity-80 hover:opacity-100'} ${b.cutL ? 'rounded-l-none' : 'rounded-l'} ${b.cutR ? 'rounded-r-none' : 'rounded-r'}"
                style="grid-column:${b.s + 1} / ${b.e + 2};grid-row:${b.lane + 1};${CAL_STYLE[b.kind][on ? 'on' : 'off']}" title="${esc(b.name)} · ${periodText(b)}">${esc(b.name)}</button>`;
            }).join('')}
          </div>
        </div>`).join('')}
      <div class="px-4 py-2.5 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
        <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm" style="background:${CAL_COLOR.partner}"></span>Partnership</span>
        <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm" style="background:${CAL_COLOR.merchant}"></span>My campaign</span>
        <span class="inline-flex items-center gap-1.5"><span class="w-2 h-2 rounded-full bg-amber-500"></span>Last participation date</span>
      </div>
    </div>`;
}

function renderCampaignCalendar() {
  const all = calendarItems();
  const items = cal.filter === 'all' ? all : all.filter(i => i.status === cal.filter);
  const sel = calSelected(items);
  const toggle = (key, label) => `<label class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-slate-200 bg-white text-xs font-medium text-slate-700 cursor-pointer hover:bg-slate-50">
    <input type="checkbox" data-cal-toggle="${key}" ${cal[key] ? 'checked' : ''} class="rounded border-slate-300 text-primary-600"><span class="w-2.5 h-2.5 rounded-sm" style="background:${CAL_COLOR[key]}"></span>${label}</label>`;
  const filters = ['all', ...CAL_STATUSES].map(v => {
    const n = v === 'all' ? all.length : all.filter(i => i.status === v).length;
    const on = cal.filter === v;
    return `<button data-action="cal-filter" data-value="${v}" aria-pressed="${on}" class="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${on ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-800'}">${v === 'all' ? 'All' : v}<span class="text-xs tabular-nums ${on ? 'text-primary-600' : 'text-slate-400'}">${n}</span></button>`;
  }).join('');

  return `
    <div class="space-y-5">
      <div class="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">Campaign Calendar</h1>
          <p class="text-slate-500 text-sm">Your partnership and own campaigns at a glance. Pick a campaign to see its details and dates.</p>
        </div>
        <div class="flex items-center gap-2">${toggle('partner', 'Partnership')}${toggle('merchant', 'My campaigns')}</div>
      </div>

      <div class="space-y-3">
        <div class="flex gap-1 p-1 rounded-lg bg-slate-100 overflow-x-auto w-fit max-w-full">${filters}</div>
        ${items.length
          ? `<div role="tablist" aria-label="Campaigns" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-2">${items.map(i => calTab(i, i.id === sel.id)).join('')}</div>`
          : `<div class="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-10 text-center"><p class="text-sm font-semibold text-slate-700">No campaigns to show</p><p class="text-xs text-slate-500 mt-1">Turn on Partnership or My campaigns, or pick another status.</p></div>`}
      </div>

      <div class="grid grid-cols-1 xl:grid-cols-3 gap-5 items-stretch">
        <div class="${sel ? 'xl:col-span-2' : 'xl:col-span-3'}">${calMonthGrid(items, sel)}</div>
        ${calDetail(sel)}
      </div>
    </div>`;
}
