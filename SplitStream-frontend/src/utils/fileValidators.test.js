import { describe, it, expect } from 'vitest';
import { validateEml, validateCsvFile } from './fileValidators';

describe('fileValidators', () => {
  it('validates eml file extensions and size', () => {
    expect(validateEml({ name: 'email.txt', size: 100 })).toBe(
      'Only .eml files are supported.',
    );
    expect(validateEml({ name: 'empty.eml', size: 0 })).toBe(
      'This file is empty.',
    );
    expect(validateEml({ name: 'huge.eml', size: 6 * 1024 * 1024 })).toBe(
      'File is too large (max 5 MB).',
    );
    expect(validateEml({ name: 'valid.eml', size: 1024 })).toBeNull();
  });

  it('validates csv file extensions and size', () => {
    expect(validateCsvFile({ name: 'data.xlsx', size: 100 })).toBe(
      'Only .csv files are supported.',
    );
    expect(validateCsvFile({ name: 'huge.csv', size: 12 * 1024 * 1024 })).toBe(
      'File is too large.',
    );
    expect(validateCsvFile({ name: 'data.csv', size: 1024 })).toBeNull();
  });
});

