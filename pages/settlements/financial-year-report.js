// =====================================================================
// Financial Year Report
// =====================================================================
const fyOpen = new Set([CURRENT_FY - 1]);
const FY_CLS = {
  'Generated': 'bg-emerald-50 text-emerald-600 border border-emerald-100',
  'Processing': 'bg-amber-50 text-amber-600 border border-amber-100',
  'In Progress': 'bg-blue-50 text-blue-600 border border-blue-100',
};
const fyBadge = (s) => `<span class="px-2 py-1 rounded-full text-[10px] font-medium uppercase tracking-wide whitespace-nowrap ${FY_CLS[s]}">${s}</span>`;
const fyStores = (y) => STORES.filter(st => fyMonths(y, st.id).some(m => m.gross > 0));
const addMonths = (a, b) => a.map((m, i) => ({ ...m, txns: m.txns + b[i].txns, gross: m.gross + b[i].gross, fees: m.fees + b[i].fees, refunds: m.refunds + b[i].refunds, net: m.net + b[i].net }));
function fyTotals(y, storeId = 'all') {
  const ids = storeId === 'all' ? STORES.map(s => s.id) : [storeId];
  const months = ids.map(id => fyMonths(y, id)).reduce(addMonths);
  const t = (k) => months.reduce((s, m) => s + m[k], 0);
  return { months, txns: t('txns'), gross: t('gross'), fees: t('fees'), refunds: t('refunds'), net: t('net') };
}

// Reports asked for with "Request Financial Report". Kept in memory, like the other requests in this prototype.
const fyRequested = new Set();
const fyAllStatus = (y) => y === CURRENT_FY ? 'In Progress' : fyRequested.has(y) || fyStores(y).some(st => fyStatus(y, st.id) === 'Processing') ? 'Processing' : 'Generated';
const fyProcessingText = 'Your report is being generated and will be available tomorrow.';
// Every closed financial year with sales, newest first. A year without a report yet has an empty status.
const fyRequestYears = () => {
  const first = Math.min(...Object.values(FY_STORE_SINCE).map(d => d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1));
  return Array.from({ length: CURRENT_FY - first }, (_, i) => CURRENT_FY - 1 - i)
    .map(y => ({ y, status: FY_YEARS.includes(y) || fyRequested.has(y) ? fyAllStatus(y) : '' }));
};

function fyRequestModal() {
  const years = fyRequestYears();
  const next = years.find(r => !r.status);
  return svcModalShell({
    width: 'sm:max-w-md',
    title: 'Request Financial Report',
    sub: 'One report for all your stores, 1 July – 30 June.',
    body: next
      ? `${field('Financial Year', `<select id="fy-request-year" class="${INPUT}">${years.map(r => `<option value="${r.y}" ${r.status ? 'disabled' : ''} ${r === next ? 'selected' : ''}>${fyLabel(r.y)}${r.status ? ` (${r.status})` : ''}</option>`).join('')}</select>`)}
        <p class="flex items-start gap-1.5 text-xs text-slate-500">${ic('info', 'w-3.5 h-3.5 mt-px shrink-0')}The report will be available tomorrow. The current year can be requested after 30 June ${CURRENT_FY + 1}.</p>`
      : '<p class="text-sm text-slate-600">Every closed financial year already has a report or is being generated.</p>',
    footer: next
      ? `<button data-action="close-drawer" class="${BTN_SECONDARY}">Cancel</button><button data-action="fy-request-submit" class="${BTN_PRIMARY}">Submit</button>`
      : `<button data-action="close-drawer" class="${BTN_SECONDARY}">Close</button>`,
  });
}

function submitFyRequest() {
  const y = Number($('#fy-request-year')?.value);
  if (!fyRequestYears().some(r => r.y === y && !r.status)) return;
  fyRequested.add(y);
  closeDrawer();
  render();
  toast(`Report for FY ${fyLabel(y)} requested`, 'success');
  const card = $(`#fy-card-${y}`);
  card.scrollIntoView({ block: 'center' });
  card.focus({ preventScroll: true });
}

// A requested year has no figures or downloads until its report is ready.
const fyRequestedCard = (y) => `
    <div id="fy-card-${y}" tabindex="-1" class="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
      <div class="flex items-center gap-4 min-w-0">
        <span class="p-1.5 rounded-md bg-amber-50">${ic('loader', 'w-4 h-4 text-amber-600')}</span>
        <div class="min-w-0">
          <h3 class="text-lg font-medium text-slate-900 flex flex-wrap items-center gap-2">FY ${fyLabel(y)} ${fyBadge('Processing')}</h3>
          <p class="text-xs text-slate-500 font-medium mt-0.5">01 Jul ${y} – 30 Jun ${y + 1}</p>
        </div>
      </div>
      <p class="text-sm font-medium text-amber-700">${fyProcessingText}</p>
    </div>`;

function fyCard(y) {
  const open = fyOpen.has(y);
  const tot = fyTotals(y);
  const stores = fyStores(y);
  const current = y === CURRENT_FY;
  const max = Math.max(...tot.months.map(m => m.gross), 1);
  const monthLabels = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
  const downloadCell = (status, storeId) => status === 'Processing'
    ? `<span class="inline-flex items-center gap-1.5 text-xs text-amber-600 font-medium">${ic('loader', 'w-3.5 h-3.5')}Available tomorrow</span>`
    : fyPdfButton(y, storeId, status, 'row-action', `${ic('file-down', 'row-action-icon')}<span class="row-action-label">${status === 'In Progress' ? 'Provisional PDF' : 'PDF'}</span>`);
  // Same outline action as rowAction(); the drawer needs both the year and the store.
  const viewBtn = (storeId) => `<button type="button" data-action="open-fy" data-year="${y}" data-store="${storeId}" title="Details of FY ${fyLabel(y)} for ${storeId === 'all' ? 'all stores' : storeId}" aria-label="Details of FY ${fyLabel(y)} for ${storeId === 'all' ? 'all stores' : storeId}" class="row-action">
      ${ic('eye', 'row-action-icon')}<span class="row-action-label">Details</span>
    </button>`;
  const row = (storeId, name, sub, status) => `
    <tr class="hover:bg-slate-50/50 transition-colors">
      <td class="px-3 sm:px-5 py-3"><div class="font-medium text-slate-900">${name}</div><div class="text-[11px] text-slate-500 font-mono">${sub}</div><div class="sm:hidden mt-1 flex items-center gap-2">${fyBadge(status)}${viewBtn(storeId)}</div></td>
      <td class="hidden sm:table-cell px-5 py-3">${fyBadge(status)}</td>
      <td class="hidden sm:table-cell px-5 py-3 text-center">${viewBtn(storeId)}</td>
      <td class="px-3 sm:px-5 py-3 text-right">${downloadCell(status, storeId)}</td>
    </tr>`;
  const allStatus = fyAllStatus(y);

  return `
    <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <button data-action="fy-toggle" data-value="${y}" class="w-full p-5 hover:bg-slate-50 transition-colors flex items-center justify-between gap-4 text-left">
        <div class="flex items-center gap-4 min-w-0">
          <span class="p-1.5 rounded-md ${open ? 'bg-slate-100' : 'bg-slate-50'}">${ic(open ? 'chevron-down' : 'chevron-right', 'w-4 h-4 text-slate-500')}</span>
          <div class="min-w-0">
            <h3 class="text-lg font-medium text-slate-900 flex flex-wrap items-center gap-2">FY ${fyLabel(y)} ${fyBadge(allStatus)}</h3>
            <p class="text-xs text-slate-500 font-medium mt-0.5">01 Jul ${y} – 30 Jun ${y + 1}${current ? ` · to date (${fmtShort(NOW)})` : ''} · Reports for ${stores.length} store${stores.length > 1 ? 's' : ''}</p>
          </div>
        </div>
        <div class="flex items-center gap-8 shrink-0">
          <div class="text-right hidden md:block"><p class="text-[11px] font-medium text-slate-500 uppercase tracking-tight">Gross Sales</p><p class="text-sm font-bold text-slate-900 tabular-nums">${fmtBDTShort(tot.gross)}</p></div>
          <div class="text-right"><p class="text-[11px] font-medium text-slate-500 uppercase tracking-tight">Net Settled</p><p class="text-sm font-bold text-slate-900 tabular-nums">${fmtBDTShort(tot.net)}</p></div>
        </div>
      </button>
      ${open ? `
        <div class="border-t border-slate-100 bg-slate-50/30 p-5 space-y-5">
          <div class="grid grid-cols-2 md:grid-cols-5 gap-3">
            ${statBox('Transactions', tot.txns.toLocaleString())}
            ${statBox('Gross Sales', fmtBDTShort(tot.gross))}
            ${statBox('Gateway Fees', fmtBDTShort(tot.fees))}
            ${statBox('Refunds & Chargebacks', fmtBDTShort(tot.refunds))}
            ${statBox('Net Settled', fmtBDTShort(tot.net), 'text-emerald-600')}
          </div>
          <div>
            <p class="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Monthly gross sales</p>
            <div class="flex items-end gap-2 h-28 px-1">
              ${monthLabels.map((label, i) => {
                const m = tot.months[i];
                const h = m ? Math.max(2, m.gross / max * 100) : 0;
                return `<div class="flex-1 flex flex-col items-center justify-end h-full gap-1" title="${label}: ${m ? fmtBDT0(m.gross) : 'not started'}">
                  <div class="w-full rounded-t ${m ? 'bg-primary-600' : 'bg-slate-100 border border-dashed border-slate-300'}" style="height:${m ? h : 100}%"></div>
                  <span class="text-[10px] text-slate-500">${label}</span>
                </div>`;
              }).join('')}
            </div>
          </div>
          <div class="rounded-lg border border-slate-200 overflow-hidden bg-white">
            <table class="w-full text-sm text-left">
              <thead><tr class="text-[11px] uppercase tracking-wider text-slate-500 font-medium border-b border-slate-200 bg-slate-50">
                <th class="px-3 sm:px-5 py-3">Store</th><th class="hidden sm:table-cell px-5 py-3">Status</th><th class="hidden sm:table-cell px-5 py-3 text-center">Details</th><th class="px-3 sm:px-5 py-3 text-right">Download</th>
              </tr></thead>
              <tbody class="divide-y divide-slate-100">
                ${row('all', 'All stores (consolidated)', `${stores.length} stores`, allStatus)}
                ${stores.map(st => row(st.id, esc(st.name), st.id, fyStatus(y, st.id))).join('')}
              </tbody>
            </table>
          </div>
        </div>` : ''}
    </div>`;
}

function renderFinancialYear() {
  const lifetime = FY_YEARS.reduce((s, y) => s + fyTotals(y).net, 0);
  return `
    <div class="space-y-6" data-print-root>
      <div class="flex items-start justify-between gap-4 flex-wrap">
        <div class="flex-1 min-w-0 basis-60">${reportTitle('Financial Year Report', 'Year-wise statement of your sales, fees and settlements for the Bangladesh financial year (1 July – 30 June).')}</div>
        <button data-action="fy-request" data-tour="create" class="${BTN_PRIMARY} shrink-0">${ic('circle-plus', 'w-4 h-4')}Request Financial Report</button>
      </div>

      <div class="rounded-xl border border-indigo-100 bg-indigo-50/60 p-5 flex items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <div class="p-2 bg-indigo-100 rounded-lg">${ic('file-text', 'w-5 h-5 text-indigo-600')}</div>
          <div>
            <h3 class="text-sm font-semibold text-indigo-800 uppercase tracking-wider">Consolidated Summary</h3>
            <p class="text-xs text-indigo-600 font-medium">Financial year reports over ${FY_YEARS.length} years · ${STORES.length} stores</p>
          </div>
        </div>
        <div class="text-right">
          <div class="text-xs text-indigo-500 mb-0.5">Lifetime Net Settled</div>
          <div class="text-2xl font-bold text-indigo-800 tabular-nums">${fmtBDTShort(lifetime)}</div>
        </div>
      </div>

      <div class="space-y-4">${[...FY_YEARS, ...fyRequested].sort((a, b) => b - a).map(y => fyRequested.has(y) ? fyRequestedCard(y) : fyCard(y)).join('')}</div>

      <p class="flex items-start gap-1.5 text-[11px] text-slate-500">${ic('info', 'w-3.5 h-3.5 mt-px shrink-0')}Statements are generated after the financial year closes on 30 June and can be used for VAT / income tax filing with NBR. The current year's statement is provisional. To get a year that is not listed, use Request Financial Report.</p>
    </div>`;
}

// ----- Financial report certificate ------------------------------------------------------------
// The report is a "To Whom it May Concern" letter from Software Shop Limited with the year's
// statement. The same figures are shown in the details panel and written to the PDF.
// Opening balance is the previous year's closing balance; closing balance is what was still waiting
// for settlement on the last day (about three days of sales); Paid Amount is what was paid out.
const FY_COMPANY = {
  name: 'Software Shop Limited',
  lines: [
    'Head Office: 93 B, New Eskaton Road, Dhaka-1000, Bangladesh.',
    'Branch Office: Standard Center, Level 4, 5 & 9, 27/1, New Eskaton Road, Dhaka - 1000',
    'Chattogram Office: 318 B.M Height, Level 2, Sheikh Mujib Road, Agrabad, Badamtoli, Chattogram',
    'Tel: +880 961 222 1000, +880 2 4831 6009, +880 2 4831 5056',
    'Email: info@sslwireless.com | Website: www.sslwireless.com',
  ],
  signatory: { name: 'Mohammad Omar Faruque', title: 'Manager, Finance & Accounts' },
};
const FY_LONG_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const fyLongDate = (d) => `${pad(d.getDate())} ${FY_LONG_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
const fyAmt = (n) => (n < 0 ? '-' : '') + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const r2 = (n) => Math.round(n * 100) / 100;

function fyClosing(y, storeId) {
  const months = fyTotals(y, storeId).months;
  return months.length ? r2(months[months.length - 1].net * 3 / 30) : 0;
}

function fyStatement(y, storeId) {
  const tot = fyTotals(y, storeId);
  const store = storeId === 'all' ? null : ACCOUNT_STORES.find(s => s.id === storeId);
  const opening = fyClosing(y - 1, storeId);
  const txns = r2(tot.gross), tdr = r2(tot.fees), refunds = r2(tot.refunds);
  const payable = r2(txns - tdr), netPayable = r2(payable - refunds);
  const closing = fyClosing(y, storeId);
  const paid = r2(opening + netPayable - closing);
  const to = y === CURRENT_FY ? NOW : new Date(y + 1, 5, 30);
  return {
    y, storeId, provisional: y === CURRENT_FY,
    merchantId: store ? store.id : MERCHANT_ID,
    merchantName: store ? store.name : MERCHANT_NAME,
    holder: store ? `${MERCHANT_NAME} (${store.name})` : MERCHANT_NAME,
    address: store ? store.address : MERCHANT_ADDRESS,
    period: `${fyLongDate(new Date(y, 6, 1))} to ${fyLongDate(to)}`,
    rows: [
      ['Opening Balance', opening], ['Transactions', txns], ['Less: TDR', tdr], ['Payable Amount', payable],
      ['Less: Refund and Chargeback', refunds], ['Net Payable', netPayable], ['Paid Amount', -paid], ['Closing Balance', closing],
    ],
  };
}

function fyCertificate(st) {
  const cellL = 'border border-slate-800 px-3 py-2.5 font-semibold text-slate-800';
  const cellR = 'border border-slate-800 px-3 py-2.5 text-slate-700';
  return `
    <article class="fy-cert text-slate-800 text-[13px] leading-relaxed">
      <header class="flex items-start justify-between gap-6">
        <div class="min-w-0">
          <h3 class="text-2xl font-bold text-[#0d1f5c]">${FY_COMPANY.name}</h3>
          <div class="mt-1.5 space-y-0.5 text-[11px] font-medium text-slate-700">${FY_COMPANY.lines.map(l => `<p>${esc(l)}</p>`).join('')}</div>
        </div>
        <p class="shrink-0 text-lg font-extrabold tracking-wide text-[#0d1f5c]">SSL WIRELESS</p>
      </header>
      <p class="mt-6">${fyLongDate(NOW)}</p>
      <p class="mt-5 text-center"><span class="font-semibold underline underline-offset-4">To Whom it May Concern</span></p>
      <p class="mt-4 text-justify">This is to inform that, <span class="font-semibold">${esc(st.holder)}</span>, Address: ${esc(st.address)} has been maintaining an online merchant account with us.<br>
        The Transactions Summary Report for the period ${st.period} is shown below.</p>
      ${st.provisional ? `<p class="mt-2 text-xs font-medium text-amber-700">Provisional: the financial year is still running. Figures will change until 30 June ${st.y + 1}.</p>` : ''}
      <table class="mt-5 w-full max-w-xl border-collapse text-[13px]">
        <tbody>
          <tr><td colspan="2" class="border border-slate-800 bg-slate-100 px-3 py-2.5 text-center font-semibold">Period: ${st.period}</td></tr>
          <tr><td class="${cellL}">Merchant Id</td><td class="${cellR}">${esc(st.merchantId)}</td></tr>
          <tr><td class="${cellL}">Merchant Name</td><td class="${cellR}">${esc(st.merchantName)}</td></tr>
          <tr class="bg-[#0d1f5c] text-white"><th class="border border-slate-800 px-3 py-2.5 text-left font-semibold">Particulars</th><th class="border border-slate-800 px-3 py-2.5 text-center font-semibold">Amount</th></tr>
          ${st.rows.map(([k, v]) => `<tr><td class="${cellL}">${k}</td><td class="${cellR} text-right tabular-nums">${fyAmt(v)}</td></tr>`).join('')}
        </tbody>
      </table>
      <p class="mt-5 text-justify">This certificate is produced upon the request of the merchant, and the liability of this certificate is limited to the information mentioned above.</p>
      <div class="mt-8">
        <p class="text-base">Authorized Signatory</p>
        <p class="text-lg font-semibold">${FY_COMPANY.signatory.name}</p>
        <p class="text-slate-600">${FY_COMPANY.signatory.title}</p>
      </div>
      <p class="mt-10 text-center text-xs text-slate-500">System generated document. No signature required.</p>
    </article>`;
}

// PDF button used in the year table and in the details panel; the file is built in the browser.
const fyPdfButton = (y, storeId, status, cls, inner) => {
  const what = `${status === 'In Progress' ? 'Provisional PDF' : 'PDF'} financial report for ${storeId === 'all' ? 'all stores' : storeId}, FY ${fyLabel(y)}`;
  return `<button type="button" data-action="fy-pdf" data-year="${y}" data-store="${storeId}" title="Download ${what}" aria-label="Download ${what}" class="${cls}">${inner}</button>`;
};

function fyDrawer({ y, storeId }) {
  const name = storeId === 'all' ? 'All stores (consolidated)' : STORES.find(s => s.id === storeId).name;
  const status = storeId === 'all' ? fyAllStatus(y) : fyStatus(y, storeId);
  return drawerShell({
    wide: 'xl',
    title: 'Financial Report',
    sub: `<span>FY ${fyLabel(y)} · ${esc(name)}</span>${fyBadge(status)}`,
    body: status === 'Processing'
      ? `<div class="rounded-lg border border-amber-200 bg-amber-50 p-4 flex items-start gap-3 text-sm text-amber-800">${ic('loader', 'w-4 h-4 mt-0.5 shrink-0')}${fyProcessingText}</div>`
      : fyCertificate(fyStatement(y, storeId)),
    footer: status === 'Processing'
      ? `<button data-action="close-drawer" class="${BTN_SECONDARY}">Close</button>`
      : fyPdfButton(y, storeId, status, BTN_PRIMARY, `${ic('file-down', 'w-4 h-4')}Download ${status === 'In Progress' ? 'Provisional ' : ''}PDF`),
  });
}

// A4 PDF of the certificate, drawn with jsPDF so the text stays sharp and selectable.
function downloadFyPdf(y, storeId) {
  if (!window.jspdf) { toast('The PDF tool could not load. Check your connection and try again.', 'error'); return; }
  const st = fyStatement(y, storeId);
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210, M = 18, navy = [13, 31, 92], ink = [30, 41, 59];
  let yy = 24;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.setTextColor(...navy);
  doc.text(FY_COMPANY.name, M, yy);
  doc.setFontSize(13); doc.text('SSL WIRELESS', W - M, yy - 2, { align: 'right' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...ink);
  FY_COMPANY.lines.forEach((l, i) => doc.text(l, M, yy + 6 + i * 4.2));
  yy += 6 + FY_COMPANY.lines.length * 4.2 + 8;
  doc.setFontSize(11); doc.text(fyLongDate(NOW), M, yy);
  yy += 11;
  doc.setFont('helvetica', 'bold');
  const head = 'To Whom it May Concern', hw = doc.getTextWidth(head);
  doc.text(head, W / 2, yy, { align: 'center' }); doc.setLineWidth(0.4); doc.line(W / 2 - hw / 2, yy + 1.2, W / 2 + hw / 2, yy + 1.2);
  yy += 9;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5);
  const para = doc.splitTextToSize(`This is to inform that, ${st.holder}, Address: ${st.address} has been maintaining an online merchant account with us.`, W - 2 * M);
  doc.text(para, M, yy); yy += para.length * 5;
  const para2 = doc.splitTextToSize(`The Transactions Summary Report for the period ${st.period} is shown below.`, W - 2 * M);
  doc.text(para2, M, yy); yy += para2.length * 5;
  if (st.provisional) { doc.setFontSize(9); doc.setTextColor(180, 83, 9); doc.text(`Provisional: the financial year is still running. Figures will change until 30 June ${y + 1}.`, M, yy); doc.setTextColor(...ink); doc.setFontSize(10.5); yy += 5; }
  yy += 4;
  // Table
  const tw = 136, c1 = 82, rh = 9.5;
  // Long text wraps; pass the row height h when a row has to grow.
  const cell = (x, w, top, text, { bold = false, align = 'left', fill = null, color = ink, h = rh } = {}) => {
    if (fill) { doc.setFillColor(...fill); doc.rect(x, top, w, h, 'F'); }
    doc.setDrawColor(30, 41, 59); doc.setLineWidth(0.3); doc.rect(x, top, w, h);
    doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setTextColor(...color);
    const lines = doc.splitTextToSize(String(text), w - 7);
    const tx = align === 'right' ? x + w - 4 : align === 'center' ? x + w / 2 : x + 3;
    doc.text(lines, tx, top + h / 2 + 1.4 - (lines.length - 1) * 2.25, { align });
  };
  const rowH = (text, w) => { doc.setFontSize(10.5); return Math.max(rh, doc.splitTextToSize(String(text), w - 7).length * 4.5 + 5); };
  cell(M, tw, yy, `Period: ${st.period}`, { bold: true, align: 'center', fill: [241, 245, 249] }); yy += rh;
  cell(M, c1, yy, 'Merchant Id', { bold: true }); cell(M + c1, tw - c1, yy, st.merchantId); yy += rh;
  const nh = rowH(st.merchantName, tw - c1);
  cell(M, c1, yy, 'Merchant Name', { bold: true, h: nh }); cell(M + c1, tw - c1, yy, st.merchantName, { h: nh }); yy += nh;
  cell(M, c1, yy, 'Particulars', { bold: true, fill: navy, color: [255, 255, 255] }); cell(M + c1, tw - c1, yy, 'Amount', { bold: true, align: 'center', fill: navy, color: [255, 255, 255] }); yy += rh;
  st.rows.forEach(([k, v]) => { cell(M, c1, yy, k, { bold: true }); cell(M + c1, tw - c1, yy, fyAmt(v), { align: 'right' }); yy += rh; });
  yy += 9;
  doc.setFont('helvetica', 'normal'); doc.setTextColor(...ink); doc.setFontSize(10.5);
  const note = doc.splitTextToSize('This certificate is produced upon the request of the merchant, and the liability of this certificate is limited to the information mentioned above.', W - 2 * M);
  doc.text(note, M, yy); yy += note.length * 5 + 12;
  doc.setFontSize(12); doc.text('Authorized Signatory', M, yy);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text(FY_COMPANY.signatory.name, M, yy + 7);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.text(FY_COMPANY.signatory.title, M, yy + 13);
  doc.setFontSize(9); doc.setTextColor(100, 116, 139); doc.text('System generated document. No signature required.', W / 2, 282, { align: 'center' });
  doc.save(`financial-report-FY${y}-${y + 1}-${storeId === 'all' ? 'all-stores' : storeId}${st.provisional ? '-provisional' : ''}.pdf`);
  toast('PDF downloaded', 'success');
}
