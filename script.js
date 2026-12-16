(() => {
  'use strict';
  const STORAGE_KEY = 'spendwise_transactions_v1';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const monthPicker = $('#month-picker');
  const list = $('#transaction-list');
  const allList = $('#all-transaction-list');
  const toast = $('#toast');
  const now = new Date();
  const isoToday = dateToISO(now);
  let selectedMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  let selectedDate = isoToday;
  let filterType = 'all';
  let toastTimer;
  let transactions = loadTransactions();

  function dateToISO(date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }
  function loadTransactions() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      const legacy = saved === null ? localStorage.getItem('transactions') : null;
      const parsed = JSON.parse(saved ?? legacy ?? '[]');
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(item => item && Number.isFinite(Number(item.amount)) && Number(item.amount) !== 0).map(item => {
        const amount = Number(item.amount);
        const date = /^\d{4}-\d{2}-\d{2}$/.test(item.date || '') ? item.date : isoToday;
        const type = item.type ? item.type : (amount < 0 ? 'expense' : 'income');
        return { id: String(item.id ?? makeId()), description: String(item.description ?? item.text ?? 'Transaction'), amount: Math.abs(amount), type: type === 'income' ? 'income' : 'expense', category: String(item.category ?? 'Other'), counterparty: String(item.counterparty ?? ''), date };
      });
    } catch { return []; }
  }
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions)); return true; }
    catch { return false; }
  }
  function makeId() { return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`; }
  function formatMoney(amount) { return new Intl.NumberFormat('en-LK', { style: 'currency', currency: 'LKR', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount); }
  function monthTransactions(month = selectedMonth) { return transactions.filter(item => item.date.slice(0, 7) === month); }
  function totals(items) { return items.reduce((result, item) => { result[item.type] += item.amount; return result; }, { income: 0, expense: 0 }); }
  function escapeHTML(value) { return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])); }
  function displayDate(iso, options = { month: 'short', day: 'numeric' }) { return new Intl.DateTimeFormat('en', options).format(new Date(`${iso}T12:00:00`)); }
  function showToast(message) { toast.textContent = message; toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 2300); }

  function transactionLabel(item) { if (item.description.trim()) return item.description.trim(); if (item.category.toLowerCase() === "loan" && item.counterparty.trim()) return "Loan · " + item.counterparty.trim(); return "No description"; }
  function transactionDetails(item, withDate = true) { const parts = [item.category]; if (item.category.toLowerCase() === "loan" && item.counterparty.trim()) parts.push((item.type === "income" ? "From " : "To ") + item.counterparty.trim()); if (withDate) parts.push(displayDate(item.date)); return parts.join(" · "); }
  function render() {
    monthPicker.value = selectedMonth;
    const monthItems = monthTransactions();
    const monthTotals = totals(monthItems);
    $('#balance').textContent = formatMoney(monthTotals.income - monthTotals.expense);
    $('#income').textContent = formatMoney(monthTotals.income);
    $('#expense').textContent = formatMoney(monthTotals.expense);
    const rate = monthTotals.income ? Math.round(monthTotals.expense / monthTotals.income * 100) : 0;
    $('#spending-rate').textContent = `${rate}%`;
    $('#rate-bar').style.width = `${Math.min(rate, 100)}%`;
    $('#balance-caption').textContent = monthTotals.income - monthTotals.expense >= 0 ? 'Income minus expenses' : 'Expenses are above income';
    $('#calc-month-expenses').textContent = formatMoney(monthTotals.expense);
    $('#calc-month-income').textContent = formatMoney(monthTotals.income);
    $('#spending-summary').textContent = monthTotals.income === 0 && monthTotals.expense === 0 ? 'Add income and expenses to see your spending check.' : monthTotals.income === 0 ? 'Add income to compare your spending rate.' : monthTotals.expense <= monthTotals.income ? `You have ${formatMoney(monthTotals.income - monthTotals.expense)} left after expenses (${Math.max(0, 100 - rate)}% of income).` : `Expenses are ${formatMoney(monthTotals.expense - monthTotals.income)} above your recorded income.`;
    const monthText = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(new Date(`${selectedMonth}-01T12:00:00`));
    $('#calendar-month-label').textContent = monthText;
    $('#calendar-month-label-full').textContent = monthText;
    renderCalendar($('#calendar-grid'));
    renderCalendar($('#calendar-grid-full'), true);
    renderTransactions(list, $('#search-input').value);
    renderTransactions(allList, $('#all-search-input')?.value || '');
    renderTrend(monthItems);
    renderCategoryPie(monthItems);
    renderLoanActivity(monthItems);
    renderSelectedDate();
  }

  function renderCalendar(container, large = false) {
    const [year, month] = selectedMonth.split('-').map(Number);
    const first = new Date(year, month - 1, 1);
    const start = new Date(year, month - 1, 1 - first.getDay());
    const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    let html = weekdays.map(day => `<span class="weekday" role="columnheader">${day}</span>`).join('');
    for (let i = 0; i < 42; i++) {
      const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const iso = dateToISO(day);
      const dayItems = transactions.filter(item => item.date === iso);
      const sum = totals(dayItems);
      const classes = ['calendar-day'];
      if (day.getMonth() !== month - 1) classes.push('other-month');
      if (iso === isoToday) classes.push('today');
      if (iso === selectedDate) classes.push('selected');
      const markers = `${sum.income > 0 ? '<i class="day-marker income"></i>' : ''}${sum.expense > 0 ? '<i class="day-marker expense"></i>' : ''}`;
      html += `<button class="${classes.join(' ')}" data-date="${iso}" role="gridcell" aria-label="${displayDate(iso, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}${dayItems.length ? `, ${dayItems.length} transactions` : ''}" aria-pressed="${iso === selectedDate}"><span>${day.getDate()}</span>${large && dayItems.length ? `<span class="day-total">${formatMoney(sum.income - sum.expense)}</span>` : ''}<span class="day-markers" aria-hidden="true">${markers}</span></button>`;
    }
    container.innerHTML = html;
    container.classList.toggle('large-calendar', large);
  }

  function renderTransactions(container, query = '') {
    if (!container) return;
    const normalized = query.trim().toLowerCase();
    const filtered = monthTransactions().filter(item => (filterType === 'all' || item.type === filterType) && (!normalized || `${item.description} ${item.category} ${item.counterparty} ${item.date}`.toLowerCase().includes(normalized))).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
    if (!filtered.length) {
      const hasEntries = monthTransactions().length > 0;
      container.innerHTML = `<div class="empty-state"><strong>${normalized || filterType !== 'all' ? 'No matching transactions' : 'Nothing recorded this month yet'}</strong>${normalized || filterType !== 'all' ? 'Try another search or filter.' : 'Add your first income or expense to get started.'}</div>`;
      return;
    }
    container.innerHTML = filtered.map(item => `<article class="transaction-row"><span class="transaction-mark ${item.type}" aria-hidden="true">${item.type === 'income' ? '↑' : '↓'}</span><div class="transaction-main"><div class="transaction-name">${escapeHTML(transactionLabel(item))}</div><div class="transaction-meta">${escapeHTML(transactionDetails(item))}</div></div><div class="transaction-right"><span class="transaction-amount ${item.type}">${item.type === 'income' ? '+' : '−'}${formatMoney(item.amount)}</span><button class="delete-transaction" data-delete="${escapeHTML(item.id)}" aria-label="Delete ${escapeHTML(transactionLabel(item))}">Delete</button></div></article>`).join('');
  }

  function renderSelectedDate() {
    const dateItems = transactions.filter(item => item.date === selectedDate).sort((a, b) => a.id.localeCompare(b.id));
    const dateTotals = totals(dateItems);
    $('#selected-date-title').textContent = displayDate(selectedDate, { weekday: 'long', month: 'long', day: 'numeric' });
    $('#selected-date-summary').textContent = `${formatMoney(dateTotals.income)} income · ${formatMoney(dateTotals.expense)} expenses`;
    $('#day-transactions').innerHTML = dateItems.length ? dateItems.map(item => `<article class="transaction-row"><span class="transaction-mark ${item.type}" aria-hidden="true">${item.type === 'income' ? '↑' : '↓'}</span><div class="transaction-main"><div class="transaction-name">${escapeHTML(transactionLabel(item))}</div><div class="transaction-meta">${escapeHTML(transactionDetails(item, false))}</div></div><div class="transaction-right"><span class="transaction-amount ${item.type}">${item.type === 'income' ? '+' : '−'}${formatMoney(item.amount)}</span><button class="delete-transaction" data-delete="${escapeHTML(item.id)}" aria-label="Delete ${escapeHTML(transactionLabel(item))}">Delete</button></div></article>`).join('') : '<div class="empty-state">No transactions for this day.</div>';
  }

  function renderCategoryPie(items) {
    const groups = new Map();
    items.filter(item => item.type === "expense").forEach(item => groups.set(item.category || "Other", (groups.get(item.category || "Other") || 0) + item.amount));
    const entries = [...groups.entries()].sort((a, b) => b[1] - a[1]);
    const total = entries.reduce((sum, entry) => sum + entry[1], 0);
    const colors = ["#38c99a", "#60a5fa", "#f5b94c", "#d77caf", "#9b8af5", "#ff826e", "#a6ce63", "#41c1ce", "#e3a05b", "#aab7c4"];
    $("#pie-total").textContent = formatMoney(total);
    const stops = [];
    let cumulative = 0;
    entries.forEach((entry, index) => { const start = cumulative; cumulative += entry[1] / (total || 1) * 100; stops.push(colors[index % colors.length] + " " + start + "% " + cumulative + "%"); });
    $("#category-pie").style.background = entries.length ? "conic-gradient(" + stops.join(", ") + ")" : "conic-gradient(var(--line) 0 100%)";
    $("#category-pie").setAttribute("aria-label", entries.length ? "Expense categories. " + entries.map(entry => entry[0] + " " + formatMoney(entry[1])).join(", ") : "No expenses recorded this month");
    $("#category-legend").innerHTML = entries.length ? entries.map((entry, index) => '<div class="category-legend-item"><i style="background:' + colors[index % colors.length] + '"></i><span>' + escapeHTML(entry[0]) + '</span><strong>' + formatMoney(entry[1]) + '</strong></div>').join("") : '<div class="empty-state">Add expenses to see the category chart.</div>';
  }

  function renderLoanActivity(items) {
    const loans = items.filter(item => item.category.toLowerCase() === "loan").sort((a, b) => b.date.localeCompare(a.date));
    const sums = totals(loans);
    $("#loan-received").textContent = formatMoney(sums.income);
    $("#loan-repaid").textContent = formatMoney(sums.expense);
    $("#loan-activity").innerHTML = loans.length ? loans.slice(0, 5).map(item => {
      const person = item.counterparty.trim() || "Name not recorded";
      const relation = item.type === "income" ? "From " : "Paid to ";
      return '<article class="transaction-row"><span class="transaction-mark ' + item.type + '" aria-hidden="true">' + (item.type === "income" ? "↑" : "↓") + '</span><div class="transaction-main"><div class="transaction-name">' + escapeHTML(transactionLabel(item)) + '</div><div class="transaction-meta">' + escapeHTML(relation + person) + ' · ' + displayDate(item.date) + '</div></div><div class="transaction-right"><span class="transaction-amount ' + item.type + '">' + (item.type === "income" ? "+" : "−") + formatMoney(item.amount) + '</span></div></article>';
    }).join("") : '<div class="empty-state">No loan activity for this month.</div>';
  }

  function renderTrend(items) {
    const yearMonth = selectedMonth;
    const buckets = Array.from({ length: 7 }, (_, i) => ({ label: i === 6 ? '25–31' : `${i * 4 + 1}–${i * 4 + 4}`, income: 0, expense: 0 }));
    items.forEach(item => { const day = Number(item.date.slice(8, 10)); const index = Math.min(6, Math.floor((day - 1) / 4)); buckets[index][item.type] += item.amount; });
    const max = Math.max(1, ...buckets.flatMap(bucket => [bucket.income, bucket.expense]));
    $('#trend-chart').innerHTML = buckets.map(bucket => `<div class="trend-day"><div class="trend-bars"><span class="trend-bar income" style="height:${bucket.income ? Math.max(3, bucket.income / max * 92) : 2}%" data-value="Income ${formatMoney(bucket.income)}"></span><span class="trend-bar expense" style="height:${bucket.expense ? Math.max(3, bucket.expense / max * 92) : 2}%" data-value="Expenses ${formatMoney(bucket.expense)}"></span></div><span class="trend-label">${bucket.label}</span></div>`).join('');
    $('#trend-chart').setAttribute('aria-label', `Income and expense totals for each four-day period in ${yearMonth}`);
  }

  function setView(view) {
    const target = view === 'transactions' ? 'transactions' : view;
    $$('.view').forEach(section => section.classList.toggle('active', section.id === `${target}-view`));
    $$('.nav-link').forEach(button => { const active = button.dataset.view === target || (target === 'transactions' && button.dataset.view === 'dashboard'); button.classList.toggle('active', active); if (active) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current'); });
    $('#page-title').textContent = target === 'calendar' ? 'Calendar' : target === 'calculator' ? 'Calculator' : target === 'transactions' ? 'Transactions' : 'Overview';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function entryRowMarkup() {
    return '<div class="entry-row"><label class="entry-description-field">Description <span>Optional</span><input type="text" data-entry-description placeholder="e.g. Bus fare" maxlength="70" autocomplete="off"></label><label class="entry-amount-field">Amount <span>Rs.</span><input type="number" data-entry-amount min="0.01" step="0.01" placeholder="0.00" required></label><button class="remove-entry" type="button" data-remove-entry aria-label="Remove item" disabled>×</button></div>';
  }
  function syncEntryRows() {
    const rows = $$('.entry-row', $('#entry-list'));
    rows.forEach((row, index) => { const remove = $('[data-remove-entry]', row); remove.disabled = rows.length === 1; remove.setAttribute('aria-label', 'Remove item ' + (index + 1)); });
  }
  function addEntryRow() {
    const template = document.createElement('template');
    template.innerHTML = entryRowMarkup();
    const row = template.content.firstElementChild;
    $('#entry-list').append(row);
    syncEntryRows();
    if (window.matchMedia('(max-width: 700px)').matches) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    else $('[data-entry-description]', row).focus();
  }
  function resetEntryRows() {
    $('#entry-list').innerHTML = entryRowMarkup();
    syncEntryRows();
  }
  function syncTransactionFields() { const category = document.getElementById("transaction-category").value; const custom = document.getElementById("custom-category"); const customField = document.getElementById("custom-category-field"); const isOther = category === "Other"; customField.hidden = !isOther; custom.required = isOther; if (!isOther) custom.value = ""; const loanField = document.getElementById("loan-contact-field"); const isLoan = category === "Loan"; loanField.hidden = !isLoan; const contact = document.getElementById("loan-contact"); contact.required = isLoan; document.getElementById("loan-contact-label").textContent = document.getElementById("transaction-type").value === "income" ? "Who gave you this loan?" : "Who received this loan payment?"; }
  document.getElementById("transaction-category").addEventListener("change", syncTransactionFields);
  function openDialog(date = selectedDate) {
    $('#transaction-form').reset();
    resetEntryRows();
    $('#transaction-date').value = date;
    $('#transaction-type').value = 'expense';
    syncTransactionFields();
    $('#transaction-error').hidden = true;
    $$('.type-option').forEach(button => button.classList.toggle('selected', button.dataset.type === 'expense'));
    const dialog = $('#transaction-dialog');
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else { dialog.setAttribute('open', ''); dialog.classList.add('dialog-fallback'); }
    document.body.classList.add('dialog-open');
    if (!window.matchMedia('(max-width: 700px)').matches) setTimeout(() => $('[data-entry-description]').focus(), 0);
  }
  function closeDialog() {
    const dialog = $('#transaction-dialog');
    if (typeof dialog.close === 'function') dialog.close();
    else { dialog.removeAttribute('open'); dialog.classList.remove('dialog-fallback'); }
    document.body.classList.remove('dialog-open');
  }
  function showTransactionError(message) {
    const error = $('#transaction-error');
    error.textContent = message;
    error.hidden = false;
    error.scrollIntoView({ block: 'nearest' });
  }

  document.addEventListener('click', event => {
    const viewButton = event.target.closest('[data-view]');
    if (viewButton) setView(viewButton.dataset.view);
    const filterButton = event.target.closest('[data-filter]');
    if (filterButton) { filterType = filterButton.dataset.filter; $$('[data-filter]').forEach(button => button.classList.toggle('selected', button.dataset.filter === filterType)); render(); }
    const calendarDay = event.target.closest('.calendar-day');
    if (calendarDay) { selectedDate = calendarDay.dataset.date; const selectedMonthOfDay = selectedDate.slice(0, 7); if (selectedMonthOfDay !== selectedMonth) { selectedMonth = selectedMonthOfDay; render(); } else render(); if (calendarDay.closest('#calendar-grid-full')) $('#selected-date-title').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    const deleteButton = event.target.closest('[data-delete]');
    if (deleteButton) { const item = transactions.find(transaction => transaction.id === deleteButton.dataset.delete); if (item && window.confirm(`Delete “${item.description}”?`)) { const previous = transactions; transactions = transactions.filter(transaction => transaction.id !== item.id); if (!save()) { transactions = previous; showToast('Could not save changes to browser storage'); return; } render(); showToast('Transaction deleted'); } }
    const removeEntryButton = event.target.closest('[data-remove-entry]');
    if (removeEntryButton) { const rows = $$('.entry-row', $('#entry-list')); if (rows.length > 1) { removeEntryButton.closest('.entry-row').remove(); syncEntryRows(); } }
    const typeButton = event.target.closest('.type-option');
    if (typeButton) { $('#transaction-type').value = typeButton.dataset.type; $$('.type-option').forEach(button => button.classList.toggle('selected', button === typeButton)); syncTransactionFields(); }
    const calcButton = event.target.closest('[data-key]');
    if (calcButton) handleCalculator(calcButton.dataset.key);
  });

  monthPicker.addEventListener('change', () => { if (monthPicker.value) { selectedMonth = monthPicker.value; selectedDate = `${selectedMonth}-01`; render(); } });
  $('#prev-month').addEventListener('click', () => shiftMonth(-1));
  $('#next-month').addEventListener('click', () => shiftMonth(1));
  $('#prev-month-full').addEventListener('click', () => shiftMonth(-1));
  $('#next-month-full').addEventListener('click', () => shiftMonth(1));
  function shiftMonth(delta) { const [year, month] = selectedMonth.split('-').map(Number); const date = new Date(year, month - 1 + delta, 1); selectedMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`; selectedDate = `${selectedMonth}-01`; render(); }
  $('#search-input').addEventListener('input', render);
  $('#all-search-input').addEventListener('input', render);
  $('#top-add').addEventListener('click', () => openDialog());
  $('#all-add').addEventListener('click', () => openDialog());
  $('#add-for-day').addEventListener('click', () => openDialog(selectedDate));
  $('#close-dialog').addEventListener('click', closeDialog);
  $('#cancel-dialog').addEventListener('click', closeDialog);
  $('#transaction-dialog').addEventListener('click', event => { if (event.target === $('#transaction-dialog')) closeDialog(); });
  $('#transaction-dialog').addEventListener('close', () => document.body.classList.remove('dialog-open'));
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && $('#transaction-dialog').classList.contains('dialog-fallback') && $('#transaction-dialog').hasAttribute('open')) closeDialog(); });
  $('#add-entry').addEventListener('click', addEntryRow);
  syncEntryRows();
  $('#transaction-form').addEventListener('submit', event => {
    event.preventDefault();
    const entries = $$('.entry-row', $('#entry-list')).map(row => ({
      description: $('[data-entry-description]', row).value.trim(),
      amount: Number($('[data-entry-amount]', row).value)
    }));
    if (!entries.length || entries.some(entry => !Number.isFinite(entry.amount) || entry.amount <= 0)) { showToast('Enter an amount above zero for each item'); return; }
    const type = $('#transaction-type').value;
    const category = $('#transaction-category').value === 'Other' ? $('#custom-category').value.trim() : $('#transaction-category').value;
    const counterparty = category === 'Loan' ? $('#loan-contact').value.trim() : '';
    const date = $('#transaction-date').value;
    entries.forEach(entry => transactions.push({ id: makeId(), description: entry.description, amount: Math.round(entry.amount * 100) / 100, type, category, counterparty, date }));
    if (!save()) {
      transactions.splice(transactions.length - entries.length, entries.length);
      showTransactionError('Could not save to browser storage. Check your browser storage settings and try again.');
      return;
    }
    selectedMonth = date.slice(0, 7); selectedDate = date; render(); closeDialog(); showToast(entries.length === 1 ? (type === 'income' ? 'Income' : 'Expense') + ' saved' : entries.length + ' transactions saved');
  });
  $('#export-csv').addEventListener('click', () => {
    const items = monthTransactions().sort((a, b) => a.date.localeCompare(b.date));
    if (!items.length) { showToast('No transactions to export for this month'); return; }
    const csv = [['Date', 'Type', 'Description', 'Category', 'Person', 'Amount'], ...items.map(item => [item.date, item.type, item.description, item.category, item.counterparty, item.amount])].map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); const link = Object.assign(document.createElement('a'), { href: url, download: `spendwise-${selectedMonth}.csv` }); link.click(); URL.revokeObjectURL(url); showToast('Monthly CSV downloaded');
  });
  document.addEventListener('keydown', event => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setView('transactions'); $('#all-search-input').focus(); } });

  let calcExpression = '';
  function handleCalculator(key) {
    if (key === 'clear') { calcExpression = ''; $('#calc-expression').textContent = 'Ready'; $('#calc-result').textContent = '0'; return; }
    if (key === 'backspace') { calcExpression = calcExpression.slice(0, -1); $('#calc-expression').textContent = calcExpression || 'Ready'; $('#calc-result').textContent = calcExpression || '0'; return; }
    if (key === 'equals') {
      try { const result = calculateExpression(calcExpression); if (!Number.isFinite(result)) throw Error(); $('#calc-expression').textContent = `${calcExpression} =`; $('#calc-result').textContent = new Intl.NumberFormat('en-LK', { maximumFractionDigits: 8 }).format(result); calcExpression = String(result); }
      catch { $('#calc-expression').textContent = 'Check your calculation'; $('#calc-result').textContent = '—'; calcExpression = ''; }
      return;
    }
    if (/^[0-9.]$/.test(key)) { if (key === '.' && calcExpression.split(/[+*/-]/).at(-1).includes('.')) return; calcExpression += key; }
    else if (/^[+*/-]$/.test(key)) { if (!calcExpression && key !== '-') return; if (/[+*/-]$/.test(calcExpression)) calcExpression = calcExpression.slice(0, -1); calcExpression += key; }
    $('#calc-expression').textContent = calcExpression || 'Ready'; $('#calc-result').textContent = calcExpression || '0';
  }
  function calculateExpression(expression) {
    const tokens = expression.match(/(?:\d*\.)?\d+|[+*/-]/g);
    if (!tokens || tokens.join('') !== expression || /[+*/-]$/.test(expression)) throw Error();
    const values = []; const operators = []; let expectNumber = true;
    for (const token of tokens) {
      if (!Number.isNaN(Number(token))) { if (!expectNumber) throw Error(); values.push(Number(token)); expectNumber = false; }
      else { if (expectNumber) { if (token === '-' && operators.length === values.length) { values.push(0); operators.push('-'); continue; } throw Error(); } operators.push(token); expectNumber = true; }
    }
    if (expectNumber) throw Error();
    for (let i = 0; i < operators.length;) { if (operators[i] === '*' || operators[i] === '/') { const result = operators[i] === '*' ? values[i] * values[i + 1] : values[i] / values[i + 1]; values.splice(i, 2, result); operators.splice(i, 1); } else i++; }
    return values.slice(1).reduce((result, value, index) => operators[index] === '+' ? result + value : result - value, values[0]);
  }

  $('#today-label').textContent = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(now).toUpperCase();
  render();
})();













