// Velger en bankfil og viser hvordan det gikk.

import * as receipts from '../receipts.js';
import { plural } from '../format.js';
import { replace } from '../nav.js';
import { showToast } from './toast.js';

const ERRORS = {
  excel: 'Dette er en Excel-fil. Last den ned som CSV i stedet.',
  pdf: 'Dette er en PDF. Last ned transaksjonene som CSV i stedet.',
  unknown: 'Dette ser ikke ut som en transaksjonsliste fra Nordea eller Amex.'
};

function resultText({ source, added, known, unreadable }) {
  const lost = unreadable ? ` ${unreadable} ${plural(unreadable, 'linje', 'linjer')} kunne ikke leses.` : '';
  if (added) {
    const before = known ? `. ${known} var importert fra før.` : '';
    const from = source === 'amex' ? ' fra Amex' : '';
    return `${added} ${plural(added, 'nytt', 'nye')} kjøp${from}${before}${lost && !before ? '.' : ''}${lost}`;
  }
  if (known) return `Ingen nye kjøp. ${known === 1 ? 'Det ene' : `Alle ${known}`} var importert fra før.${lost}`;
  return `Fant ingen bokførte kjøp i filen.${lost}`;
}

async function read(file) {
  try {
    const result = await receipts.importFile(file);
    const key = receipts.defaultWeek();
    if (key) replace(`#/kvittering/${key}`);
    showToast(resultText(result), result.changed ? {
      action: 'Angre',
      onAction: () => result.undo().catch(() => showToast('Kunne ikke angre. Prøv igjen.'))
    } : {});
  } catch (err) {
    // Innholdet i filen skal aldri i konsollen, så bare årsaken brukes.
    showToast(ERRORS[err.reason] ?? 'Filen ble ikke lagret. Prøv igjen.', { duration: 8000 });
  }
}

/**
 * Åpner filvelgeren. Må kalles rett fra et trykk. Feltet har ikke accept, fordi iOS kan
 * gråe ut CSV-filer da. Innholdet kontrolleres i stedet.
 */
export function pickBankFile() {
  const input = document.createElement('input');
  input.type = 'file';
  input.hidden = true;
  input.dataset.bankFile = '';
  input.addEventListener('change', () => {
    const [file] = input.files;
    input.remove();
    if (file) read(file);
  });
  input.addEventListener('cancel', () => input.remove());
  document.querySelectorAll('[data-bank-file]').forEach(old => old.remove());
  document.body.append(input);
  input.click();
}
