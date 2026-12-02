import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  ReferenceLine,
} from 'recharts';
import DisclaimerBanner from './DisclaimerBanner';

export default function FeatureContributionChart({ features = [], className }) {
  if (!features || features.length === 0) {
    return (
      <div className={`p-4 text-center text-xs text-gray-400 ${className || ''}`}>
        No feature contribution data available for this prediction.
      </div>
    );
  }

  // Sort by magnitude and take top 10
  const data = [...features]
    .sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution))
    .slice(0, 10)
    .map((f) => ({
      term: f.term,
      contribution: Number(f.contribution.toFixed(2)),
      effect: f.contribution > 0 ? 'Pushes toward Spam' : 'Pushes toward Not Spam',
    }));

  return (
    <div className={`space-y-4 ${className || ''}`}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
          Top Influential Terms (Top 10)
        </h3>
        <div className="flex items-center gap-4 text-[11px] text-gray-500">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[var(--color-spam)]" />
            <span>Toward Spam (+)</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[var(--color-notspam)]" />
            <span>Toward Not Spam (−)</span>
          </span>
        </div>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 10, right: 30, left: 60, bottom: 5 }}
          >
            <XAxis
              type="number"
              domain={['auto', 'auto']}
              tick={{ fontSize: 11, fill: '#888' }}
            />
            <YAxis
              type="category"
              dataKey="term"
              tick={{ fontSize: 12, fill: '#444' }}
              width={70}
            />
            <Tooltip
              formatter={(value, _name, item) => [
                `${value > 0 ? '+' : ''}${value} (${item.payload.effect})`,
                'Influence',
              ]}
              contentStyle={{
                fontSize: '12px',
                borderRadius: '8px',
                boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
              }}
            />
            <ReferenceLine x={0} stroke="#999" strokeDasharray="3 3" />
            <Bar dataKey="contribution" radius={[2, 2, 2, 2]}>
              {data.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={entry.contribution > 0 ? 'var(--color-spam)' : 'var(--color-notspam)'}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <DisclaimerBanner variant="D2" />
    </div>
  );
}

