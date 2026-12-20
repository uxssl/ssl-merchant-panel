// =====================================================================
// Self-Service — one page. The FAQ questions that used to end in "email operation@sslcommerz.com"
// become processes the merchant starts here; each opens in a side panel over this page.
// "Instant" answers come from the panel's own data; "Reviewed" ones are structured requests a
// person at SSLCOMMERZ approves.
// =====================================================================
const SS_PATH = '/self-service';
const ssActions = {}; // merged into the app's action map
const ssDrawers = {}; // merged into renderDrawer's map
let ssDraft = null;   // form in the open panel
const SS_OTP_MOBILE = '01•••••••47'; // masked registered mobile
const ssToolOpen = (key) => drawer?.kind === 'ss-tool' && drawer.item === key;
const ssRefresh = () => { render(); if (drawer) renderDrawer(); };
const ssPill = (text, cls) => `<span class="${STATUS_BADGE} ${cls}">${text}</span>`;
const SS_KIND = {
  instant: ssPill('Instant', 'bg-emerald-50 text-emerald-700'),
  review: ssPill('Reviewed by SSLCOMMERZ', 'bg-blue-50 text-blue-700'),
};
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
  check: { icon: 'search', name: 'Payment Status Check', kind: 'instant', text: 'One search for any ID: plain-language failure reason, next step, and a live check with bKash / Nagad.', sub: 'Paste any ID — we work out what it is and what to do next.', body: () => ssCheckBody() },
  settle: { icon: 'banknote', name: 'Settlement Tracker', kind: 'instant', text: 'Each payout from generated to credited, with the BEFTN reference and the fix when a bank returns it.', sub: 'Where every payout is, and what to fix when a bank sends one back.', body: () => ssSettleBody() },
  held: { icon: 'shield-alert', name: 'Held Transactions', kind: 'review', text: 'Why a payment is held, which documents clear it, secure upload and a 24-hour review clock.', sub: 'Payments held from settlement, why, and what clears them.', body: () => ssHeldBody() },
  web: { icon: 'list-checks', name: 'Website Compliance Check', kind: 'review', text: 'Scans your site for the five pages needed to activate a channel, then sends the request to your KAM.', sub: 'Channels go live only when your site has these five pages.', body: () => ssWebBody() },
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

// Every FAQ question and the process that answers it now: a tool panel, a request form or a page.
const SS_TASKS = [
  { q: 'Check the status of any payment (card, MFS, internet banking)', tool: 'check', kind: 'instant', icon: 'search' },
  { q: 'bKash / Nagad / Rocket payment failed but money was deducted', tool: 'check', kind: 'instant', icon: 'smartphone' },
  { q: 'Why did a card or foreign card payment fail?', tool: 'check', kind: 'instant', icon: 'credit-card' },
  { q: 'Is this transaction EMI? Which tenure?', tool: 'check', kind: 'instant', icon: 'calendar-range' },
  { q: 'Website shows the order pending but the customer paid', tool: 'check', kind: 'instant', icon: 'globe' },
  { q: 'I did not receive my settlement amount', tool: 'settle', kind: 'instant', icon: 'banknote' },
  { q: 'Get the settlement report by email', tool: 'settle', kind: 'instant', icon: 'mail' },
  { q: 'Why is my transaction held? Upload validation documents', tool: 'held', kind: 'review', icon: 'shield-alert' },
  { q: 'Activate a payment channel (website compliance check)', tool: 'web', kind: 'review', icon: 'list-checks' },
  { q: 'Update my bank account information', type: 'bank', kind: 'review', icon: 'landmark' },
  { q: 'Settlement is disabled — re-enable it', type: 'settle', kind: 'review', icon: 'circle-pause' },
  { q: 'Change store website URL', type: 'url', kind: 'review', icon: 'link' },
  { q: 'Change contact person (SPOC)', type: 'spoc', kind: 'review', icon: 'user-round-cog' },
  { q: 'Update store logo', type: 'logo', kind: 'review', icon: 'image' },
  { q: 'Reset store credentials (store password)', type: 'cred', kind: 'instant', icon: 'key-round' },
  { q: 'Reset my panel password', to: '/account/change-password', kind: 'instant', icon: 'lock' },
  { q: 'Respond to a chargeback', to: '/dispute/chargeback-requests', kind: 'review', icon: 'scale' },
  { q: 'Upload escrow service delivery file', to: '/escrow/service-delivery', kind: 'instant', icon: 'package-check' },
  { q: 'Activate EMI for my store', to: '/products/digital-emi', kind: 'review', icon: 'percent' },
  { q: 'Create a payment link', to: '/products/payment-links', kind: 'instant', icon: 'link-2' },
];
let ssQuery = '';
function ssTaskList() {
  const q = ssQuery.trim().toLowerCase();
  const list = SS_TASKS.filter(t => !q || t.q.toLowerCase().includes(q));
  if (!list.length) return `<p class="px-5 py-6 text-sm text-slate-500">Nothing matches “${esc(ssQuery)}”. <a href="#/support/tickets-queries" class="font-semibold text-primary-600 hover:underline">Raise a ticket</a> instead.</p>`;
  return `<ul class="divide-y divide-slate-100">${list.map(t => {
    const act = t.tool ? `data-action="ss-tool" data-value="${t.tool}"` : t.type ? `data-action="ss-req-open" data-value="${t.type}"` : `data-action="go" data-value="${t.to}"`;
    return `
    <li><button ${act} class="w-full flex items-center gap-3 px-5 py-3 text-left hover:bg-slate-50">
      ${ic(t.icon, 'w-4 h-4 portal-icon-muted shrink-0')}
      <span class="flex-1 text-sm text-slate-800">${t.q}</span>
      <span class="hidden sm:inline">${SS_KIND[t.kind]}</span>
      ${ic(t.to ? 'arrow-up-right' : 'chevron-right', 'w-4 h-4 portal-icon-muted shrink-0')}
    </button></li>`;
  }).join('')}</ul>`;
}

function renderSelfService() {
  const needDocs = ssHeldRows().filter(t => ssHold(t).status === 'Documents needed').length;
  const settleIssues = ssSettleRows().filter(x => x.status === 'Bounced' || x.status === 'On Hold').length;
  const webFails = ssWebStores().filter(s => ssWeb[s.id]?.results?.some(r => !r.ok)).length;
  const openReq = SS_REQUESTS.filter(r => !['Completed', 'Rejected'].includes(r.status)).length;
  const attention = [
    { n: needDocs, label: 'Held transactions need documents', tool: 'held', icon: 'shield-alert' },
    { n: settleIssues, label: 'Settlements bounced or on hold', tool: 'settle', icon: 'banknote' },
    { n: webFails, label: 'Stores missing compliance pages', tool: 'web', icon: 'list-checks' },
    { n: openReq, label: 'Change requests in progress', href: '#ss-requests', icon: 'clipboard-list' },
  ];
  const reqTypes = Object.entries(SS_REQ_TYPES).filter(([, t]) => !t.hidden);
  return `
    <div class="space-y-6">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">Self-Service</h1>
        <p class="text-slate-500 text-sm">Start any process here — payments, settlements, held funds and account changes. No email to operations needed.</p>
      </div>

      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        ${attention.map(a => `
          <button ${a.tool ? `data-action="ss-tool" data-value="${a.tool}"` : `data-action="ss-scroll" data-value="ss-requests"`} class="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:border-slate-300 hover:shadow-md transition-all text-left">
            <p class="flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase">${ic(a.icon, 'w-4 h-4 portal-icon-muted')}Needs attention</p>
            <p class="text-2xl font-bold mt-2 text-slate-900 flex items-center gap-2">${a.n}${a.n ? '<span class="w-2 h-2 rounded-full bg-amber-500" aria-hidden="true"></span>' : ''}</p>
            <p class="text-xs text-slate-500 mt-1">${a.label}</p>
          </button>`).join('')}
      </div>

      <div class="grid grid-cols-1 xl:grid-cols-5 gap-6 items-start">
        ${ssBox(`
          <div class="px-5 py-4 border-b border-slate-100 space-y-3">
            <h2 class="text-sm font-semibold text-slate-900">What do you need help with?</h2>
            <div class="relative">${ic('search', 'w-4 h-4 portal-icon-muted absolute left-3 top-1/2 -translate-y-1/2')}<input id="ss-q" value="${esc(ssQuery)}" placeholder="e.g. bKash deducted, settlement, bank account" class="${INPUT} pl-9"></div>
          </div>
          <div id="ss-tasks" class="max-h-[560px] overflow-y-auto">${ssTaskList()}</div>`, 'xl:col-span-3 overflow-hidden')}
        <div class="xl:col-span-2 space-y-3">
          <h2 class="text-sm font-semibold text-slate-900">Start a process</h2>
          ${Object.entries(SS_TOOLS).map(([k, t]) => `
            <button data-action="ss-tool" data-value="${k}" class="w-full flex gap-3 bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-left hover:border-slate-300 hover:shadow-md transition-all">
              <span class="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center shrink-0">${ic(t.icon, 'w-5 h-5 text-primary-600')}</span>
              <span class="min-w-0 flex-1">
                <span class="flex flex-wrap items-center gap-2"><span class="text-sm font-semibold text-slate-900">${t.name}</span>${SS_KIND[t.kind]}</span>
                <span class="block text-xs text-slate-500 mt-1">${t.text}</span>
              </span>
              ${ic('chevron-right', 'w-4 h-4 portal-icon-muted shrink-0 self-center')}
            </button>`).join('')}
        </div>
      </div>

      <section id="ss-requests" class="space-y-4 scroll-mt-20">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 class="text-lg font-semibold text-slate-900">Change requests</h2>
            <p class="text-sm text-slate-500">Account changes that used to need an email from your registered address — now verified with OTP and tracked here.</p>
          </div>
          <button data-action="ss-req-open" class="${BTN_PRIMARY}">${ic('circle-plus', 'w-4 h-4')}New request</button>
        </div>
        <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          ${reqTypes.map(([k, t]) => `
            <button data-action="ss-req-open" data-value="${k}" class="bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-left hover:border-slate-300 hover:shadow-md transition-all">
              ${ic(t.icon, 'w-5 h-5 text-primary-600')}
              <p class="text-sm font-semibold text-slate-900 mt-2 leading-snug">${t.name}</p>
              <p class="text-[11px] text-slate-500 mt-1">${t.sla}${t.otp ? ' · OTP' : ''}</p>
            </button>`).join('')}
        </div>
        ${dataTable({
          cols: [
            { label: 'Request', cell: r => `<div class="font-mono text-xs text-slate-800">${r.no}</div><div class="text-[11px] text-slate-500">${SS_REQ_TYPES[r.type].name}</div>` },
            { label: 'Store', cls: 'hidden md:table-cell', cell: r => esc(ssStoreName(r.store)) },
            { label: 'Submitted', cls: 'hidden lg:table-cell', cell: r => dateCell(r.at) },
            { label: 'Approver', cls: 'hidden xl:table-cell', cell: r => `<span class="text-xs">${SS_REQ_TYPES[r.type].approver}</span>` },
            { label: 'Status', cell: r => ssPill(r.status, SS_REQ_CLS[r.status]) },
          ],
          rows: SS_REQUESTS, rowAttrs: r => `data-action="ss-req-view" data-value="${r.no}"`, emptyTitle: 'No requests yet',
        })}
      </section>

      ${kamCard()}
    </div>`;
}

Object.assign(ssActions, {
  'ss-tool': (el) => openSsTool(el.dataset.value),
  'ss-scroll': (el) => document.getElementById(el.dataset.value)?.scrollIntoView({ behavior: 'smooth' }),
});

// Fields in Self-Service forms carry data-ss="key"; they write into ssDraft.
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'ss-q') { ssQuery = t.value; $('#ss-tasks').innerHTML = ssTaskList(); lucide.createIcons(); }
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
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'ss-check-q') { e.preventDefault(); runSsCheck(); ssRefresh(); }
  if (e.key === 'Enter' && e.target.id === 'ss-otp' && ssDraft) { e.preventDefault(); actions['ss-req-next'](); }
});
