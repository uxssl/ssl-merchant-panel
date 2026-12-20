// =====================================================================
// Website Compliance Check (FAQ 8) and Change Requests (FAQ 2.Q3, 5, 6, 7).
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

// ----- Change requests ---------------------------------------------------
const SS_REQ_TYPES = {
  bank: { name: 'Change bank account', icon: 'landmark', approver: 'KAM + Operations (two approvals)', sla: '2 working days', otp: true,
    fields: [['accName', 'Account name', 'Must match the business name on the trade licence'], ['bank', 'Bank name'], ['branch', 'Branch'], ['accNo', 'Account number'], ['routing', 'Routing number']],
    docs: [['cert', 'Bank certificate or cheque leaf']],
    notes: ['Two people approve every bank change.', 'The first payout to the new account is held for a verification check.', 'Every registered contact gets an SMS and email about this change.'] },
  settle: { name: 'Turn settlement back on', icon: 'circle-pause', approver: 'Operations', sla: '2 working days', otp: false,
    fields: [], docs: [['licence', 'Trade licence (valid)'], ['tin', 'e-TIN certificate'], ['nid', 'Owner or director NID']], notes: ['Held payouts are released with the next settlement once approved.'] },
  url: { name: 'Change website address', icon: 'link', approver: 'Your KAM', sla: '1 working day', otp: false,
    fields: [['url', 'New website address', 'https://…']], docs: [], notes: ['We run the Website Compliance Check on the new URL automatically.'] },
  spoc: { name: 'Change contact person', icon: 'user-round-cog', approver: 'Your KAM', sla: '1 working day', otp: true,
    fields: [['name', 'Full name'], ['designation', 'Designation'], ['mobile', 'Mobile number', '01XXXXXXXXX'], ['email', 'Email']], docs: [['letter', 'Authorisation letter on company letterhead']], notes: ['The current contact is notified.'] },
  logo: { name: 'Change store logo', icon: 'image', approver: 'Operations', sla: 'Same day', otp: false,
    fields: [], docs: [['logo', 'Logo (PNG)']], notes: ['We resize it to 100 × 100 px for the payment page.'] },
  cred: { name: 'Reset store password', icon: 'key-round', approver: 'Instant — no approval', sla: 'Instant', otp: true,
    fields: [], docs: [], notes: ['This is the password your website code uses to connect to SSLCOMMERZ — not your login password.', 'Payments on your website stop until your developer puts the new password in the code.', 'The new password is shown once. Copy it to a secure place.'] },
  channel: { name: 'Activate payment method', icon: 'zap', approver: 'Your KAM', sla: '2 working days', otp: false, hidden: true,
    fields: [], docs: [], notes: ['Your website passed the compliance check.'] },
};
const SS_CHANNELS = ['VISA / Mastercard', 'AMEX', 'bKash', 'Nagad', 'Rocket', 'Internet banking', 'Bangla QR'];
const SS_REQ_CLS = { Submitted: 'bg-slate-100 text-slate-600', 'With KAM': 'bg-blue-50 text-blue-700', 'Under review': 'bg-amber-50 text-amber-700', Completed: 'bg-emerald-50 text-emerald-700', Rejected: 'bg-rose-50 text-rose-700' };
let ssReqSeq = 1042;
const SS_REQUESTS = [
  { no: 'CR-1041', type: 'logo', store: 'abc_online', at: addDays(NOW, -1), status: 'Under review', detail: 'logo-new.png' },
  { no: 'CR-1039', type: 'url', store: 'abc_dhanmondi', at: addDays(NOW, -6), status: 'Completed', detail: 'https://dhanmondi.example.com' },
  { no: 'CR-1036', type: 'spoc', store: 'abc_gulshan', at: addDays(NOW, -12), status: 'Rejected', detail: 'Authorisation letter was not signed.' },
];

function openSsRequest(type = '', store = '') {
  ssDraft = { step: type ? 'form' : 'type', type, store, files: {}, channels: [], otp: '' };
  formErrors = {};
  drawer = { kind: 'ss-req-new', item: null };
  renderDrawer();
}
const ssMaskEnd = (v) => v ? `•••• ${String(v).slice(-4)}` : '';

ssDrawers['ss-req-new'] = () => {
  const d = ssDraft, t = SS_REQ_TYPES[d.type];
  if (d.step === 'type') return drawerShell({
    title: 'Update my details', sub: 'What do you want to change?',
    body: `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${Object.entries(SS_REQ_TYPES).filter(([, x]) => !x.hidden).map(([k, x]) => `
      <button data-action="ss-req-type" data-value="${k}" class="flex items-start gap-3 rounded-xl border border-slate-200 p-4 text-left hover:border-primary-300">
        ${ic(x.icon, 'w-5 h-5 text-primary-600 shrink-0')}
        <span><span class="block text-sm font-semibold text-slate-900">${x.name}</span><span class="block text-[11px] text-slate-500 mt-0.5">${x.approver} · ${x.sla}</span></span>
      </button>`).join('')}</div>`,
    footer: `<button data-action="close-drawer" class="${BTN_SECONDARY}">Cancel</button>`,
  });
  if (d.step === 'done') {
    const r = d.created;
    return drawerShell({
      title: d.type === 'cred' ? 'New store password' : 'Request submitted', sub: `<span class="font-mono">${r.no}</span>`,
      body: d.type === 'cred' ? `
        ${ssNote('triangle-alert', '<p class="font-semibold">Shown once — copy it now.</p><p>Update it in your integration code immediately; payments fail until you do.</p>', 'amber')}
        <div class="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5"><span class="flex-1 font-mono text-sm break-all">${d.secret}</span><button data-action="copy" data-value="${d.secret}" class="${BTN_SECONDARY} py-1.5">${ic('copy', 'w-4 h-4')}Copy</button></div>
        <p class="text-xs text-slate-500">Demo value. The old password stopped working at ${fmtTime(r.at)}. This change is in your account audit log.</p>` : `
        ${ssNote('circle-check', `<p class="font-semibold">${t.name} sent to ${t.approver}.</p><p>Expected within ${t.sla}. You get a notification at each step.</p>`, 'emerald')}
        ${section('What happens next', `<ul class="space-y-1.5 text-sm text-slate-700">${t.notes.map(n => `<li class="flex gap-2">${ic('check', 'w-4 h-4 text-slate-400 shrink-0 mt-0.5')}${n}</li>`).join('')}</ul>`)}`,
      footer: `<button data-action="close-drawer" class="${BTN_PRIMARY}">Done</button>`,
    });
  }
  if (d.step === 'otp') return drawerShell({
    title: 'Confirm it’s you', sub: t.name,
    body: `
      <p class="text-sm text-slate-700">Enter the 6-digit code sent to your registered mobile <span class="font-mono font-semibold">${SS_OTP_MOBILE}</span>.</p>
      ${field('One-time code', `<input id="ss-otp" data-ss="otp" inputmode="numeric" maxlength="6" value="${esc(d.otp)}" class="${INPUT} font-mono tracking-[0.4em] text-center text-lg" placeholder="••••••">`, { error: ssErr('otp'), hint: 'Demo: any 6 digits.' })}
      <p class="text-xs text-slate-500">Didn’t request this? Close this panel and call your KAM.</p>`,
    footer: `<button data-action="ss-req-back" class="${BTN_SECONDARY}">Back</button><button data-action="ss-req-next" class="${BTN_PRIMARY}">${t.type === 'cred' || d.type === 'cred' ? 'Generate password' : 'Confirm & submit'}</button>`,
  });
  const storeList = d.type === 'url' || d.type === 'channel' ? ACCOUNT_STORES.filter(s => s.baseUrl && s.status === 'Active') : undefined;
  return drawerShell({
    title: t.name, sub: `${t.approver} · ${t.sla}`,
    body: `
      ${field('Store', ssStoreSelect('store', d.store, storeList), { required: true, error: ssErr('store') })}
      ${d.type === 'bank' && d.store ? ssNote('landmark', `Current: ${esc(STORE_BANK[d.store]?.bank || '—')}, account <span class="font-mono">${STORE_BANK[d.store]?.account || '—'}</span>`) : ''}
      ${t.fields.map(([k, l, hint]) => field(l, `<input id="ss-f-${k}" data-ss="${k}" value="${esc(d[k] || '')}" ${hint?.startsWith('https') || hint?.startsWith('01') ? `placeholder="${hint}"` : ''} class="${INPUT} ${['accNo', 'routing', 'mobile'].includes(k) ? 'font-mono' : ''}">`, { required: true, error: ssErr(k), hint: hint && !hint.startsWith('https') && !hint.startsWith('01') ? hint : '' })).join('')}
      ${d.type === 'channel' ? field('Channels to activate', `<div class="grid grid-cols-2 gap-2">${SS_CHANNELS.map(c => `<label class="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" data-ss-check="channels" value="${c}" ${d.channels.includes(c) ? 'checked' : ''} class="w-4 h-4 accent-primary-600">${c}</label>`).join('')}</div>`, { required: true, error: ssErr('channels') }) : ''}
      ${t.docs.map(([k, l]) => field(l, `<input type="file" accept="${k === 'logo' ? '.png' : '.pdf,.jpg,.jpeg,.png'}" data-ss-file="${k}" class="block w-full text-sm text-slate-600 file:mr-3 file:px-3 file:py-1.5 file:rounded file:border-0 file:bg-slate-100 file:text-slate-700 file:text-sm">${d.files[k] ? `<span class="mt-1 inline-flex items-center gap-1 text-xs text-emerald-700">${ic('check', 'w-3.5 h-3.5')}${esc(d.files[k])}</span>` : ''}`, { required: true, error: ssErr(k), hint: 'PDF, JPG or PNG, up to 5 MB' })).join('')}
      ${section('Good to know', `<ul class="space-y-1.5 text-sm text-slate-700">${t.notes.map(n => `<li class="flex gap-2">${ic('info', 'w-4 h-4 text-slate-400 shrink-0 mt-0.5')}${n}</li>`).join('')}</ul>`)}`,
    footer: `<button data-action="${SS_REQ_TYPES[d.type].hidden ? 'close-drawer' : 'ss-req-back'}" class="${BTN_SECONDARY}">${SS_REQ_TYPES[d.type].hidden ? 'Cancel' : 'Back'}</button><button data-action="ss-req-next" class="${BTN_PRIMARY}">${t.otp ? 'Continue' : 'Submit request'}</button>`,
  });
};

ssDrawers['ss-req'] = (r) => {
  const t = SS_REQ_TYPES[r.type];
  const steps = [{ label: 'Submitted', tone: 'blue', at: r.at }];
  if (r.status === 'Under review' || r.status === 'With KAM') steps.push({ label: `With ${t.approver}`, tone: 'amber', note: `Expected within ${t.sla}` });
  if (r.status === 'Completed') steps.push({ label: 'Completed', tone: 'emerald', at: addDays(r.at, 1) });
  if (r.status === 'Rejected') steps.push({ label: 'Rejected', tone: 'rose', at: addDays(r.at, 1) });
  return drawerShell({
    title: t.name, sub: `<span class="font-mono">${r.no}</span>${ssPill(r.status, SS_REQ_CLS[r.status])}`,
    body: `
      ${kvGrid([kv('Store', esc(ssStoreName(r.store))), kv('Approver', t.approver), kv('Details', esc(r.detail || '—'))])}
      ${r.status === 'Rejected' ? ssNote('circle-x', `<p class="font-semibold">Why it was rejected</p><p>${esc(r.detail)}</p>`, 'rose') : ''}
      ${section('Progress', timeline(steps))}`,
    footer: r.status === 'Rejected' ? `<button data-action="ss-req-open" data-value="${r.type}" data-store="${r.store}" class="${BTN_PRIMARY}">Submit again</button>` : `<button data-action="close-drawer" class="${BTN_SECONDARY}">Close</button>`,
  });
};

function ssReqValidate() {
  const d = ssDraft, t = SS_REQ_TYPES[d.type], e = {};
  if (!d.store) e.store = 'Select a store.';
  t.fields.forEach(([k]) => { if (!String(d[k] || '').trim()) e[k] = 'Required.'; });
  if (d.accNo && !/^\d{10,17}$/.test(d.accNo.trim())) e.accNo = 'Enter 10 to 17 digits.';
  if (d.routing && !/^\d{9}$/.test(d.routing.trim())) e.routing = 'Routing number is 9 digits.';
  if (d.url && !/^https:\/\/[^\s.]+\.[^\s]+$/.test(d.url.trim())) e.url = 'Enter a full https:// address.';
  if (d.mobile && !/^01[3-9]\d{8}$/.test(d.mobile.trim())) e.mobile = 'Enter an 11-digit number starting with 01.';
  if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) e.email = 'Enter a valid email.';
  if (d.type === 'channel' && !d.channels.length) e.channels = 'Choose at least one channel.';
  t.docs.forEach(([k]) => { if (!d.files[k]) e[k] = e[k] || 'Upload this document.'; });
  return e;
}
function ssReqSubmit() {
  const d = ssDraft;
  const detail = { bank: `${d.bank}, account ${ssMaskEnd(d.accNo)}`, url: d.url, spoc: `${d.name}, ${d.designation}`, logo: d.files.logo, settle: 'KYC documents uploaded', cred: 'Store password regenerated', channel: d.channels.join(', ') }[d.type];
  const r = { no: `CR-${ssReqSeq++}`, type: d.type, store: d.store, at: new Date(), status: d.type === 'cred' ? 'Completed' : SS_REQ_TYPES[d.type].approver.includes('KAM') ? 'With KAM' : 'Under review', detail };
  SS_REQUESTS.unshift(r);
  if (d.type === 'cred') d.secret = Array.from(crypto.getRandomValues(new Uint32Array(16)), n => 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'[n % 55]).join('');
  if (d.type === 'url') ssWeb[d.store] = { results: ssScan({ id: d.store + d.url }), at: new Date() };
  // Account numbers are not kept in the draft once submitted.
  Object.assign(d, { step: 'done', created: r, accNo: '', routing: '', otp: '' });
}

Object.assign(ssActions, {
  'ss-req-open': (el) => { openDD = null; openSsRequest(el.dataset.value || '', el.dataset.store || ''); },
  'ss-req-type': (el) => { Object.assign(ssDraft, { type: el.dataset.value, step: 'form' }); formErrors = {}; renderDrawer(); },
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
