import React from 'react';
import PageHeader from '../../components/layout/PageHeader';
import { useAuth } from '../../store/AuthContext';
import { useTheme } from '../../store/ThemeContext';
import Card from '../../components/common/Card';

export default function SettingsPage() {
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();

  return (
    <div className="max-w-3xl space-y-4">
      <PageHeader
        title="Settings & Preferences"
        description="Manage your account profile, appearance theme, and privacy preferences."
      />

      {/* Appearance Theme */}
      <Card title="Appearance Theme" subtitle="Choose your preferred color theme">
        <div className="grid grid-cols-3 gap-3">
          {[
            { id: 'light', label: 'Light', icon: '☀️', desc: 'Clean light background' },
            { id: 'dark', label: 'Dark', icon: '🌙', desc: 'Comfortable in low light' },
            { id: 'system', label: 'System', icon: '💻', desc: 'Matches device settings' },
          ].map((opt) => {
            const isSelected = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTheme(opt.id)}
                className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'border-primary bg-primary/5 dark:bg-primary/10 ring-2 ring-primary/30'
                    : 'border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700 bg-white dark:bg-gray-900'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-lg">{opt.icon}</span>
                  {isSelected && (
                    <span className="text-xs font-semibold text-primary">Active</span>
                  )}
                </div>
                <div className="font-semibold text-sm text-gray-900 dark:text-gray-100">
                  {opt.label}
                </div>
                <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                  {opt.desc}
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Profile */}
      <Card title="Profile Information" subtitle="Your account details">
        <div className="text-sm divide-y divide-gray-100 dark:divide-gray-800">
          <div className="py-2 flex items-center justify-between">
            <span className="text-gray-500">Name</span>
            <span className="font-medium text-gray-900 dark:text-gray-100">{user?.name || '—'}</span>
          </div>
          <div className="py-2 flex items-center justify-between">
            <span className="text-gray-500">Email</span>
            <span className="font-medium text-gray-900 dark:text-gray-100">{user?.email}</span>
          </div>
          <div className="py-2 flex items-center justify-between">
            <span className="text-gray-500">Role</span>
            <span className="font-medium capitalize text-gray-900 dark:text-gray-100">{user?.role}</span>
          </div>
        </div>
      </Card>
    </div>
  );
}
