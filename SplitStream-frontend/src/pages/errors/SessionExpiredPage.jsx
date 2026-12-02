import { Link } from 'react-router-dom';

export default function SessionExpiredPage() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center px-4">
      <div className="text-5xl mb-4" aria-hidden="true">🔒</div>
      <h1 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
        Session expired
      </h1>
      <p className="mt-3 text-gray-600 dark:text-gray-400 max-w-md">
        Your session has expired for security reasons. Please log in again to continue.
      </p>
      <div className="mt-6">
        <Link
          to="/login"
          className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-primary hover:bg-blue-700"
        >
          Log in again
        </Link>
      </div>
    </div>
  );
}
