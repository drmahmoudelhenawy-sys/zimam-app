import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import Layout from './components/layout/Layout';
import { useAuth } from './context/AuthContext';

import Dashboard from './pages/Dashboard';
import Clients from './pages/Clients';
import ClientDetail from './pages/ClientDetail';
import Debts from './pages/Debts';
import Reports from './pages/Reports';
import Explorer from './pages/Explorer';
import Invoices from './pages/Invoices';
import InvoiceDetail from './pages/InvoiceDetail';
import Negotiations from './pages/Negotiations';
import NegotiationDetail from './pages/NegotiationDetail';
import Pricing from './pages/Pricing';
import Settings from './pages/Settings';
import AdminTools from './pages/AdminTools';
import Login from './pages/Login';
import { ErrorBoundary } from './components/ui/ErrorBoundary';

const ProtectedRoute = () => {
    const { currentUser } = useAuth();
    if (!currentUser) return <Navigate to="/login" replace />;
    return <Outlet />;
};

const AuthRoute = () => {
    const { currentUser } = useAuth();
    if (currentUser) return <Navigate to="/" replace />;
    return <Outlet />;
};

function App() {
  return (
    <BrowserRouter>
      <Routes>
        
        <Route element={<AuthRoute />}>
           <Route path="/login" element={<Login />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<Layout />}>
            <Route index element={<ErrorBoundary><Dashboard /></ErrorBoundary>} />
            <Route path="clients" element={<Clients />} />
            <Route path="clients/:id" element={<ClientDetail />} />
            <Route path="debts" element={<Debts />} />
            <Route path="reports" element={<ErrorBoundary><Reports /></ErrorBoundary>} />
            <Route path="explorer" element={<Explorer />} />
            <Route path="negotiations" element={<Negotiations />} />
            <Route path="negotiations/:id" element={<NegotiationDetail />} />
            <Route path="pricing" element={<Pricing />} />
            <Route path="invoices" element={<Invoices />} />
            <Route path="invoices/:id" element={<InvoiceDetail />} />
            <Route path="admin" element={<AdminTools />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Route>

      </Routes>
    </BrowserRouter>
  );
}

export default App;

