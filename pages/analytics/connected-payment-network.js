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
const cpn = { sel: 0, all: false, q: '', period: '30d', inspect: null, depth: 0, enter: null, filter: 'all', limit: 10, scroll: 0 };
// Up to this many stores fit the board as cards; a merchant with more gets one scrollable store list instead.
const CPN_MAX_CARDS = 3;
const CPN_PAGE = 10; // stores shown at a time on phones, where the list grows instead of scrolling
const CPN_ROW_H = 52, CPN_LIST_HEAD = 92, CPN_LIST_FOOT = 40;
const CPN_TOP = 64 + 12, CPN_BOTTOM = 12; // kept free above (sticky header) and below the board when it fills the screen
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

// Demo data: this page shows a merchant with 120 stores; ?stores=3 shows the portal's own three as cards.
// The mock payments are spread over them unevenly, so most have no sales, as on a real large account.
const CPN_DEMO = Math.min(500, Number(new URLSearchParams(location.search).get('stores') ?? 120) || 0);
const CPN_DEMO_STORES = CPN_DEMO > STORES.length ? Array.from({ length: CPN_DEMO }, (_, i) => {
  const areas = ['Banani', 'Uttara', 'Mirpur', 'Dhanmondi', 'Gulshan', 'Motijheel', 'Chattogram', 'Sylhet', 'Khulna', 'Rajshahi', 'Barishal', 'Cumilla', 'Bogura'];
  const kinds = ['Outlet', 'Online Shop', 'Express', 'Booking Desk', 'Hosted Checkout', 'App', 'Counter', 'Warehouse', 'Service Point', 'Demo', 'Kiosk'];
  return { id: `demo_${i + 1}`, name: `${areas[i % areas.length]} ${kinds[i % kinds.length]}${i >= 143 ? ` ${i + 1}` : ''}`, base: STORES[i % STORES.length].id };
}) : null;
const cpnStoreList = () => CPN_DEMO_STORES || STORES;
// With many stores the page opens on the store list straight away; with a few it opens step by step.
// On phones the services sit between the stores, so there it starts on the plain list.
const cpnStart = () => cpnStoreList().length <= CPN_MAX_CARDS ? 0 : innerWidth < 768 ? 2 : 3;
cpn.depth = cpnStart();
const cpnTxnStore = (t, i) => CPN_DEMO_STORES ? CPN_DEMO_STORES[Math.floor((((i * 7919) % 1000) / 1000) ** 2.4 * CPN_DEMO_STORES.length * 0.3)].id : t.store;

function cpnData() {
  const from = cpnFrom();
  const txns = TXNS.map((t, i) => CPN_DEMO_STORES ? { ...t, store: cpnTxnStore(t, i) } : t).filter(t => t.date >= from);
  const stores = cpnStoreList().map(s => {
    const base = s.base || s.id;
    const acc = ACCOUNT_STORES.find(a => a.id === base);
    const profile = TXN_PROFILES[base];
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
      // The 120 demo stores copy three real ones; only Gulshan's copies are on hold, so most of the list stays normal.
      base, bank: STORE_BANK[base], onHold: s.base ? base === 'abc_gulshan' : SETTLEMENT_DISABLED.has(base), escrow: profile.caps.Escrow,
      settle: { lastPaid, next, held, inPeriod: settles.filter(x => x.date >= from).length, recent: [...settles].sort((a, b) => b.date - a.date).slice(0, 4) }, ongoing,
      holds: TXNS.filter(t => t.escrow && !t.delivered && t.store === s.id).sort((a, b) => a.date - b.date),
      campaigns: [...PARTNER_CAMPAIGNS.map(c => ({ c, kind: 'partner' })), ...MERCHANT_CAMPAIGNS.map(c => ({ c, kind: 'merchant' }))]
        .filter(({ c }) => c.status !== 'Canceled' && c.end >= NOW && joinedStores(c).includes(s.id)).sort((a, b) => a.c.start - b.c.start),
    };
  });
  const total = cpnFigures(txns);
  stores.forEach(s => { s.share = total.sales ? s.sales / total.sales * 100 : 0; });
  const many = stores.length > CPN_MAX_CARDS;
  if (many) stores.sort((a, b) => b.sales - a.sales || b.payments - a.payments || a.name.localeCompare(b.name));
  return { stores, total, txns, many };
}

const CPN_FILTERS = [['all', 'All', () => true], ['sales', 'With sales', s => s.sales > 0], ['none', 'No sales', s => !s.sales]];
const cpnMatches = (s, v) => s.name.toLowerCase().includes(v) || s.id.includes(v);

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

// Many stores: one compact row each, top sellers first, inside a list that scrolls on its own.
function cpnStoreListHtml(d, rail, phone) {
  const v = cpn.q.trim().toLowerCase();
  const found = d.stores.map((s, i) => ({ s, i })).filter(({ s }) => !v || cpnMatches(s, v));
  const keep = CPN_FILTERS.find(f => f[0] === cpn.filter)[2];
  const rows = found.filter(({ s }) => keep(s));
  const at = rows.findIndex(({ i }) => i === cpn.sel);
  const shown = phone ? rows.slice(0, Math.max(cpn.limit, cpn.depth >= 3 ? at + 1 : 0)) : rows;
  return `
    <div class="cpn-list${cpnEnter(2)}" id="cpn-list">
      <div class="cpn-list-head">
        <div class="cpn-list-title"><strong>${v ? `${found.length} of ${d.stores.length}` : d.stores.length} stores</strong><span>Highest sales first</span></div>
        <div class="cpn-chips" role="group" aria-label="Filter stores">${CPN_FILTERS.map(([id, label, fn]) => `<button type="button" id="cpn-filter-${id}" data-action="cpn-filter" data-value="${id}" aria-pressed="${cpn.filter === id}" class="${cpn.filter === id ? 'on' : ''}">${label} <b>${found.filter(({ s }) => fn(s)).length}</b></button>`).join('')}</div>
      </div>
      <div class="cpn-list-body" id="cpn-list-body">
        ${shown.map(({ s, i }) => {
          const on = i === cpn.sel && cpn.depth >= 3;
          return `
          <div class="cpn-srow ${on ? 'selected' : ''} ${s.sales ? '' : 'idle'}" id="cpn-store${i}" data-store="${i}" data-share="${s.share.toFixed(2)}" data-action="cpn-store" data-value="${i}" tabindex="0" role="button" aria-pressed="${on}" aria-label="View ${esc(s.name)}">
            <div class="cpn-srow-main"><b title="${esc(s.name)}">${esc(s.name)}</b><small>${s.onHold ? '<em>On hold</em>' : esc(s.tag)} · ${s.attempts ? `${s.payments.toLocaleString()} paid · ${cpnPct(s.rate)}` : 'no payments'}</small></div>
            <div class="cpn-srow-sales"><b>${cpnMoney(s.sales)}</b><small>${cpnPct(s.share)} of sales</small></div>
            <button type="button" class="cpn-srow-info" data-action="cpn-store-info" data-value="${i}" aria-label="Details for ${esc(s.name)}" title="Details">${ic('chart-no-axes-column', 'w-4 h-4')}</button>
          </div>${on && phone ? rail : ''}`;
        }).join('') || '<p class="cpn-list-empty">No store matches. Try another name or filter.</p>'}
        ${shown.length < rows.length ? `<button type="button" class="cpn-more" id="cpn-more" data-action="cpn-more">Show ${Math.min(CPN_PAGE, rows.length - shown.length)} more · ${rows.length - shown.length} left</button>` : ''}
      </div>
      ${!phone ? `<button type="button" class="cpn-list-foot" id="cpn-list-foot" data-action="cpn-scroll"><span></span>${ic('chevron-down', 'w-4 h-4')}</button>` : ''}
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
  if (!daily.some(Boolean)) return '<p class="cpn-note">No sales in this period.</p>';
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

// Share of sales per store; on large accounts the top ones, with the rest added up in one row.
function cpnTopShares(stores) {
  const rows = stores.map(x => ({ label: x.name, pct: x.share }));
  if (rows.length <= 9) return rows;
  const rest = rows.slice(8);
  return [...rows.slice(0, 8), { label: `${rest.length} other stores`, pct: rest.reduce((n, x) => n + x.pct, 0), color: '#9aa9b3' }];
}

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
      ${cpnBars(cpnTopShares(d.stores))}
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
    <div class="cpn-dim" data-action="cpn-close" aria-hidden="true"></div>
    <aside class="cpn-inspector" role="dialog"${innerWidth < 768 ? ' aria-modal="true"' : ''} aria-labelledby="cpn-ins-title">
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
  // A long list can scroll or filter the selected store out of sight, so its services carry its name.
  const rail = `<div class="service-rail${cpnEnter(3)}" id="cpn-rail" aria-live="polite">${phone ? `<p class="cpn-rail-label">${ic('corner-down-right', 'w-4 h-4')}${esc(s.name)} · channels, bank &amp; operations</p>` : d.many ? `<p class="cpn-rail-name">${ic('store', 'w-4 h-4')}${esc(s.name)}</p>` : ''}${cpnRail(s)}</div>`;
  const period = CPN_PERIODS.map(p => `<button type="button" data-action="cpn-period" data-value="${p.value}" aria-pressed="${cpn.period === p.value}" class="${cpn.period === p.value ? 'on' : ''}">${p.label}</button>`).join('');
  return `
    <div class="cpn" data-print-root>
      <div class="flex items-start justify-between gap-4 flex-wrap mb-4">
        <div class="intro !mb-0 flex-1 min-w-0 basis-60">
          <div>
            <h1>Connected Payment Network</h1>
            <p>${d.many ? `All ${d.stores.length} stores under your merchant account, highest sales first. Pick a store` : 'Open your network step by step: click SSLCOMMERZ, then your merchant account, then a store'} to see where its sales come from and where its money goes.</p>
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
          ${dep >= 2 ? `<div id="cpn-stores">${d.many ? cpnStoreListHtml(d, rail, phone) : d.stores.map((st, i) => cpnStoreNode(st, i) + (phone && dep >= 3 && i === cpn.sel ? rail : '')).join('')}</div>` : ''}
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

// Focus moves into the details when they open, and back to what opened them when they close.
let cpnOpened = null;
function cpnDetailsFocus() {
  const ins = cpn.inspect;
  if (ins) {
    if (!cpnOpened) document.querySelector('.cpn-ins-close')?.focus({ preventScroll: true });
    cpnOpened = ins;
  } else if (cpnOpened) {
    const value = cpnOpened.value ? `[data-value="${cpnOpened.value}"]` : '';
    const scope = cpnOpened.kind === 'store' ? `#cpn-store${cpn.sel} ` : '';
    (document.querySelector(`.cpn ${scope}[data-action="cpn-inspect"][data-kind="${cpnOpened.kind}"]${value}`) || document.querySelector(`${scope || '.cpn '}.cpn-srow-info`))?.focus({ preventScroll: true });
    cpnOpened = null;
  }
}

// Away = anywhere on the page except the details, what opens other details, and the period (same item, other dates).
const cpnClickedAway = (t) => !!t.closest('#page') && !t.closest('.cpn-inspector, .cpn-dim, [data-action="cpn-inspect"], [data-action="cpn-store-info"], [data-action="cpn-period"]');
function cpnDismiss() {
  cpn.inspect = cpnOpened = null;
  document.querySelectorAll('.cpn-inspector, .cpn-dim').forEach(el => el.remove());
  document.querySelectorAll('.cpn .picked').forEach(el => el.classList.remove('picked'));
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
  cpnDetailsFocus();
  const body = document.getElementById('cpn-list-body');
  if (body && innerWidth >= 768) {
    let frame = 0;
    body.addEventListener('scroll', () => { cpn.scroll = body.scrollTop; cancelAnimationFrame(frame); frame = requestAnimationFrame(() => { cpnLines(); cpnListFoot(); }); }, { passive: true });
  }
  // Phones: bring what just opened into view, since it may be below the fold.
  if (innerWidth < 768 && opened) {
    const target = opened === 3 ? document.getElementById(`cpn-store${cpn.sel}`) : opened === 2 ? document.getElementById('cpn-stores') : document.getElementById('cpn-merchant');
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  // Larger screens: once the board has grown, line it up with the screen so the whole store list shows.
  if (body && innerWidth >= 768 && opened <= 2 && opened && cpn.depth >= 2) setTimeout(() => {
    const box = shell.getBoundingClientRect();
    if (shell.isConnected && box.bottom > innerHeight) window.scrollBy({ top: box.top - CPN_TOP, behavior: 'smooth' });
  }, 600);
}

function cpnLayout() {
  const shell = document.getElementById('cpn-viewport'), board = document.getElementById('cpn-board');
  if (!shell || !board) return;
  if (innerWidth < 768) { board.style.transform = board.style.height = shell.style.height = ''; shell.querySelector('.cpn-inspector')?.removeAttribute('style'); cpn.enter = null; return; }
  // Gateway, merchant, their headings and the guide sit on one centre line (the middle store's).
  const many = cpnStoreList().length > CPN_MAX_CARDS;
  const scale = Math.min(1, shell.clientWidth / CPN_W);
  // The store list takes as many rows as one screen can show; the rest scroll inside it.
  const total = cpnStoreList().length;
  let listH = CPN_LIST_HEAD + total * CPN_ROW_H + 2;
  const maxH = Math.max(CPN_H, (innerHeight - CPN_TOP - CPN_BOTTOM) / scale) - 88;
  // Ends on a half row, a hint that the list goes on.
  if (listH > maxH) listH = CPN_LIST_HEAD + CPN_LIST_FOOT + (Math.floor((maxH - CPN_LIST_HEAD - CPN_LIST_FOOT) / CPN_ROW_H - 0.5) + 0.5) * CPN_ROW_H;
  const boardH = many ? Math.max(CPN_H, listH + 88) : CPN_H;
  if (many) {
    board.style.height = `${boardH}px`;
    document.getElementById('cpn-lines').setAttribute('viewBox', `0 0 ${CPN_W} ${boardH}`);
  }
  const MID = many ? boardH / 2 + 15 : 365, put = (el, top) => { if (el) el.style.top = `${Math.round(top)}px`; };
  const storeEls = [...board.querySelectorAll('.store')], rail = document.getElementById('cpn-rail');
  let colTop = Infinity;
  if (storeEls.length) {
    const h = Math.max(...storeEls.map(el => el.offsetHeight)), gap = 26, top0 = MID - (storeEls.length * h + (storeEls.length - 1) * gap) / 2;
    storeEls.forEach((el, i) => put(el, top0 + i * (h + gap)));
    colTop = top0;
  }
  const list = document.getElementById('cpn-list');
  if (list) {
    const h = listH, body = document.getElementById('cpn-list-body');
    list.style.height = `${h}px`;
    colTop = MID - h / 2;
    put(list, colTop);
    body.scrollTop = cpn.scroll;
    // Previous / next can select a store outside the visible rows.
    const row = cpn.reveal && document.getElementById(`cpn-store${cpn.sel}`);
    if (row && (row.offsetTop < body.scrollTop || row.offsetTop + row.offsetHeight > body.scrollTop + body.clientHeight)) body.scrollTop = row.offsetTop - (body.clientHeight - row.offsetHeight) / 2;
    cpn.scroll = body.scrollTop;
    cpnListFoot();
  }
  cpn.reveal = false;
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
  if (guide && many && cpn.depth === 2) put(guide, MID - guide.offsetHeight / 2);
  // Pan and grow from the previous view to this depth's view, like a camera following the click.
  let view = CPN_VIEWS[cpn.depth];
  if (many) view = cpn.depth < 2 ? { ...view, y: MID - view.h / 2 } : { x: 0, y: 0, h: boardH };
  const from = cpn.view || view;
  const apply = (v) => { board.style.transform = `translate(${v.x * scale}px, ${-v.y * scale}px) scale(${scale})`; shell.style.height = `${Math.ceil(v.h * scale)}px`; };
  if (from !== view) {
    board.style.transition = shell.style.transition = 'none';
    apply(from);
    void board.offsetWidth; // commit the old view before animating
    board.style.transition = shell.style.transition = '';
  }
  apply(view);
  const ins = shell.querySelector('.cpn-inspector');
  if (ins) { // right side, halfway down the part of the board that is on screen
    const boardPx = view.h * scale, shellTop = shell.getBoundingClientRect().top, top = Math.max(14, CPN_TOP - shellTop);
    const middle = (Math.max(shellTop, CPN_TOP) + Math.min(shellTop + boardPx, innerHeight)) / 2 - shellTop;
    ins.style.maxHeight = `${Math.min(boardPx - 28, innerHeight - CPN_TOP - CPN_BOTTOM, Math.max(360, boardPx - top - 14))}px`;
    ins.style.top = `${Math.max(top, Math.min(middle - ins.offsetHeight / 2, boardPx - ins.offsetHeight - 14))}px`;
  }
  cpn.view = view;
  cpnLines();
  cpn.enter = null; // animate a level only once, when it opens
}

// Bottom bar of the store list: how many stores are still below, or the way back up at the end.
function cpnListFoot() {
  const foot = document.getElementById('cpn-list-foot'), body = document.getElementById('cpn-list-body');
  if (!foot) return;
  const rows = body.querySelectorAll('.cpn-srow').length;
  const left = Math.max(0, rows - Math.floor((body.scrollTop + body.clientHeight + 2) / CPN_ROW_H));
  foot.hidden = body.offsetTop + rows * CPN_ROW_H <= foot.parentElement.clientHeight;
  foot.classList.toggle('end', !left);
  foot.firstElementChild.textContent = left ? `Scroll for ${left} more store${left === 1 ? '' : 's'}` : `All ${rows} shown · Back to top`;
}

// Draws the connections; runs again while a long store list scrolls, so lines follow its visible rows.
function cpnLines() {
  const board = document.getElementById('cpn-board');
  if (!board) return;
  const list = document.getElementById('cpn-list'), body = document.getElementById('cpn-list-body');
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
    if (list) {
      // Shares are small with many stores, so thickness is relative to the top seller.
      const most = Math.max(...[...body.querySelectorAll('.cpn-srow')].map(el => Number(el.dataset.share)), 1);
      const x = list.offsetLeft, top = cpnPos(body, board).y;
      body.querySelectorAll('.cpn-srow').forEach((el) => {
        const y = el.offsetTop + el.offsetHeight / 2 - body.scrollTop;
        if (y < 4 || y > body.clientHeight - 4) return;
        const i = Number(el.dataset.store), share = Number(el.dataset.share), d = curve(merchantR, { x, y: top + y });
        const cls = i === cpn.sel && dep >= 3 ? 'active' : share && (cpn.all || dep === 2) ? 'main' : 'inactive';
        const width = cls === 'inactive' ? 1.5 : 1.5 + share / most * 8;
        out += `<path id="cpn-edge${i}" class="edge ${cls}${cpn.enter === 2 ? ' cpn-draw' : ''}" d="${d}" style="stroke-width:${width.toFixed(1)}px"/>`;
        if (cls !== 'inactive') out += dots(d, 2, 2.2);
      });
    } else board.querySelectorAll('.store').forEach((el, i) => {
      const b = at(el.id, 'left'), d = curve(merchantR, b);
      const share = Number(el.dataset.share);
      const width = (2 + share / 100 * 10).toFixed(1);
      const cls = i === cpn.sel && dep >= 3 ? 'active' : cpn.all || dep === 2 ? 'main' : 'inactive';
      out += `<path id="cpn-edge${i}" class="edge ${cls}${cpn.enter === 2 ? ' cpn-draw' : ''}" d="${d}" style="animation-delay:${i * 90}ms;stroke-width:${cls === 'inactive' ? Math.max(2, width / 2) : width}px"/>`;
      const mx = (merchantR.x + b.x) / 2, my = (merchantR.y + b.y) / 2;
      out += `<g class="cpn-edge-label${fresh(2, i)}"><rect x="${mx - 24}" y="${my - 12}" width="48" height="24" rx="12"/><text x="${mx}" y="${my + 4}" text-anchor="middle">${cpnPct(share)}</text></g>`;
      if ((i === cpn.sel && dep >= 3) || cpn.all || dep === 2) out += dots(d, 2, 2.2);
    });
  }
  if (dep >= 3) {
    const row = document.getElementById(`cpn-store${cpn.sel}`);
    let start;
    if (list) {
      // Scrolled out of view: leave from the edge it went past. Filtered out: from the middle.
      const y = row ? row.offsetTop + row.offsetHeight / 2 - body.scrollTop : body.clientHeight / 2;
      start = { x: list.offsetLeft + list.offsetWidth, y: cpnPos(body, board).y + Math.max(14, Math.min(body.clientHeight - 14, y)) };
    } else start = at(row.id, 'right');
    ['cpn-payments', 'cpn-banks', 'cpn-modules'].forEach((id, k) => { const d = curve(start, at(id, 'left')); out += `<path class="edge active${fresh(3, k)}" d="${d}"/>${dots(d, 2, 1.8)}`; });
    out += `<circle class="junction" cx="${start.x}" cy="${start.y}" r="7"/>`;
  }
  document.getElementById('cpn-lines').innerHTML = out;
}

window.addEventListener('resize', () => { if (document.getElementById('cpn-list')) cpnLayout(); });

// Hovering a store previews its route.
document.addEventListener('mouseover', (e) => {
  const st = e.target.closest?.('.cpn [data-store]');
  document.querySelectorAll('.cpn .edge.preview').forEach(p => { if (!st || p.id !== `cpn-edge${st.dataset.store}`) p.classList.remove('preview'); });
  if (st) document.getElementById(`cpn-edge${st.dataset.store}`)?.classList.add('preview');
});

function cpnSearch(q) {
  cpn.q = q;
  cpnDismiss();
  const v = q.trim().toLowerCase();
  if (cpnStoreList().length > CPN_MAX_CARDS) { // long list: narrow it down rather than jump to the first match
    if (cpn.depth < 2) { cpn.enter = 2; cpn.depth = 2; }
    cpn.filter = 'all'; cpn.limit = CPN_PAGE; cpn.scroll = 0;
    render();
    return;
  }
  if (!v) return;
  const i = STORES.findIndex(s => cpnMatches(s, v));
  if (i >= 0 && (i !== cpn.sel || cpn.depth < 3)) { cpn.enter = cpn.depth < 3 ? (cpn.depth < 2 ? 2 : 3) : null; cpn.sel = i; cpn.all = false; cpn.depth = 3; render(); }
}

// Open the transaction list filtered to this store (and channel) for the same period.
function cpnOpenTxns(method) {
  const s = txnState('all');
  const store = cpnData().stores[cpn.sel].base;
  setStores(method === 'all' ? [] : [store]);
  Object.assign(s, { method: method && method !== 'all' ? method : 'all', range: makeRange(cpn.period), page: 1 });
  s.applied = snapshotFilters(s);
  location.hash = '#/transactions/all';
}
