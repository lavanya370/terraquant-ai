/**
 * Lightweight RFC-4180 compliant CSV parser, validator, serializer & downloader.
 */

export function parseCsvLine(line) {
  const cells = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseCsvText(text) {
  const normalized = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n').filter((line) => line.trim().length > 0);
  if (lines.length === 0) {
    return { headers: [], rows: [], error: 'The uploaded CSV file is empty.' };
  }
  const headers = parseCsvLine(lines[0]).map((h) => h.trim());
  if (headers.some((h) => !h)) {
    return { headers, rows: [], error: 'CSV header row contains an empty column name.' };
  }
  const rows = lines.slice(1).map((line, index) => {
    const values = parseCsvLine(line);
    const row = { __rowNumber: index + 2 };
    headers.forEach((header, colIdx) => {
      row[header] = values[colIdx] ?? '';
    });
    return row;
  });
  return { headers, rows, error: null };
}

export function validateEnvironmentalCsv(parsed, requiredColumns, numericColumns) {
  const errors = [];
  const warnings = [];

  if (parsed.error) {
    return { valid: false, errors: [parsed.error], warnings, normalizedRows: [] };
  }

  const lowerHeaderMap = new Map(
    parsed.headers.map((h) => [h.toLowerCase(), h]),
  );

  const missingColumns = requiredColumns.filter(
    (col) => !lowerHeaderMap.has(col.toLowerCase()),
  );
  if (missingColumns.length > 0) {
    errors.push(`Missing required columns: ${missingColumns.join(', ')}`);
  }

  if (parsed.rows.length === 0) {
    errors.push('CSV contains headers but zero data rows.');
  }

  if (errors.length > 0) {
    return { valid: false, errors, warnings, normalizedRows: [] };
  }

  const normalizedRows = [];
  parsed.rows.forEach((raw) => {
    const rowObj = { id: `csv-${raw.__rowNumber}` };
    let rowHasError = false;

    requiredColumns.forEach((col) => {
      const actualKey = lowerHeaderMap.get(col.toLowerCase());
      const rawVal = raw[actualKey];
      if (numericColumns.includes(col)) {
        const num = Number(rawVal);
        if (rawVal === '' || !Number.isFinite(num) || num < 0) {
          warnings.push(
            `Row ${raw.__rowNumber}: invalid numeric value "${rawVal}" in "${col}" (skipped).`,
          );
          rowHasError = true;
        } else {
          rowObj[col] = num;
        }
      } else {
        if (!String(rawVal || '').trim()) {
          warnings.push(`Row ${raw.__rowNumber}: blank value in "${col}" (skipped).`);
          rowHasError = true;
        } else {
          rowObj[col] = String(rawVal).trim();
        }
      }
    });

    if (!rowHasError) {
      normalizedRows.push(rowObj);
    }
  });

  if (normalizedRows.length === 0) {
    errors.push('No valid data rows remained after validation.');
    return { valid: false, errors, warnings, normalizedRows: [] };
  }

  return {
    valid: true,
    errors: [],
    warnings: warnings.slice(0, 6),
    totalSkipped: parsed.rows.length - normalizedRows.length,
    normalizedRows,
  };
}

export function toCsvString(columns, rows) {
  const escape = (val) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headerLine = columns.map((c) => escape(c.label)).join(',');
  const dataLines = rows.map((row) =>
    columns
      .map((c) => {
        const value = typeof c.accessor === 'function' ? c.accessor(row) : row[c.key];
        return escape(value);
      })
      .join(','),
  );
  return [headerLine, ...dataLines].join('\n');
}

export function downloadTextFile(content, filename, mimeType = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
