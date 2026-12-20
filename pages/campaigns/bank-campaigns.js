// =====================================================================
// Bank Campaigns — old panel "Bank Initiated": a bank sets up the campaign, sometimes with its
// own bank-funded offer. SSL checks it (Pending) and your KAM approves it (KAM Approved); then
// you add each store's discount with "Update" until the last participation date. After that
// it is sent to the bank and closes.
// =====================================================================
let bankDraft = null;
const bankEditable = (c) => c.status === 'KAM Approved' && NOW <= c.last;
const bankOfferText = (o) => o ? `${o.pct}% off, up to ${fmtBDT0(o.maxPerTxn)} per transaction` : 'No bank offer';

function renderBankCampaigns() {
  const s = pageState();
  const rows = campaignRows(BANK_CAMPAIGNS, applied(s));
  const { totalPages, start, pageRows } = paginate(s, rows);
  const statusOpts = [{ label: 'All Status', value: 'all' }, ...BANK_STATUSES.map(v => ({ label: v, value: v }))];
  const open = BANK_CAMPAIGNS.filter(bankEditable);
  const count = (st) => BANK_CAMPAIGNS.filter(c => c.status === st).length;
  const cols = [
    { label: 'Tracking Id', cell: c => `<span class="font-mono text-xs text-slate-700">${c.tracking}</span>` },
    { label: 'Campaign Name', cell: c => `<div class="font-medium text-slate-800">${esc(c.name)}</div><div class="text-xs text-slate-500">${esc(c.bank)}</div>` },
    { label: 'Start Date', cell: c => `<span class="whitespace-nowrap">${fmtDate(c.start)}</span>` },
    { label: 'End Date', cell: c => `<span class="whitespace-nowrap">${fmtDate(c.end)}</span>` },
    { label: 'Status', cell: c => `${campaignBadge(c.status)}${bankEditable(c) ? `<div class="text-[11px] text-amber-600 mt-1 whitespace-nowrap">Update by ${fmtDate(c.last)}</div>` : ''}` },
    { label: 'Action', cell: c => `<div class="flex flex-wrap gap-1.5">
      ${bankEditable(c) ? actionBtn('edit-bc', c.id, 'pencil', 'Update') : ''}
      ${actionBtn('open-bc', c.id, 'eye', 'View')}
    </div>` },
  ];
  return `
    <div class="space-y-6" data-print-root>
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="flex-1 min-w-0 basis-60">
          <h1 class="text-2xl font-bold text-slate-900">Bank Campaigns</h1>
          <p class="text-slate-500 text-sm">Bank initiated campaigns — once your KAM approves one, add each store's discount before the last participation date.</p>
        </div>
        ${reportActions('export')}
      </div>
      <div class="flex flex-col">
        ${listFilterBar(s, 'Tracking ID or Campaign Name', selectPill('list', 'status', 'Status', statusOpts, s.status), { noStore: true })}
        <div data-tour="overview" class="flex flex-col gap-4 pt-4">
          <h2 class="text-sm font-semibold text-slate-900">Overview</h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            ${metricCard({ title: 'Total Campaigns', value: BANK_CAMPAIGNS.length, status: 'all', selected: s.applied.status === 'all' })}
            ${metricCard({ title: 'Pending', value: count('Pending'), sub: 'Waiting for KAM approval', status: 'Pending', selected: s.applied.status === 'Pending' })}
            ${metricCard({ title: 'KAM Approved', value: count('KAM Approved'), sub: open.length ? `${open.length} open for your update · next by ${fmtShort(open.map(c => c.last).sort((a, b) => a - b)[0])}` : 'None open for update', status: 'KAM Approved', selected: s.applied.status === 'KAM Approved' })}
            ${metricCard({ title: 'Sent to Bank (Closed)', value: count('Sent to Bank (Closed)'), status: 'Sent to Bank (Closed)', selected: s.applied.status === 'Sent to Bank (Closed)' })}
          </div>
        </div>
        <div class="space-y-4 pt-6">
          ${listToolbar(rows.length, 'campaigns', applied(s))}
          ${dataTable({ cols, rows: pageRows, rowAttrs: c => `data-action="open-bc" data-value="${c.id}"`, emptyTitle: 'No campaigns found' })}
          ${pager(s, rows.length, start, pageRows.length, totalPages)}
        </div>
      </div>
    </div>`;
}

const bankInfo = (c, { compact = false } = {}) => {
  const items = [
    ...(compact ? [] : [kv('Tracking Id', c.tracking, true)]),
    kv('Campaign Name', esc(c.name)),
    ...(compact ? [] : [kv('Status', campaignBadge(c.status))]),
    kv('Bank Name', esc(c.bank)),
    kv('Bank Offer', bankOfferText(c.offer)),
    kv('Start Date', fmtDate(c.start)),
    kv('End Date', fmtDate(c.end)),
    kv('Merchant Last Participation Date', fmtDate(c.last)),
  ];
  return compact ? `<dl class="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3 text-sm">${items.join('')}</dl>` : kvGrid(items);
};

function bankDrawer(c) {
  const cell = (v) => v === undefined || v === '' ? '<span class="text-slate-300">—</span>' : esc(String(v));
  const editable = bankEditable(c);
  const note = c.status === 'Pending' ? 'Stores can join once your KAM approves this campaign.'
    : c.status === 'KAM Approved' ? `The last participation date (${fmtDate(c.last)}) has passed.`
    : 'This campaign has been sent to the bank and is closed.';
  return drawerShell({
    wide: 'xl',
    title: 'Campaign Details',
    sub: `<span class="font-mono text-xs">${c.tracking}</span>${campaignBadge(c.status)}`,
    body: `
      ${section('Campaign Information', bankInfo(c, { compact: true }))}
      ${section('Campaign - Merchant Discount List', `<div>${miniTable(
        ['Store Name', 'Offer Modality Percent', 'Fully Burned By Merchant', 'Minimum Order Amount', 'Max Discount Amount (per transaction)', 'Recurrent Discount Limit', 'Remarks'],
        STORES.map(st => { const d = c.discounts[st.id] || {}; return [esc(st.name), d.pct !== undefined ? `${d.pct}%` : cell(), cell(d.burned), d.minOrder !== undefined ? fmtBDT0(d.minOrder) : cell(), d.maxPerTxn !== undefined ? fmtBDT0(d.maxPerTxn) : cell(), cell(d.perUser), cell(d.remarks)]; }))}</div>
        <p class="text-[11px] text-slate-500 mt-2">${joinedStores(c).length ? `${joinedStores(c).length} of ${STORES.length} stores take part.` : 'No store has joined this campaign.'}${editable ? '' : ` ${note}`}</p>`)}`,
    footer: editable ? `<button data-action="edit-bc" data-value="${c.id}" class="${BTN_PRIMARY}">${ic('pencil', 'w-4 h-4')}Update</button>` : '',
  });
}

function bankFormDrawer() {
  const c = BANK_CAMPAIGNS.find(x => x.id === bankDraft.id);
  return drawerShell({
    wide: 'xl',
    title: 'Update Campaign',
    sub: `<span>Tick each store that takes part and enter its discount</span>`,
    body: `
      ${section('Campaign Information', bankInfo(c))}
      ${section('Discount Information', storeDiscountTable(bankDraft, PARTNER_COLS, 'bc'))}
      <p class="text-xs text-slate-500">You can change this until ${fmtDate(c.last)}. Untick a store to take it out of the campaign.${c.offer ? ` Your discount is on top of the bank's own offer (${bankOfferText(c.offer)}).` : ''}</p>`,
    footer: `
      <button data-action="open-bc" data-value="${c.id}" class="${BTN_SECONDARY}">Cancel</button>
      <button data-action="save-bc" class="${BTN_PRIMARY}">${ic('save', 'w-4 h-4')}Update</button>`,
  });
}

function validateBank() {
  const e = {};
  for (const [id, row] of Object.entries(bankDraft.rows)) {
    const err = row.on && discountRowError(row);
    if (err) e[`row:${id}`] = err;
  }
  return e;
}
