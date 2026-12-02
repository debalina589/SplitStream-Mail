import React, { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import RoleRoute from './RoleRoute';
import AppShell from '../components/layout/AppShell';
import ErrorBoundary from '../pages/errors/ErrorBoundary';
import Spinner from '../components/common/Spinner';

// Eagerly loaded (critical path)
import LoginPage from '../pages/auth/LoginPage';
import RegisterPage from '../pages/auth/RegisterPage';
import DashboardPage from '../pages/check/DashboardPage';
import CheckTextPage from '../pages/check/CheckTextPage';
import NotFoundPage from '../pages/errors/NotFoundPage';
import ForbiddenPage from '../pages/errors/ForbiddenPage';
import ServiceUnavailablePage from '../pages/errors/ServiceUnavailablePage';
import SessionExpiredPage from '../pages/errors/SessionExpiredPage';

// Lazy-loaded (route-level code splitting)
const UploadEmlPage = lazy(() => import('../pages/check/UploadEmlPage'));
const BulkCsvPage = lazy(() => import('../pages/check/BulkCsvPage'));
const ResultDetailPage = lazy(() => import('../pages/jobs/ResultDetailPage'));
const HistoryPage = lazy(() => import('../pages/history/HistoryPage'));
const BatchDetailPage = lazy(() => import('../pages/batches/BatchDetailPage'));
const SettingsPage = lazy(() => import('../pages/settings/SettingsPage'));
const FeedbackReviewPage = lazy(() => import('../pages/review/FeedbackReviewPage'));
const ModelVersionsPage = lazy(() => import('../pages/admin/ModelVersionsPage'));
const WorkersScalingPage = lazy(() => import('../pages/admin/WorkersScalingPage'));
const ThemePreviewPage = lazy(() => import('../pages/preview/ThemePreviewPage'));

function PageFallback() {
  return (
    <div className="py-16 flex justify-center">
      <Spinner label="Loading page…" />
    </div>
  );
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/503" element={<ServiceUnavailablePage />} />
      <Route path="/session-expired" element={<SessionExpiredPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route
            index
            element={
              <ErrorBoundary>
                <DashboardPage />
              </ErrorBoundary>
            }
          />
          <Route
            path="check/text"
            element={
              <ErrorBoundary>
                <CheckTextPage />
              </ErrorBoundary>
            }
          />
          <Route
            path="check/eml"
            element={
              <ErrorBoundary>
                <Suspense fallback={<PageFallback />}>
                  <UploadEmlPage />
                </Suspense>
              </ErrorBoundary>
            }
          />
          <Route
            path="check/bulk"
            element={
              <ErrorBoundary>
                <Suspense fallback={<PageFallback />}>
                  <BulkCsvPage />
                </Suspense>
              </ErrorBoundary>
            }
          />
          <Route
            path="jobs/:jobId"
            element={
              <ErrorBoundary>
                <Suspense fallback={<PageFallback />}>
                  <ResultDetailPage />
                </Suspense>
              </ErrorBoundary>
            }
          />
          <Route
            path="history"
            element={
              <ErrorBoundary>
                <Suspense fallback={<PageFallback />}>
                  <HistoryPage />
                </Suspense>
              </ErrorBoundary>
            }
          />
          <Route
            path="batches/:batchId"
            element={
              <ErrorBoundary>
                <Suspense fallback={<PageFallback />}>
                  <BatchDetailPage />
                </Suspense>
              </ErrorBoundary>
            }
          />
          <Route
            path="settings"
            element={
              <ErrorBoundary>
                <Suspense fallback={<PageFallback />}>
                  <SettingsPage />
                </Suspense>
              </ErrorBoundary>
            }
          />
          <Route
            path="theme-preview"
            element={
              <ErrorBoundary>
                <Suspense fallback={<PageFallback />}>
                  <ThemePreviewPage />
                </Suspense>
              </ErrorBoundary>
            }
          />
          <Route element={<RoleRoute roles={['reviewer', 'admin']} />}>
            <Route
              path="review"
              element={
                <ErrorBoundary>
                  <Suspense fallback={<PageFallback />}>
                    <FeedbackReviewPage />
                  </Suspense>
                </ErrorBoundary>
              }
            />
          </Route>
          <Route element={<RoleRoute roles={['admin']} />}>
            <Route
              path="admin/models"
              element={
                <ErrorBoundary>
                  <Suspense fallback={<PageFallback />}>
                    <ModelVersionsPage />
                  </Suspense>
                </ErrorBoundary>
              }
            />
            <Route
              path="admin/workers"
              element={
                <ErrorBoundary>
                  <Suspense fallback={<PageFallback />}>
                    <WorkersScalingPage />
                  </Suspense>
                </ErrorBoundary>
              }
            />
          </Route>
          <Route path="forbidden" element={<ForbiddenPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
