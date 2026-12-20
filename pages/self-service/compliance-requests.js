// =====================================================================
// Website Compliance Check (FAQ 8) and Update my details (FAQ 2.Q3, 5, 6, 7).
// =====================================================================
const SS_WEB_PAGES = [
  { key: 'about', label: 'About Us', path: '/about-us', tip: 'Business name, address and trade licence number.' },
  { key: 'terms', label: 'Terms & Conditions', path: '/terms', tip: 'Terms of sale for your products or services.' },
  { key: 'privacy', label: 'Privacy Policy', path: '/privacy-policy', tip: 'What customer data you collect and how you protect it.' },
  { key: 'refund', label: 'Return & Refund Policy', path: '/refund-policy', tip: 'Return window, refund timeline and method.' },
  { key: 'delivery', label: 'Delivery Policy', path: '/delivery', tip: 'Delivery areas, time and charges.' },
];
const ssWebStores = () => ACCOUNT_STORES.filter(s => s.baseUrl && s.status === 'Active');
const ssScan = (st) => SS_WEB_PAGES.map(p => ({ ...p, ok: st.id === 'abc_dhanmondi' || idHash(st.id + p.key) % 3 !== 0 }));
const ssWeb = { abc_dhanmondi: { results: ssScan({ id: 'abc_dhanmondi' }), at: addDays(NOW, -2) }, abc_online: { results: ssScan({ id: 'abc_online' }), at: addDays(NOW, -1) } };

function ssWebBody() {
  return `
    <div class="space-y-6">
      ${ssWebStores().map(st => {
        const w = ssWeb[st.id] || {};
        const fails = w.results?.filter(r => !r.ok) || [];
        const ready = w.results && !fails.length;
        return ssBox(`
          <div class="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div class="min-w-0">
              <h2 class="text-sm font-semibold text-slate-900">${esc(st.name)}</h2>
              <p class="text-xs text-slate-500 font-mono truncate">${esc(st.baseUrl)}</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              ${w.scanning ? ssPill('Scanning…', 'bg-blue-50 text-blue-700') : !w.results ? ssPill('Not checked', 'bg-slate-100 text-slate-600') : ready ? ssPill('Ready', 'bg-emerald-50 text-emerald-700') : ssPill(`${fails.length} missing`, 'bg-amber-50 text-amber-700')}
              <button data-action="ss-web-scan" data-value="${st.id}" ${w.scanning ? 'disabled' : ''} class="${BTN_SECONDARY} disabled:opacity-50">${ic('refresh-cw', 'w-4 h-4')}${w.results ? 'Scan again' : 'Scan website'}</button>
              <button data-action="ss-req-open" data-value="channel" data-store="${st.id}" ${ready ? '' : 'disabled title="Fix the missing pages first"'} class="${BTN_PRIMARY} disabled:opacity-50 disabled:cursor-not-allowed">${ic('zap', 'w-4 h-4')}Request activation</button>
            </div>
          </div>
          ${w.results ? `<ul class="divide-y divide-slate-100">${w.results.map(r => `
            <li class="px-5 py-3 flex items-start gap-3">
              ${ic(r.ok ? 'circle-check' : 'circle-x', `w-4 h-4 mt-0.5 shrink-0 ${r.ok ? 'text-emerald-600' : 'text-rose-600'}`)}
              <div class="flex-1 min-w-0">
                <p class="text-sm font-medium text-slate-800">${r.label}</p>
                <p class="text-xs ${r.ok ? 'text-slate-500 font-mono' : 'text-slate-600'}">${r.ok ? esc(st.baseUrl + r.path) : `Not found. Add the page and link it from your site footer. Include: ${r.tip}`}</p>
              </div>
            </li>`).join('')}</ul>
            <p class="px-5 py-3 border-t border-slate-100 text-[11px] text-slate-400">Last scanned ${fmtDate(w.at)}, ${fmtTime(w.at)}</p>` : `<p class="px-5 py-6 text-sm text-slate-500">Scan the website to see which pages are in place.</p>`}`);
      }).join('')}
      ${ssNote('info', 'Changing a store’s website URL re-runs this check automatically. Your KAM still reviews the activation request before a channel goes live.')}
    </div>`;
}

// ----- Update my details --------------------------------------------------
// The merchant changes these themselves and the change applies at once. Automatic checks take the
// place of a person approving: OTP to the registered mobile, the bank account name must match the
// business name, a valid trade licence, and the five website pages. Every change notifies all
// registered contacts. Only payment method activation still goes to the KAM.
const SS_SPOC = {
  abc_dhanmondi: { name: 'Rashed Karim', designation: 'Store Manager', mobile: '01•••••••21', email: 'r•••••@abctrading.com' },
  abc_gulshan: { name: 'Nadia Islam', designation: 'Accounts Officer', mobile: '01•••••••88', email: 'n•••••@abctrading.com' },
  abc_online: { name: 'Tahmid Alam', designation: 'E-commerce Lead', mobile: '01•••••••05', email: 't•••••@abctrading.com' },
  abc_usd: { name: 'Tahmid Alam', designation: 'E-commerce Lead', mobile: '01•••••••05', email: 't•••••@abctrading.com' },
};
const SS_LOGO = { abc_dhanmondi: 'dhanmondi-logo.png', abc_gulshan: 'gulshan-logo.png', abc_online: 'abc-online.png', abc_usd: 'export-shop.png' };
const ssSame = (a, b) => String(a).trim().replace(/\s+/g, ' ').toLowerCase() === String(b).trim().replace(/\s+/g, ' ').toLowerCase();
const ssMaskEnd = (v) => v ? `•••• ${String(v).trim().slice(-4)}` : '';
const ssMaskMobile = (v) => `${v.slice(0, 2)}•••••••${v.slice(-2)}`;
const ssMaskEmail = (v) => `${v[0]}•••••@${v.split('@')[1]}`;
// The website check for a new address: deterministic per address, most well-built sites pass.
const ssScanUrl = (url) => SS_WEB_PAGES.map(p => ({ ...p, ok: idHash(url.toLowerCase() + p.key) % 12 !== 0 }));

const SS_REQ_TYPES = {
  bank: {
    name: 'Change bank account', icon: 'landmark', when: 'Payouts switch to it after 24 hours', otp: true,
    stores: () => ACCOUNT_STORES.filter(s => s.status === 'Active'),
    current: (st) => STORE_BANK[st] ? `${esc(STORE_BANK[st].bank)}, ${esc(STORE_BANK[st].branch)} · <span class="font-mono">${STORE_BANK[st].account}</span>` : '',
    fields: [['accName', 'Account name', `Must match your business name: ${MERCHANT_NAME}`], ['bank', 'Bank name'], ['branch', 'Branch'], ['accNo', 'Account number'], ['routing', 'Routing number']],
    docs: [['cert', 'Bank certificate or cheque leaf']],
    notes: ['For your safety, payouts go to the new account after 24 hours. Until then they go to the current one.', 'Every registered contact gets an SMS and email about this change.'],
    check: (d, e) => {
      if (d.accName && !ssSame(d.accName, MERCHANT_NAME)) e.accName = `The account name must be your business name (${MERCHANT_NAME}).`;
      if (d.accNo && !/^\d{10,17}$/.test(d.accNo.trim())) e.accNo = 'Enter 10 to 17 digits.';
      if (d.routing && !/^\d{9}$/.test(d.routing.trim())) e.routing = 'Routing number is 9 digits.';
    },
    apply: (d) => {
      STORE_BANK[d.store] = { payee: MERCHANT_NAME, bank: d.bank.trim(), branch: d.branch.trim(), account: `•••• •••• ${d.accNo.trim().slice(-4)}`, routing: `•••••${d.routing.trim().slice(-4)}` };
      const from = new Date(Date.now() + 864e5);
      return { detail: `${d.bank.trim()} · ${ssMaskEnd(d.accNo)}`, done: `Payouts from ${fmtDate(from)}, ${fmtTime(from)} go to ${esc(d.bank.trim())} ${ssMaskEnd(d.accNo)}.`, from };
    },
  },
  settle: {
    name: 'Turn settlement back on', icon: 'circle-play', when: 'Right away', otp: false,
    stores: () => settlementOffStores(),
    empty: 'Settlement is already on for all your stores.',
    current: () => '<span class="inline-flex items-center gap-1.5"><span class="w-2 h-2 rounded-full bg-amber-500"></span>Settlement is off — payouts are waiting</span>',
    fields: [['expiry', 'Trade licence valid until', '', 'date']],
    docs: [['licence', 'Trade licence'], ['tin', 'e-TIN certificate'], ['nid', 'Owner or director NID']],
    notes: ['Waiting payouts are paid with the next settlement.'],
    check: (d, e) => { if (d.expiry && new Date(d.expiry) < TODAY) e.expiry = 'This trade licence has expired. Renew it first, then upload the new one.'; },
    apply: (d) => { SETTLEMENT_DISABLED.delete(d.store); return { detail: `Licence valid until ${fmtDate(new Date(d.expiry))}`, done: 'Settlement is on. Waiting payouts are paid with the next settlement.' }; },
  },
  url: {
    name: 'Change website address', icon: 'link', when: 'Right away, if your website passes the check', otp: false,
    stores: () => ACCOUNT_STORES.filter(s => s.baseUrl && s.status === 'Active'),
    current: (st) => `<span class="font-mono">${esc(ssStoreOf(st)?.baseUrl || '')}</span>`,
    fields: [['url', 'New website address', 'https://…']],
    docs: [],
    notes: ['We check the new website for About Us, Terms, Privacy, Refund and Delivery pages before switching.'],
    check: (d, e) => {
      if (!d.url) return;
      if (!/^https:\/\/[^\s.]+\.[^\s]+$/.test(d.url.trim())) { e.url = 'Enter a full https:// address.'; return; }
      if (ssSame(d.url, ssStoreOf(d.store)?.baseUrl || '')) { e.url = 'This is already your website address.'; return; }
      const missing = ssScanUrl(d.url.trim()).filter(r => !r.ok);
      if (missing.length) e.url = `The new website is missing: ${missing.map(r => r.label).join(', ')}. Add ${missing.length > 1 ? 'these pages' : 'this page'}, then try again.`;
    },
    apply: (d) => {
      const st = ssStoreOf(d.store), url = d.url.trim();
      st.baseUrl = url;
      ssWeb[st.id] = { results: ssScanUrl(url), at: new Date() };
      return { detail: url, done: `Your payment page now accepts payments from ${esc(url)}.` };
    },
  },
  spoc: {
    name: 'Change contact person', icon: 'user-round-cog', when: 'Right away', otp: true,
    stores: () => ACCOUNT_STORES.filter(s => s.status === 'Active'),
    current: (st) => SS_SPOC[st] ? `${esc(SS_SPOC[st].name)}, ${esc(SS_SPOC[st].designation)} · <span class="font-mono">${SS_SPOC[st].mobile}</span>` : '',
    fields: [['name', 'Full name'], ['designation', 'Designation'], ['mobile', 'Mobile number', '01XXXXXXXXX'], ['email', 'Email']],
    docs: [],
    notes: ['The current contact person is told about the change.'],
    check: (d, e) => {
      if (d.mobile && !/^01[3-9]\d{8}$/.test(d.mobile.trim())) e.mobile = 'Enter an 11-digit number starting with 01.';
      if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) e.email = 'Enter a valid email.';
    },
    apply: (d) => {
      SS_SPOC[d.store] = { name: d.name.trim(), designation: d.designation.trim(), mobile: ssMaskMobile(d.mobile.trim()), email: ssMaskEmail(d.email.trim()) };
      return { detail: `${d.name.trim()}, ${d.designation.trim()}`, done: `${esc(d.name.trim())} is now the contact person.` };
    },
  },
  logo: {
    name: 'Change store logo', icon: 'image', when: 'Right away', otp: false,
    stores: () => ACCOUNT_STORES.filter(s => s.status === 'Active'),
    current: (st) => SS_LOGO[st] ? `<span class="font-mono">${esc(SS_LOGO[st])}</span>` : 'No logo',
    fields: [],
    docs: [['logo', 'New logo (PNG)', '.png']],
    notes: ['We resize it to 100 × 100 px for your payment page.'],
    check: (d, e) => { if (d.files.logo && !/\.png$/i.test(d.files.logo)) e.logo = 'Upload a PNG file.'; },
    apply: (d) => { SS_LOGO[d.store] = d.files.logo; return { detail: d.files.logo, done: 'Your payment page shows the new logo now.' }; },
  },
  cred: {
    name: 'Reset store password', icon: 'key-round', when: 'Right away', otp: true,
    stores: () => ACCOUNT_STORES.filter(s => s.status === 'Active' && s.baseUrl),
    current: () => 'The password your website code uses to connect to SSLCOMMERZ — not your login password.',
    fields: [], docs: [],
    notes: ['Payments on your website stop until your developer puts the new password in the code.', 'The new password is shown once. Copy it to a secure place.'],
    check: () => {},
    apply: (d) => { d.secret = Array.from(crypto.getRandomValues(new Uint32Array(16)), n => 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'[n % 55]).join(''); return { detail: 'New store password created', done: '' }; },
  },
  // Not a detail the merchant owns: the KAM switches payment methods on.
  channel: {
    name: 'Activate payment method', icon: 'zap', when: 'Your KAM switches it on within 2 working days', otp: false, hidden: true, review: true,
    stores: () => ACCOUNT_STORES.filter(s => s.baseUrl && s.status === 'Active'),
    current: () => 'Your website passed the check.',
    fields: [], docs: [], notes: ['Your KAM turns the methods on and tells you when they are live.'],
    check: (d, e) => { if (!d.channels.length) e.channels = 'Choose at least one payment method.'; },
    apply: (d) => ({ detail: d.channels.join(', '), done: `Sent to your KAM: ${esc(d.channels.join(', '))}.` }),
  },
};
const ssStoreOf = (id) => ACCOUNT_STORES.find(s => s.id === id);
const SS_CHANNELS = ['VISA / Mastercard', 'AMEX', 'bKash', 'Nagad', 'Rocket', 'Internet banking', 'Bangla QR'];
const SS_REQ_CLS = { Updated: 'bg-emerald-50 text-emerald-700', 'With KAM': 'bg-blue-50 text-blue-700' };
let ssReqSeq = 1042;
const SS_REQUESTS = [
  { no: 'CH-1041', type: 'logo', store: 'abc_online', at: addDays(NOW, -1), status: 'Updated', detail: 'abc-online.png' },
  { no: 'CH-1039', type: 'url', store: 'abc_dhanmondi', at: addDays(NOW, -6), status: 'Updated', detail: 'https://dhanmondi.example.com' },
  { no: 'CH-1036', type: 'spoc', store: 'abc_gulshan', at: addDays(NOW, -12), status: 'Updated', detail: 'Nadia Islam, Accounts Officer' },
];

function openSsRequest(type = '', store = '') {
  const stores = type ? SS_REQ_TYPES[type].stores() : [];
  const ok = stores.some(s => s.id === store);
  ssDraft = { step: type ? 'form' : 'type', type, store: ok ? store : stores.length === 1 ? stores[0].id : '', files: {}, channels: [], otp: '' };
  formErrors = {};
  drawer = { kind: 'ss-req-new', item: null };
  renderDrawer();
}
const ssFileInput = (k, accept = '.pdf,.jpg,.jpeg,.png') => `<input type="file" accept="${accept}" data-ss-file="${k}" class="block w-full text-sm text-slate-600 file:mr-3 file:px-3 file:py-1.5 file:rounded file:border-0 file:bg-slate-100 file:text-slate-700 file:text-sm">${ssDraft.files[k] ? `<span class="mt-1 inline-flex items-center gap-1 text-xs text-emerald-700">${ic('check', 'w-3.5 h-3.5')}${esc(ssDraft.files[k])}</span>` : ''}`;

ssDrawers['ss-req-new'] = () => {
  const d = ssDraft, t = SS_REQ_TYPES[d.type];
  if (d.step === 'type') return drawerShell({
    title: 'Update my details', sub: 'What do you want to change? It applies right away.',
    body: `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${Object.entries(SS_REQ_TYPES).filter(([, x]) => !x.hidden).map(([k, x]) => `
      <button data-action="ss-req-type" data-value="${k}" class="flex items-start gap-3 rounded-xl border border-slate-200 p-4 text-left hover:border-primary-300">
        ${ic(x.icon, 'w-5 h-5 text-primary-600 shrink-0')}
        <span><span class="block text-sm font-semibold text-slate-900">${x.name}</span><span class="block text-[11px] text-slate-500 mt-0.5">${x.when}${x.otp ? ' · needs OTP' : ''}</span></span>
      </button>`).join('')}</div>`,
    footer: `<button data-action="close-drawer" class="${BTN_SECONDARY}">Cancel</button>`,
  });
  if (d.step === 'done') {
    const r = d.created;
    return drawerShell({
      title: d.type === 'cred' ? 'New store password' : t.review ? 'Sent to your KAM' : 'Updated', sub: `<span>${t.name} · ${esc(ssStoreName(r.store))}</span>`,
      body: `${d.type === 'cred' ? `
        ${ssNote('triangle-alert', '<p class="font-semibold">Shown once — copy it now.</p><p>Give it to your developer to put in your website code. Payments fail until they do.</p>', 'amber')}
        <div class="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5"><span class="flex-1 font-mono text-sm break-all">${d.secret}</span><button data-action="copy" data-value="${d.secret}" class="${BTN_SECONDARY} py-1.5">${ic('copy', 'w-4 h-4')}Copy</button></div>
        <p class="text-xs text-slate-500">Demo value. The old password stopped working at ${fmtTime(r.at)}.</p>` : `
        ${ssNote('circle-check', `<p class="font-semibold">${t.review ? 'Request sent.' : 'Done — your change is saved.'}</p><p>${r.done}</p>`, 'emerald')}`}
      ${t.review ? '' : ssNote('bell', 'We sent an SMS and email to every registered contact. If you didn’t make this change, call your KAM right away.')}`,
      footer: `<button data-action="close-drawer" class="${BTN_PRIMARY}">Done</button>`,
    });
  }
  if (d.step === 'otp') return drawerShell({
    title: 'Confirm it’s you', sub: `<span>${t.name}</span>`,
    body: `
      <p class="text-sm text-slate-700">Enter the 6-digit code sent to your registered mobile <span class="font-mono font-semibold">${SS_OTP_MOBILE}</span>.</p>
      ${field('One-time code', `<input id="ss-otp" data-ss="otp" inputmode="numeric" maxlength="6" value="${esc(d.otp)}" class="${INPUT} font-mono tracking-[0.4em] text-center text-lg" placeholder="••••••">`, { error: ssErr('otp'), hint: 'Demo: any 6 digits.' })}`,
    footer: `<button data-action="ss-req-back" class="${BTN_SECONDARY}">Back</button><button data-action="ss-req-next" class="${BTN_PRIMARY}">${d.type === 'cred' ? 'Create new password' : 'Confirm & save'}</button>`,
  });
  const stores = t.stores();
  const back = `<button data-action="${t.hidden ? 'close-drawer' : 'ss-req-back'}" class="${BTN_SECONDARY}">${t.hidden ? 'Cancel' : 'Back'}</button>`;
  if (!stores.length) return drawerShell({ title: t.name, sub: '', body: ssNote('circle-check', t.empty || 'None of your stores can use this.', 'emerald'), footer: back });
  return drawerShell({
    title: t.name, sub: `<span>${t.when}</span>`,
    body: `
      ${field('Store', ssStoreSelect('store', d.store, stores), { required: true, error: ssErr('store') })}
      ${d.store ? `<div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"><p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-0.5">Now</p><p class="text-slate-800">${t.current(d.store)}</p></div>` : ''}
      ${t.fields.map(([k, l, hint, type]) => field(l, `<input id="ss-f-${k}" data-ss="${k}" type="${type || 'text'}" value="${esc(d[k] || '')}" ${hint?.startsWith('https') || hint?.startsWith('01') ? `placeholder="${hint}"` : ''} class="${INPUT} ${['accNo', 'routing', 'mobile'].includes(k) ? 'font-mono' : ''}">`, { required: true, error: ssErr(k), hint: hint && !hint.startsWith('https') && !hint.startsWith('01') ? hint : '' })).join('')}
      ${d.type === 'channel' ? field('Payment methods to turn on', `<div class="grid grid-cols-2 gap-2">${SS_CHANNELS.map(c => `<label class="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" data-ss-check="channels" value="${c}" ${d.channels.includes(c) ? 'checked' : ''} class="w-4 h-4 accent-primary-600">${c}</label>`).join('')}</div>`, { required: true, error: ssErr('channels') }) : ''}
      ${t.docs.map(([k, l, accept]) => field(l, ssFileInput(k, accept), { required: true, error: ssErr(k), hint: accept === '.png' ? 'PNG, up to 5 MB' : 'PDF, JPG or PNG, up to 5 MB' })).join('')}
      <ul class="space-y-1.5 text-sm text-slate-600">${t.notes.map(n => `<li class="flex gap-2">${ic('info', 'w-4 h-4 text-slate-400 shrink-0 mt-0.5')}${n}</li>`).join('')}</ul>`,
    footer: `${back}<button data-action="ss-req-next" class="${BTN_PRIMARY}">${t.otp ? 'Continue' : t.review ? 'Send to KAM' : 'Save change'}</button>`,
  });
};

ssDrawers['ss-req'] = (r) => {
  const t = SS_REQ_TYPES[r.type];
  const steps = [{ label: t.review ? 'Sent to your KAM' : 'Changed by you', tone: 'emerald', at: r.at }];
  if (!t.review) steps.push({ label: 'All registered contacts notified', tone: 'blue', at: r.at });
  if (r.from) steps.push({ label: 'Payouts switch to the new account', tone: r.from > NOW ? 'slate' : 'emerald', at: r.from });
  if (t.review) steps.push({ label: 'KAM turns the payment methods on', tone: 'slate', note: t.when });
  return drawerShell({
    title: t.name, sub: `<span class="font-mono">${r.no}</span>${ssPill(r.status, SS_REQ_CLS[r.status])}`,
    body: `
      ${kvGrid([kv('Store', esc(ssStoreName(r.store))), kv('Changed to', esc(r.detail || '—'))])}
      ${section('History', timeline(steps))}`,
    footer: `${t.hidden ? '' : `<button data-action="ss-req-open" data-value="${r.type}" data-store="${r.store}" class="${BTN_SECONDARY}">Change again</button>`}<button data-action="close-drawer" class="${BTN_PRIMARY}">Close</button>`,
  });
};

function ssReqValidate() {
  const d = ssDraft, t = SS_REQ_TYPES[d.type], e = {};
  if (!d.store) e.store = 'Select a store.';
  t.fields.forEach(([k]) => { if (!String(d[k] || '').trim()) e[k] = 'Required.'; });
  t.docs.forEach(([k]) => { if (!d.files[k]) e[k] = 'Upload this file.'; });
  if (d.store) t.check(d, e);
  return e;
}
function ssReqSubmit() {
  const d = ssDraft, t = SS_REQ_TYPES[d.type];
  const res = t.apply(d);
  const r = { no: `CH-${ssReqSeq++}`, type: d.type, store: d.store, at: new Date(), status: t.review ? 'With KAM' : 'Updated', detail: res.detail, from: res.from, done: res.done };
  SS_REQUESTS.unshift(r);
  // Account numbers and the code are not kept once saved.
  Object.assign(d, { step: 'done', created: r, accNo: '', routing: '', otp: '' });
}

Object.assign(ssActions, {
  'ss-req-open': (el) => { openDD = null; openSsRequest(el.dataset.value || '', el.dataset.store || ''); },
  'ss-req-type': (el) => { const s = SS_REQ_TYPES[el.dataset.value].stores(); Object.assign(ssDraft, { type: el.dataset.value, step: 'form', store: s.length === 1 ? s[0].id : '' }); formErrors = {}; renderDrawer(); },
  'ss-req-back': () => { ssDraft.step = ssDraft.step === 'otp' ? 'form' : 'type'; formErrors = {}; renderDrawer(); },
  'ss-req-next': () => {
    const d = ssDraft;
    if (d.step === 'form') {
      formErrors = ssReqValidate();
      if (Object.keys(formErrors).length) { renderDrawer(); return; }
      if (SS_REQ_TYPES[d.type].otp) { d.step = 'otp'; renderDrawer(); return; }
    } else if (d.step === 'otp') {
      formErrors = /^\d{6}$/.test(d.otp) ? {} : { otp: 'Enter the 6-digit code.' };
      if (formErrors.otp) { renderDrawer(); return; }
    }
    ssReqSubmit();
    ssRefresh();
  },
  'ss-req-view': (el) => { formErrors = {}; drawer = { kind: 'ss-req', item: SS_REQUESTS.find(r => r.no === el.dataset.value) }; renderDrawer(); },
  'ss-web-scan': (el) => {
    const st = ACCOUNT_STORES.find(s => s.id === el.dataset.value);
    ssWeb[st.id] = { ...(ssWeb[st.id] || {}), scanning: true };
    ssRefresh();
    setTimeout(() => { ssWeb[st.id] = { results: ssScan(st), at: new Date() }; if (ssToolOpen('web')) ssRefresh(); }, 1200);
  },
});
