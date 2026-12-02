import { parse } from 'csv-parse';
import { Readable } from 'stream';
import { AppError } from '../../utils/errors.js';
import { config } from '../../config.js';

export async function parseAndValidateCsv(buffer) {
  return new Promise((resolve, reject) => {
    const rows = [];
    const errors = [];
    let lineNum = 1;
    let headerChecked = false;
    let subjectKey = null;
    let bodyKey = null;
    let idKey = null;

    const stream = Readable.from(buffer);
    const parser = parse({
      bom: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
    });

    stream
      .pipe(parser)
      .on('data', (record) => {
        if (!headerChecked) {
          headerChecked = true;
          // Inspect header row
          record.forEach((col, idx) => {
            const cleanCol = col.toLowerCase().trim();
            if (cleanCol === 'subject') subjectKey = idx;
            else if (cleanCol === 'body') bodyKey = idx;
            else if (cleanCol === 'id' || cleanCol === 'row_id') idKey = idx;
          });

          if (bodyKey === null) {
            errors.push({ row: 1, issue: "Required column 'body' is missing." });
          }
          return;
        }

        lineNum++;
        if (errors.length >= 20) return; // Cap error collection

        if (lineNum > config.maxCsvRows + 1) {
          errors.push({ row: lineNum, issue: `File exceeds maximum allowed rows (${config.maxCsvRows}).` });
          return;
        }

        const bodyVal = bodyKey !== null ? record[bodyKey] : '';
        const subjectVal = subjectKey !== null ? record[subjectKey] : '';
        const customId = idKey !== null ? record[idKey] : String(lineNum - 1);

        if (!bodyVal || bodyVal.trim().length === 0) {
          errors.push({ row: lineNum, issue: 'Body is empty.' });
          return;
        }

        if (bodyVal.length > config.maxBodyChars) {
          errors.push({ row: lineNum, issue: `Body exceeds ${config.maxBodyChars} characters.` });
          return;
        }

        rows.push({
          rowIndex: lineNum - 1,
          customId,
          subject: subjectVal || '',
          body: bodyVal,
        });
      })
      .on('error', (err) => {
        reject(new AppError('CSV_INVALID', 400, `CSV parse error: ${err.message}`, [{ row: lineNum, issue: err.message }]));
      })
      .on('end', () => {
        if (!headerChecked) {
          return reject(new AppError('CSV_INVALID', 400, 'CSV file is empty.'));
        }
        if (errors.length > 0) {
          return reject(new AppError('CSV_INVALID', 400, 'CSV validation failed.', errors));
        }
        if (rows.length === 0) {
          return reject(new AppError('CSV_INVALID', 400, 'CSV contains no data rows.'));
        }
        resolve(rows);
      });
  });
}
