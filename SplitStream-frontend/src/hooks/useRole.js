import { useAuth } from '../store/AuthContext';

/**
 * Convenience role helper.
 * Usage:
 *   const { isAdmin, isReviewer } = useRole();
 *
 * Server enforces permissions — this is UI-only.
 */
export function useRole() {
  const { user } = useAuth();
  return {
    role: user?.role ?? 'user',
    isAdmin: user?.role === 'admin',
    isReviewer: user?.role === 'reviewer' || user?.role === 'admin',
    isUser: !user?.role || user?.role === 'user',
  };
}
