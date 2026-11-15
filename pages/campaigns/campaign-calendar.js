// =====================================================================
// Campaign Calendar
// A merchant usually has only a handful of campaigns, so the page is kept to two parts: a list of
// campaign tabs grouped by status, and one panel for the selected campaign — its details and a
// month calendar that marks only that campaign's days.
// =====================================================================
const cal = { month: new Date(NOW.getFullYear(), NOW.getMonth(), 1), sel: null };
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

// The month view marks only the selected campaign: its days as a band, start and end as solid dots.
function calMonth(i) {
  const first = cal.month;
  const gridStart = addDays(first, -first.getDay()); // weeks start on Sunday
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  const cells = Math.ceil((first.getDay() + last.getDate()) / 7) * 7;
  const s = +startOfDay(i.start), e = +startOfDay(i.end);
  return `
    <div>
      <div class="flex items-center justify-between gap-3 mb-2">
        <h3 class="text-sm font-semibold text-slate-900">${CAL_MONTHS[first.getMonth()]} ${first.getFullYear()}</h3>
        <div class="flex items-center gap-1">
          <button data-action="cal-nav" data-value="-1" class="p-1.5 rounded-md text-slate-500 hover:bg-slate-100" title="Previous month" aria-label="Previous month">${ic('chevron-left', 'w-4 h-4')}</button>
          <button data-action="cal-nav" data-value="1" class="p-1.5 rounded-md text-slate-500 hover:bg-slate-100" title="Next month" aria-label="Next month">${ic('chevron-right', 'w-4 h-4')}</button>
        </div>
      </div>
      <div class="grid grid-cols-7 text-center">
        ${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => `<div class="py-1.5 text-[11px] font-medium text-slate-400">${d}</div>`).join('')}
        ${Array.from({ length: cells }, (_, n) => {
          const day = addDays(gridStart, n), t = +startOfDay(day);
          const out = day.getMonth() !== first.getMonth();
          const inRange = t >= s && t <= e;
          const edge = t === s || t === e;
          const col = n % 7;
          const band = inRange && !out && s !== e ? `<span class="absolute inset-y-1 bg-primary-50 ${t === s ? 'left-1/2' : 'left-0'} ${t === e ? 'right-1/2' : 'right-0'} ${col === 0 && t !== s ? 'rounded-l-full' : ''} ${col === 6 && t !== e ? 'rounded-r-full' : ''}"></span>` : '';
          const isToday = t === +TODAY;
          const dot = out ? 'text-slate-300' : edge ? 'bg-primary-600 text-white font-semibold' : inRange ? 'text-primary-700 font-medium' : 'text-slate-600';
          return `<div class="relative h-10 flex items-center justify-center">${band}<span class="relative w-8 h-8 inline-flex items-center justify-center rounded-full text-xs ${dot} ${isToday && !edge ? 'ring-1 ring-slate-400' : ''}">${day.getDate()}</span></div>`;
        }).join('')}
      </div>
    </div>`;
}

function calPanel(i) {
  if (!i) return '';
  const c = i.c;
  const stores = joinedStores(c);
  const pcts = [...new Set(stores.map(id => c.discounts[id].pct))];
  const discount = stores.length ? `${pcts.join('% / ')}% at ${plural(stores.length, 'store')}` : 'Not joined yet';
  const fact = (label, value) => `<div class="flex items-center justify-between gap-4 py-2.5"><dt class="text-sm text-slate-500">${label}</dt><dd class="text-sm font-medium text-slate-900 text-right">${value}</dd></div>`;
  return `
    <div id="cal-panel" role="tabpanel" aria-labelledby="cal-tab-${i.id}" class="bg-white rounded-lg border border-slate-200 shadow-sm">
      <div class="flex flex-wrap items-start justify-between gap-3 px-5 py-4 border-b border-slate-100">
        <div class="min-w-0">
          <h2 class="text-lg font-bold text-slate-900 leading-snug">${esc(i.name)}</h2>
          <p class="mt-1 flex items-center gap-2 text-xs text-slate-500"><span class="${STATUS_BADGE} ${CAL_STATUS_CLS[i.status]}">${i.status}</span>${CAL_KIND[i.kind]} · ${calWhen(i)}</p>
        </div>
        <button data-action="${i.kind === 'partner' ? 'open-partner' : 'open-mc'}" data-value="${i.id}" class="text-sm font-medium text-primary-600 hover:text-primary-700 inline-flex items-center gap-1">View details${ic('chevron-right', 'w-4 h-4')}</button>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4 px-5 py-4">
        <dl class="divide-y divide-slate-100 self-start">
          ${fact('Start date', fmtDate(i.start))}
          ${fact('End date', fmtDate(i.end))}
          ${fact('Duration', plural(calDuration(i), 'day'))}
          ${fact('Your discount', discount)}
          ${i.deadline ? fact('Update discounts by', `<span class="text-amber-700">${fmtDate(i.deadline)}</span>`) : ''}
        </dl>
        ${calMonth(i)}
      </div>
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
        ${calPanel(sel)}
      </div>` : `<div class="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500">No campaigns yet.</div>`}
    </div>`;
}
