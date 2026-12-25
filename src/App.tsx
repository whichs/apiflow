import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { RequireAuth, AuthRedirect, RoleGate } from './components/RequireAuth';
import { SiteLayout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { MarketplacePage } from './pages/MarketplacePage';
import { ResourceDetailPage } from './pages/ResourceDetailPage';
import { RatesPage } from './pages/RatesPage';
import { HowItWorksPage } from './pages/HowItWorksPage';
import { HelpPage } from './pages/HelpPage';
import { ResellerPage } from './pages/ResellerPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { SupplierListingPage } from './pages/SupplierListingPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { AccountLayout } from './pages/account/AccountLayout';
import { AccountOverview } from './pages/account/AccountOverview';
import { AccountResources } from './pages/account/AccountResources';
import { AccountRequests } from './pages/account/AccountRequests';
import { AccountEarnings } from './pages/account/AccountEarnings';
import { AccountReferrals } from './pages/account/AccountReferrals';
import { AccountSettings } from './pages/account/AccountSettings';
import { AccountNotifications } from './pages/account/AccountNotifications';
import { AdminPage } from './pages/AdminPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<SiteLayout />}>
          <Route index element={<HomePage />} />
          <Route path="market" element={<MarketplacePage />} />
          <Route path="resources/:id" element={<ResourceDetailPage />} />
          <Route path="rates" element={<RatesPage />} />
          <Route path="how-it-works" element={<HowItWorksPage />} />
          <Route path="help" element={<HelpPage />} />
          <Route path="reseller" element={<ResellerPage />} />
          <Route
            path="login"
            element={
              <AuthRedirect>
                <LoginPage />
              </AuthRedirect>
            }
          />
          <Route
            path="register"
            element={
              <AuthRedirect>
                <RegisterPage />
              </AuthRedirect>
            }
          />
          <Route
            path="supplier/list"
            element={
              <RequireAuth>
                <RoleGate role="supplier">
                  <SupplierListingPage />
                </RoleGate>
              </RequireAuth>
            }
          />
          <Route
            path="admin"
            element={
              <RequireAuth>
                <RoleGate role="admin">
                  <AdminPage />
                </RoleGate>
              </RequireAuth>
            }
          />
          <Route
            path="account"
            element={
              <RequireAuth>
                <AccountLayout />
              </RequireAuth>
            }
          >
            <Route index element={<AccountOverview />} />
            <Route
              path="resources"
              element={
                <RoleGate role="supplier">
                  <AccountResources />
                </RoleGate>
              }
            />
            <Route path="requests" element={<AccountRequests />} />
            <Route
              path="earnings"
              element={
                <RoleGate role="supplier">
                  <AccountEarnings />
                </RoleGate>
              }
            />
            <Route
              path="referrals"
              element={
                <RoleGate role="supplier">
                  <AccountReferrals />
                </RoleGate>
              }
            />
            <Route path="settings" element={<AccountSettings />} />
            <Route path="notifications" element={<AccountNotifications />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </>
  );
}
