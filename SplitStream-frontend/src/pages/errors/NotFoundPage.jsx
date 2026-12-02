import React from 'react';
import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <h1 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
        We couldn't find that page
      </h1>
      <p className="mt-2 text-gray-600 dark:text-gray-400">
        It may have been deleted, or it isn't in your account.
      </p>
      <div className="mt-6 flex gap-3">
        <Link
          to="/"
          className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-primary hover:bg-blue-700"
        >
          Go to Dashboard
        </Link>
        <Link
          to="/history"
          className="inline-flex items-center px-4 py-2 border border-gray-300 dark:border-gray-700 text-sm font-medium rounded-md text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800"
        >
          View history
        </Link>
      </div>
    </div>
  );
}

