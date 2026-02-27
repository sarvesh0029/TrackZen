// app.js

// --- Globals & Initial State ---
const DEFAULT_CATEGORIES = {
    expense: ['Food & Dining', 'Transportation', 'Shopping', 'Bills & Utilities', 'Entertainment', 'Health & Fitness'],
    income: ['Salary', 'Freelance', 'Investments', 'Gifts', 'Other']
};

let appData = {
    transactions: [],
    goals: [],
    categories: JSON.parse(JSON.stringify(DEFAULT_CATEGORIES)),
    currency: '₹',
    budgetLimit: 0,
    theme: 'dark',
    appLockEnabled: false,
    appPassword: ''
};

// Charts instances
let charts = {
    pie: null,
    bar: null,
    line: null
};

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    loadData();
    applyTheme();
    handleAppLock();
    // Rest of initialization runs after lock check
});

function initApp() {
    setupEventListeners();
    populateCategorySelectors();
    updateUI();
    initCharts();
}

// --- Data Management (LocalStorage) ---
function loadData() {
    const savedData = localStorage.getItem('trackZenData');
    if (savedData) {
        // Merge with defaults to ensure missing keys exist if app updates
        appData = { ...appData, ...JSON.parse(savedData) };
    }
}

function saveData() {
    localStorage.setItem('trackZenData', JSON.stringify(appData));
    updateUI();
}

// --- App Lock ---
function handleAppLock() {
    const lockScreen = document.getElementById('password-screen');
    const authBtn = document.getElementById('auth-btn');
    const pwdInput = document.getElementById('auth-password');
    const errText = document.getElementById('auth-error');

    if (appData.appLockEnabled && appData.appPassword) {
        lockScreen.classList.remove('hidden');

        const unlock = () => {
            if (pwdInput.value === appData.appPassword) {
                lockScreen.classList.add('hidden');
                initApp();
            } else {
                errText.classList.remove('hidden');
                setTimeout(() => errText.classList.add('hidden'), 3000);
            }
        };

        authBtn.addEventListener('click', unlock);
        pwdInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') unlock();
        });
    } else {
        initApp();
    }
}

// --- Event Listeners Setup ---
function setupEventListeners() {
    // Navigation
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            // Remove active from all
            document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
            document.querySelectorAll('.view-section').forEach(view => view.classList.remove('active', 'hidden'));

            // Add active to clicked
            item.classList.add('active');

            // Show target view
            const targetId = item.getAttribute('data-target');
            document.querySelectorAll('.view-section').forEach(view => {
                if (view.id === targetId) {
                    view.classList.add('active');
                } else {
                    view.classList.add('hidden');
                }
            });

            // Re-render charts if dashboard is shown
            if (targetId === 'view-dashboard') {
                updateCharts();
            }
        });
    });

    // Theme Toggle
    document.getElementById('theme-toggle').addEventListener('click', () => {
        appData.theme = appData.theme === 'dark' ? 'light' : 'dark';
        applyTheme();
        saveData();
    });

    // FAB / Add Transaction Modal
    document.getElementById('fab-add').addEventListener('click', openTransactionModal);
    document.querySelectorAll('.close-modal').forEach(btn => {
        btn.addEventListener('click', function () {
            this.closest('.modal-overlay').classList.add('hidden');
        });
    });

    // Transaction Type Toggle (updates categories)
    const typeRadios = document.querySelectorAll('input[name="tx-type"]');
    typeRadios.forEach(radio => {
        radio.addEventListener('change', populateCategorySelectors);
    });

    // Save Transaction
    document.getElementById('save-tx-btn').addEventListener('click', saveTransaction);

    // Filters
    document.getElementById('filter-month').addEventListener('change', renderTransactions);
    document.getElementById('filter-category').addEventListener('change', renderTransactions);

    // Budget
    document.getElementById('budget-input').value = appData.budgetLimit || '';
    document.getElementById('save-budget-btn').addEventListener('click', () => {
        const val = parseFloat(document.getElementById('budget-input').value);
        if (!isNaN(val) && val >= 0) {
            appData.budgetLimit = val;
            saveData();
            alert('Budget saved successfully!');
        }
    });

    // Goals
    document.getElementById('add-goal-btn').addEventListener('click', () => {
        document.getElementById('modal-goal').classList.remove('hidden');
    });
    document.getElementById('save-goal-btn').addEventListener('click', saveGoal);

    // EMI Calculator
    document.getElementById('calc-emi-btn').addEventListener('click', calculateEMI);

    // Settings
    const currSelect = document.getElementById('currency-select');
    currSelect.value = appData.currency;
    currSelect.addEventListener('change', (e) => {
        appData.currency = e.target.value;
        document.querySelectorAll('.currency-symbol').forEach(el => el.textContent = appData.currency);
        saveData();
    });

    // Modals
    document.getElementById('manage-cat-btn').addEventListener('click', openCategoryModal);

    // Category Management Tabs
    document.querySelectorAll('#modal-categories .tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('#modal-categories .tab-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            renderCategoryManager();
        });
    });

    document.getElementById('add-cat-btn').addEventListener('click', addCategory);

    // App Lock Toggle
    const lockToggle = document.getElementById('app-lock-toggle');
    const pwdSetup = document.getElementById('password-setup-container');

    lockToggle.checked = appData.appLockEnabled;
    if (appData.appLockEnabled) pwdSetup.classList.remove('hidden');

    lockToggle.addEventListener('change', (e) => {
        appData.appLockEnabled = e.target.checked;
        if (appData.appLockEnabled) {
            pwdSetup.classList.remove('hidden');
        } else {
            pwdSetup.classList.add('hidden');
            appData.appPassword = '';
            saveData();
        }
    });

    document.getElementById('save-password-btn').addEventListener('click', () => {
        const pwd = document.getElementById('new-password-input').value;
        if (pwd.length >= 4) {
            appData.appPassword = pwd;
            saveData();
            alert('Password set successfully!');
            document.getElementById('new-password-input').value = '';
        } else {
            alert('Password must be at least 4 characters');
        }
    });

    // Reset Data
    document.getElementById('reset-data-btn').addEventListener('click', () => {
        if (confirm('Are you sure you want to delete ALL data? This cannot be undone.')) {
            localStorage.removeItem('trackZenData');
            location.reload();
        }
    });

    // Exports
    document.getElementById('export-csv-btn').addEventListener('click', exportCSV);
    document.getElementById('export-pdf-btn').addEventListener('click', exportPDF);

    // Initialize date filter to current month
    const now = new Date();
    document.getElementById('filter-month').value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

// --- Core Logic & UI Updates ---

function formatMoney(amount) {
    return `${appData.currency}${parseFloat(amount).toFixed(2)}`;
}

// Number Counter Animation
function animateValue(obj, start, end, duration) {
    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        const currentVal = progress * (end - start) + start;
        obj.textContent = formatMoney(currentVal);
        if (progress < 1) {
            window.requestAnimationFrame(step);
        } else {
            obj.textContent = formatMoney(end);
        }
    };
    window.requestAnimationFrame(step);
}

function applyTheme() {
    const icon = document.querySelector('#theme-toggle i');
    if (appData.theme === 'light') {
        document.body.classList.add('light-theme');
        document.body.classList.remove('dark-theme');
        icon.classList.replace('fa-sun', 'fa-moon');
    } else {
        document.body.classList.add('dark-theme');
        document.body.classList.remove('light-theme');
        icon.classList.replace('fa-moon', 'fa-sun');
    }

    // Update chart colors if they exist
    if (charts.pie) {
        initCharts(); // Recreate charts with new theme colors
    }
}

function updateUI() {
    calculateSummary();
    renderTransactions();
    updateBudgetProgress();
    renderGoals();
    updateCharts();
    animateDashboardCards();
}

function animateDashboardCards() {
    const cards = document.querySelectorAll('#view-dashboard .glass-card:not(.alert-box)');

    // Clear old classes to force reflow setup
    cards.forEach(card => {
        card.classList.remove('animate-slide-up');
        card.style.opacity = '0'; // hide them initially before the anim starts
    });

    // small delay allows browser to register removal before we add it back
    requestAnimationFrame(() => {
        cards.forEach((card, index) => {
            // trigger reflow
            void card.offsetWidth;
            card.style.animationDelay = `${index * 100}ms`;
            card.classList.add('animate-slide-up');
        });
    });
}

function calculateSummary() {
    let income = 0;
    let expense = 0;

    appData.transactions.forEach(tx => {
        if (tx.type === 'income') income += parseFloat(tx.amount);
        else expense += parseFloat(tx.amount);
    });

    const balance = income - expense;

    animateValue(document.getElementById('total-balance'), 0, balance, 800);
    animateValue(document.getElementById('total-income'), 0, income, 800);
    animateValue(document.getElementById('total-expense'), 0, expense, 800);
    animateValue(document.getElementById('total-savings'), 0, balance > 0 ? balance : 0, 800);
}

// --- Transactions ---

let editingTxId = null;

window.openTransactionModal = function (editId = null) {
    const modal = document.getElementById('modal-transaction');
    const title = document.getElementById('modal-tx-title');

    if (typeof editId === 'string') {
        // Edit mode
        editingTxId = editId;
        title.textContent = 'Edit Transaction';
        const tx = appData.transactions.find(t => t.id === editId);

        document.getElementById(`type-${tx.type}`).checked = true;
        populateCategorySelectors();

        document.getElementById('tx-amount').value = tx.amount;
        document.getElementById('tx-category').value = tx.category;
        document.getElementById('tx-date').value = tx.date;
        document.getElementById('tx-method').value = tx.method;
        document.getElementById('tx-notes').value = tx.notes || '';
        document.getElementById('tx-recurring').checked = tx.recurring || false;
    } else {
        // Add mode
        editingTxId = null;
        title.textContent = 'Add Transaction';
        document.getElementById('type-expense').checked = true;
        populateCategorySelectors();

        document.getElementById('tx-amount').value = '';
        document.getElementById('tx-date').value = new Date().toISOString().split('T')[0];
        document.getElementById('tx-notes').value = '';
        document.getElementById('tx-recurring').checked = false;
    }

    modal.classList.remove('hidden');
}

function saveTransaction() {
    const type = document.querySelector('input[name="tx-type"]:checked').value;
    const amount = document.getElementById('tx-amount').value;
    const category = document.getElementById('tx-category').value;
    const date = document.getElementById('tx-date').value;
    const method = document.getElementById('tx-method').value;
    const notes = document.getElementById('tx-notes').value;
    const recurring = document.getElementById('tx-recurring').checked;

    if (!amount || !category || !date) {
        alert("Please fill in required fields (Amount, Category, Date)");
        return;
    }

    const txData = {
        id: editingTxId || Date.now().toString(),
        type,
        amount: parseFloat(amount),
        category,
        date,
        method,
        notes,
        recurring,
        createdAt: new Date().toISOString()
    };

    if (editingTxId) {
        const index = appData.transactions.findIndex(t => t.id === editingTxId);
        if (index !== -1) appData.transactions[index] = txData;
    } else {
        appData.transactions.push(txData);
    }

    // Sort by date descending
    appData.transactions.sort((a, b) => new Date(b.date) - new Date(a.date));

    saveData();
    document.getElementById('modal-transaction').classList.add('hidden');
}

// Global for onclick delete and edit
window.deleteTransaction = function (id) {
    if (confirm('Are you sure you want to delete this transaction?')) {
        appData.transactions = appData.transactions.filter(t => t.id !== id);
        saveData();
    }
}

function renderTransactions() {
    const list = document.getElementById('transaction-list');
    const monthFilter = document.getElementById('filter-month').value; // YYYY-MM
    const catFilter = document.getElementById('filter-category').value;

    list.innerHTML = '';

    let filtered = appData.transactions;

    if (monthFilter) {
        filtered = filtered.filter(tx => tx.date.startsWith(monthFilter));
    }

    if (catFilter !== 'all') {
        filtered = filtered.filter(tx => tx.category === catFilter);
    }

    if (filtered.length === 0) {
        list.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-receipt"></i>
                <p>No transactions found.</p>
            </div>`;
        return;
    }

    filtered.forEach(tx => {
        const el = document.createElement('div');
        el.className = 'transaction-item';

        const isIncome = tx.type === 'income';
        const sign = isIncome ? '+' : '-';
        const amountClass = isIncome ? 'income' : 'expense';
        // Pick an icon based on category (simple map, default to box)
        let iconClass = 'fa-box';
        if (tx.category.toLowerCase().includes('food')) iconClass = 'fa-utensils';
        else if (tx.category.toLowerCase().includes('transport')) iconClass = 'fa-car';
        else if (tx.category.toLowerCase().includes('shop')) iconClass = 'fa-shopping-bag';
        else if (tx.category.toLowerCase().includes('bill')) iconClass = 'fa-file-invoice-dollar';
        else if (tx.category.toLowerCase().includes('salary')) iconClass = 'fa-money-bill-wave';

        const recurringIcon = tx.recurring ? '<i class="fas fa-sync-alt" style="font-size:0.7rem; margin-left:5px; color:var(--accent-primary)"></i>' : '';

        // Format Date nicely
        const dateObj = new Date(tx.date);
        const dateStr = dateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

        el.innerHTML = `
            <div class="tx-left">
                <div class="tx-icon" style="background: ${isIncome ? 'rgba(16, 185, 129, 0.15); color: var(--color-income)' : 'rgba(239, 68, 68, 0.15); color: var(--color-expense)'}">
                    <i class="fas ${iconClass}"></i>
                </div>
                <div class="tx-info">
                    <h4>${tx.category} ${recurringIcon}</h4>
                    <p>${tx.notes || tx.method}</p>
                </div>
            </div>
            <div class="tx-right">
                <div class="tx-amount ${amountClass}">${sign}${formatMoney(tx.amount)}</div>
                <div class="tx-date">${dateStr}</div>
            </div>
            <div class="tx-actions">
                <button class="tx-action-btn btn-edit" onclick="openTransactionModal('${tx.id}')">
                    <i class="fas fa-pen"></i>
                </button>
                <button class="tx-action-btn btn-delete" onclick="deleteTransaction('${tx.id}')">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `;
        list.appendChild(el);
    });
}

// --- Categories ---

function populateCategorySelectors() {
    const type = document.querySelector('input[name="tx-type"]:checked')?.value || 'expense';
    const select = document.getElementById('tx-category');

    if (select) {
        select.innerHTML = '<option value="" disabled selected>Select Category</option>';
        appData.categories[type].forEach(cat => {
            select.innerHTML += `<option value="${cat}">${cat}</option>`;
        });
    }

    // Also populate filter
    const filterSelect = document.getElementById('filter-category');
    if (filterSelect) {
        // Remember current selection
        const currentSelection = filterSelect.value;
        filterSelect.innerHTML = '<option value="all">All Categories</option>';

        // Combine both for filter
        const allCats = [...new Set([...appData.categories.expense, ...appData.categories.income])];
        allCats.forEach(cat => {
            filterSelect.innerHTML += `<option value="${cat}">${cat}</option>`;
        });

        // Restore if possible
        if (allCats.includes(currentSelection)) {
            filterSelect.value = currentSelection;
        }
    }
}

function openCategoryModal() {
    document.getElementById('modal-categories').classList.remove('hidden');
    renderCategoryManager();
}

function renderCategoryManager() {
    const activeTab = document.querySelector('#modal-categories .tab-btn.active').getAttribute('data-cat-type');
    const container = document.getElementById('category-list-container');
    container.innerHTML = '';

    appData.categories[activeTab].forEach(cat => {
        const el = document.createElement('div');
        el.className = 'cat-item';
        el.innerHTML = `
            <span><i class="fas fa-tag"></i> ${cat}</span>
            <button class="cat-del-btn" onclick="deleteCategory('${activeTab}', '${cat}')"><i class="fas fa-times"></i></button>
        `;
        container.appendChild(el);
    });
}

function addCategory() {
    const input = document.getElementById('new-cat-name');
    const name = input.value.trim();
    if (!name) return;

    const activeTab = document.querySelector('#modal-categories .tab-btn.active').getAttribute('data-cat-type');

    if (!appData.categories[activeTab].includes(name)) {
        appData.categories[activeTab].push(name);
        input.value = '';
        saveData();
        renderCategoryManager();
        populateCategorySelectors();
    } else {
        alert("Category already exists!");
    }
}

// Global scope for onclick attribute
window.deleteCategory = function (type, name) {
    if (confirm(`Remove category "${name}"? Transactions using this category will remain.`)) {
        appData.categories[type] = appData.categories[type].filter(c => c !== name);
        saveData();
        renderCategoryManager();
        populateCategorySelectors();
    }
}

// --- Tools & Planning ---

function updateBudgetProgress() {
    const now = new Date();
    const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    let spentThisMonth = 0;
    appData.transactions.forEach(tx => {
        if (tx.type === 'expense' && tx.date.startsWith(currentMonthPrefix)) {
            spentThisMonth += parseFloat(tx.amount);
        }
    });

    const limit = appData.budgetLimit;
    document.getElementById('budget-limit-display').textContent = formatMoney(limit);
    document.getElementById('budget-spent').textContent = formatMoney(spentThisMonth);

    const percent = limit > 0 ? Math.min((spentThisMonth / limit) * 100, 100) : 0;
    const bar = document.getElementById('budget-progress');
    bar.style.width = `${percent}%`;

    const alertWrapper = document.getElementById('budget-alert-wrapper');

    // Classes for color
    bar.className = 'progress-fill';
    if (percent >= 100) {
        bar.classList.add('danger-level');
        if (limit > 0) alertWrapper.classList.remove('hidden');
    } else if (percent >= 80) {
        bar.classList.add('warning-level');
        if (limit > 0) alertWrapper.classList.remove('hidden');
    } else {
        alertWrapper.classList.add('hidden');
    }
}

function saveGoal() {
    const name = document.getElementById('goal-name').value;
    const target = parseFloat(document.getElementById('goal-target').value);
    const saved = parseFloat(document.getElementById('goal-saved').value) || 0;

    if (!name || isNaN(target) || target <= 0) {
        alert("Please enter valid goal details.");
        return;
    }

    appData.goals.push({
        id: Date.now().toString(),
        name,
        target,
        saved
    });

    document.getElementById('goal-name').value = '';
    document.getElementById('goal-target').value = '';
    document.getElementById('goal-saved').value = '';

    document.getElementById('modal-goal').classList.add('hidden');
    saveData();
}

// Global for onclick delete
window.deleteGoal = function (id) {
    if (confirm("Delete this goal?")) {
        appData.goals = appData.goals.filter(g => g.id !== id);
        saveData();
    }
}

function renderGoals() {
    const list = document.getElementById('goals-list');
    list.innerHTML = '';

    if (appData.goals.length === 0) {
        list.innerHTML = `<p style="color:var(--text-muted); text-align:center; font-size:0.9rem;">No goals added yet.</p>`;
        return;
    }

    appData.goals.forEach(g => {
        const percent = Math.min((g.saved / g.target) * 100, 100).toFixed(1);

        const el = document.createElement('div');
        el.className = 'goal-item';
        el.innerHTML = `
            <div class="goal-info">
                <span class="goal-title">${g.name} <span style="font-size:0.8rem; font-weight:normal;">(${percent}%)</span></span>
                <button onclick="deleteGoal('${g.id}')" style="background:none;border:none;color:var(--text-muted);cursor:pointer;"><i class="fas fa-trash-alt"></i></button>
            </div>
            <div class="progress-bar">
                <div class="progress-fill" style="width: ${percent}%; background:var(--color-info);"></div>
            </div>
            <div class="goal-amounts">
                <span>${formatMoney(g.saved)}</span> saved of <span>${formatMoney(g.target)}</span>
            </div>
        `;
        list.appendChild(el);
    });
}

function calculateEMI() {
    const p = parseFloat(document.getElementById('emi-principal').value);
    const r = parseFloat(document.getElementById('emi-rate').value);
    const n = parseFloat(document.getElementById('emi-tenure').value);

    if (isNaN(p) || isNaN(r) || isNaN(n) || p <= 0 || r <= 0 || n <= 0) {
        alert("Please enter valid positive numbers.");
        return;
    }

    // Formula: E = P * r * (1 + r)^n / ((1 + r)^n - 1)
    // where r = interest rate per month
    const rMonthly = r / (12 * 100);
    const emi = (p * rMonthly * Math.pow(1 + rMonthly, n)) / (Math.pow(1 + rMonthly, n) - 1);

    const resDiv = document.getElementById('emi-result');
    document.getElementById('emi-amount').textContent = formatMoney(emi);
    resDiv.classList.remove('hidden');
}

// --- Charts (Chart.js) ---

function getChartColors() {
    const isLight = document.body.classList.contains('light-theme');
    const color = getComputedStyle(document.body).getPropertyValue('--text-main').trim() || (isLight ? '#1e293b' : '#f8fafc');
    const gridColor = isLight ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)';
    return { color, gridColor };
}

function initCharts() {
    const { color, gridColor } = getChartColors();

    Chart.defaults.color = color;
    Chart.defaults.font.family = "'Outfit', sans-serif";

    // Destroy existing
    if (charts.pie) charts.pie.destroy();
    if (charts.bar) charts.bar.destroy();
    if (charts.line) charts.line.destroy();

    // Contexts
    const ctxPie = document.getElementById('pieChart').getContext('2d');
    const ctxBar = document.getElementById('barChart').getContext('2d');
    const ctxLine = document.getElementById('lineChart').getContext('2d');

    // Init empty charts
    charts.pie = new Chart(ctxPie, {
        type: 'doughnut',
        data: { labels: [], datasets: [{ data: [], backgroundColor: [], borderWidth: 0 }] },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: {
                duration: 1000,
                easing: 'easeOutQuart'
            },
            plugins: {
                legend: { position: 'right', labels: { color: color } }
            }
        }
    });

    charts.bar = new Chart(ctxBar, {
        type: 'bar',
        data: { labels: [], datasets: [] },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: {
                duration: 1100,
                easing: 'easeOutQuart'
            },
            scales: {
                y: { grid: { color: gridColor }, ticks: { color: color } },
                x: { grid: { display: false }, ticks: { color: color } }
            },
            plugins: { legend: { display: false } }
        }
    });

    charts.line = new Chart(ctxLine, {
        type: 'line',
        data: { labels: [], datasets: [] },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: {
                duration: 1200,
                easing: 'easeOutQuart'
            },
            scales: {
                y: { grid: { color: gridColor }, ticks: { color: color } },
                x: { grid: { display: false }, ticks: { color: color } }
            },
            plugins: { legend: { display: false } },
            elements: { line: { tension: 0.4 } }
        }
    });

    updateCharts();
}

function updateCharts() {
    if (!document.getElementById('view-dashboard').classList.contains('active')) return;

    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    // 1. Pie Chart: Expenses by Category for current month
    const categoryData = {};
    appData.transactions.forEach(tx => {
        if (tx.type === 'expense' && tx.date.startsWith(currentMonthStr)) {
            categoryData[tx.category] = (categoryData[tx.category] || 0) + tx.amount;
        }
    });

    const pieLabels = Object.keys(categoryData);
    const pieData = Object.values(categoryData);

    // Generate distinct colors based on length
    const bgColors = pieLabels.map((_, i) => `hsl(${(i * 360) / pieLabels.length}, 70%, 50%)`);

    charts.pie.data.labels = pieLabels;
    charts.pie.data.datasets[0].data = pieData;
    charts.pie.data.datasets[0].backgroundColor = bgColors;
    charts.pie.update();


    // 2. Bar Chart: Last 6 months Income vs Expense
    const monthsMap = {};
    for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const mKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        monthsMap[mKey] = { income: 0, expense: 0, label: d.toLocaleString('default', { month: 'short' }) };
    }

    appData.transactions.forEach(tx => {
        const monthKey = tx.date.substring(0, 7);
        if (monthsMap[monthKey]) {
            monthsMap[monthKey][tx.type] += tx.amount;
        }
    });

    charts.bar.data.labels = Object.values(monthsMap).map(m => m.label);
    charts.bar.data.datasets = [
        {
            label: 'Income',
            data: Object.values(monthsMap).map(m => m.income),
            backgroundColor: '#10b981',
            borderRadius: 4
        },
        {
            label: 'Expense',
            data: Object.values(monthsMap).map(m => m.expense),
            backgroundColor: '#ef4444',
            borderRadius: 4
        }
    ];
    charts.bar.update();


    // 3. Line Chart: Daily Spending Trend (Current Month)
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const dailyData = Array(daysInMonth).fill(0);
    const dayLabels = Array.from({ length: daysInMonth }, (_, i) => i + 1);

    appData.transactions.forEach(tx => {
        if (tx.type === 'expense' && tx.date.startsWith(currentMonthStr)) {
            const day = parseInt(tx.date.split('-')[2], 10);
            dailyData[day - 1] += tx.amount;
        }
    });

    charts.line.data.labels = dayLabels;
    charts.line.data.datasets = [{
        label: 'Daily Expense',
        data: dailyData,
        borderColor: '#8b5cf6',
        backgroundColor: 'rgba(139, 92, 246, 0.1)',
        borderWidth: 2,
        fill: true,
        pointRadius: 2
    }];
    charts.line.update();
}

// --- Exports ---

function exportCSV() {
    if (appData.transactions.length === 0) {
        alert("No data to export");
        return;
    }

    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Date,Type,Category,Amount,Payment Method,Notes\n";

    appData.transactions.forEach(tx => {
        // Handle commas in notes
        const safeNotes = tx.notes ? `"${tx.notes.replace(/"/g, '""')}"` : "";
        const row = `${tx.date},${tx.type},${tx.category},${tx.amount},${tx.method},${safeNotes}`;
        csvContent += row + "\r\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `TrackZen_Export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function exportPDF() {
    if (appData.transactions.length === 0) {
        alert("No data to export");
        return;
    }

    // Create a printable div
    const container = document.getElementById('pdf-export-container');
    container.innerHTML = '';

    // Add styling for PDF
    container.style.padding = '20px';
    container.style.color = '#000'; // Force black text
    container.style.background = '#fff';

    let html = `
        <h1 style="text-align:center; color:#8b5cf6;">TrackZen Report</h1>
        <p style="text-align:center;">Date Generated: ${new Date().toLocaleDateString()}</p>
        <hr>
        <table style="width:100%; border-collapse: collapse; margin-top:20px;">
            <tr style="background:#f1f5f9; text-align:left;">
                <th style="padding:10px; border-bottom:2px solid #ddd;">Date</th>
                <th style="padding:10px; border-bottom:2px solid #ddd;">Type</th>
                <th style="padding:10px; border-bottom:2px solid #ddd;">Category</th>
                <th style="padding:10px; border-bottom:2px solid #ddd;">Amount</th>
            </tr>
    `;

    // Only export current month to avoid huge PDFs, or ask user (keeping it simple here)
    const now = new Date();
    const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const thisMonthTxs = appData.transactions.filter(t => t.date.startsWith(currentMonthPrefix));

    thisMonthTxs.forEach(tx => {
        const color = tx.type === 'income' ? 'green' : 'red';
        html += `
            <tr>
                <td style="padding:8px; border-bottom:1px solid #eee;">${tx.date}</td>
                <td style="padding:8px; border-bottom:1px solid #eee; text-transform:capitalize;">${tx.type}</td>
                <td style="padding:8px; border-bottom:1px solid #eee;">${tx.category}</td>
                <td style="padding:8px; border-bottom:1px solid #eee; color:${color}; font-weight:bold;">${appData.currency}${tx.amount}</td>
            </tr>
        `;
    });

    html += `</table>`;

    // Add summary
    let inTotal = 0, exTotal = 0;
    thisMonthTxs.forEach(t => t.type === 'income' ? inTotal += t.amount : exTotal += t.amount);

    html += `
        <div style="margin-top:30px; display:flex; justify-content:space-around; background:#f8fafc; padding:20px; border-radius:10px;">
            <div><h3>Total Income</h3><p style="color:green; font-size:1.5rem;">${appData.currency}${inTotal}</p></div>
            <div><h3>Total Expense</h3><p style="color:red; font-size:1.5rem;">${appData.currency}${exTotal}</p></div>
            <div><h3>Net Balance</h3><p style="font-size:1.5rem; font-weight:bold;">${appData.currency}${inTotal - exTotal}</p></div>
        </div>
    `;

    container.innerHTML = html;
    container.classList.remove('hidden');

    // Generate PDF
    const opt = {
        margin: 1,
        filename: `Monthly_Report_${currentMonthPrefix}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2 },
        jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' }
    };

    html2pdf().set(opt).from(container).save().then(() => {
        container.classList.add('hidden');
        container.innerHTML = '';
    });
}
