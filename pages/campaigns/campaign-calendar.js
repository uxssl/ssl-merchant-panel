// =====================================================================
// Campaign Calendar
// A merchant usually has only a handful of campaigns: a list of campaign tabs grouped by status,
// the selected campaign's key facts, and a month calendar with every campaign as a bar.
// =====================================================================
const cal = { month: new Date(NOW.getFullYear(), NOW.getMonth(), 1), sel: null };
const CAL_COLOR = { partner: '#295cab', merchant: '#eb6834' };
const CAL_STYLE = {
  partner: { on: 'background:#295cab;color:#fff', off: 'background:#f0f4fa;border-left:3px solid #295cab' },
  merchant: { on: 'background:#eb6834;color:#fff', off: 'background:#fdf0ea;border-left:3px solid #eb6834' },
};
const CAL_KIND = { partner: 'Partnership', merchant: 'My campaign' };
const CAL_STATUSES = ['Ongoing', 'Upcoming', 'Completed'];
const CAL_STATUS_CLS = { Ongoing: 'bg-emerald-50 text-emerald-700', Upcoming: 'bg-sky-50 text-sky-700', Completed: 'bg-slate-100 text-slate-500' };
const CAL_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const calStatus = (i) => NOW < i.start ? 'Upcoming' : NOW > i.end ? 'Completed' : 'Ongoing';
const calDays = (a, b) => Math.round((startOfDay(b) - startOfDay(a)) / 864e5);
const calDuration = (i) => calDays(i.start, i.end) + 1;

function calendarItems() {
  const items = [
    ...PARTNER_CAMPAIGNS.map(c => ({ kind: 'partner', c, id: c.id, name: c.name, start: c.start, end: c.end, deadline: partnerEditable(c) ? c.last : null })),
    ...MERCHANT_CAMPAIGNS.filter(c => c.status !== 'Canceled').map(c => ({ kind: 'merchant', c, id: c.id, name: c.name, start: c.start, end: c.end, deadline: null })),
  ].map(i => ({ ...i, status: calStatus(i) }));
  // Running campaigns first, then the next to start, then the most recently finished.
  const rank = { Ongoing: 0, Upcoming: 1, Completed: 2 };
  return items.sort((a, b) => rank[a.status] - rank[b.status] || (a.status === 'Completed' ? b.end - a.end : a.start - b.start));
}

// The campaign whose tab is open: the chosen one, else the first tab.
const calSelected = (items) => items.find(i => i.id === cal.sel) || items[0] || null;

// One tab per campaign. The selected one is solid blue so it stands out from the rest.
function calTab(i, on) {
  return `
    <button type="button" role="tab" id="cal-tab-${i.id}" aria-selected="${on}" aria-controls="cal-panel" data-action="cal-select" data-value="${i.id}"
      class="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-md text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${on ? 'bg-primary-600 text-white' : 'text-slate-700 hover:bg-slate-50'}">
      <span class="text-sm font-medium leading-snug">${esc(i.name)}</span>
      <span class="shrink-0 text-xs tabular-nums ${on ? 'text-white/80' : 'text-slate-400'}">${calDuration(i)}d</span>
    </button>`;
}

// One line on where the campaign is in its run.
function calWhen(i) {
  if (i.status === 'Ongoing') {
    const left = calDays(NOW, i.end);
    return left ? `${plural(left, 'day')} left` : 'Last day';
  }
  const n = i.status === 'Upcoming' ? calDays(NOW, i.start) : calDays(i.end, NOW);
  return i.status === 'Upcoming' ? (n === 1 ? 'Starts tomorrow' : `Starts in ${n} days`) : (n === 0 ? 'Ended today' : n === 1 ? 'Ended yesterday' : `Ended ${n} days ago`);
}

// Month calendar with every campaign as a bar; the selected one is solid and always on the top lane.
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

function calPanel(i) {
  if (!i) return '';
  const c = i.c;
  const stores = joinedStores(c);
  const pcts = [...new Set(stores.map(id => c.discounts[id].pct))];
  const discount = stores.length ? `${pcts.join('% / ')}% at ${plural(stores.length, 'store')}` : 'Not joined yet';
  const fact = (label, value) => `<div><dt class="text-xs text-slate-500">${label}</dt><dd class="mt-0.5 text-sm font-semibold text-slate-900">${value}</dd></div>`;
  return `
    <div id="cal-panel" role="tabpanel" aria-labelledby="cal-tab-${i.id}" class="bg-white rounded-lg border border-slate-200 shadow-sm">
      <div class="flex flex-wrap items-start justify-between gap-3 px-5 py-4 border-b border-slate-100">
        <div class="min-w-0">
          <h2 class="text-lg font-bold text-slate-900 leading-snug">${esc(i.name)}</h2>
          <p class="mt-1 flex items-center gap-2 text-xs text-slate-500"><span class="${STATUS_BADGE} ${CAL_STATUS_CLS[i.status]}">${i.status}</span>${CAL_KIND[i.kind]} · ${calWhen(i)}</p>
        </div>
        <button data-action="${i.kind === 'partner' ? 'open-partner' : 'open-mc'}" data-value="${i.id}" class="text-sm font-medium text-primary-600 hover:text-primary-700 inline-flex items-center gap-1">View details${ic('chevron-right', 'w-4 h-4')}</button>
      </div>
      <dl class="grid grid-cols-2 sm:grid-cols-4 gap-4 px-5 py-4">
        ${fact('Start date', fmtDate(i.start))}
        ${fact('End date', fmtDate(i.end))}
        ${fact('Duration', plural(calDuration(i), 'day'))}
        ${i.deadline ? fact('Update discounts by', `<span class="text-amber-700">${fmtDate(i.deadline)}</span>`) : fact('Your discount', discount)}
      </dl>
    </div>`;
}

function renderCampaignCalendar() {
  const items = calendarItems();
  const sel = calSelected(items);
  const groups = CAL_STATUSES.map(st => ({ st, list: items.filter(i => i.status === st) })).filter(g => g.list.length);
  return `
    <div class="space-y-5">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">Campaign Calendar</h1>
        <p class="text-slate-500 text-sm">Pick a campaign to see its details and dates.</p>
      </div>
      ${items.length ? `
      <div class="grid grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)] gap-5 items-start">
        <div role="tablist" aria-orientation="vertical" aria-label="Campaigns" class="bg-white rounded-lg border border-slate-200 shadow-sm p-2">
          ${groups.map((g, n) => `
            <div class="${n ? 'mt-2' : ''}">
              <p class="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">${g.st}</p>
              ${g.list.map(i => calTab(i, i.id === sel.id)).join('')}
            </div>`).join('')}
        </div>
        <div class="space-y-5 min-w-0">
          ${calPanel(sel)}
          ${calMonthGrid(items, sel)}
        </div>
      </div>` : `<div class="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500">No campaigns yet.</div>`}
    </div>`;
}
