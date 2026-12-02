import { useState } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import Badge from '../common/Badge';
import { submitFeedback } from '../../api/feedback';
import { friendlyError } from '../../utils/errors';

export default function ReportIncorrectModal({
  open,
  onClose,
  jobId,
  currentLabel,
  existingFeedback,
  onSuccess,
}) {
  const suggestedOpposite = currentLabel === 'spam' ? 'not_spam' : 'spam';
  const [correctLabel, setCorrectLabel] = useState(suggestedOpposite);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [submittedFeedback, setSubmittedFeedback] = useState(null);

  const feedbackData = existingFeedback || submittedFeedback;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (feedbackData) return;

    setLoading(true);
    setError('');
    try {
      const res = await submitFeedback(jobId, {
        correctLabel,
        comment: comment.trim() || undefined,
      });
      setSubmittedFeedback({
        submitted: true,
        correctLabel,
        status: res.status || 'pending',
      });
      onSuccess?.(res);
    } catch (err) {
      if (err.response?.data?.error?.code === 'FEEDBACK_EXISTS') {
        setError('You already reported this result.');
      } else {
        setError(friendlyError(err));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Report Incorrect Prediction" maxWidth="max-w-md">
      {feedbackData ? (
        <div className="space-y-4 py-2">
          <div className="p-4 bg-green-50 dark:bg-green-950/40 border border-green-200 dark:border-green-800 rounded-lg text-sm text-green-900 dark:text-green-200">
            <div className="font-semibold mb-1">Thanks — report submitted!</div>
            <p className="text-xs">
              Your feedback is queued for reviewer approval.
            </p>
          </div>

          <div className="text-xs space-y-2 border-t border-gray-100 dark:border-gray-800 pt-3">
            <div className="flex justify-between items-center">
              <span className="text-gray-500">Suggested label:</span>
              <span className="font-bold uppercase">
                {feedbackData.correctLabel === 'spam' ? 'Spam' : 'Not Spam'}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-500">Review status:</span>
              <Badge tone="warn" className="capitalize">
                {feedbackData.status || 'pending review'}
              </Badge>
            </div>
          </div>

          <div className="flex justify-end pt-3">
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Tell us why this result is incorrect so our team can review and improve the model.
          </p>

          {error && (
            <div
              role="alert"
              className="p-3 bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300 text-xs rounded-lg border border-red-200 dark:border-red-800"
            >
              {error}
            </div>
          )}

          <div>
            <span className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2">
              What should this email be labeled as?
            </span>
            <div className="space-y-2">
              <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer">
                <input
                  type="radio"
                  name="correctLabel"
                  value="not_spam"
                  checked={correctLabel === 'not_spam'}
                  onChange={(e) => setCorrectLabel(e.target.value)}
                  className="text-primary focus:ring-primary"
                />
                <span className="text-xs font-medium text-gray-800 dark:text-gray-200">
                  Not Spam (Legitimate email falsely classified as spam)
                </span>
              </label>

              <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer">
                <input
                  type="radio"
                  name="correctLabel"
                  value="spam"
                  checked={correctLabel === 'spam'}
                  onChange={(e) => setCorrectLabel(e.target.value)}
                  className="text-primary focus:ring-primary"
                />
                <span className="text-xs font-medium text-gray-800 dark:text-gray-200">
                  Spam (Spam / phishing email that slipped through)
                </span>
              </label>
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label
                htmlFor="feedback-comment"
                className="block text-xs font-medium text-gray-700 dark:text-gray-300"
              >
                Optional explanation
              </label>
              <span className="text-[11px] text-gray-400">{comment.length} / 500</span>
            </div>
            <textarea
              id="feedback-comment"
              rows={3}
              maxLength={500}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Provide any additional context (max 500 chars)..."
              className="block w-full px-3 py-2 text-xs border border-gray-300 dark:border-gray-700 rounded-lg shadow-xs focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary dark:bg-gray-800"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" loading={loading}>
              Submit report
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

