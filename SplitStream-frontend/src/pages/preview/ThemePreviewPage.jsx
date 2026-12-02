import React, { useState } from 'react';
import ThemeToggle from '../../components/common/ThemeToggle';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import DisclaimerBanner from '../../components/results/DisclaimerBanner';
import FeatureContributionChart from '../../components/results/FeatureContributionChart';
import LinkIndicatorsCard from '../../components/results/LinkIndicatorsCard';

const SAMPLE_FEATURES_SPAM = [
  { term: 'winner', contribution: 1.84 },
  { term: 'cash prize', contribution: 1.52 },
  { term: 'urgent', contribution: 1.28 },
  { term: 'claim', contribution: 1.15 },
  { term: 'login', contribution: 0.92 },
  { term: 'schedule', contribution: -0.65 },
  { term: 'meeting', contribution: -0.88 },
];

const SAMPLE_FEATURES_NOTSPAM = [
  { term: 'meeting', contribution: -1.75 },
  { term: 'agenda', contribution: -1.42 },
  { term: 'attached', contribution: -1.18 },
  { term: 'project', contribution: -0.95 },
  { term: 'review', contribution: -0.72 },
  { term: 'urgent', contribution: 0.54 },
];

const SAMPLE_LINKS = [
  {
    url: 'http://192.168.0.5/login-portal',
    severity: 'medium',
    indicators: ['IP-based URL', 'HTTP insecure'],
  },
  {
    url: 'https://splitstream.internal/docs',
    severity: 'low',
    indicators: ['Known domain'],
  },
];

const SAMPLE_HISTORY = [
  { id: 'j1', subject: 'Urgent: Verify your account access', source: 'text', lang: 'en', label: 'spam', date: 'Today, 14:20' },
  { id: 'j2', subject: 'Q4 Product Roadmap Discussion', source: 'eml', lang: 'en', label: 'not_spam', date: 'Today, 11:05' },
  { id: 'j3', subject: 'অভিনন্দন! আপনি পুরস্কার জিতেছেন', source: 'text', lang: 'bn', label: 'spam', date: 'Yesterday' },
  { id: 'j4', subject: 'टीम बैठक - सोमवार सुबह 10 बजे', source: 'csv', lang: 'hi', label: 'not_spam', date: '18 Nov' },
];

export default function ThemePreviewPage() {
  const [activeTab, setActiveTab] = useState('all'); // all | login | dashboard | result-spam | result-notspam | history
  const [viewMode, setViewMode] = useState('split'); // split | light | dark

  const screens = [
    { id: 'all', label: 'All Screens' },
    { id: 'login', label: '1. Login' },
    { id: 'dashboard', label: '2. Dashboard' },
    { id: 'result-spam', label: '3. Result (Spam)' },
    { id: 'result-notspam', label: '4. Result (Not Spam + Link Card)' },
    { id: 'history', label: '5. History Table' },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 p-5 rounded-xl bg-surface border border-border shadow-theme">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-primary/10 text-primary border border-primary/20">
              Design System Showcase
            </span>
            <span className="text-xs text-muted">WCAG 2.1 AA Compliant</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-text">
            SplitStream Mail — Light &amp; Dark Theme Preview
          </h1>
          <p className="text-xs text-muted mt-1 max-w-3xl">
            Calm, trustworthy productivity aesthetic designed for students, reviewers, and admins.
            No playful or neon colors. High contrast, desaturated dark tones, and robust status signifiers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <ThemeToggle variant="dropdown" />
          <div className="flex rounded-lg border border-border p-1 bg-surface-2 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                viewMode === 'split' ? 'bg-surface text-primary shadow-xs font-semibold' : 'text-muted'
              }`}
            >
              Side-by-Side
            </button>
            <button
              type="button"
              onClick={() => setViewMode('light')}
              className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                viewMode === 'light' ? 'bg-surface text-primary shadow-xs font-semibold' : 'text-muted'
              }`}
            >
              Light Only
            </button>
            <button
              type="button"
              onClick={() => setViewMode('dark')}
              className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                viewMode === 'dark' ? 'bg-surface text-primary shadow-xs font-semibold' : 'text-muted'
              }`}
            >
              Dark Only
            </button>
          </div>
        </div>
      </div>

      {/* Screen Selector Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-border pb-1">
        {screens.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setActiveTab(s.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
              activeTab === s.id
                ? 'bg-primary text-white shadow-xs font-semibold'
                : 'text-muted hover:text-text hover:bg-surface-2'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Content Panels */}
      <div className="space-y-10">
        {/* 1. LOGIN SCREEN */}
        {(activeTab === 'all' || activeTab === 'login') && (
          <SectionWrapper title="1. Authentication Screen (Login)" id="sec-login">
            <ComparisonView viewMode={viewMode}>
              <LightPane>
                <MockLogin />
              </LightPane>
              <DarkPane>
                <MockLogin />
              </DarkPane>
            </ComparisonView>
          </SectionWrapper>
        )}

        {/* 2. DASHBOARD */}
        {(activeTab === 'all' || activeTab === 'dashboard') && (
          <SectionWrapper title="2. Dashboard Screen (Quick Actions & Recent Checks)" id="sec-dashboard">
            <ComparisonView viewMode={viewMode}>
              <LightPane>
                <MockDashboard />
              </LightPane>
              <DarkPane>
                <MockDashboard />
              </DarkPane>
            </ComparisonView>
          </SectionWrapper>
        )}

        {/* 3. RESULT DETAIL - SPAM */}
        {(activeTab === 'all' || activeTab === 'result-spam') && (
          <SectionWrapper title="3. Result Detail — Spam Prediction" id="sec-spam">
            <ComparisonView viewMode={viewMode}>
              <LightPane>
                <MockResultSpam />
              </LightPane>
              <DarkPane>
                <MockResultSpam />
              </DarkPane>
            </ComparisonView>
          </SectionWrapper>
        )}

        {/* 4. RESULT DETAIL - NOT SPAM */}
        {(activeTab === 'all' || activeTab === 'result-notspam') && (
          <SectionWrapper
            title="4. Result Detail — Not Spam (with D1 Disclaimer & Amber Link Card)"
            id="sec-notspam"
          >
            <ComparisonView viewMode={viewMode}>
              <LightPane>
                <MockResultNotSpam />
              </LightPane>
              <DarkPane>
                <MockResultNotSpam />
              </DarkPane>
            </ComparisonView>
          </SectionWrapper>
        )}

        {/* 5. HISTORY TABLE */}
        {(activeTab === 'all' || activeTab === 'history') && (
          <SectionWrapper title="5. History & Logs Table" id="sec-history">
            <ComparisonView viewMode={viewMode}>
              <LightPane>
                <MockHistory />
              </LightPane>
              <DarkPane>
                <MockHistory />
              </DarkPane>
            </ComparisonView>
          </SectionWrapper>
        )}
      </div>
    </div>
  );
}

/* ========================================================================== */
/* Wrapper Layout Helpers                                                     */
/* ========================================================================== */

function SectionWrapper({ title, id, children }) {
  return (
    <div id={id} className="space-y-3">
      <div className="flex items-center justify-between border-b border-border pb-2">
        <h2 className="text-base font-bold text-text tracking-tight">{title}</h2>
        <span className="text-[11px] text-muted">Light vs. Dark Theme</span>
      </div>
      {children}
    </div>
  );
}

function ComparisonView({ viewMode, children }) {
  const [lightChild, darkChild] = React.Children.toArray(children);

  if (viewMode === 'light') {
    return <div className="w-full">{lightChild}</div>;
  }
  if (viewMode === 'dark') {
    return <div className="w-full">{darkChild}</div>;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
      <div className="w-full">{lightChild}</div>
      <div className="w-full">{darkChild}</div>
    </div>
  );
}

function LightPane({ children }) {
  return (
    <div data-theme="light" className="w-full rounded-xl border border-[#CFD9E3] bg-[#F7F9FC] text-[#101828] p-4 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between pb-2 mb-3 border-b border-[#CFD9E3] text-[11px] font-semibold text-[#475569] uppercase tracking-wider">
        <span>☀️ Light Theme (Calm Blue #2557D6)</span>
        <span className="text-[10px] px-1.5 py-0.5 rounded bg-white border border-[#CFD9E3]">4.5:1+ WCAG AA</span>
      </div>
      {children}
    </div>
  );
}

function DarkPane({ children }) {
  return (
    <div data-theme="dark" className="w-full rounded-xl border border-[#334155] bg-[#0F1419] text-[#E6EDF5] p-4 shadow-sm overflow-hidden dark">
      <div className="flex items-center justify-between pb-2 mb-3 border-b border-[#334155] text-[11px] font-semibold text-[#9EAFC1] uppercase tracking-wider">
        <span>🌙 Dark Theme (Soft Near-Black #0F1419 · Lighter Blue #6C9BFF)</span>
        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#18202A] border border-[#334155]">4.5:1+ WCAG AA</span>
      </div>
      {children}
    </div>
  );
}

/* ========================================================================== */
/* Mock Screen Components                                                     */
/* ========================================================================== */

function MockLogin() {
  return (
    <div className="max-w-md mx-auto p-5 rounded-xl bg-surface border border-border shadow-theme space-y-4">
      <div className="text-center">
        <h3 className="text-lg font-bold text-primary tracking-tight">SplitStream Mail</h3>
        <p className="text-xs text-muted mt-0.5">Check emails for spam, with calm explanations.</p>
      </div>

      <div className="space-y-3">
        <div>
          <label className="block text-xs font-medium text-text mb-1">Email address</label>
          <input
            type="email"
            readOnly
            value="reviewer@splitstream.local"
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-text mb-1">Password</label>
          <input
            type="password"
            readOnly
            value="••••••••••••"
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
      </div>

      <Button variant="primary" className="w-full text-xs py-2">
        Log in to SplitStream
      </Button>

      <div className="pt-3 border-t border-border text-center">
        <p className="text-[11px] text-muted mb-2">Each user can see only their own records.</p>
        <div className="flex items-center justify-center gap-1.5">
          <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-primary/10 text-primary border border-primary/20">
            Admin
          </span>
          <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-info-bg text-info border border-info/20">
            Reviewer
          </span>
          <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-surface-2 text-muted border border-border">
            Student / User
          </span>
        </div>
      </div>
    </div>
  );
}

function MockDashboard() {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-bold text-text">Hello, debalinajana193</h3>
        <p className="text-xs text-muted">What would you like to check today?</p>
      </div>

      {/* 3 Compact Action Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="p-3 rounded-lg border border-border bg-surface hover:border-primary transition-colors flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-md bg-primary/10 text-primary flex items-center justify-center text-sm shrink-0">
            ✎
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-text truncate">Paste text</div>
            <div className="text-[10px] text-muted truncate">Subject and body</div>
          </div>
          <span className="text-xs text-primary font-bold">&rarr;</span>
        </div>

        <div className="p-3 rounded-lg border border-border bg-surface hover:border-primary transition-colors flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-md bg-info/10 text-info flex items-center justify-center text-sm shrink-0">
            📎
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-text truncate">Upload .eml</div>
            <div className="text-[10px] text-muted truncate">Saved RFC 822 file</div>
          </div>
          <span className="text-xs text-primary font-bold">&rarr;</span>
        </div>

        <div className="p-3 rounded-lg border border-border bg-surface hover:border-primary transition-colors flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-md bg-warning/10 text-warning flex items-center justify-center text-sm shrink-0">
            ▦
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-text truncate">Bulk CSV</div>
            <div className="text-[10px] text-muted truncate">Multiple checks at once</div>
          </div>
          <span className="text-xs text-primary font-bold">&rarr;</span>
        </div>
      </div>

      {/* Mini Recent checks table */}
      <Card title="Recent Checks" subtitle="Latest checks performed on your account">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-border text-muted">
              <th className="py-1.5 px-2 font-medium">Subject</th>
              <th className="py-1.5 px-2 font-medium">Result</th>
              <th className="py-1.5 px-2 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            <tr>
              <td className="py-1.5 px-2 font-medium text-text truncate max-w-[140px]">
                You won a lottery cash prize!
              </td>
              <td className="py-1.5 px-2">
                <Badge tone="spam">Spam</Badge>
              </td>
              <td className="py-1.5 px-2 text-right">
                <span className="text-primary font-semibold hover:underline cursor-pointer">View &rarr;</span>
              </td>
            </tr>
            <tr>
              <td className="py-1.5 px-2 font-medium text-text truncate max-w-[140px]">
                Team standup meeting tomorrow
              </td>
              <td className="py-1.5 px-2">
                <Badge tone="notspam">Not Spam</Badge>
              </td>
              <td className="py-1.5 px-2 text-right">
                <span className="text-primary font-semibold hover:underline cursor-pointer">View &rarr;</span>
              </td>
            </tr>
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function MockResultSpam() {
  return (
    <div className="space-y-3">
      {/* Result Header Badge */}
      <div className="p-3.5 rounded-xl border border-border bg-surface flex items-center justify-between">
        <div>
          <div className="text-[11px] text-muted">Analysis Result</div>
          <div className="flex items-center gap-2 mt-0.5">
            <Badge tone="spam" className="text-sm px-3 py-1 font-bold">
              Spam
            </Badge>
            <span className="text-xs text-muted font-medium">(94% confidence)</span>
          </div>
        </div>
        <span className="text-xs text-muted font-mono">Job #j109</span>
      </div>

      {/* Subject & Body */}
      <Card title="Email Content (RFC 822 Escaped)">
        <div className="p-2.5 rounded-lg bg-surface-2 border border-border text-xs space-y-1">
          <div className="font-semibold text-text">Subject: Urgent: Claim your \$1,000 lottery cash prize!</div>
          <div className="text-muted leading-relaxed">
            Congratulations! You have been selected as our winner of a \$1,000 cash prize. Click here to verify and claim your reward immediately.
          </div>
        </div>
      </Card>

      {/* Feature chart */}
      <Card title="Explanation — Influential Term Weights">
        <FeatureContributionChart features={SAMPLE_FEATURES_SPAM} />
      </Card>
    </div>
  );
}

function MockResultNotSpam() {
  return (
    <div className="space-y-3">
      {/* Result Header Badge */}
      <div className="p-3.5 rounded-xl border border-border bg-surface flex items-center justify-between">
        <div>
          <div className="text-[11px] text-muted">Analysis Result</div>
          <div className="flex items-center gap-2 mt-0.5">
            <Badge tone="notspam" className="text-sm px-3 py-1 font-bold">
              Not Spam
            </Badge>
            <span className="text-xs text-muted font-medium">(98% confidence)</span>
          </div>
        </div>
        <span className="text-xs text-muted font-mono">Job #j112</span>
      </div>

      {/* Mandatory D1 Safety Disclaimer */}
      <DisclaimerBanner variant="D1" />

      {/* Amber Link Indicators Card (Separated from Result Badge) */}
      <LinkIndicatorsCard
        links={SAMPLE_LINKS}
        linkSummary="warning"
      />

      {/* Subject & Body */}
      <Card title="Email Content">
        <div className="p-2.5 rounded-lg bg-surface-2 border border-border text-xs space-y-1">
          <div className="font-semibold text-text">Subject: Project sprint review &amp; roadmap notes</div>
          <div className="text-muted leading-relaxed">
            Hi team, please find attached the meeting notes and project timeline for next sprint. Let me know if any adjustments are needed.
          </div>
        </div>
      </Card>

      {/* Feature chart */}
      <Card title="Explanation — Influential Term Weights">
        <FeatureContributionChart features={SAMPLE_FEATURES_NOTSPAM} />
      </Card>
    </div>
  );
}

function MockHistory() {
  return (
    <div className="space-y-3">
      {/* Filter bar */}
      <div className="p-3 rounded-lg border border-border bg-surface flex flex-wrap gap-2 items-center text-xs">
        <input
          type="search"
          placeholder="Search subjects…"
          readOnly
          className="px-2.5 py-1 rounded-md border border-border bg-surface-2 text-text text-xs"
        />
        <span className="px-2 py-1 rounded border border-border bg-surface text-muted">Filter: All</span>
        <span className="px-2 py-1 rounded border border-border bg-surface text-muted">Lang: Any</span>
        <span className="ml-auto text-muted text-[11px]">4 records shown</span>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-border bg-surface overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-border bg-surface-2 text-muted">
              <th className="py-2 px-3 font-semibold">Subject</th>
              <th className="py-2 px-2 font-semibold">Source</th>
              <th className="py-2 px-2 font-semibold">Lang</th>
              <th className="py-2 px-2 font-semibold">Result</th>
              <th className="py-2 px-2 font-semibold">Date</th>
              <th className="py-2 px-3 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {SAMPLE_HISTORY.map((row) => (
              <tr key={row.id} className="hover:bg-surface-2/60 transition-colors">
                <td className="py-2 px-3 font-medium text-text truncate max-w-[160px]">{row.subject}</td>
                <td className="py-2 px-2 text-muted uppercase text-[10px]">{row.source}</td>
                <td className="py-2 px-2 font-mono text-muted uppercase text-[10px]">{row.lang}</td>
                <td className="py-2 px-2">
                  <Badge tone={row.label === 'spam' ? 'spam' : 'notspam'}>
                    {row.label === 'spam' ? 'Spam' : 'Not Spam'}
                  </Badge>
                </td>
                <td className="py-2 px-2 text-muted text-[11px]">{row.date}</td>
                <td className="py-2 px-3 text-right">
                  <span className="text-primary font-semibold hover:underline cursor-pointer">View &rarr;</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
