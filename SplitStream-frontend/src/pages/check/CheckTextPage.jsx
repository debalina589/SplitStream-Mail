import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { createTextJob } from '../../api/jobs';
import { useHealth } from '../../hooks/useHealth';
import PageHeader from '../../components/layout/PageHeader';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import FormField from '../../components/common/FormField';
import { friendlyError } from '../../utils/errors';

export default function CheckTextPage() {
  const navigate = useNavigate();
  const { isQueueDown } = useHealth();
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [classifier, setClassifier] = useState('logistic_regression');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [clientError, setClientError] = useState('');

  const mutation = useMutation({
    mutationFn: createTextJob,
    onSuccess: (data) => {
      navigate(`/jobs/${data.id}`);
    },
  });

  const fillSample = (lang = 'en') => {
    setClientError('');
    if (lang === 'bn') {
      setSubject('লটারি পুরস্কারের নোটিশ');
      setBody('অভিনন্দন! আপনি ৫০ লাখ টাকার লটারি জিতেছেন। অবিলম্বে আপনার ব্যাংক বিবরণ পাঠান পুরস্কার গ্রহণ করার জন্য।');
    } else if (lang === 'hi') {
      setSubject('बधाई हो - लॉटरी पुरस्कार');
      setBody('बधाई! आपने ₹10,00,000 का नकद पुरस्कार जीता है। तुरंत क्लेम करने के लिए संपर्क करें।');
    } else {
      setSubject('Urgent: You have won a cash prize!');
      setBody('Congratulations! You have been selected as our winner of a $1,000 cash prize. Click here or visit http://192.168.0.5/login to claim your reward immediately.');
    }
  };

  const handleClear = () => {
    if (body.length > 200) {
      if (!window.confirm('Are you sure you want to clear this text?')) return;
    }
    setSubject('');
    setBody('');
    setClientError('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setClientError('');

    const trimmedBody = body.trim();
    if (!trimmedBody) {
      setClientError('Enter the email body.');
      return;
    }
    if (body.length > 50000) {
      setClientError('Too long. Maximum 50,000 characters.');
      return;
    }
    if (subject.length > 300) {
      setClientError('Subject is too long.');
      return;
    }

    mutation.mutate({
      subject: subject.trim(),
      body: trimmedBody,
      classifier,
    });
  };

  const isSubmitting = mutation.isPending;
  const isQueueUnavailable = mutation.error?.response?.data?.error?.code === 'QUEUE_UNAVAILABLE';
  const displayError = clientError || (isQueueUnavailable
    ? 'The checking service is busy or unavailable. Your email was not submitted. Please try again shortly.'
    : mutation.error
      ? friendlyError(mutation.error)
      : null);

  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Check an email"
        subtitle="Type or paste an email's subject and body to check whether it is spam or not."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2">
          {isQueueDown && (
            <div
              role="alert"
              className="mb-4 p-3.5 rounded-lg text-xs bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200 dark:border-amber-900"
            >
              ⚠ Checking queue is temporarily unavailable. Submissions are paused.
            </div>
          )}
          <Card>
            {displayError && (
              <div
                role="alert"
                className="mb-4 p-3.5 rounded-lg text-xs bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300 border border-red-200 dark:border-red-800"
              >
                {displayError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <FormField
                id="subject"
                label="Subject (optional)"
                hint="Max 300 characters"
              >
                <input
                  type="text"
                  maxLength={300}
                  disabled={isSubmitting}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Account verification required"
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg shadow-xs focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary dark:bg-gray-800 text-sm"
                />
              </FormField>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label
                    htmlFor="body"
                    className="block text-sm font-medium text-gray-700 dark:text-gray-300"
                  >
                    Email body <span className="text-red-500">*</span>
                  </label>
                  <span
                    className={`text-xs ${
                      body.length > 50000 ? 'text-red-500 font-semibold' : 'text-gray-400'
                    }`}
                  >
                    {body.length.toLocaleString()} / 50,000
                  </span>
                </div>
                <textarea
                  id="body"
                  rows={10}
                  required
                  disabled={isSubmitting}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Paste the full email text here..."
                  className="email-text block w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg shadow-xs focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary dark:bg-gray-800 text-sm"
                />
              </div>

              {/* Advanced options */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowAdvanced(!showAdvanced)}
                  className="text-xs font-semibold text-primary hover:underline flex items-center gap-1 cursor-pointer"
                  aria-expanded={showAdvanced}
                >
                  <span>{showAdvanced ? '▾' : '▸'}</span>
                  <span>Advanced options</span>
                </button>

                {showAdvanced && (
                  <div className="mt-2 p-3.5 bg-gray-50 dark:bg-gray-800/60 rounded-lg border border-gray-200 dark:border-gray-700 space-y-2">
                    <label
                      htmlFor="classifier"
                      className="block text-xs font-medium text-gray-700 dark:text-gray-300"
                    >
                      Classifier model
                    </label>
                    <select
                      id="classifier"
                      value={classifier}
                      onChange={(e) => setClassifier(e.target.value)}
                      disabled={isSubmitting}
                      className="block w-full text-xs border border-gray-300 dark:border-gray-600 rounded-md p-2 bg-white dark:bg-gray-700"
                    >
                      <option value="logistic_regression">
                        Logistic Regression (recommended)
                      </option>
                      <option value="naive_bayes">Naive Bayes</option>
                    </select>
                    <p className="text-[11px] text-gray-500">
                      Both are trained models; results can differ.
                    </p>
                  </div>
                )}
              </div>

              {/* Actions row */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-3 border-t border-gray-100 dark:border-gray-800">
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-gray-400">Try a sample:</span>
                  <button
                    type="button"
                    onClick={() => fillSample('en')}
                    disabled={isSubmitting}
                    className="text-primary hover:underline font-medium cursor-pointer"
                  >
                    English
                  </button>
                  <span className="text-gray-300">·</span>
                  <button
                    type="button"
                    onClick={() => fillSample('bn')}
                    disabled={isSubmitting}
                    className="text-primary hover:underline font-medium cursor-pointer"
                  >
                    বাংলা
                  </button>
                  <span className="text-gray-300">·</span>
                  <button
                    type="button"
                    onClick={() => fillSample('hi')}
                    disabled={isSubmitting}
                    className="text-primary hover:underline font-medium cursor-pointer"
                  >
                    हिन्दी
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <Button
                    variant="secondary"
                    onClick={handleClear}
                    disabled={isSubmitting || (!subject && !body)}
                  >
                    Clear
                  </Button>
                  <Button
                    type="submit"
                    loading={isSubmitting}
                    disabled={!body.trim() || isQueueDown}
                    title={isQueueDown ? 'Queue unavailable — submissions paused' : undefined}
                  >
                    Check email
                  </Button>
                </div>
              </div>

              <p className="text-[11px] text-gray-400 pt-2 text-center sm:text-left">
                This text is saved to your private history. You can delete it anytime.
              </p>
            </form>
          </Card>
        </div>

        {/* Tips panel */}
        <div className="bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 space-y-4 text-xs">
          <h2 className="font-semibold text-sm text-gray-900 dark:text-gray-100">
            Tips for best results
          </h2>
          <ul className="space-y-2 text-gray-600 dark:text-gray-400 list-disc list-inside">
            <li>Paste the full email text, including headers and signatures if available.</li>
            <li>English, Bengali, and Hindi Unicode text are supported natively.</li>
            <li>We don't open links or run embedded scripts.</li>
            <li>
              Prediction quality may differ by language (English, Bengali, Hindi).
            </li>
          </ul>
          <div className="p-3 bg-blue-50 dark:bg-blue-950/40 rounded-lg text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-900">
            SplitStream Mail never deletes, sends, or alters your original emails.
          </div>
        </div>
      </div>
    </div>
  );
}
