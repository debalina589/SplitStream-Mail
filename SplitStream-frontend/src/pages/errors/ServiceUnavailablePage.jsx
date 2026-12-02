import { Link } from 'react-router-dom';

export default function ServiceUnavailablePage() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center px-4">
      <div className="text-5xl mb-4" aria-hidden="true">🔧</div>
      <h1 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
        Service temporarily unavailable
      </h1>
      <p className="mt-3 text-gray-600 dark:text-gray-400 max-w-md">
        SplitStream Mail is undergoing maintenance or the server is temporarily unreachable.
        Please try again in a few minutes.
      </p>
      <div className="mt-6 flex gap-3">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-primary hover:bg-blue-700"
        >
          Reload page
        </button>
        <Link
          to="/"
          className="inline-flex items-center px-4 py-2 border border-gray-300 dark:border-gray-700 text-sm font-medium rounded-md text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800"
        >
          Go to Dashboard
        </Link>
      </div>
    </div>
  );
}
