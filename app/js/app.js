const linesBody = document.getElementById('lines-body');
const vatSummaryBody = document.getElementById('vat-summary-body');

const totalLinesEl = document.getElementById('total-lines-ht');
const taxBaseEl = document.getElementById('tax-base-total');
const taxTotalEl = document.getElementById('tax-total');
const grandTotalEl = document.getElementById('grand-total');
const duePayableEl = document.getElementById('due-payable');
const currencySelect = document.getElementById('currency');

function parseNum(value) {
  const n = parseFloat(String(value).replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

function cleanDigits(value) {
  return String(value || '').replace(/\D/g, '');
}

function normalizeCompanyName(value) {
  return String(value || '').trim().toLowerCase();
}

function sandboxEndpointFromName(name) {
  const normalized = normalizeCompanyName(name);

  if (normalized === 'burger queen') return '315143296_916';
  if (normalized === 'tricatel') return '315143296_915';

  return '';
}

function buildEndpointId(companyName, countryCode, sirenValue) {
  const sandboxEndpoint = sandboxEndpointFromName(companyName);
  if (sandboxEndpoint) {
    return sandboxEndpoint;
  }

  const country = String(countryCode || 'FR').trim().toUpperCase();
  const siren = cleanDigits(sirenValue);

  if (country === 'FR' && siren.length === 9) {
    return `0225:${siren}`;
  }

  return '';
}

function buildPartyIdentifiers(countryCode, sirenValue) {
  const country = String(countryCode || 'FR').trim().toUpperCase() || 'FR';
  const siren = cleanDigits(sirenValue);

  if (!siren) {
    return {
      siren: '',
      global_id: '',
      global_scheme: '',
      legal_id: '',
      legal_scheme: ''
    };
  }

  if (country === 'FR') {
    return {
      siren,
      global_id: siren,
      global_scheme: '0225',
      legal_id: siren,
      legal_scheme: '0002'
    };
  }

  return {
    siren,
    global_id: siren,
    global_scheme: '',
    legal_id: siren,
    legal_scheme: ''
  };
}

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function formatMoney(n) {
  return round2(n).toFixed(2) + ' ' + currencySelect.value;
}

function recalc() {
  const rows = [...linesBody.querySelectorAll('tr')];
  const vatMap = new Map();
  let totalHT = 0;

  rows.forEach((row) => {
    const qty = parseNum(row.querySelector('.qty')?.value || 0);
    const unitPrice = parseNum(row.querySelector('.unit-price')?.value || 0);
    const vatRate = parseNum(row.querySelector('.vat-rate')?.value || 0);
    const lineTotal = round2(qty * unitPrice);

    const lineTotalCell = row.querySelector('.line-total');
    if (lineTotalCell) {
      lineTotalCell.textContent = lineTotal.toFixed(2);
    }

    totalHT += lineTotal;

    const current = vatMap.get(vatRate) || { base: 0, tax: 0 };
    current.base += lineTotal;
    current.tax += round2(lineTotal * vatRate / 100);
    vatMap.set(vatRate, current);
  });

  totalHT = round2(totalHT);
  let totalTax = 0;
  vatSummaryBody.innerHTML = '';

  [...vatMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .forEach(([rate, values]) => {
      const base = round2(values.base);
      const tax = round2(values.tax);
      totalTax += tax;

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="num">${base.toFixed(2)} ${currencySelect.value}</td>
        <td class="num">${rate.toFixed(2)} %</td>
        <td class="num">${tax.toFixed(2)} ${currencySelect.value}</td>
      `;
      vatSummaryBody.appendChild(tr);
    });

  totalTax = round2(totalTax);
  const grandTotal = round2(totalHT + totalTax);

  totalLinesEl.textContent = formatMoney(totalHT);
  taxBaseEl.textContent = formatMoney(totalHT);
  taxTotalEl.textContent = formatMoney(totalTax);
  grandTotalEl.textContent = formatMoney(grandTotal);
  duePayableEl.textContent = formatMoney(grandTotal);
}

function bindRow(row) {
  row.querySelectorAll('input, textarea').forEach((el) => {
    el.addEventListener('input', recalc);
  });

  const removeBtn = row.querySelector('.remove-line');
  if (removeBtn) {
    removeBtn.addEventListener('click', () => {
      row.remove();
      recalc();
    });
  }
}

function collectInvoiceData() {
  const rows = [...linesBody.querySelectorAll('tr')];

  const lines = rows.map((row) => {
    const qty = parseNum(row.querySelector('.qty')?.value || 0);
    const unitPrice = parseNum(row.querySelector('.unit-price')?.value || 0);
    const vatRate = parseNum(row.querySelector('.vat-rate')?.value || 0);

    return {
      code: row.cells[0].querySelector('input')?.value?.trim() || '',
      description: row.cells[1].querySelector('textarea')?.value?.trim() || '',
      quantity: qty,
      unit: row.cells[3].querySelector('input')?.value?.trim() || 'u',
      unit_price_ht: round2(unitPrice),
      vat_rate: round2(vatRate)
    };
  });

  const sellerCountry = document.getElementById('seller-country').value.trim() || 'FR';
  const buyerCountry = document.getElementById('buyer-country').value.trim() || 'FR';

  const sellerName = document.getElementById('seller-name').value.trim();
  const buyerName = document.getElementById('buyer-name').value.trim();

  const sellerSirenRaw = document.getElementById('seller-siren').value.trim();
  const buyerSirenRaw = document.getElementById('buyer-siren').value.trim();

  const sellerIdentifiers = buildPartyIdentifiers(sellerCountry, sellerSirenRaw);
  const buyerIdentifiers = buildPartyIdentifiers(buyerCountry, buyerSirenRaw);

  const sellerEndpoint = buildEndpointId(
    sellerName,
    sellerCountry,
    sellerSirenRaw
  );

  const buyerEndpoint = buildEndpointId(
    buyerName,
    buyerCountry,
    buyerSirenRaw
  );

  return {
    document: {
      title: document.querySelector('.subtitle')?.textContent?.trim() || 'Facture',
      invoice_number: document.getElementById('invoice-number').value.trim(),
      issue_date: document.getElementById('invoice-date').value,
      due_date: document.getElementById('due-date').value,
      currency: document.getElementById('currency').value
    },
    seller: {
      name: sellerName,
      siren: sellerIdentifiers.siren,
      vat_number: document.getElementById('seller-vat').value.trim(),
      street: document.getElementById('seller-street').value.trim(),
      postcode: document.getElementById('seller-postcode').value.trim(),
      city: document.getElementById('seller-city').value.trim(),
      country_code: sellerCountry,
      email: document.getElementById('seller-email').value.trim(),
      phone: document.getElementById('seller-phone').value.trim(),
      endpoint_id: sellerEndpoint,
      global_id: sellerIdentifiers.global_id,
      global_scheme: sellerIdentifiers.global_scheme,
      legal_id: sellerIdentifiers.legal_id,
      legal_scheme: sellerIdentifiers.legal_scheme
    },
    buyer: {
      name: buyerName,
      siren: buyerIdentifiers.siren,
      vat_number: document.getElementById('buyer-vat').value.trim(),
      street: document.getElementById('buyer-street').value.trim(),
      postcode: document.getElementById('buyer-postcode').value.trim(),
      city: document.getElementById('buyer-city').value.trim(),
      country_code: buyerCountry,
      email: document.getElementById('buyer-email').value.trim(),
      phone: document.getElementById('buyer-phone').value.trim(),
      endpoint_id: buyerEndpoint,
      global_id: buyerIdentifiers.global_id,
      global_scheme: buyerIdentifiers.global_scheme,
      legal_id: buyerIdentifiers.legal_id,
      legal_scheme: buyerIdentifiers.legal_scheme
    },
    lines,
    legal_notes: [
      document.getElementById('legal-1').value.trim(),
      document.getElementById('legal-2').value.trim(),
      document.getElementById('legal-3').value.trim()
    ].filter(Boolean),
    payment: {
      iban: document.getElementById('iban').value.trim()
    }
  };
}

function exportJson() {
  recalc();

  const data = collectInvoiceData();
  const invoiceNumber = data.document.invoice_number || 'invoice';

  const blob = new Blob(
    [JSON.stringify(data, null, 2)],
    { type: 'application/json' }
  );

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${invoiceNumber}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  setTimeout(() => URL.revokeObjectURL(url), 100);
}

async function generateFacturX() {
  recalc();

  const data = collectInvoiceData();
  const invoiceNumber = data.document.invoice_number || 'invoice';
  const btn = document.getElementById('generate-facturx');

  if (!btn) {
    alert("Bouton 'generate-facturx' introuvable dans le HTML.");
    return;
  }

  const originalText = btn.textContent;

  try {
    btn.disabled = true;
    btn.textContent = 'Génération...';

    const response = await fetch('/api/generate-facturx', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data)
    });

    if (!response.ok) {
      let errorMessage = 'Erreur lors de la génération Factur-X';

      try {
        const err = await response.json();
        errorMessage = err.detail || errorMessage;
      } catch (_) {
        const text = await response.text();
        if (text) {
          errorMessage = text;
        }
      }

      throw new Error(errorMessage);
    }

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `${invoiceNumber}_facturx.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (err) {
    alert(`Erreur : ${err.message}`);
  } finally {
    btn.disabled = false;
    btn.textContent = originalText;
  }
}

document.querySelectorAll('#lines-body tr').forEach(bindRow);

if (currencySelect) {
  currencySelect.addEventListener('change', recalc);
}

const addLineBtn = document.getElementById('add-line');
if (addLineBtn) {
  addLineBtn.addEventListener('click', () => {
    const tpl = document.getElementById('line-template');
    const fragment = tpl.content.cloneNode(true);
    const row = fragment.querySelector('tr');
    linesBody.appendChild(row);
    bindRow(row);
    recalc();
  });
}

const exportJsonBtn = document.getElementById('export-json');
if (exportJsonBtn) {
  exportJsonBtn.addEventListener('click', exportJson);
}

const generateFacturXBtn = document.getElementById('generate-facturx');
if (generateFacturXBtn) {
  generateFacturXBtn.addEventListener('click', generateFacturX);
}

recalc();