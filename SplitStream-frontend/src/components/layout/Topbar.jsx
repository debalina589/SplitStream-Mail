import { useAuth } from '../../store/AuthContext';
import { useTheme } from '../../store/ThemeContext';
import { useNavigate, Link } from 'react-router-dom';
import { useHealth } from '../../hooks/useHealth';
import Badge from '../common/Badge';

export default function Topbar({ onMenu }) {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const { isDegraded, isQueueDown } = useHealth();

  return (
    <header className="h-14 border-b border-gray-200 dark:border-gray-800 px-4 md:px-6 flex items-center justify-between bg-white dark:bg-gray-900 sticky top-0 z-30 transition-colors">
      <div className="flex items-center gap-3">
        {onMenu && (
          <button
            type="button"
            onClick={onMenu}
            className="md:hidden p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800 cursor-pointer"
            aria-label="Open sidebar navigation"
          >
            <span className="text-xl">☰</span>
          </button>
        )}
        <div className="flex items-center gap-2">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              isDegraded ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'
            }`}
            title={
              isQueueDown
                ? 'Queue unavailable — new checks paused'
                : isDegraded
                  ? 'System degraded'
                  : 'System operational'
            }
          />
          <span className="text-xs font-medium text-gray-500 dark:text-gray-400 hidden sm:inline">
            {isQueueDown
              ? 'Queue unavailable — checks paused'
              : isDegraded
                ? 'System Degraded'
                : 'All systems operational'}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="p-1.5 rounded-lg text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors flex items-center justify-center cursor-pointer"
        >
          {isDark ? (
            <span className="text-base" role="img" aria-hidden="true">☀️</span>
          ) : (
            <span className="text-base" role="img" aria-hidden="true">🌙</span>
          )}
        </button>

        {user && (
          <div className="flex items-center gap-2.5 text-sm">
            <span className="font-medium text-gray-800 dark:text-gray-200 hidden sm:inline text-xs">
              {user.name || user.email}
            </span>
            <Badge tone="neutral" className="capitalize text-[11px] py-0.5 px-2">
              {user.role || 'user'}
            </Badge>

            <Link
              to="/settings"
              className="text-xs text-gray-500 hover:text-primary dark:text-gray-400 dark:hover:text-primary transition-colors hidden sm:inline"
            >
              Settings
            </Link>

            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/login');
              }}
              className="text-xs font-semibold text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 hover:underline cursor-pointer ml-1"
            >
              Log out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
