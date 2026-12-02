import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import PageHeader from '../../components/layout/PageHeader';
import FileDropzone from '../../components/common/FileDropzone';
import Button from '../../components/common/Button';
import { uploadEml } from '../../api/jobs';
import { validateEml } from '../../utils/fileValidators';
import { friendlyError } from '../../utils/errors';
import { useConfig } from '../../hooks/useConfig';
import { useHealth } from '../../hooks/useHealth';

export default function UploadEmlPage() {
  const navigate = useNavigate();
  const { data: config } = useConfig();
  const { isQueueDown } = useHealth();
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(0);
  const [howToOpen, setHowToOpen] = useState(false);

  const maxEmlMB = config?.maxEmlMB ?? 5;

  const validate = (f) => validateEml(f, maxEmlMB);

  const mutation = useMutation({
    mutationFn: (f) => uploadEml(f, setProgress),
    onSuccess: (data) => navigate(`/jobs/${data.id}`),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!file || isQueueDown) return;
    mutation.mutate(file);
  };

  const errorMessage = mutation.error ? friendlyError(mutation.error) : null;

  return (
    <div className="max-w-2xl space-y-4">
      <PageHeader
        title="Upload .eml File"
        description="Check a saved RFC 822 email file exported from your email client."
      />

      {/* Queue down banner */}
      {isQueueDown && (
        <div
          role="alert"
          className="flex items-center gap-2 px-4 py-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-700 text-amber-800 dark:text-amber-300 text-sm"
        >
          <span aria-hidden="true">⚠️</span>
          Queue unavailable — new checks are paused. Please try again later.
        </div>
      )}

      {/* How to get a .eml file */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => setHowToOpen((o) => !o)}
          aria-expanded={howToOpen}
          className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors cursor-pointer"
        >
          <span>How to get a .eml file</span>
          <span aria-hidden="true" className="text-gray-400">{howToOpen ? '▲' : '▼'}</span>
        </button>
        {howToOpen && (
          <div className="px-4 pb-4 text-sm text-gray-600 dark:text-gray-400 space-y-2 border-t border-gray-100 dark:border-gray-800 pt-3">
            <p><strong>Gmail:</strong> Open the email → More (⋮) → Download message → saves as .eml</p>
            <p><strong>Outlook:</strong> File → Save As → Outlook Message Format (.msg or .eml)</p>
            <p><strong>Apple Mail:</strong> Drag the email from your mailbox to your desktop</p>
          </div>
        )}
      </div>

      {/* Upload form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <FileDropzone
          accept=".eml"
          label={`Drag a .eml file here or click to browse (max ${maxEmlMB} MB)`}
          maxSizeMB={maxEmlMB}
          onFile={setFile}
          validate={validate}
          disabled={mutation.isPending || isQueueDown}
        />

        {/* Upload progress */}
        {mutation.isPending && (
          <div className="space-y-1">
            <div className="flex justify-between text-xs text-gray-500">
              <span>Uploading…</span>
              <span>{progress}%</span>
            </div>
            <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
              <div
                className="bg-primary h-2 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Error */}
        {errorMessage && (
          <div role="alert" className="p-3 rounded-lg text-sm bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800">
            {errorMessage}
            {mutation.error?.code !== 'UNSUPPORTED_FILE' && (
              <button
                type="button"
                onClick={() => mutation.mutate(file)}
                className="ml-3 font-semibold underline cursor-pointer"
              >
                Retry
              </button>
            )}
          </div>
        )}

        <Button
          type="submit"
          disabled={!file || mutation.isPending || isQueueDown}
          loading={mutation.isPending}
          title={isQueueDown ? 'Queue is currently unavailable' : undefined}
        >
          {mutation.isPending ? `Uploading (${progress}%)…` : 'Upload and Check'}
        </Button>
      </form>

      {/* Safety notes */}
      <div className="p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg text-xs text-gray-500 space-y-1">
        <p>🔒 <strong>Privacy:</strong> The file is parsed server-side. HTML is never executed in your browser.</p>
        <p>📋 <strong>Record:</strong> A check record is stored; the original file is not retained after processing.</p>
        <p>✉️ <strong>Read-only:</strong> SplitStream Mail never sends, modifies, or deletes your emails.</p>
      </div>
    </div>
  );
}
