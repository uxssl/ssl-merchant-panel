// =====================================================================
// Settlement Tracker (FAQ 2) and Held Transactions (FAQ 10).
// =====================================================================
const ssSettle = { filter: 'all', shown: 20, mail: { on: true, freq: 'daily', fmt: 'PDF' } };
const ssSettleRows = () => SETTLEMENTS.filter(x => inStores(x.store));
const SS_SETTLE_FILTERS = [['all', 'All'], ['action', 'Needs action'], ['Paid', 'Credited'], ['Pending', 'Upcoming']];

// Generated → Sent to bank → Credited; a returned or held payout stops at step 2 in red / amber.
function ssSettleSteps(x) {
  const genAt = new Date(x.day.getFullYear(), x.day.getMonth(), x.day.getDate(), 23, 59);
  const steps = [
    { label: 'Generated', done: genAt <= NOW },
    { label: x.status === 'Bounced' ? 'Returned by bank' : x.status === 'On Hold' ? 'On hold' : 'Sent to bank', done: x.date <= NOW, bad: x.status === 'Bounced', warn: x.status === 'On Hold' },
    { label: 'Credited', done: x.status === 'Paid' },
  ];
  return `<ol class="flex items-center gap-1.5" aria-label="Settlement progress">${steps.map((s, i) => `
    ${i ? `<span class="h-px w-4 ${s.done ? 'bg-slate-400' : 'bg-slate-200'}" aria-hidden="true"></span>` : ''}
    <li class="flex items-center gap-1 text-[11px] whitespace-nowrap ${s.done ? 'text-slate-700' : 'text-slate-400'}">
      <span class="w-2 h-2 rounded-full ${s.bad ? 'bg-rose-500' : s.warn ? 'bg-amber-500' : s.done ? 'bg-emerald-500' : 'bg-slate-300'}" aria-hidden="true"></span>${s.label}
    </li>`).join('')}</ol>`;
}
function ssSettleAction(x) {
  if (x.status === 'Bounced') return `<button data-action="ss-req-open" data-value="bank" data-store="${x.store}" class="text-xs font-semibold text-primary-600 hover:underline whitespace-nowrap">Fix bank details</button>`;
  if (x.status === 'On Hold') return `<button data-action="ss-req-open" data-value="settle" data-store="${x.store}" class="text-xs font-semibold text-primary-600 hover:underline whitespace-nowrap">Upload KYC documents</button>`;
  if (x.status === 'Paid') return `<span class="font-mono text-[11px] text-slate-500">${x.payments[0]?.ref || ''}</span>`;
  return `<span class="text-[11px] text-slate-500">Pays ${fmtShort(x.date)}, 11:00 AM</span>`;
}

function ssSettleBody() {
  const all = ssSettleRows();
  const f = ssSettle.filter;
  const rows = all.filter(x => f === 'all' || (f === 'action' ? ['Bounced', 'On Hold'].includes(x.status) : x.status === f));
  const issues = all.filter(x => ['Bounced', 'On Hold'].includes(x.status));
  const upcoming = all.filter(x => x.status === 'Pending');
  const week = all.filter(x => x.status === 'Paid' && NOW - x.date < 7 * 864e5);
  const disabled = settlementOffStores();
  const m = ssSettle.mail;
  return `
    <div class="space-y-6">
      ${disabled.length ? ssNote('circle-pause', `<p class="font-semibold">Settlement is disabled for ${disabled.map(s => esc(s.name)).join(', ')}.</p><p>Payments still go through, but payouts wait. <button data-action="ss-req-open" data-value="settle" data-store="${disabled[0].id}" class="font-semibold underline">Turn it back on</button> — upload your documents and it switches on right away.</p>`, 'amber') : ''}
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        ${metricCard({ title: 'Next Payout', value: fmtBDT(upcoming.reduce((n, x) => n + x.settle, 0)), sub: upcoming.length ? `${upcoming.length} payout${upcoming.length > 1 ? 's' : ''} · ${fmtShort(upcoming[upcoming.length - 1].date)}, 11:00 AM` : 'Nothing scheduled' })}
        ${metricCard({ title: 'Credited · 7 Days', value: fmtBDT(week.reduce((n, x) => n + x.paid, 0)), sub: `${week.length} payouts` })}
        ${metricCard({ title: 'Needs Your Action', value: issues.length, sub: 'Returned by bank or on hold' })}
        ${metricCard({ title: 'Held Amount', value: fmtBDT(issues.reduce((n, x) => n + x.fwd, 0)), sub: 'Paid with the next payout once fixed' })}
      </div>
      <div class="space-y-6">
        <div class="space-y-4">
          <div class="flex flex-wrap gap-2">${SS_SETTLE_FILTERS.map(([v, l]) => `<button data-action="ss-settle-filter" data-value="${v}" class="px-3 py-1.5 rounded-full text-xs border ${f === v ? PILL_ACTIVE : PILL_IDLE}">${l}${v === 'action' && issues.length ? ` (${issues.length})` : ''}</button>`).join('')}</div>
          ${dataTable({
            cols: [
              { label: 'Payout', cell: x => `<div class="font-medium text-slate-800 whitespace-nowrap">${fmtDate(x.date)}</div><div class="font-mono text-[11px] text-slate-500">${x.ref}</div>` },
              { label: 'Store', cls: 'hidden lg:table-cell', cell: x => esc(x.storeName) },
              { label: 'Amount', right: true, cell: x => `<span class="font-semibold text-slate-900 whitespace-nowrap">${fmtBDT(x.settle)}</span>` },
              { label: 'Progress', cell: x => `${ssSettleSteps(x)}${x.holdReason ? `<p class="text-[11px] mt-1 ${x.bounce ? 'text-rose-700' : 'text-amber-700'}">${esc(x.holdReason)}</p>` : ''}` },
              { label: 'Reference / Next Step', cell: ssSettleAction },
            ],
            rows: rows.slice(0, ssSettle.shown), rowAttrs: x => `data-action="open-settlement" data-value="${x.ref}"`, emptyTitle: 'No settlement in this view',
          })}
          ${rows.length > ssSettle.shown ? `<div class="flex justify-center"><button data-action="ss-settle-more" class="${BTN_SECONDARY}">Show more (${rows.length - ssSettle.shown})</button></div>` : ''}
        </div>
        ${ssBox(`
          <div class="px-5 py-4 border-b border-slate-100"><h2 class="text-sm font-semibold text-slate-900">Settlement report by email</h2><p class="text-xs text-slate-500 mt-0.5">Stop downloading it — we send it after every payout.</p></div>
          <div class="p-5 space-y-4">
            <label class="flex items-center justify-between gap-3 text-sm text-slate-700"><span>Send reports automatically</span><input type="checkbox" data-ss-mail="on" ${m.on ? 'checked' : ''} class="w-4 h-4 accent-primary-600"></label>
            ${field('Frequency', `<select data-ss-mail="freq" class="${INPUT}" ${m.on ? '' : 'disabled'}>${options([['daily', 'After every payout'], ['weekly', 'Weekly (Sunday)'], ['monthly', 'Monthly (1st)']], m.freq)}</select>`)}
            ${field('Format', `<select data-ss-mail="fmt" class="${INPUT}" ${m.on ? '' : 'disabled'}>${options(['PDF', 'Excel', 'CSV'], m.fmt)}</select>`)}
            <p class="text-xs text-slate-500">Goes to your registered email <span class="font-mono">a•••••@abctrading.com</span>. Change it in User Management.</p>
            <button data-action="toast" data-msg="${m.on ? 'Report emails saved.' : 'Report emails turned off.'}" class="${BTN_PRIMARY} w-full justify-center">Save</button>
          </div>`)}
      </div>
    </div>`;
}

// ----- Held transactions (risk validation) -----------------------------
const SS_HOLD_REASONS = [
  { key: 'fraud', label: 'Fraud check', why: 'The payment matched a fraud pattern (new card, high amount or unusual location).', docs: true },
  { key: 'dispute', label: 'Dispute', why: 'The cardholder’s bank opened a dispute on this payment.', docs: true },
  { key: 'complaint', label: 'Customer complaint', why: 'A customer reported this payment to SSLCOMMERZ.', docs: true },
  { key: 'bank', label: 'Bank fund hold', why: 'The acquiring bank is holding these funds. It releases them automatically.', docs: false },
];
const SS_DOCS = [
  { key: 'id', label: 'Customer photo ID', hint: 'NID, passport, driving licence or labour card' },
  { key: 'card', label: 'Copy of the card used', hint: 'Only the first 6 and last 4 digits visible', card: true },
  { key: 'statement', label: 'Bank statement', hint: 'Showing this transaction line' },
];
const ssHoldState = {};
const ssHeldRows = () => TXNS.filter(t => (t.onHold || t.risk) && inStores(t.store));
function ssHold(t) {
  if (!ssHoldState[t.id]) {
    const reason = SS_HOLD_REASONS[idHash(t.id) % SS_HOLD_REASONS.length];
    const h = idHash(t.id + 'st') % 5;
    const submitted = h === 0 ? addDays(NOW, -0.4) : null;
    ssHoldState[t.id] = { reason, status: !reason.docs ? 'With bank' : submitted ? 'Under review' : 'Documents needed', submitted };
  }
  return ssHoldState[t.id];
}
const SS_HOLD_CLS = { 'Documents needed': 'bg-amber-50 text-amber-700', 'Under review': 'bg-blue-50 text-blue-700', 'With bank': 'bg-slate-100 text-slate-600', Released: 'bg-emerald-50 text-emerald-700' };
const ssDocsFor = (t) => SS_DOCS.filter(d => !d.card || t.type === 'Card');
const ssSla = (h) => { const left = (h.submitted.getTime() + 864e5 - NOW) / 36e5; return left > 0 ? `Decision in ${Math.ceil(left)} h` : 'Decision due now'; };

function ssHeldBody() {
  const rows = ssHeldRows().sort((a, b) => (ssHold(a).status === 'Documents needed' ? 0 : 1) - (ssHold(b).status === 'Documents needed' ? 0 : 1) || b.date - a.date);
  const by = (s) => rows.filter(t => ssHold(t).status === s);
  return `
    <div class="space-y-6">
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        ${metricCard({ title: 'On Hold', value: rows.length, sub: fmtBDT(rows.reduce((n, t) => n + t.amount, 0)) })}
        ${metricCard({ title: 'Need Your Documents', value: by('Documents needed').length, sub: 'Upload to start the review' })}
        ${metricCard({ title: 'Under Review', value: by('Under review').length, sub: 'Decision within 24 h of upload' })}
        ${metricCard({ title: 'With Bank', value: by('With bank').length, sub: 'No action needed from you' })}
      </div>
      ${dataTable({
        cols: [
          { label: 'Transaction', cell: t => idCell(t.id, `${esc(t.method)} · ${t.account}`) },
          { label: 'Store', cls: 'hidden lg:table-cell', cell: t => esc(t.storeName) },
          { label: 'Date', cls: 'hidden md:table-cell', cell: t => dateCell(t.date) },
          { label: 'Amount', right: true, cell: t => `<span class="font-semibold text-slate-900 whitespace-nowrap">${fmtBDT(t.amount)}</span>` },
          { label: 'Reason', cell: t => `<span class="text-xs text-slate-700">${ssHold(t).reason.label}</span>` },
          { label: 'Status', cell: t => { const h = ssHold(t); return `${ssPill(h.status, SS_HOLD_CLS[h.status])}${h.status === 'Under review' ? `<p class="text-[11px] text-slate-500 mt-1">${ssSla(h)}</p>` : ''}`; } },
          { label: 'Action', cell: t => ssHold(t).status === 'Documents needed' ? rowAction('ss-hold-open', t.id, 'upload', 'Upload', { title: `Upload documents for ${t.id}` }) : rowAction('ss-hold-open', t.id, 'eye', 'Details', { title: `Details of ${t.id}` }) },
        ],
        rows, rowAttrs: t => `data-action="ss-hold-open" data-value="${t.id}"`, emptyTitle: 'Nothing is on hold', emptyHint: 'Held payments appear here with the reason and what clears them.',
      })}
      <p class="flex items-start gap-1.5 text-[11px] text-slate-400">${ic('shield-check', 'w-3.5 h-3.5 shrink-0 mt-px')}Documents are uploaded over an encrypted connection and seen only by the SSLCOMMERZ risk team — never send them by email.</p>
    </div>`;
}

ssDrawers['ss-hold'] = (t) => {
  const h = ssHold(t);
  const docs = ssDocsFor(t);
  const editable = h.status === 'Documents needed';
  return drawerShell({
    title: 'Held transaction',
    sub: `<span class="font-mono">${t.id}</span>${ssPill(h.status, SS_HOLD_CLS[h.status])}`,
    body: `
      ${kvGrid([kv('Amount', fmtBDT(t.amount)), kv('Store', esc(t.storeName)), kv('Paid with', `${esc(t.method)} · <span class="font-mono">${t.account}</span>`), kv('Date', `${fmtDate(t.date)}, ${fmtTime(t.date)}`)])}
      ${section('Why it is held', ssNote('info', `<p class="font-semibold">${h.reason.label}</p><p>${h.reason.why}</p>`, 'blue'))}
      ${!h.reason.docs ? ssNote('clock', 'Nothing to upload. The amount is released into your next settlement as soon as the bank clears it.') :
      editable ? section('Documents that clear it', `
        <div class="space-y-4">
          ${docs.map(d => field(d.label, `<input type="file" accept=".pdf,.jpg,.jpeg,.png" data-ss-file="${d.key}" class="block w-full text-sm text-slate-600 file:mr-3 file:px-3 file:py-1.5 file:rounded file:border-0 file:bg-slate-100 file:text-slate-700 file:text-sm">${ssDraft.files[d.key] ? `<span class="mt-1 inline-flex items-center gap-1 text-xs text-emerald-700">${ic('check', 'w-3.5 h-3.5')}${esc(ssDraft.files[d.key])}</span>` : ''}`, { required: true, hint: d.hint, error: ssErr(d.key) })).join('')}
          ${t.type === 'Card' ? ssNote('shield-alert', '<p class="font-semibold">Cover the middle card digits before uploading.</p><p>Only the first 6 and last 4 digits may be visible (PCI-DSS). Images showing a full card number are rejected automatically and deleted.</p>', 'amber') : ''}
          <p class="text-xs text-slate-500">PDF, JPG or PNG, up to 5 MB each. We decide within 24 hours of your upload; once cleared, the amount joins the next settlement.</p>
        </div>`) :
      section('Review', timeline([
        { label: 'Held by SSLCOMMERZ Risk', tone: 'amber', at: t.date },
        { label: 'Documents uploaded', tone: 'blue', at: h.submitted },
        { label: ssSla(h), tone: 'slate', note: 'You will get an email and a notification with the decision.' },
      ]))}`,
    footer: editable ? `<button data-action="ss-tool" data-value="held" class="${BTN_SECONDARY} mr-auto">${ic('arrow-left', 'w-4 h-4')}All held</button><button data-action="close-drawer" class="${BTN_SECONDARY}">Cancel</button><button data-action="ss-hold-submit" data-value="${t.id}" class="${BTN_PRIMARY}">${ic('upload', 'w-4 h-4')}Submit for review</button>` : `<button data-action="ss-tool" data-value="held" class="${BTN_SECONDARY} mr-auto">${ic('arrow-left', 'w-4 h-4')}All held</button><button data-action="close-drawer" class="${BTN_SECONDARY}">Close</button>`,
  });
};

Object.assign(ssActions, {
  'ss-settle-filter': (el) => { ssSettle.filter = el.dataset.value; ssSettle.shown = 20; ssRefresh(); },
  'ss-settle-more': () => { ssSettle.shown += 20; ssRefresh(); },
  'ss-hold-open': (el) => { ssDraft = { files: {} }; formErrors = {}; drawer = { kind: 'ss-hold', item: TXNS.find(t => t.id === el.dataset.value) }; renderDrawer(); },
  'ss-hold-submit': (el) => {
    const t = TXNS.find(x => x.id === el.dataset.value);
    formErrors = {};
    ssDocsFor(t).forEach(d => { if (!ssDraft.files[d.key]) formErrors[d.key] = 'Upload this document.'; });
    if (Object.keys(formErrors).length) { renderDrawer(); return; }
    Object.assign(ssHold(t), { status: 'Under review', submitted: new Date() });
    ssDraft = { files: {} };
    ssRefresh();
    toast('Documents submitted. Decision within 24 hours.', 'success');
  },
});
