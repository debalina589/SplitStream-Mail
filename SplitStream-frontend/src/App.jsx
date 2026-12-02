import React from 'react';
import AppRoutes from './routes/AppRoutes';
import ErrorBoundary from './pages/errors/ErrorBoundary';
import OfflineBanner from './components/common/OfflineBanner';

export default function App() {
  return (
    <ErrorBoundary>
      <AppRoutes />
      <OfflineBanner />
    </ErrorBoundary>
  );
}
