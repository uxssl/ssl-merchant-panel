// =====================================================================
// Analytics & Reports — Store Comparison Report
// =====================================================================
// Layout follows the KAM panel's Merchant Comparison report (compare list with chips, overview
// leaders, 2×2 charts, metric-by-store table); content comes from the Store Comparison prototype.
AN.compare = '/analytics/store-comparison';
const CMP_MAX = 5;
const CMP_DEFAULT = ['abc_dhanmondi', 'abc_gulshan', 'abc_online'];
// Store figures for the selected period.
const CMP_STORES = [
  { id: 'abc_dhanmondi', name: 'Dhanmondi Store', short: 'Dhanmondi', color: '#285cb0', sales: 1209000, success: 79.7, transactions: 400, fee: 20553, refund: 15200, channels: { Card: 43, 'Mobile Banking': 34, QR: 13, Wallet: 7, 'Internet Banking': 3 } },
  { id: 'abc_gulshan', name: 'Gulshan Store', short: 'Gulshan', color: '#e36d42', sales: 653000, success: 78.5, transactions: 220, fee: 11101, refund: 8600, channels: { Card: 32, 'Mobile Banking': 44, QR: 15, Wallet: 6, 'Internet Banking': 3 } },
  { id: 'abc_online', name: 'ABC Online Shop', short: 'Online Shop', color: '#19a87d', sales: 1185000, success: 83.0, transactions: 383, fee: 20145, refund: 12000, channels: { Card: 45, 'Mobile Banking': 31, QR: 12, Wallet: 8, 'Internet Banking': 4 } },
  { id: 'abc_uttara', name: 'Uttara Store', short: 'Uttara', color: '#b87dce', sales: 745000, success: 81.2, transactions: 255, fee: 12665, refund: 4500, channels: { Card: 35, 'Mobile Banking': 39, QR: 15, Wallet: 8, 'Internet Banking': 3 } },
  { id: 'abc_mirpur', name: 'Mirpur Store', short: 'Mirpur', color: '#e6a825', sales: 510000, success: 76.9, transactions: 190, fee: 8670, refund: 7800, channels: { Card: 27, 'Mobile Banking': 47, QR: 17, Wallet: 7, 'Internet Banking': 2 } },
];
const cmp = { selected: [...CMP_DEFAULT], metric: 'sales' };
// "Compare by": what the performance chart shows.
const CMP_METRICS = {
  sales: { label: 'Gross Sales', short: 'Sales', value: s => s.sales, fmt: v => fmtBDTShort(v), axis: v => v >= 1e5 ? `${+(v / 1e5).toFixed(1)}L` : v.toLocaleString() },
  transactions: { label: 'Transactions', short: 'Transactions', value: s => s.transactions, fmt: v => Number(v).toLocaleString(), axis: v => v.toLocaleString() },
  success: { label: 'Success Rate', short: 'Success %', value: s => s.success, fmt: v => fmtPct(v), axis: v => `${v}%`, max: 100 },
  net: { label: 'Net Settled', short: 'Net Settled', value: s => s.sales - s.fee - s.refund, fmt: v => fmtBDTShort(v), axis: v => v >= 1e5 ? `${+(v / 1e5).toFixed(1)}L` : v.toLocaleString() },
};
const CMP_CHANNEL_COLORS = { Card: '#285cb0', 'Mobile Banking': '#e36d42', QR: '#19a87d', Wallet: '#e6a825', 'Internet Banking': '#b87dce' };
const cmpStores = () => CMP_STORES.filter(s => cmp.selected.includes(s.id));
const cmpNet = (s) => s.sales - s.fee - s.refund;
const cmpOk = (s) => Math.round(s.transactions * s.success / 100);
const cmpSum = (list, fn) => list.reduce((v, s) => v + fn(s), 0);
const cmpRate = (list) => pct(cmpSum(list, cmpOk), cmpSum(list, s => s.transactions));
const cmpDot = (s) => `<span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${s.color}"></span>`;

function cmpSelector(list) {
  const available = CMP_STORES.filter(s => !cmp.selected.includes(s.id));
  const full = list.length >= CMP_MAX;
  return `
    <section data-tour="cmp-list" data-print-hide class="bg-white p-5 sm:p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 class="text-base font-bold text-slate-800">Store Compare List <span class="ml-1 align-middle px-2 py-0.5 rounded-full bg-primary-50 text-primary-600 text-[11px] font-semibold">${list.length} of ${CMP_MAX} selected</span></h2>
          <p class="text-xs text-slate-500 mt-0.5">Select 1 to ${CMP_MAX} stores to compare side by side. The report updates instantly.</p>
        </div>
        <div class="flex items-center gap-2 self-start sm:self-center">
          <button data-action="cmp-all" ${full || !available.length ? 'disabled' : ''} class="whitespace-nowrap px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-primary-600 hover:bg-slate-50 border border-slate-200 rounded-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-slate-600">Select all ${Math.min(CMP_MAX, CMP_STORES.length)}</button>
          <button data-action="cmp-reset" class="whitespace-nowrap px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-primary-600 hover:bg-slate-50 border border-slate-200 rounded-lg transition-all">Reset to Default</button>
          <div class="relative" data-dd-root>
            <button data-action="dd-toggle" data-key="cmp:add" data-tour="cmp-add" aria-expanded="${openDD === 'cmp:add'}" ${available.length && !full ? '' : 'disabled'}
              title="${full ? `You can compare up to ${CMP_MAX} stores` : available.length ? '' : 'All stores are in the list'}"
              class="whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-primary-600 hover:bg-primary-700 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed rounded-lg transition-all shadow-sm">
              ${ic('plus', 'w-3.5 h-3.5')}Add Store${ic('chevron-down', 'w-3.5 h-3.5 opacity-80')}
            </button>
            ${openDD === 'cmp:add' && available.length && !full ? `
              <div class="absolute right-0 mt-2 w-72 bg-white border border-slate-200 rounded-xl shadow-xl z-50 p-2">
                <p class="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2 py-1 border-b border-slate-100">Select store to add</p>
                <div class="max-h-60 overflow-y-auto mt-1 space-y-0.5">
                  ${available.map(s => `
                    <button data-action="cmp-add" data-value="${s.id}" class="w-full flex items-center gap-2 px-2.5 py-2 hover:bg-slate-50 rounded-lg text-xs font-medium text-slate-700 text-left transition-colors">
                      ${cmpDot(s)}<span class="truncate flex-1">${esc(s.name)}</span>
                      <span class="text-[10px] text-slate-400 font-normal shrink-0">Sales: ${fmtBDTShort(s.sales)}</span>
                    </button>`).join('')}
                </div>
              </div>` : ''}
          </div>
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-2 pt-1">
        ${list.map(s => `
          <span class="inline-flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-full text-xs font-semibold bg-primary-50 text-primary-700 border border-primary-100 shadow-sm">
            ${cmpDot(s)}<span>${esc(s.name)}</span>
            <button data-action="cmp-remove" data-value="${s.id}" ${list.length === 1 ? 'disabled title="Keep at least one store"' : `title="Remove ${esc(s.name)}"`} aria-label="Remove ${esc(s.name)}"
              class="p-0.5 rounded-full text-primary-500 hover:bg-primary-100 hover:text-primary-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">${ic('x', 'w-3 h-3')}</button>
          </span>`).join('')}
      </div>
    </section>`;
}

// KAM-style leader card: label, the leading store, its value and a short note.
const cmpLeader = (title, s, value, note, valueCls = 'text-slate-900') => `
  <div class="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
    <p class="text-xs font-semibold text-slate-500 uppercase">${title}</p>
    <p class="mt-2 flex items-center gap-2 text-sm font-semibold text-slate-800">${cmpDot(s)}<span class="truncate">${esc(s.name)}</span></p>
    <p class="text-2xl font-bold mt-1 tabular-nums ${valueCls}">${value}</p>
    <p class="text-xs text-slate-500 mt-1">${note}</p>
  </div>`;

function cmpOverview(list) {
  const total = cmpSum(list, s => s.sales), tx = cmpSum(list, s => s.transactions), ok = cmpSum(list, cmpOk);
  const by = (fn) => [...list].sort((a, b) => fn(b) - fn(a));
  const top = by(s => s.sales)[0], best = by(s => s.success)[0], low = by(s => -s.success)[0];
  return `
    <div data-tour="overview" class="flex flex-col gap-4">
      <h2 class="text-sm font-semibold text-slate-900 uppercase tracking-wider">Overview</h2>
      <div class="grid grid-cols-2 xl:grid-cols-4 gap-4">
        ${metricCard({ title: 'Gross Sales', value: fmtBDTShort(total), sub: `${list.length} selected store${list.length > 1 ? 's' : ''}` })}
        ${metricCard({ title: 'Total Transactions', value: tx.toLocaleString(), sub: `${ok.toLocaleString()} successful` })}
        ${metricCard({ title: 'Success Rate', value: fmtPct(cmpRate(list)), sub: 'Transaction-weighted' })}
        ${metricCard({ title: 'Net Settled', value: fmtBDTShort(total - cmpSum(list, s => s.fee + s.refund)), sub: 'After fees & refunds' })}
      </div>
      ${list.length > 1 ? `
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          ${cmpLeader('Top Sales Leader', top, fmtBDTShort(top.sales), `${fmtPct(top.sales / total * 100)} of selected stores' sales`)}
          ${cmpLeader('Success Rate Leader', best, fmtPct(best.success), `${cmpOk(best).toLocaleString()} of ${best.transactions.toLocaleString()} payments succeeded`, 'text-emerald-600')}
          ${cmpLeader('Needs Attention', low, fmtPct(low.success), 'Lowest success rate — review issuer declines, payment-method errors and OTP drop-offs.', 'text-amber-600')}
        </div>` : ''}
    </div>`;
}

const cmpCard = (title, body, sub = '') => `
  <section class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4 min-w-0">
    <div class="border-b border-slate-100 pb-2">
      <h3 class="text-sm font-bold text-slate-800 uppercase tracking-wider">${title}</h3>
      ${sub ? `<p class="text-xs text-slate-500 mt-0.5">${sub}</p>` : ''}
    </div>
    ${body}
  </section>`;

function cmpPerformance(list) {
  const m = CMP_METRICS[cmp.metric], values = list.map(m.value);
  queueChart('cmp-perf', {
    type: 'bar',
    data: { labels: list.map(s => s.short), datasets: [{ label: m.label, data: values, backgroundColor: list.map(s => s.color), borderRadius: 4, maxBarThickness: 64 }] },
    options: {
      maintainAspectRatio: false,
      layout: { padding: { top: 22 } },
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => `${m.label}: ${m.fmt(c.raw)}` } } },
      scales: { x: { grid: { display: false }, border: { display: false } }, y: { beginAtZero: true, max: m.max, border: { display: false }, grid: { color: '#f1f5f9' }, ticks: { callback: m.axis } } },
    },
    // The value above each bar, as in the report design.
    plugins: [{ id: 'cmpValues', afterDatasetsDraw(chart) {
      const { ctx } = chart;
      ctx.save();
      ctx.font = '600 11px Inter, sans-serif'; ctx.fillStyle = '#1e293b'; ctx.textAlign = 'center';
      chart.getDatasetMeta(0).data.forEach((bar, i) => ctx.fillText(m.fmt(values[i]), bar.x, bar.y - 7));
      ctx.restore();
    } }],
  });
  const toggle = `<div data-print-hide class="inline-flex p-1 bg-slate-100 border border-slate-200 rounded-lg gap-1" role="group" aria-label="Compare by">
    ${Object.entries(CMP_METRICS).map(([k, x]) => `<button data-action="cmp-metric" data-value="${k}" aria-pressed="${cmp.metric === k}" class="px-2.5 py-1 rounded-md text-xs whitespace-nowrap transition-colors ${cmp.metric === k ? 'bg-white text-primary-700 font-semibold shadow-sm' : 'text-slate-600 hover:text-slate-900'}">${x.short}</button>`).join('')}
  </div>`;
  return `
    <section class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4 min-w-0">
      <div class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h3 class="text-sm font-bold text-slate-800 uppercase tracking-wider">Store Performance Comparison</h3>
          <p class="text-xs text-slate-500 mt-0.5">${m.label} of the selected stores, side by side</p>
        </div>
        ${toggle}
      </div>
      <div class="h-72"><canvas id="cmp-perf" role="img" aria-label="${m.label}: ${list.map((s, i) => `${s.short} ${m.fmt(values[i])}`).join(', ')}"></canvas></div>
    </section>`;
}

// One card per payment method: how much of each store's sales it carries.
function cmpChannels(list) {
  return `
    <section class="space-y-3">
      <div>
        <h2 class="text-sm font-semibold text-slate-900 uppercase tracking-wider">Payment Method Mix</h2>
        <p class="text-xs text-slate-500 mt-0.5">Share of each store's sales by payment method</p>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        ${CHANNELS.map(ch => `
          <div class="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3 break-inside-avoid">
            <h3 class="flex items-center gap-2 text-sm font-semibold text-slate-800"><span class="w-2.5 h-2.5 rounded-sm" style="background:${CMP_CHANNEL_COLORS[ch]}"></span>${ch} share by store</h3>
            ${list.map(s => `
              <div class="space-y-1">
                <div class="flex items-center justify-between text-xs"><span class="text-slate-600">${s.short}</span><strong class="text-slate-900 tabular-nums">${s.channels[ch]}%</strong></div>
                <div class="h-1.5 bg-slate-100 rounded-full overflow-hidden"><div class="h-full rounded-full" style="width:${s.channels[ch]}%;background:${CMP_CHANNEL_COLORS[ch]}"></div></div>
              </div>`).join('')}
          </div>`).join('')}
      </div>
    </section>`;
}

function cmpContribution(list) {
  const total = cmpSum(list, s => s.sales);
  return `<div class="space-y-4 pt-1">
    ${[...list].sort((a, b) => b.sales - a.sales).map(s => {
      const share = s.sales / total * 100;
      return `<div class="space-y-1.5">
        <div class="flex items-center justify-between gap-3 text-sm"><span class="flex items-center gap-2 text-slate-700">${cmpDot(s)}${s.short}</span><strong class="text-slate-900 tabular-nums">${fmtPct(share)} · ${fmtBDTShort(s.sales)}</strong></div>
        <div class="h-2.5 bg-slate-100 rounded-full overflow-hidden"><div class="h-full rounded-full" style="width:${share}%;background:${s.color}"></div></div>
      </div>`;
    }).join('')}
  </div>`;
}

// Metric-by-store rows, shared by the table and the CSV export.
function cmpRows(list) {
  const total = cmpSum(list, s => s.sales), ok = cmpSum(list, cmpOk), fees = cmpSum(list, s => s.fee), refunds = cmpSum(list, s => s.refund);
  const rate = (n) => `<div class="flex flex-col items-center"><span class="${n >= 80 ? 'text-emerald-600' : 'text-amber-600'}">${fmtPct(n)}</span><span class="w-16 bg-slate-100 h-1.5 rounded-full overflow-hidden mt-1"><span class="block h-full ${n >= 80 ? 'bg-emerald-500' : 'bg-amber-500'}" style="width:${n}%"></span></span></div>`;
  return [
    ['Basic Information'],
    ['Store ID', s => s.id, '—', { mono: true }],
    ['Sales & Volume'],
    ['Gross Sales', s => fmtBDT0(s.sales), fmtBDT0(total), { strong: true }],
    ['Sales Share', s => fmtPct(s.sales / total * 100), '100.0%'],
    ['Total Transactions', s => s.transactions.toLocaleString(), cmpSum(list, s => s.transactions).toLocaleString(), { strong: true }],
    ['Successful', s => cmpOk(s).toLocaleString(), ok.toLocaleString()],
    ['Avg. Ticket', s => fmtBDT0(s.sales / Math.max(1, cmpOk(s))), fmtBDT0(total / Math.max(1, ok))],
    ['Performance'],
    ['Success Rate', s => fmtPct(s.success), fmtPct(cmpRate(list)), { html: s => rate(s.success), totalHtml: rate(cmpRate(list)) }],
    ['Settlement'],
    ['Gateway Fees', s => fmtBDT0(s.fee), fmtBDT0(fees)],
    ['Refunds', s => fmtBDT0(s.refund), fmtBDT0(refunds)],
    ['Net Settled', s => fmtBDT0(cmpNet(s)), fmtBDT0(total - fees - refunds), { cls: 'text-emerald-600 font-bold' }],
  ];
}

function cmpTable(list) {
  const td = 'px-4 sm:px-6 py-3 text-center border-r border-slate-100 last:border-r-0';
  return `
    <section data-tour="table" class="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      <div class="px-5 py-4 border-b border-slate-200 bg-slate-50/50 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 class="text-sm font-bold text-slate-800">Side-by-Side Store Comparison</h3>
          <p class="text-xs text-slate-500 mt-0.5">Side-by-side performance and settlement KPIs</p>
        </div>
        <span class="text-xs text-slate-500">Amounts in BDT (৳)</span>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-xs text-left border-collapse">
          <thead>
            <tr class="bg-slate-50 text-slate-500 border-b border-slate-200 text-[10px] uppercase tracking-wider">
              <th class="px-4 sm:px-6 py-4 font-bold min-w-[170px] border-r border-slate-100">Metric / Attribute</th>
              ${list.map(s => `<th class="px-4 sm:px-6 py-4 text-center border-r border-slate-100 min-w-[150px]">
                <span class="flex items-center justify-center gap-2 font-semibold text-slate-800 text-sm normal-case tracking-normal leading-tight">${cmpDot(s)}${esc(s.name)}</span>
              </th>`).join('')}
              <th class="px-4 sm:px-6 py-4 text-center min-w-[130px] bg-slate-100/70"><span class="font-semibold text-slate-800 text-sm normal-case tracking-normal">Total</span><span class="block mt-1 font-medium normal-case tracking-normal text-slate-400">${list.length} store${list.length > 1 ? 's' : ''}</span></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${cmpRows(list).map(([label, cell, total, o = {}]) => !cell
              ? `<tr class="bg-slate-100/50"><td colspan="${list.length + 2}" class="px-4 sm:px-6 py-2 font-bold text-[10px] uppercase text-slate-500 tracking-wider">${label}</td></tr>`
              : `<tr class="hover:bg-slate-50/50 transition-colors">
                  <td class="px-4 sm:px-6 py-3 font-semibold text-slate-500 border-r border-slate-100">${label}</td>
                  ${list.map(s => `<td class="${td} ${o.cls || (o.strong ? 'font-bold text-slate-900' : 'font-medium text-slate-700')} ${o.mono ? 'font-mono' : ''} tabular-nums">${o.html ? o.html(s) : esc(cell(s))}</td>`).join('')}
                  <td class="${td} bg-slate-50 font-bold text-slate-900 tabular-nums">${o.totalHtml || total}</td>
                </tr>`).join('')}
          </tbody>
        </table>
      </div>
      <p class="px-5 py-3 border-t border-slate-100 text-[11px] text-slate-500">Net settled = gross sales − gateway fees − refunds. Chargebacks, holds and settlement timing are shown in the Settlement Report.</p>
    </section>`;
}

function exportStoreComparison() {
  const list = cmpStores();
  downloadCsv('store-comparison', ['Metric', ...list.map(s => s.name), 'Total'],
    cmpRows(list).filter(r => r[1]).map(([label, cell, total]) => [label, ...list.map(cell), total]));
}

function renderStoreComparison() {
  const list = cmpStores();
  const { from, to } = anRange();
  return `
    <div class="space-y-6" data-print-root>
      <div class="flex items-start justify-between gap-4 flex-wrap">
        <div>${reportTitle('Store Comparison Report', 'Compare sales, transaction performance, payment methods and settlement across up to 5 of your stores. Pick the stores in the Store Compare List; every chart and the table update instantly.')}</div>
        <div data-print-hide class="flex items-center gap-2">
          <button data-action="cmp-print" class="${BTN_SECONDARY}">${ic('printer', 'w-4 h-4')}Print / PDF</button>
          <button data-action="cmp-export" class="${BTN_PRIMARY}">${ic('download', 'w-4 h-4')}Export CSV</button>
        </div>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-3 -mt-2">
        <div data-print-hide class="flex flex-wrap items-center gap-3">
          <div class="inline-flex p-1 bg-white border border-slate-200 rounded-full shadow-sm">
            ${AN_PRESETS.map(p => `<button data-action="an-preset" data-value="${p.value}" class="px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${an.preset === p.value ? 'bg-primary-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'}">${p.label}</button>`).join('')}
          </div>
          <label class="inline-flex items-center gap-2 text-xs text-slate-500">Compare by
            <select id="cmp-metric" class="pl-3 pr-8 py-1.5 bg-white border border-slate-200 rounded-full text-xs font-semibold text-slate-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500">
              ${Object.entries(CMP_METRICS).map(([k, x]) => `<option value="${k}" ${cmp.metric === k ? 'selected' : ''}>${x.label}</option>`).join('')}
            </select>
          </label>
        </div>
        <p class="text-xs text-slate-500">${fmtDate(from)} – ${fmtDate(to)}</p>
      </div>
      ${cmpSelector(list)}
      ${cmpOverview(list)}
      <div class="grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-6">
        ${cmpPerformance(list)}
        ${cmpCard('Sales Contribution', cmpContribution(list), 'Share of the selected stores\' gross sales')}
      </div>
      ${cmpTable(list)}
      ${cmpChannels(list)}
      ${mockNote('Success rate is weighted by each store\'s transaction count. Amounts are in BDT; foreign-currency payments are converted at the settlement-date rate.')}
    </div>`;
}
