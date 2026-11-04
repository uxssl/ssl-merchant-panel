// =====================================================================
// Dashboard guided tour
// =====================================================================
// Started from the dashboard's "Take a Tour" button. Each step spotlights an element marked
// with data-tour="…"; change the order of TOUR_STEPS to change the order of the tour.
// Steps whose element is hidden (e.g. the sidebar on phones) are skipped.
const TOUR_STEPS = [
  // Getting around
  { target: 'dash-header', title: 'Welcome to your dashboard', text: 'Your home page: a quick snapshot of payments, settlements and anything that needs you. This tour takes about a minute — use the arrow keys or the buttons below.' },
  { target: 'dash-period', title: 'Period filter', text: 'Choose Today, 7 Days, 30 Days or This Month. Every number and chart on the dashboard follows it, and each change is compared with the period before.' },
  { target: 'header-stores', title: 'Store filter', text: 'Pick one or more stores — or All Stores. The whole portal follows this selection, including reports and transaction lists.' },
  { target: 'header-search', title: 'Search', text: 'Find a transaction, invoice, payment link, store or page by typing here. Press ⌘K (Ctrl+K) from anywhere.' },
  // The dashboard, top to bottom
  { target: 'dash-contacts', title: 'Your contacts', text: 'Your Key Account Manager and Operations Team, plus a QR to download the Merchant App. Open All contacts to see who handles what.' },
  { target: 'dash-overview', title: 'Performance at a glance', text: 'Payment value, successful transactions, success rate and average ticket size, with the change from the previous period. Click a card for the details.' },
  { target: 'dash-quick', title: 'Quick actions', text: 'Jump straight to settlements and transactions, request a refund or review escrow holds.' },
  { target: 'dash-services', title: 'Activate services', text: 'Services your stores already qualify for, such as EMI. Pick a plan and switch it on yourself — no paperwork.' },
  { target: 'dash-sales', title: 'Successful payments', text: 'Amount (bars) and number of payments (line) over the period. Click a day to open its transactions.' },
  { target: 'dash-attention', title: 'Needs attention', text: 'Escrow holds, bounced settlements, refunds and chargebacks waiting for you. Chargebacks have a deadline, so check this list first.' },
  { target: 'dash-channels', title: 'Payment channels', text: 'How your customers pay — card, mobile banking, QR and more. Details opens the full Market Share report.' },
  { target: 'dash-settlement', title: 'Settlement', text: 'Money on its way to your bank: the pending amount, the next payout, your last settlement and your stores.' },
  // The menu
  { target: 'nav-escrow', title: 'Escrow Management', text: 'Payments held until delivery is confirmed. Upload delivery proof to release them.' },
  { target: 'nav-dispute', title: 'Dispute Management', text: 'Refund requests and chargebacks. Respond to a chargeback before its deadline.' },
  { target: 'nav-transactions', title: 'Transactions', text: 'Every payment with filters for date, store, status and method, plus Transaction ID tracking.' },
  { target: 'nav-settlements', title: 'Settlements', text: 'Your day-by-day payouts and their status.' },
  { target: 'nav-account', title: 'Account & Settings', text: 'Stores, store groups, users and their access, and your password.' },
  { target: 'nav-products', title: 'Payment Products', text: 'Payment links, digital invoices, payment QR and digital EMI.' },
  { target: 'nav-analytics', title: 'Analytics & Reports', text: 'Business analytics, settlement and financial-year reports, and customer insights.' },
  { target: 'nav-campaigns', title: 'Campaigns', text: 'Join bank partnership campaigns or run your own discounts, and see them on a calendar.' },
  { target: 'nav-support', title: 'Support & Tickets', text: 'Raise a ticket about a transaction or any other query, and follow the replies.' },
  { target: 'nav-others', title: 'Others', text: 'Services & add-ons, Refer & Earn, currency rates, SMS purchase, Store Comparison and your Feedback History.' },
  { target: 'nav-help', title: 'Help & Resources', text: 'Merchant FAQ, instructional videos and documents.' },
  { target: 'nav-developer', title: 'Developer', text: 'Integration links, SDKs, modules and logos for your developers.' },
  { target: 'sidebar-toggle', title: 'More room', text: 'Collapse the menu to icons when you need more space; click again to expand it.' },
  // Header and wrap-up
  { target: 'header-notifications', title: 'Notifications', text: 'Settlement, refund and chargeback updates arrive here.' },
  { target: 'header-profile', title: 'Your profile', text: 'Your account details and sign out.' },
  { target: 'tour-button', title: 'That\'s it!', text: 'You can take this tour again any time with this button.' },
];

const tour = { step: -1, steps: [], returnFocus: null, queued: false };
// First visit: the tour opens on its own once. Remembered in this browser only; if storage is
// blocked it simply opens once per page load.
const TOUR_SEEN_KEY = 'sslcz-dashboard-tour-seen';
let tourSeenFallback = false;
const tourSeen = () => { try { return localStorage.getItem(TOUR_SEEN_KEY) === '1'; } catch { return tourSeenFallback; } };
const markTourSeen = () => { tourSeenFallback = true; try { localStorage.setItem(TOUR_SEEN_KEY, '1'); } catch { /* storage blocked */ } };

// Called after every render, before the feedback survey check, so the tour comes first.
function maybeStartTour() {
  if (tour.queued || tourActive() || tourSeen() || drawer || currentPath() !== '/dashboard') return;
  markTourSeen();
  tour.queued = true;
  setTimeout(() => {
    if (!drawer && currentPath() === '/dashboard') startTour(); // stays "queued" until it is open
    tour.queued = false;
    if (!tourActive()) maybePromptFeedback();
  }, 600);
}
const tourActive = () => tour.step >= 0;
const tourEl = (s) => document.querySelector(`[data-tour="${s.target}"]`);
// A step is shown only when its element is on screen in this layout.
const tourVisible = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.right > 0 && r.left < innerWidth; };

function startTour() {
  if (drawer) closeDrawer();
  openDD = null; userMenuOpen = false; headerMenu = null;
  if (isPhone()) mobileNav = false;
  render();
  tour.steps = TOUR_STEPS.filter(s => tourVisible(tourEl(s)));
  if (!tour.steps.length) return;
  tour.returnFocus = document.activeElement;
  tour.step = 0;
  renderTour();
}

function endTour(done = false) {
  tour.step = -1;
  tour.queued = false;
  $('#tour-root').innerHTML = '';
  document.body.style.overflow = '';
  if (tour.returnFocus?.isConnected) tour.returnFocus.focus();
  if (done) toast('Tour completed! Take it again any time from the dashboard.', 'success');
  maybePromptFeedback(); // the monthly survey waits until the tour is over
}

function moveTour(by) {
  const next = tour.step + by;
  if (next < 0) return;
  if (next >= tour.steps.length) return endTour(true);
  tour.step = next;
  renderTour();
}

function renderTour() {
  const s = tour.steps[tour.step];
  const el = tourEl(s);
  if (!el) return moveTour(1);
  const opening = !$('#tour-root').firstElementChild;
  const n = tour.steps.length, i = tour.step, last = i === n - 1;
  $('#tour-root').innerHTML = `
    <div class="fixed inset-0 z-[180]" data-tour-block aria-hidden="true"></div>
    <div id="tour-spot" class="fixed z-[181] rounded-xl pointer-events-none transition-all duration-200" style="box-shadow:0 0 0 4px #fcd34d, 0 0 0 9999px rgb(11 23 52 / 0.62)" aria-hidden="true"></div>
    <div id="tour-pop" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-text"
      class="fixed z-[182] bg-white rounded-2xl shadow-2xl p-5 ${opening ? 'anim-pop' : ''}" style="width:min(360px, calc(100vw - 24px))">
      <div class="flex items-start justify-between gap-3">
        <p class="text-[11px] font-bold uppercase tracking-wider text-primary-600">Step ${i + 1} of ${n}</p>
        <button data-tour-act="close" aria-label="Close tour" class="-mt-1 -mr-1 p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100">${ic('x', 'w-4 h-4')}</button>
      </div>
      <h3 id="tour-title" class="mt-1 text-lg font-semibold text-slate-900">${s.title}</h3>
      <p id="tour-text" class="mt-1 text-sm text-slate-600">${s.text}</p>
      <div class="mt-4 h-1.5 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${i + 1}" aria-label="Tour progress">
        <div class="h-full bg-primary-600 rounded-full transition-all" style="width:${(i + 1) / n * 100}%"></div>
      </div>
      <div class="mt-4 flex items-center justify-between gap-2">
        <button data-tour-act="close" class="px-3 py-2 text-sm font-medium text-slate-500 hover:text-slate-700">Skip Tour</button>
        <div class="flex items-center gap-2">
          <button data-tour-act="prev" ${i ? '' : 'disabled'} class="${BTN_SECONDARY} disabled:opacity-40 disabled:cursor-not-allowed">Previous</button>
          <button data-tour-act="next" class="${BTN_PRIMARY}">${last ? `Finish${ic('check', 'w-4 h-4')}` : `Next${ic('arrow-right', 'w-4 h-4')}`}</button>
        </div>
      </div>
    </div>`;
  lucide.createIcons();
  scrollToStep(el);
  placeTour();
  $('#tour-pop [data-tour-act="next"]').focus();
}

// Page sections scroll so the popover fits below them (just under the sticky header) when it
// can, otherwise they are centred. The sidebar and header are fixed, so they never scroll.
function scrollToStep(el) {
  if (el.closest('#sidebar, #header')) return;
  const r = el.getBoundingClientRect(), header = $('#header').offsetHeight + 16, popH = $('#tour-pop').offsetHeight + 40;
  const fitsBelow = r.height + popH < innerHeight - header;
  window.scrollBy(0, fitsBelow ? r.top - header : r.top + r.height / 2 - innerHeight / 2);
}

// Spotlight hugs the element; the popover sits below it, else above, else centred, always on screen.
function placeTour() {
  if (!tourActive()) return;
  const el = tourEl(tour.steps[tour.step]), spot = $('#tour-spot'), pop = $('#tour-pop');
  if (!el || !spot || !pop) return;
  const r = el.getBoundingClientRect(), pad = 6, gap = 14, edge = 12;
  Object.assign(spot.style, { top: `${r.top - pad}px`, left: `${r.left - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });
  const p = { width: pop.offsetWidth, height: pop.offsetHeight }; // layout size, unaffected by the pop-in scale
  let top = r.bottom + pad + gap;
  if (top + p.height > innerHeight - edge) top = r.top - pad - gap - p.height;
  if (top < edge) {
    // No room above or below (a tall element): put it beside, else centre it.
    top = Math.max(edge, Math.min(r.top, innerHeight - p.height - edge));
    const beside = r.right + gap + p.width < innerWidth - edge ? r.right + gap : r.left - gap - p.width;
    pop.style.left = `${beside > edge ? beside : (innerWidth - p.width) / 2}px`;
  } else {
    pop.style.left = `${Math.max(edge, Math.min(r.left, innerWidth - p.width - edge))}px`;
  }
  pop.style.top = `${top}px`;
}

document.addEventListener('click', (e) => {
  const act = e.target.closest('[data-tour-act]')?.dataset.tourAct;
  if (act === 'next') moveTour(1);
  else if (act === 'prev') moveTour(-1);
  else if (act === 'close') endTour();
});
// Capture phase, so the portal's own Escape / arrow handling doesn't run while the tour is open.
document.addEventListener('keydown', (e) => {
  if (!tourActive()) return;
  const keys = { Escape: () => endTour(), ArrowRight: () => moveTour(1), ArrowLeft: () => moveTour(-1) };
  if (keys[e.key] && !(e.key.startsWith('Arrow') && e.target.closest?.('input, textarea'))) { e.preventDefault(); e.stopImmediatePropagation(); keys[e.key](); return; }
  if (e.key === 'Tab') {
    const items = [...$('#tour-pop').querySelectorAll('button:not([disabled])')];
    const at = items.indexOf(document.activeElement);
    e.preventDefault(); e.stopImmediatePropagation();
    items[(at + (e.shiftKey ? -1 : 1) + items.length) % items.length].focus();
  }
}, true);
addEventListener('resize', placeTour);
addEventListener('scroll', placeTour, true);
// Leaving the dashboard (a link, the back button) ends the tour.
addEventListener('hashchange', () => { if (tourActive()) endTour(); });
