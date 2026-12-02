import { NavLink } from 'react-router-dom';
import { useAuth } from '../../store/AuthContext';
import clsx from 'clsx';

export default function Sidebar({ open, onClose }) {
  const { user } = useAuth();

  const linkClass = ({ isActive }) =>
    clsx(
      'flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors',
      isActive
        ? 'bg-primary text-white shadow-xs font-semibold'
        : 'text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-800',
    );

  const navContent = (
    <div className="flex flex-col h-full justify-between">
      <div className="space-y-3.5">
        <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-gray-800">
          <NavLink
            to="/"
            onClick={onClose}
            className="font-bold text-base text-primary tracking-tight"
          >
            SplitStream Mail
          </NavLink>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="md:hidden p-1 rounded-md text-gray-500 hover:text-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
              aria-label="Close sidebar"
            >
              ✕
            </button>
          )}
        </div>

        <nav className="flex flex-col gap-0.5">
          <NavLink to="/" end className={linkClass} onClick={onClose}>
            <span>📊</span> Dashboard
          </NavLink>

          <div className="pt-2 pb-0.5 px-2.5 text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
            Check Email
          </div>
          <NavLink to="/check/text" className={linkClass} onClick={onClose}>
            <span>✎</span> Check Text
          </NavLink>
          <NavLink to="/check/eml" className={linkClass} onClick={onClose}>
            <span>📎</span> Upload .eml
          </NavLink>
          <NavLink to="/check/bulk" className={linkClass} onClick={onClose}>
            <span>▦</span> Bulk CSV
          </NavLink>

          <div className="pt-2 pb-0.5 px-2.5 text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
            Manage
          </div>
          <NavLink to="/history" className={linkClass} onClick={onClose}>
            <span>🕒</span> History
          </NavLink>
          <NavLink to="/settings" className={linkClass} onClick={onClose}>
            <span>⚙</span> Settings
          </NavLink>
          <NavLink to="/theme-preview" className={linkClass} onClick={onClose}>
            <span>🎨</span> Theme Preview
          </NavLink>

          {(user?.role === 'reviewer' || user?.role === 'admin') && (
            <>
              <div className="pt-2 pb-0.5 px-2.5 text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                Review
              </div>
              <NavLink to="/review" className={linkClass} onClick={onClose}>
                <span>🛡</span> Review Feedback
              </NavLink>
            </>
          )}

          {user?.role === 'admin' && (
            <>
              <div className="pt-2 pb-0.5 px-2.5 text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                Admin
              </div>
              <NavLink to="/admin/models" className={linkClass} onClick={onClose}>
                <span>🤖</span> Model Versions
              </NavLink>
              <NavLink to="/admin/workers" className={linkClass} onClick={onClose}>
                <span>⚡</span> Workers &amp; Scaling
              </NavLink>
            </>
          )}
        </nav>
      </div>

      <div className="pt-3 border-t border-gray-100 dark:border-gray-800 text-[11px] text-gray-400">
        <div>SplitStream v1.0</div>
        <div className="mt-0.5">Role: <span className="capitalize font-semibold text-gray-600 dark:text-gray-300">{user?.role || 'user'}</span></div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden backdrop-blur-xs transition-opacity"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Desktop Fixed / Mobile Slide-over */}
      <aside
        className={clsx(
          'fixed inset-y-0 left-0 z-40 w-[220px] bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 p-3.5 transition-transform duration-200 ease-in-out md:static md:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full md:translate-x-0',
        )}
      >
        {navContent}
      </aside>
    </>
  );
}
