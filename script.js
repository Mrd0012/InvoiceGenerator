(() => {
  'use strict';

  const STORAGE_KEY = 'invoiceforge_state_v1';

  // Supported currencies configuration
  const CURRENCIES = {
    NGN: { symbol: '₦', locale: 'en-NG' },
    USD: { symbol: '$', locale: 'en-US' }
  };

  // Default initial state
  const getDefaultState = () => {
    const today = new Date().toISOString().split('T')[0];
    return {
      currency: 'NGN',
      businessName: '',
      businessAddress: '',
      invoiceNumber: 'INV-001',
      invoiceDate: today,
      dueDate: '',
      clientName: '',
      clientAddress: '',
      notes: '',
      vatRate: 7.5,
      items: [
        { id: crypto.randomUUID(), description: '', quantity: 1, unitPrice: 0 }
      ]
    };
  };

  let state = loadState();

  // DOM Element References
  const els = {
    currencySelector: document.getElementById('currencySelector'),
    resetBtn: document.getElementById('resetBtn'),
    printBtn: document.getElementById('printBtn'),
    businessName: document.getElementById('businessName'),
    businessAddress: document.getElementById('businessAddress'),
    invoiceNumber: document.getElementById('invoiceNumber'),
    invoiceDate: document.getElementById('invoiceDate'),
    dueDate: document.getElementById('dueDate'),
    clientName: document.getElementById('clientName'),
    clientAddress: document.getElementById('clientAddress'),
    itemsBody: document.getElementById('itemsBody'),
    addRowBtn: document.getElementById('addRowBtn'),
    invoiceNotes: document.getElementById('invoiceNotes'),
    vatRate: document.getElementById('vatRate'),
    subtotalDisplay: document.getElementById('subtotalDisplay'),
    vatAmountDisplay: document.getElementById('vatAmountDisplay'),
    grandTotalDisplay: document.getElementById('grandTotalDisplay')
  };

  // Load state from localStorage with safe fallback
  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return getDefaultState();
      const parsed = JSON.parse(saved);
      return {
        ...getDefaultState(),
        ...parsed,
        items: Array.isArray(parsed.items) && parsed.items.length > 0
          ? parsed.items
          : getDefaultState().items
      };
    } catch (err) {
      console.error('Failed to parse saved invoice state:', err);
      return getDefaultState();
    }
  }

  // Persist current state to localStorage
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Failed to save invoice state:', err);
    }
  }

  // Format currency accurately with thousands separators and 2 decimals
  function formatCurrency(amount) {
    const config = CURRENCIES[state.currency] || CURRENCIES.NGN;
    const numericValue = Number.isFinite(amount) ? amount : 0;
    const formattedNumber = numericValue.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    return `${config.symbol}${formattedNumber}`;
  }

  // Populate static form fields from state
  function syncFormInputs() {
    els.currencySelector.value = state.currency;
    els.businessName.value = state.businessName;
    els.businessAddress.value = state.businessAddress;
    els.invoiceNumber.value = state.invoiceNumber;
    els.invoiceDate.value = state.invoiceDate;
    els.dueDate.value = state.dueDate;
    els.clientName.value = state.clientName;
    els.clientAddress.value = state.clientAddress;
    els.invoiceNotes.value = state.notes;
    els.vatRate.value = state.vatRate;
  }

  // Render all line items into the table body
  function renderItems() {
    els.itemsBody.innerHTML = '';

    state.items.forEach((item) => {
      const tr = document.createElement('tr');
      tr.dataset.id = item.id;

      const lineTotal = (parseFloat(item.quantity) || 0) * (parseFloat(item.unitPrice) || 0);

      tr.innerHTML = `
        <td>
          <input
            type="text"
            class="editable-input item-desc"
            placeholder="Item or service description"
            value="${escapeHTML(item.description)}"
          />
        </td>
        <td>
          <input
            type="number"
            class="editable-input item-qty"
            min="0"
            step="any"
            value="${item.quantity}"
          />
        </td>
        <td>
          <input
            type="number"
            class="editable-input item-price"
            min="0"
            step="any"
            value="${item.unitPrice}"
          />
        </td>
        <td>
          <span class="line-total">${formatCurrency(lineTotal)}</span>
        </td>
        <td class="col-action no-print">
          <button
            type="button"
            class="btn-remove"
            title="Remove item"
            aria-label="Remove item"
          >&times;</button>
        </td>
      `;

      els.itemsBody.appendChild(tr);
    });
  }

  // Recalculate subtotal, VAT, and grand total in real time
  function calculateTotals() {
    const subtotal = state.items.reduce((sum, item) => {
      const qty = parseFloat(item.quantity) || 0;
      const price = parseFloat(item.unitPrice) || 0;
      return sum + qty * price;
    }, 0);

    const vatPercent = Math.max(0, parseFloat(state.vatRate) || 0);
    const vatAmount = subtotal * (vatPercent / 100);
    const grandTotal = subtotal + vatAmount;

    els.subtotalDisplay.textContent = formatCurrency(subtotal);
    els.vatAmountDisplay.textContent = formatCurrency(vatAmount);
    els.grandTotalDisplay.textContent = formatCurrency(grandTotal);
  }

  // Prevent XSS when injecting saved text into HTML attributes
  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // Bind all event listeners
  function bindEvents() {
    // Text & Date fields mapping
    const fieldBindings = [
      ['businessName', 'businessName'],
      ['businessAddress', 'businessAddress'],
      ['invoiceNumber', 'invoiceNumber'],
      ['invoiceDate', 'invoiceDate'],
      ['dueDate', 'dueDate'],
      ['clientName', 'clientName'],
      ['clientAddress', 'clientAddress'],
      ['invoiceNotes', 'notes']
    ];

    fieldBindings.forEach(([elKey, stateKey]) => {
      els[elKey].addEventListener('input', (e) => {
        state[stateKey] = e.target.value;
        saveState();
      });
    });

    // Currency change
    els.currencySelector.addEventListener('change', (e) => {
      state.currency = e.target.value;
      saveState();
      renderItems();
      calculateTotals();
    });

    // VAT rate change
    els.vatRate.addEventListener('input', (e) => {
      state.vatRate = e.target.value;
      saveState();
      calculateTotals();
    });

    // Add new line item
    els.addRowBtn.addEventListener('click', () => {
      state.items.push({
        id: crypto.randomUUID(),
        description: '',
        quantity: 1,
        unitPrice: 0
      });
      saveState();
      renderItems();
      calculateTotals();

      // Focus the newly added description input
      const lastInput = els.itemsBody.querySelector('tr:last-child .item-desc');
      if (lastInput) lastInput.focus();
    });

    // Event delegation for dynamic table inputs
    els.itemsBody.addEventListener('input', (e) => {
      const row = e.target.closest('tr');
      if (!row) return;

      const item = state.items.find((i) => i.id === row.dataset.id);
      if (!item) return;

      if (e.target.classList.contains('item-desc')) {
        item.description = e.target.value;
      } else if (e.target.classList.contains('item-qty')) {
        item.quantity = e.target.value;
      } else if (e.target.classList.contains('item-price')) {
        item.unitPrice = e.target.value;
      }

      // Update just this row's line total without losing input focus
      const lineTotal = (parseFloat(item.quantity) || 0) * (parseFloat(item.unitPrice) || 0);
      row.querySelector('.line-total').textContent = formatCurrency(lineTotal);

      saveState();
      calculateTotals();
    });

    // Event delegation for removing rows
    els.itemsBody.addEventListener('click', (e) => {
      const removeBtn = e.target.closest('.btn-remove');
      if (!removeBtn) return;

      const row = removeBtn.closest('tr');
      if (state.items.length === 1) {
        // Clear the single remaining row instead of leaving an empty table
        state.items[0] = { id: crypto.randomUUID(), description: '', quantity: 1, unitPrice: 0 };
      } else {
        state.items = state.items.filter((i) => i.id !== row.dataset.id);
      }

      saveState();
      renderItems();
      calculateTotals();
    });

    // Print / Save as PDF
    els.printBtn.addEventListener('click', () => {
      window.print();
    });

    // Reset invoice data
    els.resetBtn.addEventListener('click', () => {
      if (!confirm('Reset all invoice fields and clear saved data?')) return;
      localStorage.removeItem(STORAGE_KEY);
      state = getDefaultState();
      syncFormInputs();
      renderItems();
      calculateTotals();
    });
  }

  // Initialize application
  function init() {
    syncFormInputs();
    renderItems();
    calculateTotals();
    bindEvents();
  }

  init();
})();
