import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { AppShell } from '@/components/AppShell';
import { LoginPage } from '@/pages/LoginPage';
import { OverviewPage } from '@/pages/OverviewPage';
import { DataBarangHubPage } from '@/pages/DataBarangHubPage';
import { ItemsPage } from '@/pages/ItemsPage';
import { ItemFormPage } from '@/pages/ItemFormPage';
import { ValidationPage } from '@/pages/ValidationPage';
import { ApprovedItemsPage } from '@/pages/ApprovedItemsPage';
import { ExportPage } from '@/pages/ExportPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        if (error && typeof error === 'object' && 'status' in error) {
          const status = (error as { status: number }).status;
          if (status >= 400 && status < 500) return false;
        }
        return failureCount < 2;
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
    return <Navigate to="/barang" replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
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
                path="/ekspor"
                element={
                  <ProtectedRoute>
                    <ExportPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

export default App;
