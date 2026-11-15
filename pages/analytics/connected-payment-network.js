// =====================================================================
// Analytics & Reports — Connected Payment Network
// Look and behaviour follow "SSLCOMMERZ_Connected_Payment_Network_V4 (Final Prototype)": a board that
// traces gateway → merchant → store → the store's payment channels, settlement bank and modules.
// The prototype's demo figures are replaced with portal data: stores (STORES), each store's enabled
// channels (TXN_PROFILES), its settlement bank (STORE_BANK) and whether settlement is on hold.
// Styles live in styles.css under `.cpn`. The 1600×950 board is scaled to the card width
// (no inner scroll); on phones the columns stack and the lines are hidden.
// =====================================================================
AN.network = '/analytics/connected-payment-network';
const cpn = { sel: 0, all: false, q: '', modal: null };
const CPN_W = 1600, CPN_H = 950;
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
const CPN_MODULES = [
  { name: 'Transaction', note: 'Payment activity', icon: 'credit-card', to: '/transactions/all' },
  { name: 'Settlement', note: 'Bank payout records', icon: 'landmark', to: '/settlements' },
  { name: 'Campaign', note: 'Promotions & offers', icon: 'megaphone', to: '/campaigns/campaign-calendar' },
  { name: 'Escrow', note: 'Held transactions', icon: 'shield-check', to: '/escrow/hold-transactions' },
];
const CPN_STORE_TAG = { 'Online & QR': 'Online & QR', 'Only QR': 'Retail Outlet', 'Only Online': 'E-commerce' };

function cpnStores() {
  return STORES.map(s => {
    const acc = ACCOUNT_STORES.find(a => a.id === s.id);
    const profile = TXN_PROFILES[s.id];
    const rails = CPN_RAILS.map(r => ({ ...r, state: (CPN_PENDING[s.id] || []).includes(r.name) ? 'pending' : profile.channels.includes(r.name) ? 'enabled' : 'disabled' }));
    const bank = STORE_BANK[s.id];
    return { id: s.id, name: s.name, tag: CPN_STORE_TAG[acc.type] || acc.type, status: acc.status, mid: profile.mid, rails, bank, onHold: SETTLEMENT_DISABLED.has(s.id), escrow: profile.caps.Escrow };
  });
}

function cpnStoreNode(s, i) {
  const on = i === cpn.sel;
  const count = s.rails.filter(r => r.state === 'enabled').length;
  return `
    <div class="node store clickable ${on ? 'selected' : ''}" data-store="${i}" id="cpn-store${i}" data-action="cpn-store" data-value="${i}" tabindex="0" role="button" aria-pressed="${on}" aria-label="View ${esc(s.name)}">
      <div class="store-card">
        <div class="store-top">
          <div class="store-ico">${ic('store', 'w-[22px] h-[22px]')}</div>
          <div><div class="store-title">${esc(s.name)}</div><div class="store-sub">${s.id} · ${esc(s.tag)}</div></div>
          <span class="status">${s.status.toUpperCase()}</span>
        </div>
        <div class="chips"><span class="chip on">${count} enabled rails</span><span class="chip">1 settlement bank</span><span class="chip">${CPN_MODULES.length} modules</span></div>
        <div class="store-foot"><span>Click to inspect connections</span><b>${on ? 'VIEWING' : 'VIEW'} →</b></div>
      </div>
      <span class="pointer">${ic('arrow-right', 'w-4 h-4')}</span>
    </div>`;
}

function cpnRail(s) {
  const active = s.rails.filter(r => r.state === 'enabled').length;
  const methods = s.rails.map(r => `
    <div class="method ${r.state}" tabindex="0" role="button" data-action="cpn-detail" data-kind="rail" data-value="${r.id}">
      <div class="method-logo">${r.logo}</div>
      <div class="method-name">${r.name}</div>
      <div class="method-state">${r.state === 'enabled' ? '● ENABLED' : r.state === 'pending' ? '◷ PENDING' : '○ DISABLED'}</div>
    </div>`).join('');
  const b = s.bank;
  const bank = `
    <div class="bank-card" tabindex="0" role="button" data-action="cpn-detail" data-kind="bank" data-value="0">
      <div class="bank-ico">${ic('landmark', 'w-[22px] h-[22px]')}</div>
      <div class="bank-details"><strong>${esc(b.bank)}</strong><small>Settlement A/C ${esc(b.account.slice(-9))} · ${esc(b.branch)}</small></div>
      <span class="badge ${s.onHold ? 'alt' : ''}">${s.onHold ? 'On hold' : 'Primary'}</span>
    </div>`;
  const mods = CPN_MODULES.map(m => {
    const off = m.name === 'Escrow' && !s.escrow;
    return `<button type="button" class="mod" data-action="go" data-value="${m.to}">${ic(m.icon, 'w-5 h-5')}<span>${m.name}<em>${off ? 'Not enabled for this store' : m.note}</em></span></button>`;
  }).join('');
  return `
    <div class="panel" id="cpn-payments"><div class="panel-head"><strong>Payment Channels</strong><span>${active} active / ${CPN_RAILS.length} available</span></div><div class="panel-body"><div class="payment-grid">${methods}</div></div></div>
    <div class="panel" id="cpn-banks"><div class="panel-head"><strong>Settlement Bank Mapping</strong><span>1 mapped bank</span></div><div class="panel-body">${bank}</div></div>
    <div class="panel" id="cpn-modules"><div class="panel-head"><strong>Store Operations</strong><span>${CPN_MODULES.length} available modules</span></div><div class="panel-body"><div class="modules">${mods}</div></div></div>`;
}

function cpnModal() {
  const m = cpn.modal;
  if (!m) return '';
  return `
    <div class="overlay show" data-action="cpn-close" role="dialog" aria-modal="true" aria-labelledby="cpn-modal-title">
      <div class="dialog" data-action="cpn-noop">
        <h2 id="cpn-modal-title">${esc(m.title)}</h2>
        <p>${m.text}</p>
        <button type="button" data-action="cpn-close">Close</button>
      </div>
    </div>`;
}

function renderConnectedNetwork() {
  const stores = cpnStores();
  cpn.sel = Math.min(cpn.sel, stores.length - 1);
  const s = stores[cpn.sel];
  return `
    <div class="cpn">
      <div class="intro">
        <div>
          <h1>Connected Payment Network</h1>
          <p>Follow every active connection from payment gateway to merchant, store, payment method and settlement bank.</p>
        </div>
        <div class="toolbar">
          <input id="cpn-search" type="search" value="${esc(cpn.q)}" placeholder="Search a store..." aria-label="Search stores">
          <button type="button" class="btn ${cpn.all ? 'primary' : ''}" data-action="cpn-all" aria-pressed="${cpn.all}">Show All Stores</button>
          <button type="button" class="btn" data-action="cpn-step" data-value="-1" aria-label="Previous store">‹</button>
          <button type="button" class="btn" data-action="cpn-step" data-value="1" aria-label="Next store">›</button>
          <button type="button" class="pill active" data-action="cpn-reset">Reset View</button>
        </div>
      </div>

      <div class="board-shell" id="cpn-viewport">
        <div class="board" id="cpn-board">
          <svg class="connections" id="cpn-lines" viewBox="0 0 ${CPN_W} ${CPN_H}" aria-hidden="true"></svg>
          <div class="heading h1">01 / Gateway</div><div class="heading h2">02 / Merchant</div><div class="heading h3">03 / Connected Stores</div><div class="heading h4">04 / Enabled Services &amp; Settlement</div>
          <div class="node island gateway" id="cpn-gateway">
            <div class="eyebrow">Payment Gateway</div>
            <div class="gateway-icon">${ic('server', 'w-10 h-10')}</div>
            <h2>SSLCOMMERZ</h2>
            <p>Secure transaction routing, payment acceptance and merchant settlement orchestration.</p>
            <div class="tiny-row"><span class="tiny">Gateway API</span><span class="tiny">Routing Engine</span><span class="tiny">Reconciliation</span></div>
          </div>
          <div class="node island merchant" id="cpn-merchant">
            <div class="eyebrow" style="color:#5f91a2">Merchant Account</div>
            <div class="merchant-header"><div class="merchant-logo">${ic('store', 'w-7 h-7')}</div><div><h2>${esc(MERCHANT_NAME)}</h2><span style="color:#7790a1;font-size:11px">${stores.length} stores · ${stores.filter(x => x.status === 'Active').length} active</span></div></div>
            <p>One master merchant account managing separate stores, service configurations and settlement profiles.</p>
            <div class="metric">Linked stores <b>${stores.length}</b></div>
            <div class="metric">Connected payment methods <b>Store-specific</b></div>
          </div>
          <div class="callout"><strong>Live service topology</strong>Select any store to trace its enabled payment rails and mapped settlement banks.</div>
          <div id="cpn-stores">${stores.map(cpnStoreNode).join('')}</div>
          <div class="service-rail" id="cpn-rail" aria-live="polite">${cpnRail(s)}</div>
          <div class="info-bar"><span><b>${esc(s.name)}</b> · ${esc(s.mid)} · payment channels and settlement bank as set up by SSLCOMMERZ for this store.</span><span>SSLCOMMERZ • Merchant → Store → Services</span></div>
        </div>
      </div>

      <div class="explain">
        <span class="legend"><i style="background:#36a79a"></i> Gateway &amp; Merchant connections</span>
        <span class="legend"><i style="background:#efb351"></i> Selected store, enabled connections</span>
        <span class="legend"><i style="background:#b7c4cb"></i> Disabled</span>
        <span class="legend"><i style="background:#dba05e"></i> Pending</span>
        <span style="color:#8396a4;font-size:11px;margin-left:auto">Click a store or any service tile to explore</span>
      </div>
      ${cpnModal()}
    </div>`;
}

// ---- After render: scale the board to the card and draw the connector lines ----

// Position of an element inside the board, in unscaled board units.
function cpnPos(el, board) {
  let x = 0, y = 0;
  for (let n = el; n && n !== board; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

let cpnObserver = null;

// Called after each render: refit and redraw now and whenever the card changes width.
function mountConnectedNetwork() {
  const shell = document.getElementById('cpn-viewport');
  if (!shell) return;
  cpnObserver?.disconnect();
  cpnObserver = new ResizeObserver(() => cpnLayout());
  cpnObserver.observe(shell);
  cpnLayout();
}

function cpnLayout() {
  const shell = document.getElementById('cpn-viewport'), board = document.getElementById('cpn-board');
  if (!shell || !board) return;
  if (innerWidth < 768) { board.style.transform = ''; shell.style.height = ''; return; }
  const scale = Math.min(1, shell.clientWidth / CPN_W);
  board.style.transform = `scale(${scale})`;
  shell.style.height = `${Math.ceil(CPN_H * scale)}px`;

  const at = (id, side) => { const p = cpnPos(document.getElementById(id), board); return { x: side === 'right' ? p.x + p.w : p.x, y: p.y + p.h / 2 }; };
  const path = (a, b, cls) => { const mid = a.x + (b.x - a.x) * 0.47; return `<path class="edge ${cls}" d="M ${a.x} ${a.y} C ${mid} ${a.y}, ${mid} ${b.y}, ${b.x} ${b.y}"/>`; };
  const merchantR = at('cpn-merchant', 'right');
  let out = path(at('cpn-gateway', 'right'), at('cpn-merchant', 'left'), 'main');
  board.querySelectorAll('.store').forEach((el, i) => { out += path(merchantR, at(el.id, 'left'), i === cpn.sel ? 'active' : cpn.all ? 'main' : 'inactive'); });
  const start = at(`cpn-store${cpn.sel}`, 'right');
  ['cpn-payments', 'cpn-banks', 'cpn-modules'].forEach(id => { out += path(start, at(id, 'left'), 'active'); });
  out += `<circle class="junction" cx="${start.x}" cy="${start.y}" r="7"/>`;
  document.getElementById('cpn-lines').innerHTML = out;
}

function cpnSearch(q) {
  cpn.q = q;
  const v = q.trim().toLowerCase();
  if (!v) return;
  const i = cpnStores().findIndex(s => s.name.toLowerCase().includes(v) || s.id.includes(v));
  if (i >= 0 && i !== cpn.sel) { cpn.sel = i; cpn.all = false; render(); }
}

function cpnDetail(kind, value) {
  const s = cpnStores()[cpn.sel];
  if (kind === 'rail') {
    const r = s.rails.find(x => x.id === value);
    const text = r.state === 'enabled' ? `${esc(s.name)} accepts ${r.name} payments through SSLCOMMERZ.`
      : r.state === 'pending' ? `${r.name} activation for ${esc(s.name)} is being processed by SSLCOMMERZ. You will be notified once it is live.`
      : `${r.name} is not enabled for ${esc(s.name)}. To add it, raise a ticket from Support &amp; Tickets or contact your KAM.`;
    cpn.modal = { title: `${r.name} · ${r.state[0].toUpperCase()}${r.state.slice(1)}`, text };
  } else {
    const b = s.bank;
    cpn.modal = {
      title: b.bank,
      text: `Settlement bank for ${esc(s.name)}.<br>Account name: ${esc(b.payee)}<br>Branch: ${esc(b.branch)}<br>Account: ${esc(b.account)}<br>Routing: ${esc(b.routing)}${s.onHold ? '<br><br>Settlement for this store is currently on hold. Payments are still accepted; payouts resume once it is enabled again.' : ''}`,
    };
  }
  render();
}
