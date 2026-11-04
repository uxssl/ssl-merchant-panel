// =====================================================================
// Monthly feedback survey — Others › Feedback History
// =====================================================================
// Once a month the dashboard asks the merchant the survey below (English + Bangla): four 1–5
// ratings, three written answers, their KAM and the Referral Program question.
// "Cancel" only postpones it: the survey comes back on the next dashboard visit until it is
// submitted. Every past month, answered or not, is listed under Others › Feedback History.
const FEEDBACK_PATH = '/others/feedback-history';
const FB_KAMS = ['Shubhojit Ghosh', 'Md. Parvez', 'Priya Rani Dey', 'Mohammad Safayet Hossain', 'Sabiha Islam', 'Tamanna Nawsin', 'Md. Faisal', 'Nusrat Shirmin', 'Ananya Sarker', 'Saifur Rahman', 'S.M. Sefaat Ahmmad', 'Md. Samiul Hasan Khan'];
const FB_REFERRAL = [
  ['Yes, and I have already participated', 'হ্যাঁ, এবং আমি ইতোমধ্যে অংশগ্রহণ করেছি'],
  ['Yes, but I have not participated yet', 'হ্যাঁ, কিন্তু আমি এখনও অংশগ্রহণ করিনি'],
  ['Yes, but I need more information', 'হ্যাঁ, কিন্তু আমাকে আরও তথ্য প্রয়োজন'],
  ['No, I have not heard about it.', 'না, আমি এটির সম্পর্কে জানি না'],
  ['No, but I am interested in learning more.', 'না, কিন্তু আমি আরও জানার জন্য আগ্রহী'],
];
// type: rating (1–5 scale), text (short or long written answer), choice (one option from a list).
const FEEDBACK_QUESTIONS = [
  { id: 'satisfaction', type: 'rating', short: 'Satisfaction', en: 'How satisfied are you with our payment gateway service?', bn: 'আমাদের পেমেন্ট গেটওয়ে সেবা নিয়ে আপনি কতটুকু সন্তুষ্ট?',
    low: ['Very Dissatisfied', 'অত্যন্ত অসন্তুষ্ট'], high: ['Very Satisfied', 'অত্যন্ত সন্তুষ্ট'] },
  { id: 'safety', type: 'rating', short: 'Customer Safety', en: 'How safe do your customers feel safe paying through SSLCOMMERZ?', bn: 'আপনার গ্রাহকরা SSLCOMMERZ এর মাধ্যমে পেমেন্ট করার ক্ষেত্রে কতটা নিরাপদ মনে করে?',
    low: ['Very Unsafe', 'অত্যন্ত অনিরাপদ'], high: ['Very Safe', 'অত্যন্ত নিরাপদ'] },
  { id: 'recommend', type: 'rating', short: 'Recommend', en: 'How likely are you to recommend our service to others?', bn: 'আপনি কি আমাদের সার্ভিস অন্যদের নিতে উৎসাহিত করতে চান?',
    low: ['Very Unlikely', 'অত্যন্ত অসম্ভাব্য'], high: ['Very Likely', 'অত্যন্ত সম্ভবনা'] },
  { id: 'kamSupport', type: 'rating', short: 'KAM Support', en: 'How satisfied are you with your Key Account Manager Support?', bn: 'আপনার কিঅ্যাকাউন্ট ম্যানেজারের সহায়তা নিয়ে আপনি কতটা সন্তুষ্ট?',
    low: ['Very Dissatisfied', 'অত্যন্ত অসন্তুষ্ট'], high: ['Very Satisfied', 'অত্যন্ত সন্তুষ্ট'] },
  { id: 'improvements', type: 'text', long: true, en: 'What improvements would you like to see from us?', bn: 'আমাদের কাছ থেকে আপনি কী ধরনের সংযোজন দেখতে চান?' },
  { id: 'help', type: 'text', long: true, en: 'Is there any way we help your business?', bn: 'আপনার ব্যবসার জন্য আমরা কিভাবে সাহায্য করতে পারি?' },
  { id: 'kam', type: 'choice', cols: 2, en: 'Provide your Key Account Manager name', bn: 'আপনার কী অ্যাকাউন্ট ম্যানেজারের নাম লিখুন', options: FB_KAMS.map(n => [n]) },
  { id: 'business', type: 'text', en: 'What is the name of your business?', bn: 'আপনার ব্যবসা প্রতিষ্ঠানের নাম কী?' },
  { id: 'referral', type: 'choice', en: 'Have you heard about the SSLCOMMERZ Referral Program where you can earn BDT 500 for every business/merchant you refer?', bn: 'আপনি কি SSLCOMMERZ রেফারেল প্রোগ্রামের সম্পর্কে জানেন, যেখানে আপনি প্রতি ব্যবসা/মার্চেন্ট রেফার করার জন্য ৫০০ টাকা উপার্জন করতে পারেন?', options: FB_REFERRAL },
];
const FB_RATINGS = FEEDBACK_QUESTIONS.filter(q => q.type === 'rating');
const FB_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const fbMonthOf = (d) => ({ key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}`, label: `${FB_MONTHS[d.getMonth()]} ${d.getFullYear()}` });
const fbCurrent = () => fbMonthOf(TODAY);
const fbDay = (monthsBack, day) => new Date(TODAY.getFullYear(), TODAY.getMonth() - monthsBack, day, 11, 20);

// Mock history for the six months before this one. `answers` null = the month closed without a reply.
const fbMock = ([satisfaction, safety, recommend, kamSupport], improvements, help, referral) => ({
  satisfaction, safety, recommend, kamSupport, improvements, help, kam: FB_KAMS[1], business: MERCHANT_NAME, referral: FB_REFERRAL[referral][0],
});
const FEEDBACK_HISTORY = [
  [1, 6, fbMock([4, 5, 4, 5], 'Faster refund processing and same-day settlement.', 'More bKash/Nagad campaign offers for our customers.', 0)],
  [2, 3, fbMock([4, 4, 4, 4], 'A mobile app view for daily settlement reports.', 'Help with setting up EMI on our checkout.', 1)],
  [3, null, null],
  [4, 12, fbMock([3, 4, 3, 4], 'Fewer failed OTPs on card payments.', 'A training session for our accounts team.', 2)],
  [5, 2, fbMock([5, 5, 5, 5], 'Nothing major — keep it up.', 'Co-branded promotions during Eid.', 1)],
  [6, 9, fbMock([4, 3, 4, 4], 'Clearer chargeback notifications.', 'Lower MDR for high-volume months.', 3)],
].map(([back, day, answers]) => ({ ...fbMonthOf(fbDay(back, 1)), submittedOn: answers ? fbDay(back, day) : null, submittedBy: answers ? 'admin' : null, answers }));

const fbEntry = (key) => FEEDBACK_HISTORY.find(f => f.key === key);
const fbPending = () => !fbEntry(fbCurrent().key);

let fbDraft = null;      // { answers: { [questionId]: 1..5 | text | option } } while the survey is open
let fbPrompted = false;  // the dashboard asks once per visit to the portal

function openFeedbackSurvey() {
  fbDraft = { answers: {} };
  formErrors = {};
  drawer = { kind: 'feedback', item: null };
  renderDrawer();
}
function openFeedbackView(key) {
  drawer = { kind: 'feedback-view', item: fbEntry(key) };
  renderDrawer();
}

// Called after every render: on the dashboard, an unanswered month opens the survey once.
function maybePromptFeedback() {
  if (fbPrompted || drawer || tourActive() || tour.queued || currentPath() !== '/dashboard' || !fbPending()) return;
  fbPrompted = true;
  setTimeout(() => {
    if (tourActive() || tour.queued) { fbPrompted = false; return; } // asked again when the tour ends
    if (!drawer && currentPath() === '/dashboard' && fbPending()) openFeedbackSurvey();
  }, 700);
}

// Sections group the questions; numbering runs across the whole survey.
const FB_SECTIONS = [
  { title: 'Rate our service', icon: 'star', ids: ['satisfaction', 'safety', 'recommend', 'kamSupport'] },
  { title: 'Tell us more', icon: 'message-square-text', ids: ['improvements', 'help'] },
  { title: 'About you', icon: 'building-2', ids: ['kam', 'business'] },
  { title: 'Referral Program', icon: 'gift', ids: ['referral'] },
];
const fbFilled = (v) => String(v ?? '').trim() !== '';
const fbAnsweredCount = (answers) => FEEDBACK_QUESTIONS.filter(q => fbFilled(answers[q.id])).length;

// Centered dialog on the drawer root (Escape, focus trap and focus return come with it).
function fbModalShell({ title, sub, badge = '', progress = null, body, footer }) {
  const opening = !$('#drawer-root').firstElementChild;
  const total = FEEDBACK_QUESTIONS.length;
  return `
    <div class="fixed inset-0 z-[150] flex items-end sm:items-center justify-center sm:p-4">
      <div data-action="close-drawer" data-backdrop aria-hidden="true" class="fixed inset-0 bg-slate-900/40 backdrop-blur-sm ${opening ? 'anim-fade' : ''}"></div>
      <div id="drawer-panel" role="dialog" aria-modal="true" aria-labelledby="drawer-title" class="relative w-full sm:max-w-2xl max-h-[94vh] bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden ${opening ? 'anim-pop' : ''}">
        <div class="px-5 sm:px-6 pt-5 pb-4 border-b border-slate-100">
          <div class="flex items-start gap-3">
            <span class="w-10 h-10 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center shrink-0">${ic('message-square-heart', 'w-5 h-5')}</span>
            <div class="min-w-0 flex-1">
              <p class="text-[11px] font-semibold uppercase tracking-wider text-primary-600">SSLCOMMERZ Feedback Survey</p>
              <h2 id="drawer-title" class="text-lg font-bold text-slate-900 flex flex-wrap items-center gap-2">${title}${badge}</h2>
              <p class="text-sm text-slate-500 mt-0.5">${sub}</p>
            </div>
            <button data-action="close-drawer" data-drawer-close aria-label="Close" class="p-2 -mr-2 -mt-1 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-full transition-colors shrink-0">${ic('x', 'w-5 h-5')}</button>
          </div>
          ${progress === null ? '' : `
            <div class="mt-4 flex items-center gap-3">
              <div class="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-label="Questions answered" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${progress}" id="fb-bar-wrap">
                <div id="fb-bar" class="h-full rounded-full bg-primary-600 transition-all duration-300" style="width:${progress / total * 100}%"></div>
              </div>
              <p class="text-xs font-medium text-slate-600 tabular-nums whitespace-nowrap"><span id="fb-count">${progress}</span> of ${total} answered</p>
            </div>`}
        </div>
        <div id="fb-body" class="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-7 bg-slate-50">${body}</div>
        <div class="px-5 sm:px-6 py-3.5 border-t border-slate-200 bg-white flex flex-wrap items-center justify-end gap-2">${footer}</div>
      </div>
    </div>`;
}

// 1–5 as five large buttons; the two ends are labelled underneath (English, then Bangla).
function fbRatingInput(q, value, readOnly) {
  const end = ([en, bn], align) => `<span class="${align} leading-tight">${en}<span class="block text-slate-400">${bn}</span></span>`;
  return `
    <div class="mt-4">
      <div class="grid grid-cols-5 gap-2">
        ${[1, 2, 3, 4, 5].map(n => `
          <label class="relative ${readOnly ? '' : 'cursor-pointer'}">
            <input type="radio" name="fb-${q.id}" value="${n}" data-fb="${q.id}" ${value === n ? 'checked' : ''} ${readOnly ? 'disabled' : ''}
              aria-label="${n} of 5${n === 1 ? ` — ${q.low[0]}` : n === 5 ? ` — ${q.high[0]}` : ''}" class="peer sr-only">
            <span class="flex h-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-600 transition-colors
              ${readOnly ? '' : 'hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700'}
              peer-checked:border-primary-600 peer-checked:bg-primary-600 peer-checked:text-white peer-checked:shadow-sm
              peer-focus-visible:ring-2 peer-focus-visible:ring-primary-500 peer-focus-visible:ring-offset-2">${n}</span>
          </label>`).join('')}
      </div>
      <div class="mt-2 flex justify-between gap-4 text-[11px] text-slate-500">${end(q.low, 'text-left')}${end(q.high, 'text-right')}</div>
    </div>`;
}

// Options as selectable cards; `cols` lays short options (names) out in a grid.
function fbChoiceInput(q, value, readOnly) {
  return `
    <div class="mt-4 grid gap-2 ${q.cols === 2 ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3' : ''}">
      ${q.options.map(([en, bn]) => `
        <label class="relative flex items-start gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 transition-colors
          ${readOnly ? '' : 'cursor-pointer hover:border-primary-300 hover:bg-primary-50/50'}
          has-[:checked]:border-primary-600 has-[:checked]:bg-primary-50 has-[:checked]:text-slate-900 has-[:checked]:font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary-500">
          <input type="radio" name="fb-${q.id}" value="${esc(en)}" data-fb="${q.id}" ${value === en ? 'checked' : ''} ${readOnly ? 'disabled' : ''} class="peer sr-only">
          <span aria-hidden="true" class="mt-0.5 w-4 h-4 shrink-0 rounded-full border-2 border-slate-300 bg-white transition-all peer-checked:border-[5px] peer-checked:border-primary-600"></span>
          <span class="min-w-0">${en}${bn ? `<span class="block text-xs text-slate-500 mt-0.5">${bn}</span>` : ''}</span>
        </label>`).join('')}
    </div>`;
}

function fbTextInput(q, value, readOnly) {
  if (readOnly) return `<p class="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 whitespace-pre-line">${value ? esc(value) : '<span class="text-slate-400">—</span>'}</p>`;
  return q.long
    ? `<textarea data-fb-text="${q.id}" rows="3" maxlength="500" placeholder="Write your answer…" aria-labelledby="fb-q-${q.id}" class="mt-3 ${INPUT} resize-y">${esc(value || '')}</textarea>`
    : `<input data-fb-text="${q.id}" maxlength="120" value="${esc(value || '')}" placeholder="Write your answer…" aria-labelledby="fb-q-${q.id}" class="mt-3 ${INPUT}">`;
}

// One question card. `value` + `readOnly` draw a past answer.
function fbQuestion(q, n, { value, readOnly = false, error = '' } = {}) {
  const input = { rating: fbRatingInput, choice: fbChoiceInput, text: fbTextInput }[q.type](q, value, readOnly);
  const heading = `
    <span class="flex items-start gap-3">
      <span class="mt-px w-6 h-6 shrink-0 rounded-full ${!readOnly && fbFilled(value) ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'} text-xs font-semibold flex items-center justify-center" data-fb-num="${q.id}">${n}</span>
      <span class="min-w-0">
        <span class="block text-sm font-semibold text-slate-900">${q.en}${readOnly ? '' : ' <span class="text-rose-500" aria-hidden="true">*</span>'}</span>
        <span class="block mt-0.5 text-sm text-slate-500">${q.bn}</span>
      </span>
    </span>`;
  return `
    <div class="bg-white rounded-xl border ${error ? 'border-rose-300 ring-2 ring-rose-100' : 'border-slate-200'} shadow-sm p-4 sm:p-5" data-fb-card="${q.id}">
      ${q.type === 'text'
        ? `<p id="fb-q-${q.id}">${heading}</p><div class="pl-9">${input}</div>`
        : `<fieldset><legend class="w-full">${heading}</legend><div class="sm:pl-9">${input}</div></fieldset>`}
      ${error ? `<p data-fb-error="${q.id}" class="mt-3 sm:pl-9 flex items-center gap-1.5 text-xs font-medium text-rose-600">${ic('circle-alert', 'w-3.5 h-3.5 shrink-0')}${error}</p>` : ''}
    </div>`;
}

function fbBody(answers, opts = {}) {
  let n = 0;
  return FB_SECTIONS.map(sec => `
    <section class="space-y-3">
      <h3 class="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">${ic(sec.icon, 'w-4 h-4 text-primary-600')}${sec.title}</h3>
      ${sec.ids.map(id => FEEDBACK_QUESTIONS.find(q => q.id === id)).map(q => fbQuestion(q, ++n, { value: answers[q.id], readOnly: opts.readOnly, error: opts.errors?.[q.id] })).join('')}
    </section>`).join('');
}

function feedbackSurveyModal() {
  return fbModalShell({
    title: fbCurrent().label,
    sub: 'Your opinion matters. It takes about 2 minutes — every question is required.',
    progress: fbAnsweredCount(fbDraft.answers),
    body: fbBody(fbDraft.answers, { errors: formErrors }),
    footer: `
      <button data-action="close-drawer" class="${BTN_SECONDARY}">Remind me later</button>
      <button data-action="fb-submit" class="${BTN_PRIMARY}">${ic('send', 'w-4 h-4')}Submit Feedback</button>`,
  });
}

function feedbackViewModal(f) {
  return fbModalShell({
    title: f.label,
    badge: supBadge(FB_STATUS_CLS, 'Submitted'),
    sub: `Submitted on ${fmtDate(f.submittedOn)} by <span class="font-mono">${f.submittedBy}</span>. Answers can't be changed after submission.`,
    body: fbBody(f.answers, { readOnly: true }),
    footer: `<button data-action="close-drawer" class="${BTN_SECONDARY}">Close</button>`,
  });
}

// Scrolls only the question list (scrollIntoView would also move the dialog itself).
function fbScrollTo(card) {
  const body = $('#fb-body');
  if (card && body) body.scrollTop += card.getBoundingClientRect().top - body.getBoundingClientRect().top - 16;
}

// Keeps the progress bar and the question's number badge in step without redrawing the form.
function fbSyncProgress(id) {
  const done = fbAnsweredCount(fbDraft.answers), total = FEEDBACK_QUESTIONS.length;
  if ($('#fb-count')) $('#fb-count').textContent = done;
  if ($('#fb-bar')) $('#fb-bar').style.width = `${done / total * 100}%`;
  $('#fb-bar-wrap')?.setAttribute('aria-valuenow', done);
  const num = $(`#fb-body [data-fb-num="${id}"]`);
  if (num) {
    const filled = fbFilled(fbDraft.answers[id]);
    num.classList.toggle('bg-emerald-50', filled); num.classList.toggle('text-emerald-600', filled);
    num.classList.toggle('bg-slate-100', !filled); num.classList.toggle('text-slate-500', !filled);
  }
}

function submitFeedback() {
  const FB_ERR = { rating: 'Please choose a rating from 1 to 5.', choice: 'Please choose one option.', text: 'Please write your answer.' };
  formErrors = Object.fromEntries(FEEDBACK_QUESTIONS.filter(q => !String(fbDraft.answers[q.id] ?? '').trim()).map(q => [q.id, FB_ERR[q.type]]));
  if (Object.keys(formErrors).length) { renderDrawer(); fbScrollTo($('#fb-body [data-fb-error]')?.closest('[data-fb-card]')); return; }
  const answers = Object.fromEntries(Object.entries(fbDraft.answers).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]));
  FEEDBACK_HISTORY.unshift({ ...fbCurrent(), submittedOn: new Date(), submittedBy: 'admin', answers });
  closeDrawer();
  render();
  toast('Thank you! Your feedback has been submitted.', 'success');
}

// Answering only clears that question's error; the dialog keeps its scroll position and focus.
function setFeedbackAnswer(id, value) {
  const q = FEEDBACK_QUESTIONS.find(x => x.id === id);
  fbDraft.answers[id] = q.type === 'rating' ? Number(value) : value;
  fbSyncProgress(id);
  if (!formErrors[id] || !String(value).trim()) return;
  delete formErrors[id];
  $(`#fb-body [data-fb-error="${id}"]`)?.remove();
  const card = $(`#fb-body [data-fb-card="${id}"]`);
  card?.classList.remove('border-rose-300', 'ring-2', 'ring-rose-100');
  card?.classList.add('border-slate-200');
}

// ----- Others › Feedback History --------------------------------------
const fbScore = (n) => `<span class="inline-flex items-center gap-1 font-semibold ${n >= 4 ? 'text-emerald-600' : n === 3 ? 'text-amber-600' : 'text-rose-600'}">${n}<span class="text-xs font-normal text-slate-400">/5</span></span>`;
const FB_STATUS_CLS = { Submitted: 'bg-emerald-50 text-emerald-600', Pending: 'bg-amber-50 text-amber-600', Missed: 'bg-slate-100 text-slate-500' };

function renderFeedbackHistory() {
  const cur = fbCurrent();
  const rows = [...(fbPending() ? [{ ...cur, pending: true }] : []), ...FEEDBACK_HISTORY].sort((a, b) => b.key.localeCompare(a.key));
  const answered = FEEDBACK_HISTORY.filter(f => f.answers);
  const avg = (id) => answered.length ? (answered.reduce((s, f) => s + f.answers[id], 0) / answered.length).toFixed(1) : '—';
  const status = (f) => f.pending ? 'Pending' : f.answers ? 'Submitted' : 'Missed';
  const none = '<span class="text-slate-400">—</span>';
  return `
    <div class="space-y-6">
      ${pageHeader('Feedback History', 'Your answers to the monthly SSLCOMMERZ feedback survey.',
        fbPending() ? `<button data-action="fb-open" class="${BTN_PRIMARY} shrink-0">${ic('message-square-text', 'w-4 h-4')}Take ${cur.label} Survey</button>` : '')}
      ${fbPending() ? `<div class="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">${ic('clock', 'w-4 h-4 mt-0.5 shrink-0')}<span>The ${cur.label} survey is waiting for your answers. It closes at the end of the month.</span></div>` : ''}
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        ${FB_RATINGS.map(q => metricCard({ title: `Avg. ${q.short}`, value: `${avg(q.id)} / 5`, sub: `${answered.length} surveys answered` })).join('')}
      </div>
      <div class="space-y-4">
        <h2 class="text-sm font-semibold text-slate-900">Survey List <span class="ml-1 text-xs font-normal text-slate-500">${rows.length} rows</span></h2>
        ${dataTable({
          cols: [
            { label: 'Survey Month', cell: f => `<span class="font-medium text-slate-900 whitespace-nowrap">${f.label}</span>` },
            { label: 'Status', cell: f => supBadge(FB_STATUS_CLS, status(f)) },
            { label: 'Submitted On', cell: f => f.submittedOn ? `<span class="whitespace-nowrap">${fmtDate(f.submittedOn)}</span>` : none },
            ...FB_RATINGS.map(q => ({ label: q.short, right: true, cell: f => f.answers ? fbScore(f.answers[q.id]) : none })),
            { label: 'Action', cell: f => f.answers ? rowAction('fb-view', f.key, 'eye', 'View')
              : f.pending ? rowAction('fb-open', f.key, 'pencil', 'Answer')
              : rowAction('fb-view', f.key, 'eye', 'View', { disabled: true, title: 'No answers — this survey closed without a reply' }) },
          ],
          rows, rowAttrs: () => '', emptyTitle: 'No surveys yet', emptyHint: 'The first monthly survey will appear here.', serial: 1,
        })}
      </div>
      ${mockNote('A new survey opens on the dashboard at the start of each month and closes at month end. Open View to see each month\'s written answers.')}
    </div>`;
}
