import { useState } from 'react';
import Card from '../common/Card';
import Badge from '../common/Badge';
import DisclaimerBanner from './DisclaimerBanner';

export default function LinkIndicatorsCard({ links = [], linkSummary, className }) {
  const [copiedUrl, setCopiedUrl] = useState(null);

  const handleCopy = async (url) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl(null), 2000);
    } catch {
      // fallback
    }
  };

  const getSeverityTone = (sev) => {
    switch (sev) {
      case 'high':
        return 'spam';
      case 'medium':
        return 'warn';
      case 'low':
        return 'info';
      default:
        return 'neutral';
    }
  };

  const hasLinks = links && links.length > 0;

  return (
    <Card
      title="Link Indicators"
      subtitle="Suspicious link detection (analyzed statically without opening)"
      className={className}
      actions={
        hasLinks ? (
          <Badge tone={linkSummary === 'warning' ? 'warn' : 'info'}>
            {links.length} {links.length === 1 ? 'link' : 'links'} found
          </Badge>
        ) : (
          <Badge tone="neutral">No links</Badge>
        )
      }
    >
      <div className="space-y-4">
        {!hasLinks ? (
          <p className="text-xs text-gray-500 py-2">
            No links were found in this email body.
          </p>
        ) : (
          <div className="space-y-3">
            {links.map((link, idx) => (
              <div
                key={idx}
                className="p-3 bg-gray-50 dark:bg-gray-800/60 rounded-lg border border-gray-200 dark:border-gray-700 space-y-2"
              >
                <div className="flex items-center justify-between gap-3">
                  {/* URL as plain text, NEVER an <a href> */}
                  <span className="font-mono text-xs text-gray-800 dark:text-gray-200 break-all select-all">
                    {link.url}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(link.url)}
                    className="shrink-0 px-2.5 py-1 text-xs font-semibold rounded bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 hover:bg-gray-100 cursor-pointer text-gray-700 dark:text-gray-200"
                  >
                    {copiedUrl === link.url ? 'Copied ✔' : 'Copy URL'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-gray-100 dark:border-gray-700">
                  <Badge tone={getSeverityTone(link.severity)} className="capitalize">
                    Severity: {link.severity || 'low'}
                  </Badge>

                  {link.indicators &&
                    link.indicators.map((ind, i) => (
                      <span
                        key={i}
                        className="text-[11px] px-2 py-0.5 rounded bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 font-mono"
                      >
                        {ind}
                      </span>
                    ))}
                </div>
              </div>
            ))}
          </div>
        )}

        <DisclaimerBanner variant="D3" />
      </div>
    </Card>
  );
}

