import multer from 'multer';
import { config } from '../config.js';
import { AppError } from '../utils/errors.js';

const storage = multer.memoryStorage();

export const uploadEml = multer({
  storage,
  limits: {
    fileSize: config.maxEmlMB * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!file.originalname.toLowerCase().endsWith('.eml')) {
      return cb(new AppError('UNSUPPORTED_FILE', 400, 'Only .eml files are supported.'));
    }
    cb(null, true);
  },
}).single('file');

export const uploadCsv = multer({
  storage,
  limits: {
    fileSize: config.maxCsvMB * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!file.originalname.toLowerCase().endsWith('.csv')) {
      return cb(new AppError('UNSUPPORTED_FILE', 400, 'Only .csv files are supported.'));
    }
    cb(null, true);
  },
}).single('file');
