// =====================================================================
// Campaign Calendar
// Kept deliberately quiet: one accent colour, no badges or accent edges.
// - Header: a status switch (Ongoing / Upcoming / Completed) so only a few campaign tabs show at once.
// - Tabs: one per campaign — name, start – end date, duration and status. The selected tab is solid blue.
// - One card below: the selected campaign's key facts, then the month calendar. The selected
//   campaign's bar is blue; every other campaign is a light grey bar.
// Clicking a tab or a bar selects that campaign.
// =====================================================================
const cal = { month: new Date(NOW.getFullYear(), NOW.getMonth(), 1), group: null, sel: null };
const CAL_KIND = { partner: 'Partnership', bank: 'Bank', merchant: 'My campaign' };
const CAL_STATUSES = ['Ongoing', 'Upcoming', 'Completed'];
const CAL_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const calStatus = (i) => NOW < i.start ? 'Upcoming' : NOW > i.end ? 'Completed' : 'Ongoing';
const calDays = (a, b) => Math.round((startOfDay(b) - startOfDay(a)) / 864e5);
const calDuration = (i) => calDays(i.start, i.end) + 1;
const calRange = (i) => `${fmtShort(i.start)} – ${fmtDate(i.end)}`;

function calendarItems() {
  const items = [
    ...PARTNER_CAMPAIGNS.map(c => ({ kind: 'partner', c, id: c.id, name: c.name, start: c.start, end: c.end, deadline: partnerEditable(c) ? c.last : null })),
    ...BANK_CAMPAIGNS.filter(c => c.status !== 'Pending').map(c => ({ kind: 'bank', c, id: c.id, name: c.name, start: c.start, end: c.end, deadline: bankEditable(c) ? c.last : null })),
    ...MERCHANT_CAMPAIGNS.filter(c => c.status !== 'Canceled').map(c => ({ kind: 'merchant', c, id: c.id, name: c.name, start: c.start, end: c.end, deadline: null })),
  ].map(i => ({ ...i, status: calStatus(i) }));
  // Soonest first; finished campaigns most recent first.
  return items.sort((a, b) => a.status === 'Completed' && b.status === 'Completed' ? b.end - a.end : a.start - b.start);
}

// The status group on show: the chosen one, else the first that has campaigns.
const calGroup = (items) => cal.group && items.some(i => i.status === cal.group) ? cal.group : CAL_STATUSES.find(st => items.some(i => i.status === st));

function calWhen(i) {
  if (i.status === 'Ongoing') { const left = calDays(NOW, i.end); return left ? `${plural(left, 'day')} left` : 'Last day'; }
  const n = i.status === 'Upcoming' ? calDays(NOW, i.start) : calDays(i.end, NOW);
  return i.status === 'Upcoming' ? (n === 1 ? 'Starts tomorrow' : `Starts in ${n} days`) : (n === 0 ? 'Ended today' : n === 1 ? 'Ended yesterday' : `Ended ${n} days ago`);
}

function calTab(i, on) {
  const days = calDuration(i);
  return `
    <button type="button" role="tab" id="cal-tab-${i.id}" aria-selected="${on}" aria-controls="cal-panel" data-action="cal-select" data-value="${i.id}"
      class="min-w-0 text-left rounded-xl px-4 py-3.5 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 ${on ? 'bg-primary-600 text-white shadow-md shadow-primary-600/25' : 'bg-white ring-1 ring-slate-200 hover:ring-slate-300 hover:shadow-sm'}">
      <span class="flex items-start justify-between gap-3">
        <span class="text-sm font-semibold leading-snug ${on ? 'text-white' : 'text-slate-900'}">${esc(i.name)}</span>
        <span class="shrink-0 text-xs leading-5 ${on ? 'text-white/80' : 'text-slate-500'}">${i.status}</span>
      </span>
      <span class="mt-1.5 flex items-baseline justify-between gap-3 text-xs whitespace-nowrap">
        <span class="${on ? 'text-white/80' : 'text-slate-500'}">${calRange(i)}</span>
        <span class="font-semibold tabular-nums ${on ? 'text-white' : 'text-slate-700'}">${days} day${days === 1 ? '' : 's'}</span>
      </span>
    </button>`;
}

function calFacts(i) {
  const c = i.c;
  const stores = joinedStores(c);
  const pcts = [...new Set(stores.map(id => c.discounts[id].pct))];
  const fact = (label, value) => `<div class="px-5 py-4"><dt class="text-xs text-slate-500">${label}</dt><dd class="mt-1 text-sm font-semibold text-slate-900">${value}</dd></div>`;
  return `
    <div class="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
      <div class="min-w-0">
        <h2 class="text-lg font-semibold text-slate-900 leading-snug">${esc(i.name)}</h2>
        <p class="mt-0.5 text-sm text-slate-500">${CAL_KIND[i.kind]} · ${i.status} · ${calWhen(i)}</p>
      </div>
      <button data-action="${{ partner: 'open-partner', bank: 'open-bc', merchant: 'open-mc' }[i.kind]}" data-value="${i.id}" class="inline-flex items-center gap-1 text-sm font-medium text-primary-600 hover:text-primary-700">View full details${ic('arrow-right', 'w-4 h-4')}</button>
    </div>
    <dl class="mt-3 grid grid-cols-2 md:grid-cols-4 border-y border-slate-100 divide-x divide-slate-100">
      ${fact('Start date', fmtDate(i.start))}
      ${fact('End date', fmtDate(i.end))}
      ${fact('Duration', plural(calDuration(i), 'day'))}
      ${i.deadline ? fact('Update discounts by', `<span class="text-amber-600">${fmtDate(i.deadline)}</span>`) : fact('Your discount', stores.length ? `${pcts.join('% / ')}% · ${plural(stores.length, 'store')}` : 'Not joined')}
    </dl>`;
}

function calMonth(items, sel) {
  const first = cal.month;
  const gridStart = addDays(first, -first.getDay()); // weeks start on Sunday
  const MAX_LANES = 3;
  const weeks = [];
  for (let w = 0; w < 6; w++) {
    const ws = addDays(gridStart, w * 7), we = endOfDay(addDays(ws, 6));
    if (w > 3 && ws.getMonth() !== first.getMonth()) break;
    const lanes = [];
    // The selected campaign takes the top lane so it is never hidden behind "+N more".
    const bars = items.filter(i => i.start <= we && i.end >= ws)
      .sort((a, b) => (b.id === sel.id) - (a.id === sel.id) || a.start - b.start)
      .map(i => {
        const s = Math.max(0, calDays(ws, i.start));
        const e = Math.min(6, calDays(ws, i.end));
        let lane = lanes.findIndex(end => end < s);
        if (lane === -1) { lane = lanes.length; lanes.push(e); } else lanes[lane] = e;
        return { ...i, s, e, lane, cutL: i.start < ws, cutR: i.end > we };
      });
    weeks.push({ ws, bars });
  }
  return `
    <div class="flex items-center justify-between gap-3 px-5 py-4">
      <h3 class="text-base font-semibold text-slate-900">${CAL_MONTHS[first.getMonth()]} ${first.getFullYear()}</h3>
      <div class="flex items-center gap-1">
        <button data-action="cal-nav" data-value="0" class="px-3 py-1.5 text-sm font-medium text-slate-600 rounded-lg hover:bg-slate-100">Today</button>
        <button data-action="cal-nav" data-value="-1" class="p-2 rounded-lg text-slate-500 hover:bg-slate-100" title="Previous month" aria-label="Previous month">${ic('chevron-left', 'w-4 h-4')}</button>
        <button data-action="cal-nav" data-value="1" class="p-2 rounded-lg text-slate-500 hover:bg-slate-100" title="Next month" aria-label="Next month">${ic('chevron-right', 'w-4 h-4')}</button>
      </div>
    </div>
    <div class="grid grid-cols-7 px-2">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => `<div class="px-2 pb-2 text-xs font-medium text-slate-400">${d}</div>`).join('')}</div>
    <div class="px-2 pb-2">
      ${weeks.map(({ ws, bars }) => `
        <div class="relative border-t border-slate-100">
          <div class="grid grid-cols-7">
            ${Array.from({ length: 7 }, (_, d) => {
              const day = addDays(ws, d);
              const isToday = +startOfDay(day) === +TODAY;
              const out = day.getMonth() !== first.getMonth();
              const more = bars.filter(b => b.lane >= MAX_LANES && b.s <= d && b.e >= d).length;
              return `<div class="relative min-h-[96px] p-1.5">
                <span class="text-xs w-6 h-6 inline-flex items-center justify-center rounded-full ${isToday ? 'bg-slate-900 text-white font-semibold' : out ? 'text-slate-300' : 'text-slate-600'}">${day.getDate()}</span>
                ${more ? `<p class="absolute bottom-1 left-2 text-[10px] text-slate-400">+${more} more</p>` : ''}
              </div>`;
            }).join('')}
          </div>
          <div class="absolute inset-x-0 top-8 grid grid-cols-7 gap-y-1 pointer-events-none">
            ${bars.filter(b => b.lane < MAX_LANES).map(b => {
              const on = b.id === sel.id;
              return `<button data-action="cal-select" data-value="${b.id}"
                class="pointer-events-auto mx-0.5 h-6 px-2 text-left text-[11px] font-medium truncate transition-colors ${on ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'} ${b.cutL ? '' : 'rounded-l-md'} ${b.cutR ? '' : 'rounded-r-md'}"
                style="grid-column:${b.s + 1} / ${b.e + 2};grid-row:${b.lane + 1}" title="${esc(b.name)} · ${calRange(b)}">${esc(b.name)}</button>`;
            }).join('')}
          </div>
        </div>`).join('')}
    </div>`;
}

function renderCampaignCalendar() {
  const items = calendarItems();
  if (!items.length) return `<div class="space-y-5"><h1 class="text-2xl font-bold text-slate-900">Campaign Calendar</h1><p class="text-sm text-slate-500">No campaigns yet.</p></div>`;
  const group = calGroup(items);
  const tabs = items.filter(i => i.status === group);
  const sel = items.find(i => i.id === cal.sel) || tabs[0];
  const seg = CAL_STATUSES.map(st => {
    const n = items.filter(i => i.status === st).length;
    const on = st === group;
    return `<button data-action="cal-group" data-value="${st}" aria-pressed="${on}" ${n ? '' : 'disabled'} class="px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-40 ${on ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'}">${st} <span class="ml-0.5 tabular-nums ${on ? 'text-slate-400' : 'text-slate-400'}">${n}</span></button>`;
  }).join('');
  return `
    <div class="space-y-6">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">Campaign Calendar</h1>
          <p class="text-sm text-slate-500">Pick a campaign to see its details and dates.</p>
        </div>
        <div class="flex gap-1 p-1 rounded-xl bg-slate-100">${seg}</div>
      </div>

      <div role="tablist" aria-label="${group} campaigns" class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        ${tabs.map(i => calTab(i, i.id === sel.id)).join('')}
      </div>

      <div id="cal-panel" role="tabpanel" aria-labelledby="cal-tab-${sel.id}" class="bg-white rounded-xl ring-1 ring-slate-200 shadow-sm overflow-hidden">
        ${calFacts(sel)}
        ${calMonth(items, sel)}
      </div>
    </div>`;
}

// Move the calendar to a campaign's start month when none of its days are in the month on show.
function calShowMonth(i) {
  const mStart = cal.month, mEnd = endOfDay(new Date(mStart.getFullYear(), mStart.getMonth() + 1, 0));
  if (i.end < mStart || i.start > mEnd) cal.month = new Date(i.start.getFullYear(), i.start.getMonth(), 1);
}
