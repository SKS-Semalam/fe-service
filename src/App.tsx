import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { AppShell } from '@/components/AppShell';

const LoginPage = lazy(() => import('@/pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const ForgotPasswordPage = lazy(() =>
  import('@/pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);
const OverviewPage = lazy(() =>
  import('@/pages/OverviewPage').then((m) => ({ default: m.OverviewPage }))
);
const DataBarangHubPage = lazy(() =>
  import('@/pages/DataBarangHubPage').then((m) => ({ default: m.DataBarangHubPage }))
);
const ItemsPage = lazy(() => import('@/pages/ItemsPage').then((m) => ({ default: m.ItemsPage })));
const ItemFormPage = lazy(() =>
  import('@/pages/ItemFormPage').then((m) => ({ default: m.ItemFormPage }))
);
const ValidationPage = lazy(() =>
  import('@/pages/ValidationPage').then((m) => ({ default: m.ValidationPage }))
);
const ApprovedItemsPage = lazy(() =>
  import('@/pages/ApprovedItemsPage').then((m) => ({ default: m.ApprovedItemsPage }))
);
const OrdersPage = lazy(() =>
  import('@/pages/OrdersPage').then((m) => ({ default: m.OrdersPage }))
);
const ExportPage = lazy(() =>
  import('@/pages/ExportPage').then((m) => ({ default: m.ExportPage }))
);

function RouteFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-[13px] text-[#64748B]">
      Memuat halaman…
    </div>
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        if (error && typeof error === 'object' && 'status' in error) {
          const status = (error as { status: number }).status;
          if (status >= 400 && status < 500) return false;
        }
        return failureCount < 3;
      },
      refetchOnWindowFocus: true,
    },
  },
});

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <AppShell>{children}</AppShell>;
}

function PublicOnlyRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route
                  path="/login"
                  element={
                    <PublicOnlyRoute>
                      <LoginPage />
                    </PublicOnlyRoute>
                  }
                />
                <Route
                  path="/forgot-password"
                  element={
                    <PublicOnlyRoute>
                      <ForgotPasswordPage />
                    </PublicOnlyRoute>
                  }
                />
                <Route
                  path="/"
                  element={
                    <ProtectedRoute>
                      <OverviewPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/barang"
                  element={
                    <ProtectedRoute>
                      <DataBarangHubPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/barang/masuk"
                  element={
                    <ProtectedRoute>
                      <ItemsPage mode="incoming" />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/barang/baru"
                  element={
                    <ProtectedRoute>
                      <ItemFormPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/barang/:id/edit"
                  element={
                    <ProtectedRoute>
                      <ItemFormPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/barang/validasi"
                  element={
                    <ProtectedRoute>
                      <ValidationPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/barang/validasi/:id"
                  element={
                    <ProtectedRoute>
                      <ValidationPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/barang/disetujui"
                  element={
                    <ProtectedRoute>
                      <ApprovedItemsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/orders"
                  element={
                    <ProtectedRoute>
                      <OrdersPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/ekspor"
                  element={
                    <ProtectedRoute>
                      <ExportPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

export default App;
