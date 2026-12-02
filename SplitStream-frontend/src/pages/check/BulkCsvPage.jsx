import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../../components/layout/PageHeader';
import { uploadCsvBatch } from '../../api/batches';
import { validateCsvFile } from '../../utils/fileValidators';
import { friendlyError } from '../../utils/errors';

export default function BulkCsvPage() {
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0];
    if (selected) {
      const err = validateCsvFile(selected);
      if (err) {
        setError(err);
        setFile(null);
      } else {
        setError('');
        setFile(selected);
      }
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return;

    setLoading(true);
    setError('');
    try {
      const res = await uploadCsvBatch(file);
      navigate(`/batches/${res.id}`);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Bulk CSV Check"
        description="Check multiple emails simultaneously by uploading a CSV file with subject and body columns."
      />

      {error && (
        <div role="alert" className="mb-4 p-3 rounded-lg text-sm bg-red-50 text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleUpload} className="space-y-4">
        <div className="p-8 border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-xl text-center bg-white dark:bg-gray-900">
          <input
            type="file"
            accept=".csv"
            onChange={handleFileChange}
            disabled={loading}
            className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-primary file:text-white hover:file:bg-blue-700 cursor-pointer"
          />
          {file && (
            <p className="mt-3 text-xs text-gray-600 dark:text-gray-400">
              Selected: <span className="font-semibold">{file.name}</span>
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={!file || loading}
          className="px-5 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-primary hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
        >
          {loading ? 'Processing…' : 'Start Bulk Check'}
        </button>
      </form>
    </div>
  );
}

