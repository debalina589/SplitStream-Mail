export const validateEml = (file) => {
  if (!file.name.toLowerCase().endsWith('.eml')) return 'Only .eml files are supported.';
  if (file.size === 0) return 'This file is empty.';
  if (file.size > 5 * 1024 * 1024) return 'File is too large (max 5 MB).';
  return null;
};

export const validateCsvFile = (file, maxMB = 10) => {
  if (!file.name.toLowerCase().endsWith('.csv')) return 'Only .csv files are supported.';
  if (file.size > maxMB * 1024 * 1024) return 'File is too large.';
  return null;
};

