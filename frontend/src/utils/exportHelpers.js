// Utility functions to export formatted JSON, CSV, or trigger print

export function downloadJsonFile(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * downloadCsvFile – accepts either:
 *   (filename, headersArray, rowsArray)   – original signature
 *   (filename, objectArray)               – auto-derives headers from keys
 */
export function downloadCsvFile(filename, headersOrObjects, rows) {
  let csv;
  if (rows !== undefined) {
    // Classic call: (filename, headers[], rows[][])
    csv = [headersOrObjects.join(','), ...rows.map((e) => e.join(','))].join('\n');
  } else if (Array.isArray(headersOrObjects) && headersOrObjects.length > 0) {
    // Object-array call: derive headers from first object keys
    const objs = headersOrObjects;
    const headers = Object.keys(objs[0]);
    csv = [
      headers.join(','),
      ...objs.map((obj) =>
        headers.map((h) => JSON.stringify(obj[h] ?? '')).join(',')
      ),
    ].join('\n');
  } else {
    csv = '';
  }

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
