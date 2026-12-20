// =====================================================================
// Payment Status Check — one box for any ID. Replaces FAQ 1.Q1–Q5 and 3.Q1, and the customer
// questions "deducted but failed" and "merchant shows pending".
// =====================================================================
const ssCheck = { q: '', result: null, provider: {} }; // provider: txn id -> 'checking' | outcome key
const MFS = ['bKash', 'Nagad', 'Rocket'];

// Issuer / gateway reasons in words a merchant can pass to the customer.
const SS_REASON = {
  'Insufficient balance': { code: '51', why: 'The customer’s account or card did not have enough balance.', next: 'Ask the customer to pay again with another card or account. No money was taken.' },
  'Declined by issuer': { code: '05', why: 'The customer’s bank refused the payment (“Do not honour”).', next: 'The customer should call their bank: the card may be blocked for online or international use.' },
  'OTP verification failed': { code: 'N7', why: 'The one-time password was wrong or expired.', next: 'Ask the customer to retry and use the newest OTP. Repeated failures usually mean SMS delay at the mobile operator.' },
  'Session timeout at gateway': { code: 'TO', why: 'The customer took too long on the payment page.', next: 'The customer can simply pay again. No money was taken.' },
  '3D Secure authentication failed': { code: '3DS', why: 'The card failed the bank’s 3D Secure check.', next: 'The customer should activate e-commerce / 3D Secure on the card with their bank, then retry.' },
};
const SS_PROVIDER_OUTCOME = {
  none: { tone: 'emerald', icon: 'circle-check', title: 'No debit found', text: (m) => `${m} has no debit for this payment. The customer’s money was not taken — ask them to check their ${m} statement again.` },
  reversed: { tone: 'blue', icon: 'undo-2', title: 'Debited and already reversed', text: (m, d) => `${m} reversed the amount on ${fmtDate(d)}. It reaches the customer’s wallet within 1–3 working days. Nothing to do on your side.` },
  late: { tone: 'amber', icon: 'clock-alert', title: 'Debited — payment succeeded late', text: (m) => `${m} confirmed the payment after the gateway timed out. We have marked it for success: it is added to your next settlement. Deliver the order; if you can’t, refund it from Refund Requests.` },
};

function ssDetect(q) {
  const s = q.trim();
  if (!s) return null;
  const parts = s.split(/\s+/);
  const last4 = parts.find(p => /^\d{4}$/.test(p));
  const amount = parts.map(p => p.replace(/[,৳]/g, '')).find(p => /^\d+(\.\d+)?$/.test(p) && p !== last4);
  if (last4) {
    const rows = TXNS.filter(t => inStores(t.store) && t.type === 'Card' && t.account.endsWith(last4) && (!amount || t.amount === Number(amount))).slice(0, 15);
    return { label: `Card ending ${last4}${amount ? ` · ${fmtBDT(amount)}` : ''}`, rows };
  }
  const k = s.toLowerCase();
  const byId = TXNS.find(t => [t.id, t.valId, t.sslId, t.bankTranId].some(v => v.toLowerCase() === k));
  if (byId) return { label: k.startsWith('val') ? 'Validation ID' : k.startsWith('txn') ? 'Merchant transaction ID' : /^\d+$/.test(k) ? 'Bank transaction ID' : 'SSL transaction ID', rows: [byId] };
  const byMfs = TXNS.find(t => t.mfsTrxId?.toLowerCase() === k);
  if (byMfs) return { label: `${byMfs.method} transaction ID`, rows: [byMfs] };
  return { label: 'Unknown ID', rows: [] };
}
function runSsCheck() { ssCheck.result = ssDetect(ssCheck.q); ssCheck.pick = ssCheck.result?.rows.length === 1 ? ssCheck.result.rows[0].id : null; }

function ssExplain(t) {
  const out = [];
  const refund = REFUND_BY_TXN.get(t.id), cb = CB_BY_TXN.get(t.id);
  if (t.status === 'success' || t.status === 'refunded') {
    const stl = SETTLEMENTS.find(x => x.store === t.store && +x.day === +startOfDay(t.date));
    out.push(ssNote('circle-check', `<p class="font-semibold">Payment successful.</p><p>${stl ? `Settlement ${stl.status === 'Paid' ? 'paid' : stl.status.toLowerCase()} — ${ssToolLink('settle', stl.ref)}, ${fmtDate(stl.date)}.` : 'It joins the store’s next settlement.'}</p>`, 'emerald'));
    if (!t.apiValidated) out.push(ssNote('triangle-alert', `<p class="font-semibold">Your website did not validate this payment.</p><p>That is why the order can still show “pending” on your site. Call the Order Validation API with the validation ID <span class="font-mono">${t.valId}</span>, or mark the order paid by hand.</p>`, 'amber'));
  } else if (t.status === 'failed') {
    const r = SS_REASON[t.reason] || { code: '—', why: t.reason, next: 'Ask the customer to try again.' };
    const foreign = t.issuerLocation === 'Foreign';
    out.push(ssNote('circle-x', `<p class="font-semibold">Failed: ${esc(t.reason)} <span class="font-mono text-xs font-normal">(code ${r.code})</span></p><p>${r.why}${foreign ? ` This card was issued in ${esc(t.issuerCountry)}; many foreign banks block Bangladeshi e-commerce by default.` : ''}</p><p class="mt-1"><span class="font-semibold">Next step:</span> ${r.next}</p>`, 'rose'));
  } else if (t.status === 'pending') {
    out.push(ssNote('hourglass', `<p class="font-semibold">Waiting for the ${esc(t.gateway)} response.</p><p>Most pending payments settle within 30 minutes. Don’t deliver yet.</p>`, 'amber'));
  } else if (t.status === 'cancelled') {
    out.push(ssNote('ban', '<p class="font-semibold">The customer cancelled on the payment page.</p><p>No money was taken. They can pay again.</p>'));
  }
  if (refund) out.push(ssNote('undo-2', `<p class="font-semibold">Refund ${esc(refund.status)} — ${fmtBDT(refund.amount)}</p><p>Card refunds reach the customer in 7–10 working days, MFS in 1–3, after the status is Success. <a href="#/dispute/refund-requests" class="font-semibold underline">Refund Requests</a></p>`, 'blue'));
  if (cb) out.push(ssNote('scale', `<p class="font-semibold">Chargeback: ${esc(cb.stage || cb.status)}</p><p>Reply with your invoice and delivery proof, or accept it. <a href="#/dispute/chargeback-requests" class="font-semibold underline">Chargeback Requests</a></p>`, 'amber'));
  if (t.emiTenure) out.push(ssNote('calendar-range', `<p class="font-semibold">EMI-${t.emiTenure}: converted to ${t.emiTenure}-month EMI.</p><p>If the customer was billed in full, raise a ticket with their bank statement — the issuing bank converts it.</p>`, 'blue'));
  return out.join('');
}

function ssProviderBlock(t) {
  if (!MFS.includes(t.method) || t.status === 'success' || t.status === 'refunded') return '';
  const st = ssCheck.provider[t.id];
  if (!st) return ssBox(`<div class="p-4 flex flex-wrap items-center gap-3">
    <div class="flex-1 min-w-[220px]"><p class="text-sm font-semibold text-slate-900">Customer says money was deducted?</p><p class="text-xs text-slate-500">We ask ${t.method} directly and tell you what happened. Takes a few seconds.</p></div>
    <button data-action="ss-provider" data-value="${t.id}" class="${BTN_PRIMARY}">${ic('refresh-cw', 'w-4 h-4')}Check with ${t.method}</button></div>`);
  if (st === 'checking') return ssNote('loader', `Asking ${t.method}…`, 'blue');
  const o = SS_PROVIDER_OUTCOME[st];
  return ssNote(o.icon, `<p class="font-semibold">${t.method}: ${o.title}</p><p>${o.text(t.method, addDays(t.date, 1))}</p>${st === 'none' ? `<p class="mt-1 text-xs">Customer still disagrees? <a href="#/support/transaction-tickets" class="font-semibold underline">Raise a transaction ticket</a> — this check is attached.</p>` : ''}`, o.tone);
}

function ssTxnCard(t) {
  return `
    <div class="space-y-4">
      ${ssBox(`<div class="p-5 flex flex-wrap items-start justify-between gap-4">
        <div class="space-y-1 min-w-0">
          <div class="flex flex-wrap items-center gap-2">${badge(shownStatus(t))}${t.emiTenure ? symbolChip('bg-indigo-50 text-indigo-700', `EMI-${t.emiTenure}`) : ''}${t.issuerLocation === 'Foreign' ? symbolChip('bg-slate-100 text-slate-600', 'Foreign card') : ''}</div>
          <p class="text-2xl font-bold text-slate-900">${fmtBDT(t.amount)}</p>
          <p class="text-xs text-slate-500">${esc(t.method)} · <span class="font-mono">${t.account}</span> · ${esc(t.storeName)} · ${fmtDate(t.date)}, ${fmtTime(t.date)}</p>
          <p class="text-xs text-slate-500 font-mono">${t.id}${t.mfsTrxId ? ` · ${t.method} ${t.mfsTrxId}` : ''}</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <button data-action="open-txn" data-value="${t.id}" class="${BTN_SECONDARY}">${ic('eye', 'w-4 h-4')}Full details</button>
        </div></div>`)}
      ${ssExplain(t)}
      ${ssProviderBlock(t)}
      ${PCI_NOTE}
    </div>`;
}

function ssCheckBody() {
  const r = ssCheck.result;
  const pick = r && TXNS.find(t => t.id === ssCheck.pick);
  const sampleOf = (f) => TXNS.find(f);
  const samples = [
    ['Merchant ID', sampleOf(t => t.status === 'success' && !t.apiValidated)?.id],
    ['bKash failed', sampleOf(t => t.method === 'bKash' && t.status === 'failed')?.mfsTrxId],
    ['Foreign card failed', sampleOf(t => t.status === 'failed' && t.issuerLocation === 'Foreign')?.id],
    ['EMI', sampleOf(t => t.emiTenure)?.id],
    ['Card last 4', sampleOf(t => t.type === 'Card' && t.status === 'failed')?.account.slice(-4)],
  ].filter(s => s[1]);
  return `
    <div class="space-y-6">
      ${ssBox(`<div class="p-5 space-y-3">
        <div class="flex flex-col sm:flex-row gap-2">
          <div class="relative flex-1">${ic('search', 'w-4 h-4 portal-icon-muted absolute left-3 top-1/2 -translate-y-1/2')}<input id="ss-check-q" value="${esc(ssCheck.q)}" placeholder="Transaction ID, bKash / Nagad TrxID, bank ID — or card last 4 + amount" class="${INPUT} pl-9 font-mono"></div>
          <button data-action="ss-check" class="${BTN_PRIMARY} justify-center">${ic('search', 'w-4 h-4')}Check</button>
        </div>
        <div class="flex flex-wrap items-center gap-2"><span class="text-xs text-slate-500">Try:</span>
          ${samples.map(([l, v]) => `<button data-action="ss-check-sample" data-value="${esc(v)}" class="px-2.5 py-1 rounded-full text-[11px] font-medium border ${PILL_IDLE}">${l}</button>`).join('')}
        </div></div>`)}
      ${!r ? '' : !r.rows.length ? ssNote('search-x', `<p class="font-semibold">No payment found for “${esc(ssCheck.q)}”.</p><p>Check the ID, or the store filter in the header. Rocket and internet-banking payments: search by your merchant transaction ID.</p>`, 'amber') : `
        <p class="text-xs text-slate-500">Detected: <span class="font-semibold text-slate-700">${r.label}</span>${r.rows.length > 1 ? ` · ${r.rows.length} matches — pick one, or add the amount to narrow it` : ''}</p>
        ${r.rows.length > 1 ? dataTable({
          cols: [
            { label: 'Date', cell: t => dateCell(t.date) },
            { label: 'Card', cell: t => `<span class="font-mono text-xs">${t.account}</span>` },
            { label: 'Store', cls: 'hidden md:table-cell', cell: t => esc(t.storeName) },
            { label: 'Amount', right: true, cell: t => `<span class="font-semibold">${fmtBDT(t.amount)}</span>` },
            { label: 'Status', cell: t => badge(shownStatus(t)) },
          ],
          rows: r.rows, rowAttrs: t => `data-action="ss-pick" data-value="${t.id}"`, emptyTitle: '',
        }) : ''}
        ${pick ? ssTxnCard(pick) : ''}`}
    </div>`;
}

Object.assign(ssActions, {
  'ss-check': () => { ssCheck.q = $('#ss-check-q')?.value || ssCheck.q; runSsCheck(); ssRefresh(); },
  'ss-check-sample': (el) => { ssCheck.q = el.dataset.value; runSsCheck(); ssRefresh(); },
  'ss-pick': (el) => { ssCheck.pick = el.dataset.value; ssRefresh(); },
  'ss-provider': (el) => {
    const id = el.dataset.value;
    ssCheck.provider[id] = 'checking';
    ssRefresh();
    setTimeout(() => { ssCheck.provider[id] = ['none', 'reversed', 'late'][idHash(id) % 3]; if (ssToolOpen('check')) ssRefresh(); }, 1100);
  },
});
