// =====================================================================
// Analytics & Reports — Connected Payment Network
// Starts from the V4 prototype's board (gateway → merchant → store → services) and makes it a live,
// explorable report on portal data:
// - Every node carries real figures for the chosen period (7 / 30 days) from TXNS and SETTLEMENTS.
// - Merchant → store lines are as thick as the store's share of sales and labelled with it;
//   dots flow along the selected store's connections.
// - Hovering a store previews its connection; clicking any node opens an inspector with its figures,
//   a daily trend and a next step (open its transactions, settlements or request activation).
// Styles live in styles.css under `.cpn`. The 1600×950 board scales to the card width (no inner
// scroll); on phones the columns stack and the lines are hidden.
// =====================================================================
AN.network = '/analytics/connected-payment-network';
// depth: how far the network is open — 0 gateway only, 1 + merchant, 2 + stores, 3 + the selected store's services.
// enter: the level that just opened, so only its nodes and lines animate in.
const cpn = { sel: 0, all: false, q: '', period: '30d', inspect: null, depth: 0, enter: null };
const CPN_W = 1600, CPN_H = 700;
// What part of the board is on show at each depth (board units): x shifts the content to the
// centre, y/h crop the height, so a half-open network has no empty space around it.
const CPN_VIEWS = [{ x: 400, y: 200, h: 330 }, { x: 260, y: 200, h: 330 }, { x: 0, y: 0, h: CPN_H }, { x: 0, y: 0, h: CPN_H }];
const CPN_PERIODS = [{ value: '7d', label: '7 Days', days: 7 }, { value: '30d', label: '30 Days', days: 30 }];
const CPN_RAILS = [
  { id: 'visa', name: 'VISA', logo: '<span class="visa">VISA</span>' },
  { id: 'mastercard', name: 'Mastercard', logo: '<span class="mastercard"><i></i><i></i></span>' },
  { id: 'bkash', name: 'bKash', logo: '<span class="bkash">bKash</span>' },
  { id: 'nagad', name: 'Nagad', logo: '<span class="nagad">Nagad</span>' },
  { id: 'rocket', name: 'Rocket', logo: '<span class="rocket">Rocket</span>' },
  { id: 'qr', name: 'Bangla QR', logo: '<span class="qr">▦ QR</span>' },
];
// Channel activations SSLCOMMERZ is still processing (mock).
const CPN_PENDING = { abc_gulshan: ['bKash'] };
const CPN_GUIDE = [
  ['Start here', 'Click SSLCOMMERZ to open your payment network.'],
  ['Next: your merchant account', 'Click it to fan out the stores connected under it.'],
  ['Pick a store', 'Line thickness shows each store\'s share of sales. Click a store to open its channels and settlement bank.'],
  ['Explore', 'Click any channel or the bank for figures and trends. Click the store again to close it.'],
];
const CPN_GUIDE_PHONE = ['Tap SSLCOMMERZ below.', 'Tap your merchant account below.', 'Tap a store to see its channels and bank.'];
const CPN_STORE_TAG = { 'Online & QR': 'Online & QR', 'Only QR': 'Retail Outlet', 'Only Online': 'E-commerce' };

// ---------------------------------------------------------------- Data

const cpnDays = () => CPN_PERIODS.find(p => p.value === cpn.period).days;
const cpnFrom = () => addDays(TODAY, -(cpnDays() - 1));

// Figures for a set of transactions: successful sales, payments, success rate, average ticket.
function cpnFigures(list) {
  const ok = list.filter(t => t.status === 'success');
  const sales = ok.reduce((n, t) => n + t.amount, 0);
  return { sales, payments: ok.length, attempts: list.length, rate: list.length ? ok.length / list.length * 100 : 0, avg: ok.length ? sales / ok.length : 0 };
}

// Successful sales per day across the period, oldest first.
function cpnDaily(list) {
  const days = cpnDays(), from = +cpnFrom();
  const out = Array(days).fill(0);
  list.forEach(t => { if (t.status === 'success') { const d = Math.floor((+startOfDay(t.date) - from) / 864e5); if (d >= 0 && d < days) out[d] += t.amount; } });
  return out;
}

function cpnData() {
  const from = cpnFrom();
  const txns = TXNS.filter(t => t.date >= from);
  const stores = STORES.map(s => {
    const acc = ACCOUNT_STORES.find(a => a.id === s.id);
    const profile = TXN_PROFILES[s.id];
    const list = txns.filter(t => t.store === s.id);
    const rails = CPN_RAILS.map(r => {
      const state = (CPN_PENDING[s.id] || []).includes(r.name) ? 'pending' : profile.channels.includes(r.name) ? 'enabled' : 'disabled';
      const rl = state === 'enabled' ? list.filter(t => t.method === r.name) : [];
      return { ...r, state, list: rl, ...cpnFigures(rl) };
    });
    const enabledSales = rails.reduce((n, r) => n + r.sales, 0);
    rails.forEach(r => { r.share = enabledSales ? r.sales / enabledSales * 100 : 0; });
    const settles = SETTLEMENTS.filter(x => x.store === s.id);
    const lastPaid = settles.filter(x => x.status === 'Paid').sort((a, b) => b.date - a.date)[0];
    const next = settles.filter(x => x.status === 'Pending').sort((a, b) => a.date - b.date)[0];
    const held = settles.filter(x => x.status === 'On Hold' || x.status === 'Bounced').reduce((n, x) => n + x.fwd, 0);
    const ongoing = [...PARTNER_CAMPAIGNS, ...MERCHANT_CAMPAIGNS].filter(c => c.status !== 'Canceled' && NOW >= c.start && NOW <= c.end && joinedStores(c).includes(s.id)).length;
    return {
      id: s.id, name: s.name, tag: CPN_STORE_TAG[acc.type] || acc.type, status: acc.status, mid: profile.mid, list, rails, ...cpnFigures(list),
      bank: STORE_BANK[s.id], onHold: SETTLEMENT_DISABLED.has(s.id), escrow: profile.caps.Escrow,
      settle: { lastPaid, next, held, inPeriod: settles.filter(x => x.date >= from).length, recent: [...settles].sort((a, b) => b.date - a.date).slice(0, 4) }, ongoing,
      holds: TXNS.filter(t => t.escrow && !t.delivered && t.store === s.id).sort((a, b) => a.date - b.date),
      campaigns: [...PARTNER_CAMPAIGNS.map(c => ({ c, kind: 'partner' })), ...MERCHANT_CAMPAIGNS.map(c => ({ c, kind: 'merchant' }))]
        .filter(({ c }) => c.status !== 'Canceled' && c.end >= NOW && joinedStores(c).includes(s.id)).sort((a, b) => a.c.start - b.c.start),
    };
  });
  const total = cpnFigures(txns);
  stores.forEach(s => { s.share = total.sales ? s.sales / total.sales * 100 : 0; });
  return { stores, total, txns };
}

// ---------------------------------------------------------------- Board pieces

const cpnMoney = (n) => fmtBDTShort(Math.round(n));
const cpnPct = (n) => `${n >= 10 || n === 0 ? Math.round(n) : n.toFixed(1)}%`;

// Round +/− button on a node's right edge; it pulses on the node to click next.
const cpnExp = (open, next) => `<span class="cpn-exp ${open ? 'open' : ''} ${next ? 'pulse' : ''}" aria-hidden="true">${ic(open ? 'minus' : 'plus', 'w-4 h-4')}</span>`;
const cpnInfo = (kind) => `<button type="button" class="cpn-info" data-action="cpn-inspect" data-kind="${kind}" aria-label="Show details">${ic('chart-no-axes-column', 'w-3.5 h-3.5')}Details</button>`;
// Nodes of the level that just opened fly in one after another.
const cpnEnter = (level, i = 0) => cpn.enter === level ? ` cpn-enter" style="animation-delay:${i * 90}ms` : '';

function cpnStoreNode(s, i) {
  const on = i === cpn.sel;
  const count = s.rails.filter(r => r.state === 'enabled').length;
  return `
    <div class="node store clickable ${on ? 'selected' : ''}${cpnEnter(2, i)}" data-store="${i}" data-share="${s.share.toFixed(2)}" id="cpn-store${i}" data-action="cpn-store" data-value="${i}" tabindex="0" role="button" aria-pressed="${on}" aria-label="View ${esc(s.name)}">
      <div class="store-card">
        <div class="cpn-card-top">
          <div class="cpn-logo">${ic('store', 'w-5 h-5')}</div>
          <div class="min-w-0"><div class="eyebrow">${esc(s.tag)} <span class="cpn-status"><i></i>${esc(s.status)}</span></div><h2>${esc(s.name)}</h2></div>
        </div>
        <div class="cpn-store-line"><b>${cpnMoney(s.sales)}</b> · ${s.payments.toLocaleString()} payments · ${cpnPct(s.rate)} success</div>
        <div class="cpn-card-stats three">
          <div><span>Sales</span><b>${cpnMoney(s.sales)}</b></div>
          <div><span>Payments</span><b>${s.payments.toLocaleString()}</b></div>
          <div><span>Success</span><b>${cpnPct(s.rate)}</b></div>
        </div>
        <div class="cpn-card-foot"><span>${count} rails · ${s.onHold ? 'settlement on hold' : '1 bank'}</span>${cpnInfo('store')}</div>
      </div>
      ${cpnExp(on && cpn.depth >= 3, cpn.depth === 2 && i === cpn.sel)}
    </div>`;
}

function cpnRail(s) {
  const active = s.rails.filter(r => r.state === 'enabled').length;
  const methods = s.rails.map(r => `
    <div class="method ${r.state} ${cpn.inspect?.kind === 'rail' && cpn.inspect.value === r.id ? 'picked' : ''}" tabindex="0" role="button" data-action="cpn-inspect" data-kind="rail" data-value="${r.id}" aria-label="${r.name}: ${r.state}">
      <div class="method-logo">${r.logo}</div>
      <div class="method-name">${r.name}</div>
      ${r.state === 'enabled'
        ? `<div class="cpn-share"><i style="width:${r.share}%"></i></div><div class="method-state">${cpnPct(r.share)} · ${r.payments}</div>`
        : `<div class="method-state">${r.state === 'pending' ? '◷ PENDING' : '○ DISABLED'}</div>`}
    </div>`).join('');
  const b = s.bank, st = s.settle;
  const bank = `
    <div class="bank-card ${cpn.inspect?.kind === 'bank' ? 'picked' : ''}" tabindex="0" role="button" data-action="cpn-inspect" data-kind="bank" data-value="0">
      <div class="bank-ico">${ic('landmark', 'w-[22px] h-[22px]')}</div>
      <div class="bank-details"><strong>${esc(b.bank)}</strong><small>A/C ${esc(b.account.slice(-9))} · ${st.next ? `next ${fmtShort(st.next.date)} · ${st.next.settle ? cpnMoney(st.next.settle) : 'nothing due'}` : st.lastPaid ? `last ${fmtShort(st.lastPaid.date)} · ${cpnMoney(st.lastPaid.paid)}` : esc(b.branch)}</small></div>
      <span class="badge ${s.onHold ? 'alt' : ''}">${s.onHold ? 'On hold' : 'Primary'}</span>
    </div>`;
  const mods = [
    { name: 'Transaction', note: `${s.payments.toLocaleString()} payments`, icon: 'credit-card' },
    { name: 'Settlement', note: `${st.inPeriod} payouts${st.held ? ` · ${cpnMoney(st.held)} held` : ''}`, icon: 'landmark' },
    { name: 'Campaign', note: s.ongoing ? `${s.ongoing} running now` : 'None running', icon: 'megaphone' },
    { name: 'Escrow', note: s.escrow ? `${s.holds.length} on hold` : 'Not enabled', icon: 'shield-check' },
  ].map(m => `<button type="button" class="mod ${cpn.inspect?.kind === 'mod' && cpn.inspect.value === m.name ? 'picked' : ''}" data-action="cpn-inspect" data-kind="mod" data-value="${m.name}">${ic(m.icon, 'w-5 h-5')}<span>${m.name}<em>${m.note}</em></span></button>`).join('');
  return `
    <div class="panel" id="cpn-payments"><div class="panel-head"><strong>Payment Channels</strong><span>${active} active / ${CPN_RAILS.length} · share of sales</span></div><div class="panel-body"><div class="payment-grid">${methods}</div></div></div>
    <div class="panel" id="cpn-banks"><div class="panel-head"><strong>Settlement Bank Mapping</strong><span>1 mapped bank</span></div><div class="panel-body">${bank}</div></div>
    <div class="panel" id="cpn-modules"><div class="panel-head"><strong>Store Operations</strong><span>this period</span></div><div class="panel-body"><div class="modules">${mods}</div></div></div>`;
}

// ---------------------------------------------------------------- Inspector

// Daily sales as small bars, with the busiest day called out.
function cpnSpark(daily) {
  const max = Math.max(...daily, 1);
  const best = daily.indexOf(Math.max(...daily));
  const w = 100 / daily.length;
  return `
    <div class="cpn-spark" role="img" aria-label="Daily sales, busiest ${fmtShort(addDays(cpnFrom(), best))}">
      <svg viewBox="0 0 100 40" preserveAspectRatio="none">${daily.map((v, i) => `<rect x="${i * w + w * 0.15}" y="${40 - v / max * 38}" width="${w * 0.7}" height="${Math.max(v / max * 38, 0.6)}" rx="0.6" fill="${i === best ? '#ecaf4d' : '#9cc9d0'}"><title>${fmtShort(addDays(cpnFrom(), i))}: ${cpnMoney(v)}</title></rect>`).join('')}</svg>
      <div class="cpn-spark-axis"><span>${fmtShort(cpnFrom())}</span><span>Busiest ${fmtShort(addDays(cpnFrom(), best))}</span><span>${fmtShort(TODAY)}</span></div>
    </div>`;
}

const cpnStat = (label, value) => `<div class="cpn-stat"><span>${label}</span><b>${value}</b></div>`;
const cpnBars = (rows) => `<div class="cpn-bars">${rows.map(r => `<div class="cpn-bar"><span class="cpn-bar-label">${esc(r.label)}</span><span class="cpn-bar-track"><i style="width:${r.pct}%;background:${r.color || '#37a9a2'}"></i></span><b>${cpnPct(r.pct)}</b></div>`).join('')}</div>`;

// A clickable row in an inspector list; opens the portal's own details drawer for the record.
const cpnRow = (action, value, main, sub, right, rightSub = '') => `
  <button type="button" class="cpn-row" data-action="${action}" data-value="${esc(value)}">
    <span class="cpn-row-main"><b>${main}</b><small>${sub}</small></span>
    <span class="cpn-row-right"><b>${right}</b>${rightSub ? `<small>${rightSub}</small>` : ''}</span>
  </button>`;
const CPN_TXN_TONE = { success: '#149a78', failed: '#d9696a', pending: '#dfa044', cancelled: '#9aa9b3', refunded: '#6b7fd7' };

// Store Operations previews: the module's key numbers and latest records, with the full page one click away.
function cpnModuleBody(s, name, period) {
  if (name === 'Transaction') {
    const counts = Object.keys(CPN_TXN_TONE).map(k => ({ k, n: s.list.filter(t => t.status === k).length })).filter(x => x.n);
    const total = s.list.length || 1;
    return `
      <div class="cpn-stats">${cpnStat('Payments', s.payments.toLocaleString())}${cpnStat('Attempts', s.attempts.toLocaleString())}</div>
      <p class="cpn-sub">Status of all attempts · last ${period}</p>
      <div class="cpn-stack">${counts.map(x => `<i style="width:${x.n / total * 100}%;background:${CPN_TXN_TONE[x.k]}" title="${x.k}: ${x.n}"></i>`).join('')}</div>
      <div class="cpn-keys">${counts.map(x => `<span><i style="background:${CPN_TXN_TONE[x.k]}"></i>${x.k[0].toUpperCase() + x.k.slice(1)} ${x.n}</span>`).join('')}</div>
      <p class="cpn-sub">Latest payments</p>
      <div class="cpn-rows">${s.list.slice(0, 5).map(t => cpnRow('open-txn', t.id, esc(t.method), `${fmtShort(t.date)} · ${fmtTime(t.date)}`, fmtBDT(t.amount), `<span style="color:${CPN_TXN_TONE[t.status]}">${t.status}</span>`)).join('') || '<p class="cpn-note">No payments in this period.</p>'}</div>
      <div class="cpn-actions"><button type="button" class="btn primary" data-action="cpn-txns" data-value="">Open transaction list</button></div>`;
  }
  if (name === 'Settlement') {
    const st = s.settle;
    return `
      <div class="cpn-stats">${cpnStat('Next payout', st.next ? `${st.next.settle ? cpnMoney(st.next.settle) : 'Nothing due'}<small>${fmtDate(st.next.date)}${st.next.shortfall ? ' · refunds exceed sales' : ''}</small>` : '—')}${cpnStat('Held / forwarded', cpnMoney(st.held))}</div>
      ${s.onHold ? '<p class="cpn-note">Settlement for this store is on hold. Payments are still accepted; payouts resume once it is enabled again.</p>' : ''}
      <p class="cpn-sub">Recent payouts</p>
      <div class="cpn-rows">${st.recent.map(x => cpnRow('open-settlement', x.ref, fmtDate(x.date), `${x.txnCount} transactions · ${esc(x.bank.bank)}`, cpnMoney(x.settle), x.status)).join('') || '<p class="cpn-note">No payouts yet.</p>'}</div>
      <div class="cpn-actions"><button type="button" class="btn primary" data-action="go" data-value="/settlements">Open settlements</button></div>`;
  }
  if (name === 'Campaign') {
    return `
      <div class="cpn-stats">${cpnStat('Running now', s.ongoing)}${cpnStat('Coming up', s.campaigns.length - s.ongoing)}</div>
      <p class="cpn-sub">Campaigns this store has joined</p>
      <div class="cpn-rows">${s.campaigns.map(({ c, kind }) => {
        const live = NOW >= c.start;
        const days = live ? Math.round((startOfDay(c.end) - TODAY) / 864e5) : Math.round((startOfDay(c.start) - TODAY) / 864e5);
        return cpnRow(kind === 'partner' ? 'open-partner' : 'open-mc', c.id, esc(c.name), `${fmtShort(c.start)} – ${fmtDate(c.end)}`, `${c.discounts[s.id].pct}% off`, live ? `${days} days left` : `starts in ${days} days`);
      }).join('') || '<p class="cpn-note">This store has not joined a running or upcoming campaign.</p>'}</div>
      <div class="cpn-actions"><button type="button" class="btn primary" data-action="go" data-value="/campaigns/campaign-calendar">Open campaign calendar</button><button type="button" class="btn" data-action="go" data-value="/campaigns/partnership-campaigns">Join a campaign</button></div>`;
  }
  if (!s.escrow) return `
    <span class="badge off">○ NOT ENABLED</span>
    <p class="cpn-note">Escrow holds a payment until you confirm delivery, so customers pay with confidence. It is not enabled for ${esc(s.name)}.</p>
    <div class="cpn-actions"><button type="button" class="btn primary" data-action="go" data-value="${SERVICES_PATH}">Activate in Services &amp; Add-ons</button></div>`;
  const held = s.holds.reduce((n, t) => n + t.amount, 0);
  return `
    <div class="cpn-stats">${cpnStat('On hold', s.holds.length)}${cpnStat('Amount held', cpnMoney(held))}</div>
    <p class="cpn-sub">Oldest holds first</p>
    <div class="cpn-rows">${s.holds.slice(0, 5).map(t => cpnRow('open-txn', t.id, esc(t.customer), `${fmtShort(t.date)} · held ${Math.max(0, Math.floor((NOW - t.date) / 864e5))} days`, fmtBDT(t.amount), t.shipment ? 'shipped' : 'awaiting shipment')).join('') || '<p class="cpn-note">Nothing is on hold right now.</p>'}</div>
    <div class="cpn-actions"><button type="button" class="btn primary" data-action="go" data-value="/escrow/hold-transactions">Open escrow holds</button><button type="button" class="btn" data-action="go" data-value="/escrow/service-delivery">Upload delivery file</button></div>`;
}

function cpnInspector(d) {
  const ins = cpn.inspect;
  if (!ins) return '';
  const s = d.stores[cpn.sel];
  const dep = cpn.depth;
  // On phones the columns stack, so the selected store's services open right under that store.
  const phone = innerWidth < 768;
  const rail = `<div class="service-rail${cpnEnter(3)}" id="cpn-rail" aria-live="polite">${phone ? `<p class="cpn-rail-label">${ic('corner-down-right', 'w-4 h-4')}${esc(s.name)} · channels, bank &amp; operations</p>` : ''}${cpnRail(s)}</div>`;
  const period = CPN_PERIODS.find(p => p.value === cpn.period).label.toLowerCase();
  let eyebrow, title, body;
  if (ins.kind === 'gateway' || ins.kind === 'merchant') {
    const t = d.total;
    eyebrow = ins.kind === 'gateway' ? 'Payment Gateway' : 'Merchant Account';
    title = ins.kind === 'gateway' ? 'SSLCOMMERZ' : MERCHANT_NAME;
    body = `
      <div class="cpn-stats">${cpnStat('Sales', cpnMoney(t.sales))}${cpnStat('Payments', t.payments.toLocaleString())}${cpnStat('Success rate', cpnPct(t.rate))}${cpnStat('Avg. ticket', cpnMoney(t.avg))}</div>
      <p class="cpn-sub">Share of sales by store · last ${period}</p>
      ${cpnBars(d.stores.map(x => ({ label: x.name, pct: x.share })))}
      <p class="cpn-sub">Daily sales</p>${cpnSpark(cpnDaily(d.txns))}
      <div class="cpn-actions"><button type="button" class="btn primary" data-action="cpn-txns" data-value="all">View all transactions</button></div>`;
  } else if (ins.kind === 'store') {
    eyebrow = `${s.tag} · ${s.mid}`;
    title = s.name;
    const enabled = s.rails.filter(r => r.state === 'enabled' && r.sales);
    body = `
      <div class="cpn-stats">${cpnStat('Sales', cpnMoney(s.sales))}${cpnStat('Payments', s.payments.toLocaleString())}${cpnStat('Success rate', cpnPct(s.rate))}${cpnStat('Share of merchant', cpnPct(s.share))}</div>
      <p class="cpn-sub">Sales by channel</p>
      ${enabled.length ? cpnBars(enabled.map(r => ({ label: r.name, pct: r.share }))) : '<p class="cpn-note">No sales on enabled channels in this period.</p>'}
      <p class="cpn-sub">Daily sales</p>${cpnSpark(cpnDaily(s.list))}
      <div class="cpn-actions"><button type="button" class="btn primary" data-action="cpn-txns" data-value="">View transactions</button><button type="button" class="btn" data-action="go" data-value="/account/transaction-profile">Transaction profile</button></div>`;
  } else if (ins.kind === 'rail') {
    const r = s.rails.find(x => x.id === ins.value);
    eyebrow = `${s.name} · Payment channel`;
    title = r.name;
    body = r.state === 'enabled' ? `
      <span class="badge">● ENABLED</span>
      <div class="cpn-stats">${cpnStat('Sales', cpnMoney(r.sales))}${cpnStat('Payments', r.payments.toLocaleString())}${cpnStat('Success rate', cpnPct(r.rate))}${cpnStat('Share of store', cpnPct(r.share))}</div>
      <p class="cpn-sub">Daily sales · last ${period}</p>${cpnSpark(cpnDaily(r.list))}
      <div class="cpn-actions"><button type="button" class="btn primary" data-action="cpn-txns" data-value="${esc(r.name)}">View ${esc(r.name)} transactions</button></div>`
      : r.state === 'pending' ? `
      <span class="badge alt">◷ PENDING</span>
      <p class="cpn-note">SSLCOMMERZ is activating ${esc(r.name)} for ${esc(s.name)}. You will get a notification once customers can pay with it.</p>
      <div class="cpn-actions"><button type="button" class="btn" data-action="go" data-value="/support/tickets-queries">Follow up with support</button></div>`
      : `
      <span class="badge off">○ DISABLED</span>
      <p class="cpn-note">${esc(r.name)} is not enabled for ${esc(s.name)}, so customers of this store cannot pay with it.</p>
      <div class="cpn-actions"><button type="button" class="btn primary" data-action="go" data-value="/support/tickets-queries">Request activation</button></div>`;
  } else if (ins.kind === 'mod') {
    eyebrow = `${s.name} · Store operation`;
    title = ins.value;
    body = cpnModuleBody(s, ins.value, period);
  } else {
    const b = s.bank, st = s.settle;
    eyebrow = `${s.name} · Settlement bank`;
    title = b.bank;
    body = `
      ${s.onHold ? '<span class="badge alt">SETTLEMENT ON HOLD</span>' : '<span class="badge">PRIMARY</span>'}
      <div class="cpn-stats">
        ${cpnStat('Last payout', st.lastPaid ? `${cpnMoney(st.lastPaid.paid)}<small>${fmtDate(st.lastPaid.date)}</small>` : '—')}
        ${cpnStat('Next payout', st.next ? `${st.next.settle ? cpnMoney(st.next.settle) : 'Nothing due'}<small>${fmtDate(st.next.date)}${st.next.shortfall ? ' · refunds exceed sales' : ''}</small>` : '—')}
        ${cpnStat('Held / forwarded', cpnMoney(st.held))}
        ${cpnStat('Payouts this period', st.inPeriod)}
      </div>
      <dl class="cpn-dl"><dt>Account name</dt><dd>${esc(b.payee)}</dd><dt>Branch</dt><dd>${esc(b.branch)}</dd><dt>Account</dt><dd>${esc(b.account)}</dd><dt>Routing</dt><dd>${esc(b.routing)}</dd></dl>
      ${s.onHold ? '<p class="cpn-note">Payments are still accepted for this store, but payouts wait until settlement is enabled again. Contact your KAM to resolve it.</p>' : ''}
      <div class="cpn-actions"><button type="button" class="btn primary" data-action="go" data-value="/settlements">View settlements</button></div>`;
  }
  return `
    <aside class="cpn-inspector" role="dialog" aria-labelledby="cpn-ins-title">
      <div class="cpn-ins-head">
        <div class="min-w-0"><div class="eyebrow">${esc(eyebrow)}</div><h3 id="cpn-ins-title">${esc(title)}</h3></div>
        <button type="button" class="cpn-ins-close" data-action="cpn-close" aria-label="Close">${ic('x', 'w-4 h-4')}</button>
      </div>
      <div class="cpn-ins-body">${body}</div>
    </aside>`;
}

// ---------------------------------------------------------------- Page

// One row per store for the selected period: sales, success rate, channels and settlement bank (account masked).
function exportConnectedNetwork() {
  const d = cpnData();
  downloadCsv('connected-payment-network',
    ['Store', 'Type', 'Status', 'Sales (BDT)', 'Successful Payments', 'Attempts', 'Success Rate (%)', 'Average Payment (BDT)', 'Share of Sales (%)', 'Enabled Channels', 'Pending Channels', 'Settlement Bank', 'Account (masked)', 'Settlement On Hold'],
    d.stores.map(s => [s.name, s.tag, s.status, s.sales.toFixed(2), s.payments, s.attempts, s.rate.toFixed(1), s.avg.toFixed(2), s.share.toFixed(1),
      s.rails.filter(r => r.state === 'enabled').map(r => r.name).join('; '), s.rails.filter(r => r.state === 'pending').map(r => r.name).join('; '),
      s.bank ? `${s.bank.bank} - ${s.bank.branch}` : '', s.bank?.account || '', s.onHold ? 'Yes' : 'No']));
}

function renderConnectedNetwork() {
  const d = cpnData();
  cpn.sel = Math.min(cpn.sel, d.stores.length - 1);
  const s = d.stores[cpn.sel];
  const dep = cpn.depth;
  // On phones the columns stack, so the selected store's services open right under that store.
  const phone = innerWidth < 768;
  const rail = `<div class="service-rail${cpnEnter(3)}" id="cpn-rail" aria-live="polite">${phone ? `<p class="cpn-rail-label">${ic('corner-down-right', 'w-4 h-4')}${esc(s.name)} · channels, bank &amp; operations</p>` : ''}${cpnRail(s)}</div>`;
  const period = CPN_PERIODS.map(p => `<button type="button" data-action="cpn-period" data-value="${p.value}" aria-pressed="${cpn.period === p.value}" class="${cpn.period === p.value ? 'on' : ''}">${p.label}</button>`).join('');
  return `
    <div class="cpn" data-print-root>
      <div class="flex items-start justify-between gap-4 flex-wrap mb-4">
        <div class="intro !mb-0 flex-1 min-w-0 basis-60">
          <div>
            <h1>Connected Payment Network</h1>
            <p>Open your network step by step: click SSLCOMMERZ, then your merchant account, then a store to see where its sales come from and where its money goes.</p>
          </div>
        </div>
        ${reportActions('cpn-export')}
      </div>
      <div class="intro">
        <div class="toolbar" data-print-hide>
          <div class="cpn-seg" role="group" aria-label="Period">${period}</div>
          <input id="cpn-search" type="search" value="${esc(cpn.q)}" placeholder="Search a store..." aria-label="Search stores">
          <button type="button" class="btn ${dep >= 3 ? '' : 'primary'}" data-action="cpn-openall" aria-label="${dep >= 3 ? 'Collapse' : 'Open all'}" title="${dep >= 3 ? 'Collapse' : 'Open all'}">${ic(dep >= 3 ? 'minimize-2' : 'maximize-2', 'w-4 h-4 inline -mt-0.5')}<span class="cpn-lbl"> ${dep >= 3 ? 'Collapse' : 'Open all'}</span></button>
          <button type="button" class="btn ${cpn.all ? 'primary' : ''}" data-action="cpn-all" aria-pressed="${cpn.all}">Show All Stores</button>
          <button type="button" class="btn" data-action="cpn-step" data-value="-1" aria-label="Previous store">‹</button>
          <button type="button" class="btn" data-action="cpn-step" data-value="1" aria-label="Next store">›</button>
          <button type="button" class="pill active" data-action="cpn-reset" aria-label="Reset view" title="Reset view">${ic('rotate-ccw', 'w-4 h-4 inline -mt-0.5 cpn-ico')}<span class="cpn-lbl">Reset View</span></button>
        </div>
      </div>

      <div class="board-shell" id="cpn-viewport">
        <div class="board" id="cpn-board">
          <svg class="connections" id="cpn-lines" viewBox="0 0 ${CPN_W} ${CPN_H}" aria-hidden="true"></svg>
          <div class="heading h1">01 / Gateway</div>
          ${dep >= 1 ? '<div class="heading h2">02 / Merchant</div>' : ''}${dep >= 2 ? '<div class="heading h3">03 / Connected Stores</div>' : ''}${dep >= 3 ? '<div class="heading h4">04 / Enabled Services &amp; Settlement</div>' : ''}
          <div class="node gateway clickable" id="cpn-gateway" data-action="cpn-open" data-value="1" tabindex="0" role="button" aria-expanded="${dep >= 1}" aria-label="${dep >= 1 ? 'Close' : 'Open'} the network">
            <div class="cpn-card-top cpn-gw-top">
              <div class="eyebrow">Payment Gateway <span class="cpn-live"><i></i>Live</span></div>
              <span class="cpn-brand"><img src="${LOGO}" alt="SSLCOMMERZ"></span>
            </div>
            <div class="cpn-card-stats">
              <div><span>Sales</span><b>${cpnMoney(d.total.sales)}</b></div>
              <div><span>Success rate</span><b>${cpnPct(d.total.rate)}</b></div>
            </div>
            <div class="cpn-card-foot"><span>Secure routing</span>${cpnInfo('gateway')}</div>
            ${cpnExp(dep >= 1, dep === 0)}
          </div>
          ${dep >= 1 ? `
          <div class="node merchant clickable${cpnEnter(1)}" id="cpn-merchant" data-action="cpn-open" data-value="2" tabindex="0" role="button" aria-expanded="${dep >= 2}" aria-label="${dep >= 2 ? 'Close' : 'Open'} stores">
            <div class="cpn-card-top">
              <div class="cpn-logo">${ic('building-2', 'w-6 h-6')}</div>
              <div class="min-w-0"><div class="eyebrow">Merchant</div><h2>${esc(MERCHANT_NAME)}</h2></div>
            </div>
            <div class="cpn-card-stats">
              <div><span>Payments</span><b>${d.total.payments.toLocaleString()}</b></div>
              <div><span>Avg. ticket</span><b>${cpnMoney(d.total.avg)}</b></div>
            </div>
            <div class="cpn-card-foot"><span>${d.stores.length} stores · top: ${esc([...d.stores].sort((a, b) => b.sales - a.sales)[0].name)}</span>${cpnInfo('merchant')}</div>
            ${cpnExp(dep >= 2, dep === 1)}
          </div>` : ''}
          ${dep >= 2 ? `<div id="cpn-stores">${d.stores.map((st, i) => cpnStoreNode(st, i) + (phone && dep >= 3 && i === cpn.sel ? rail : '')).join('')}</div>` : ''}
          ${dep >= 3 && !phone ? rail : ''}
          ${dep < 3 ? `<div class="cpn-guide g${dep}">${ic(phone ? 'arrow-down' : 'arrow-left', 'w-5 h-5')}<span><strong>${CPN_GUIDE[dep][0]}</strong>${phone ? CPN_GUIDE_PHONE[dep] : CPN_GUIDE[dep][1]}</span></div>` : ''}
        </div>
        ${cpnInspector(d)}
      </div>

      <div class="explain">
        <span class="legend"><i style="background:#36a79a"></i> Gateway &amp; Merchant connections</span>
        <span class="legend"><i style="background:#efb351"></i> Selected store, live flow</span>
        <span class="legend"><i style="background:#b7c4cb"></i> Disabled</span>
        <span class="legend"><i style="background:#dba05e"></i> Pending</span>
        <span style="color:#8396a4;font-size:11px;margin-left:auto">Click a node to open it · Details for its figures · any tile to inspect</span>
      </div>
    </div>`;
}

// ---------------------------------------------------------------- After render: scale, lines, flow

function cpnPos(el, board) {
  let x = 0, y = 0;
  for (let n = el; n && n !== board; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

let cpnObserver = null;
function mountConnectedNetwork() {
  const shell = document.getElementById('cpn-viewport');
  if (!shell) return;
  cpnObserver?.disconnect();
  let lastW = shell.clientWidth;
  cpnObserver = new ResizeObserver(() => { if (shell.clientWidth !== lastW) { lastW = shell.clientWidth; cpnLayout(); } });
  cpnObserver.observe(shell);
  const opened = cpn.enter;
  cpnLayout();
  // Phones: bring what just opened into view, since it may be below the fold.
  if (innerWidth < 768 && opened) {
    const target = opened === 3 ? document.getElementById(`cpn-store${cpn.sel}`) : opened === 2 ? document.getElementById('cpn-stores') : document.getElementById('cpn-merchant');
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function cpnLayout() {
  const shell = document.getElementById('cpn-viewport'), board = document.getElementById('cpn-board');
  if (!shell || !board) return;
  if (innerWidth < 768) { board.style.transform = ''; shell.style.height = ''; cpn.enter = null; return; }
  // Gateway, merchant, their headings and the guide sit on one centre line (the middle store's).
  const MID = 365, put = (el, top) => { if (el) el.style.top = `${Math.round(top)}px`; };
  const storeEls = [...board.querySelectorAll('.store')], rail = document.getElementById('cpn-rail');
  let colTop = Infinity;
  if (storeEls.length) {
    const h = Math.max(...storeEls.map(el => el.offsetHeight)), gap = 26, top0 = MID - (storeEls.length * h + (storeEls.length - 1) * gap) / 2;
    storeEls.forEach((el, i) => put(el, top0 + i * (h + gap)));
    colTop = top0;
  }
  if (rail) { put(rail, MID - rail.offsetHeight / 2); colTop = Math.min(colTop, MID - rail.offsetHeight / 2); }
  if (colTop < Infinity) { put(board.querySelector('.h3'), colTop - 34); put(board.querySelector('.h4'), colTop - 34); }
  const gwEl = document.getElementById('cpn-gateway'), mEl = document.getElementById('cpn-merchant'), guide = board.querySelector('.cpn-guide');
  put(gwEl, MID - gwEl.offsetHeight / 2); put(board.querySelector('.h1'), MID - gwEl.offsetHeight / 2 - 40);
  if (mEl) { put(mEl, MID - mEl.offsetHeight / 2); put(board.querySelector('.h2'), MID - mEl.offsetHeight / 2 - 40); }
  if (guide && cpn.depth < 2) {
    const leftOf = cpn.depth === 0 ? gwEl : mEl;
    guide.style.left = `${leftOf.offsetLeft + leftOf.offsetWidth + 56}px`;
    put(guide, MID - guide.offsetHeight / 2);
  }
  const scale = Math.min(1, shell.clientWidth / CPN_W);
  // Pan and grow from the previous view to this depth's view, like a camera following the click.
  const view = CPN_VIEWS[cpn.depth], from = cpn.view || view;
  const apply = (v) => { board.style.transform = `translate(${v.x * scale}px, ${-v.y * scale}px) scale(${scale})`; shell.style.height = `${Math.ceil(v.h * scale)}px`; };
  if (from !== view) {
    board.style.transition = shell.style.transition = 'none';
    apply(from);
    void board.offsetWidth; // commit the old view before animating
    board.style.transition = shell.style.transition = '';
  }
  apply(view);
  cpn.view = view;

  const at = (id, side) => { const p = cpnPos(document.getElementById(id), board); return { x: side === 'right' ? p.x + p.w : p.x, y: p.y + p.h / 2 }; };
  const curve = (a, b) => { const mid = a.x + (b.x - a.x) * 0.47; return `M ${a.x} ${a.y} C ${mid} ${a.y}, ${mid} ${b.y}, ${b.x} ${b.y}`; };
  const dots = (d, n, dur) => Array.from({ length: n }, (_, k) => `<circle r="4.5" class="cpn-dot"><animateMotion dur="${dur}s" begin="${-k * dur / n}s" repeatCount="indefinite" path="${d}"/></circle>`).join('');
  // Lines of the level that just opened draw themselves in.
  const fresh = (level, i = 0) => cpn.enter === level ? ` cpn-draw" style="animation-delay:${i * 90}ms` : '';
  const dep = cpn.depth;
  let out = '';
  if (dep >= 1) {
    const gw = curve(at('cpn-gateway', 'right'), at('cpn-merchant', 'left'));
    out += `<path class="edge main${fresh(1)}" d="${gw}"/>${dots(gw, 3, 2.4)}`;
  }
  if (dep >= 2) {
    const merchantR = at('cpn-merchant', 'right');
    board.querySelectorAll('.store').forEach((el, i) => {
      const b = at(el.id, 'left'), d = curve(merchantR, b);
      const share = Number(el.dataset.share);
      const width = (2 + share / 100 * 10).toFixed(1);
      const cls = i === cpn.sel && dep >= 3 ? 'active' : cpn.all || dep === 2 ? 'main' : 'inactive';
      out += `<path id="cpn-edge${i}" class="edge ${cls}${fresh(2, i)}" d="${d}" style="stroke-width:${cls === 'inactive' ? Math.max(2, width / 2) : width}px"/>`;
      const mx = (merchantR.x + b.x) / 2, my = (merchantR.y + b.y) / 2;
      out += `<g class="cpn-edge-label${fresh(2, i)}"><rect x="${mx - 24}" y="${my - 12}" width="48" height="24" rx="12"/><text x="${mx}" y="${my + 4}" text-anchor="middle">${cpnPct(share)}</text></g>`;
      if ((i === cpn.sel && dep >= 3) || cpn.all || dep === 2) out += dots(d, 2, 2.2);
    });
  }
  if (dep >= 3) {
    const start = at(`cpn-store${cpn.sel}`, 'right');
    ['cpn-payments', 'cpn-banks', 'cpn-modules'].forEach((id, k) => { const d = curve(start, at(id, 'left')); out += `<path class="edge active${fresh(3, k)}" d="${d}"/>${dots(d, 2, 1.8)}`; });
    out += `<circle class="junction" cx="${start.x}" cy="${start.y}" r="7"/>`;
  }
  document.getElementById('cpn-lines').innerHTML = out;
  cpn.enter = null; // animate a level only once, when it opens
}

// Hovering a store previews its route.
document.addEventListener('mouseover', (e) => {
  const st = e.target.closest?.('.cpn .store');
  document.querySelectorAll('.cpn .edge.preview').forEach(p => { if (!st || p.id !== `cpn-edge${st.dataset.store}`) p.classList.remove('preview'); });
  if (st) document.getElementById(`cpn-edge${st.dataset.store}`)?.classList.add('preview');
});

function cpnSearch(q) {
  cpn.q = q;
  const v = q.trim().toLowerCase();
  if (!v) return;
  const i = STORES.findIndex(s => s.name.toLowerCase().includes(v) || s.id.includes(v));
  if (i >= 0 && (i !== cpn.sel || cpn.depth < 3)) { cpn.enter = cpn.depth < 3 ? (cpn.depth < 2 ? 2 : 3) : null; cpn.sel = i; cpn.all = false; cpn.depth = 3; if (cpn.inspect && ['rail', 'bank', 'store'].includes(cpn.inspect.kind)) cpn.inspect = { kind: 'store' }; render(); }
}

// Open the transaction list filtered to this store (and channel) for the same period.
function cpnOpenTxns(method) {
  const s = txnState('all');
  const store = STORES[cpn.sel].id;
  setStores(method === 'all' ? [] : [store]);
  Object.assign(s, { method: method && method !== 'all' ? method : 'all', range: makeRange(cpn.period), page: 1 });
  s.applied = snapshotFilters(s);
  location.hash = '#/transactions/all';
}
