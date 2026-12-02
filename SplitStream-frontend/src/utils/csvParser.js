import Papa from 'papaparse';

export function previewCsv(file, cb) {
  Papa.parse(file, {
    header: true,
    preview: 5,
    skipEmptyLines: true,
    encoding: 'UTF-8',
    complete: (res) =>
      cb({ rows: res.data, fields: res.meta.fields || [], errors: res.errors }),
  });
}

export const missingColumns = (fields) =>
  ['subject', 'body'].filter((c) => !fields.includes(c));
