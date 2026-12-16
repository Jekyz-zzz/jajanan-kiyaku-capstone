export const CSV_DELIMITER = ',';
export const CSV_BOM = '\uFEFF';
export const CSV_LINE_ENDING = '\r\n';
export const CSV_MIME_TYPE = 'text/csv;charset=utf-8';

const FORMULA_PREFIX_RE = /^[\t\r ]*[=+\-@]/;

/**
 * Neutralize spreadsheet formula triggers on free-form text cells
 * without mutating valid numeric values or underlying business data.
 */
export function sanitizeCsvText(value: string): string {
  const str = String(value ?? '');
  if (FORMULA_PREFIX_RE.test(str)) {
    return `'${str}`;
  }
  return str;
}

/**
 * Escape a CSV text cell using double quotes, doubling internal quotes,
 * and neutralizing formula prefixes so delimiters/newlines stay intact.
 */
export function escapeCsvText(value: string): string {
  const safe = sanitizeCsvText(value);
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Join CSV lines with UTF-8 BOM and CRLF line endings.
 */
export function joinCsvLines(lines: string[]): string {
  return `${CSV_BOM}${lines.join(CSV_LINE_ENDING)}`;
}

/**
 * Trigger a browser CSV file download via Blob and clean up the object URL.
 */
export function downloadCsvFile(csvContent: string, filename: string): void {
  const payload = csvContent.startsWith(CSV_BOM) ? csvContent : `${CSV_BOM}${csvContent}`;
  const blob = new Blob([payload], { type: CSV_MIME_TYPE });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
