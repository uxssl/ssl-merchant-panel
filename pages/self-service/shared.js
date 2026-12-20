// =====================================================================
// Self-Service — one page. The FAQ questions that used to end in "email operation@sslcommerz.com"
// become processes the merchant starts here; each opens in a side panel over this page.
// "Instant" answers come from the panel's own data; "Reviewed" ones are structured requests a
// person at SSLCOMMERZ approves.
// =====================================================================
const SS_PATH = '/support/self-service';
const ssActions = {}; // merged into the app's action map
const ssDrawers = {}; // merged into renderDrawer's map
let ssDraft = null;   // form in the open panel
const SS_OTP_MOBILE = '01•••••••47'; // masked registered mobile
// Same address as the Operations Team in Key Contact Details.
const SS_SUPPORT_EMAIL = SUPPORT_CONTACTS.teams.find(t => t.title === 'Operations Team').rows.find(r => r[0] === 'Email Address')[1];
const ssToolOpen = (key) => drawer?.kind === 'ss-tool' && drawer.item === key;
const ssRefresh = () => { render(); if (drawer) renderDrawer(); };
const ssPill = (text, cls) => `<span class="${STATUS_BADGE} ${cls}">${text}</span>`;
const ssBox = (body, cls = '') => `<section class="bg-white rounded-xl border border-slate-200 shadow-sm ${cls}">${body}</section>`;
const ssNote = (icon, text, tone = 'slate') => {
  const cls = { slate: 'border-slate-200 bg-slate-50 text-slate-700', amber: 'border-amber-200 bg-amber-50 text-amber-800', rose: 'border-rose-200 bg-rose-50 text-rose-800', emerald: 'border-emerald-200 bg-emerald-50 text-emerald-800', blue: 'border-blue-200 bg-blue-50 text-blue-800' }[tone];
  return `<div class="flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm ${cls}">${ic(icon, 'w-4 h-4 mt-0.5 shrink-0')}<div class="min-w-0">${text}</div></div>`;
};
const ssStoreName = (id) => ACCOUNT_STORES.find(s => s.id === id)?.name || id;
const ssStoreSelect = (key, value, stores = ACCOUNT_STORES.filter(s => s.status === 'Active')) =>
  `<select id="ss-${key}" data-ss="${key}" data-rerender class="${INPUT}"><option value="">Select store</option>${stores.map(s => `<option value="${s.id}" ${s.id === value ? 'selected' : ''}>${esc(s.name)} (${s.id})</option>`).join('')}</select>`;
const ssErr = (k) => formErrors[k] || '';
const ssToolLink = (tool, text) => `<button data-action="ss-tool" data-value="${tool}" class="font-semibold underline">${text}</button>`;

// The processes that open in a panel. Bodies live in their own files.
const SS_TOOLS = {
  check: { icon: 'search', name: 'Check a payment', sub: 'Paste any transaction ID — we tell you what happened and what to do.', body: () => ssCheckBody() },
  settle: { icon: 'banknote', name: 'Track my settlement', sub: 'When your money reaches your bank, and what to fix if it didn’t.', body: () => ssSettleBody() },
  held: { icon: 'shield-alert', name: 'Held payments', sub: 'Why a payment is held and the documents that release it.', body: () => ssHeldBody() },
  web: { icon: 'zap', name: 'Activate a payment method', sub: 'We check your website first — then your KAM switches it on.', body: () => ssWebBody() },
};
function openSsTool(key) {
  ssDraft = null; formErrors = {}; openDD = null;
  drawer = { kind: 'ss-tool', item: key };
  renderDrawer();
}
ssDrawers['ss-tool'] = (key) => {
  const t = SS_TOOLS[key];
  return drawerShell({
    wide: 'xl',
    title: t.name,
    sub: `<span>${t.sub}</span>`,
    body: t.body(),
    footer: `<button data-action="close-drawer" class="${BTN_SECONDARY}">Close</button>`,
  });
};

// Common questions, in the merchant's words, and where each one is answered.
// Only shown while searching, so the page itself stays short.
const SS_TASKS = [
  { q: 'Check if a payment was successful', tool: 'check' },
  { q: 'Customer paid by bKash / Nagad / Rocket but it failed — money was deducted', tool: 'check' },
  { q: 'Why did a card payment fail?', tool: 'check' },
  { q: 'Is this payment EMI?', tool: 'check' },
  { q: 'My website shows the order pending but the customer paid', tool: 'check' },
  { q: 'I didn’t get my settlement money', tool: 'settle' },
  { q: 'Send me the settlement report by email', tool: 'settle' },
  { q: 'Why is my payment held?', tool: 'held' },
  { q: 'Upload documents for a held payment', tool: 'held' },
  { q: 'Turn on card / bKash / Nagad payments', tool: 'web' },
  { q: 'Change my bank account', type: 'bank' },
  { q: 'My settlement is stopped — turn it back on', type: 'settle' },
  { q: 'Change my website address', type: 'url' },
  { q: 'Change the contact person', type: 'spoc' },
  { q: 'Change my store logo', type: 'logo' },
  { q: 'Reset my store password (for my website code)', type: 'cred' },
  { q: 'Reset my login password', to: '/account/change-password' },
  { q: 'Reply to a chargeback', to: '/dispute/chargeback-requests' },
  { q: 'Turn on EMI', to: '/products/digital-emi' },
  { q: 'Create a payment link', to: '/products/payment-links' },
];
let ssQuery = '';
const ssTaskAction = (t) => t.tool ? `data-action="ss-tool" data-value="${t.tool}"` : t.type ? `data-action="ss-req-open" data-value="${t.type}"` : `data-action="go" data-value="${t.to}"`;
function ssTaskList() {
  const words = ssQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  const list = SS_TASKS.filter(t => words.every(w => t.q.toLowerCase().includes(w)));
  return `<div class="absolute z-20 left-0 right-0 mt-2 bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden">${list.length ? `<ul class="divide-y divide-slate-100">${list.map(t => `
    <li><button ${ssTaskAction(t)} class="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-slate-50">
      <span class="flex-1 text-sm text-slate-800">${t.q}</span>${ic('chevron-right', 'w-4 h-4 portal-icon-muted shrink-0')}
    </button></li>`).join('')}</ul>` : `<p class="px-4 py-4 text-sm text-slate-500">No match. <a href="#/support/tickets-queries" class="font-semibold text-primary-600 hover:underline">Ask our support team</a> instead.</p>`}</div>`;
}
const SS_POPULAR = [0, 1, 5, 7, 10]; // indexes into SS_TASKS
let ssShowAllReq = false;

function renderSelfService() {
  const needDocs = ssHeldRows().filter(t => ssHold(t).status === 'Documents needed').length;
  const settleIssues = ssSettleRows().filter(x => x.status === 'Bounced' || x.status === 'On Hold').length;
  const alert = (n, text) => n ? `<span class="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700"><span class="w-2 h-2 rounded-full bg-amber-500" aria-hidden="true"></span>${text}</span>` : '';
  const cards = [
    { act: 'data-action="ss-tool" data-value="check"', icon: 'search', title: 'Check a payment', text: 'Did it go through? Why did it fail? Was money deducted?', note: '' },
    { act: 'data-action="ss-tool" data-value="settle"', icon: 'banknote', title: 'Track my settlement', text: 'See when your money reaches your bank.', note: alert(settleIssues, `${settleIssues} need${settleIssues === 1 ? 's' : ''} your action`) },
    { act: 'data-action="ss-tool" data-value="held"', icon: 'shield-alert', title: 'Held payments', text: 'Upload documents to release held money.', note: alert(needDocs, `${needDocs} waiting for documents`) },
    { act: 'data-action="ss-req-open"', icon: 'pencil', title: 'Update my details', text: 'Bank account, website, contact person, logo or store password.', note: '' },
    { act: 'data-action="ss-tool" data-value="web"', icon: 'zap', title: 'Activate a payment method', text: 'Turn on cards, bKash, Nagad and more.', note: '' },
    { act: 'data-action="go" data-value="/support/tickets-queries"', icon: 'message-square', title: 'Something else', text: 'Ask our support team.', note: '' },
  ];
  const reqs = ssShowAllReq ? SS_REQUESTS : SS_REQUESTS.slice(0, 3);
  return `
    <div class="max-w-4xl mx-auto space-y-8 py-2">
      <div class="text-center space-y-4">
        <h1 class="text-2xl font-bold text-slate-900">How can we help?</h1>
        <div class="relative max-w-xl mx-auto text-left">
          ${ic('search', 'w-5 h-5 portal-icon-muted absolute left-4 top-3.5')}
          <input id="ss-q" value="${esc(ssQuery)}" autocomplete="off" placeholder="Type your problem, e.g. “bKash money deducted”" class="${INPUT} pl-12 py-3 text-base rounded-xl shadow-sm">
          <div id="ss-tasks">${ssTaskList()}</div>
        </div>
        <div class="flex flex-wrap justify-center gap-2">
          ${SS_POPULAR.map(i => `<button ${ssTaskAction(SS_TASKS[i])} class="px-3 py-1.5 rounded-full text-xs border ${PILL_IDLE}">${SS_TASKS[i].q}</button>`).join('')}
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        ${cards.map(c => `
          <button ${c.act} class="flex flex-col items-start gap-2 bg-white rounded-xl border border-slate-200 shadow-sm p-5 text-left hover:border-primary-300 hover:shadow-md transition-all">
            <span class="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center">${ic(c.icon, 'w-5 h-5 text-primary-600')}</span>
            <span class="text-base font-semibold text-slate-900">${c.title}</span>
            <span class="text-sm text-slate-500">${c.text}</span>
            ${c.note}
          </button>`).join('')}
      </div>

      <section class="space-y-3">
        <h2 class="text-sm font-semibold text-slate-900">Recent changes</h2>
        ${!SS_REQUESTS.length ? ssBox(`
          <div class="px-6 py-8 text-center space-y-3">
            <span class="w-10 h-10 mx-auto rounded-full bg-slate-100 flex items-center justify-center">${ic('history', 'w-5 h-5 portal-icon-muted')}</span>
            <p class="text-sm font-medium text-slate-800">You haven’t changed anything yet</p>
            <p class="text-sm text-slate-500 max-w-md mx-auto">Change your bank account, website, contact person, logo or store password yourself — it applies right away. Your changes will be listed here.</p>
            <button data-action="ss-req-open" class="${BTN_PRIMARY} mx-auto">${ic('pencil', 'w-4 h-4')}Update my details</button>
          </div>`) : ssBox(`<ul class="divide-y divide-slate-100">${reqs.map(r => `
            <li><button data-action="ss-req-view" data-value="${r.no}" class="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-slate-50">
              ${ic(SS_REQ_TYPES[r.type].icon, 'w-4 h-4 portal-icon-muted shrink-0')}
              <span class="flex-1 min-w-0">
                <span class="block text-sm font-medium text-slate-800">${SS_REQ_TYPES[r.type].name}</span>
                <span class="block text-xs text-slate-500">${esc(ssStoreName(r.store))} · ${fmtDate(r.at)}</span>
              </span>
              ${ssPill(r.status, SS_REQ_CLS[r.status])}
            </button></li>`).join('')}</ul>
            ${SS_REQUESTS.length > 3 ? `<button data-action="ss-req-all" class="w-full px-4 py-2.5 border-t border-slate-100 text-xs font-semibold text-primary-600 hover:bg-slate-50">${ssShowAllReq ? 'Show less' : `Show all ${SS_REQUESTS.length}`}</button>` : ''}`, 'overflow-hidden')}
      </section>

      <div class="flex flex-col sm:flex-row items-center justify-center gap-3 text-center">
        <p class="text-sm text-slate-500">Still stuck?</p>
        <a href="mailto:${SS_SUPPORT_EMAIL}?subject=${encodeURIComponent('Help from Self-Service')}" class="${BTN_SECONDARY}">${ic('mail', 'w-4 h-4')}Email our support team</a>
      </div>
    </div>`;
}

Object.assign(ssActions, {
  'ss-tool': (el) => openSsTool(el.dataset.value),
  'ss-req-all': () => { ssShowAllReq = !ssShowAllReq; render(); },
});

// Fields in Self-Service forms carry data-ss="key"; they write into ssDraft.
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'ss-q') { ssQuery = t.value; $('#ss-tasks').innerHTML = ssTaskList(); lucide.createIcons(); makeKeyboardReachable($('#ss-tasks')); }
  if (t.id === 'ss-check-q') ssCheck.q = t.value;
  if (t.dataset.ss && ssDraft && t.tagName !== 'SELECT' && t.type !== 'checkbox' && t.type !== 'file') ssDraft[t.dataset.ss] = t.value;
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.ssMail) { ssSettle.mail[t.dataset.ssMail] = t.type === 'checkbox' ? t.checked : t.value; ssRefresh(); return; }
  if (!ssDraft) return;
  if (t.dataset.ss && t.tagName === 'SELECT') { ssDraft[t.dataset.ss] = t.value; formErrors = {}; if (t.hasAttribute('data-rerender')) renderDrawer(); }
  if (t.dataset.ssCheck) {
    const list = ssDraft[t.dataset.ssCheck];
    t.checked ? list.push(t.value) : list.splice(list.indexOf(t.value), 1);
  }
  if (t.dataset.ssFile) {
    const f = t.files[0];
    const bad = f && (!/\.(pdf|jpe?g|png)$/i.test(f.name) ? 'Only PDF, JPG or PNG files.' : f.size > 5 * 1024 * 1024 ? 'File must be 5 MB or smaller.' : '');
    ssDraft.files[t.dataset.ssFile] = f && !bad ? f.name : '';
    formErrors = { ...formErrors, [t.dataset.ssFile]: bad || undefined };
    renderDrawer();
  }
});
// The search suggestions close when the merchant clicks elsewhere or presses Escape.
document.addEventListener('mousedown', (e) => {
  if (ssQuery && $('#ss-tasks') && !e.target.closest('#ss-tasks') && e.target.id !== 'ss-q') $('#ss-tasks').innerHTML = '';
});
document.addEventListener('focusin', (e) => { if (e.target.id === 'ss-q' && ssQuery) { $('#ss-tasks').innerHTML = ssTaskList(); lucide.createIcons(); } });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && e.target.id === 'ss-q') { $('#ss-tasks').innerHTML = ''; return; }
  if (e.key === 'Enter' && e.target.id === 'ss-check-q') { e.preventDefault(); runSsCheck(); ssRefresh(); }
  if (e.key === 'Enter' && e.target.id === 'ss-otp' && ssDraft) { e.preventDefault(); actions['ss-req-next'](); }
});
