import { Routes, Route, Link, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ProtectedRoute, GuestRoute, DashboardRedirect } from './components/ProtectedRoute'
import AppShell, { GuestLayout } from './components/AppShell'
import { buttonClass } from './components/buttonClass'
import Home from './pages/Home'
import Login from './pages/Login'
import RegisterCustomer from './pages/RegisterCustomer'
import RegisterPartner from './pages/RegisterPartner'
import CustomerDashboard from './pages/customer/Dashboard'
import CustomerProfile from './pages/customer/Profile'
import EmailInbox from './pages/customer/EmailInbox'
import CustomerQualityReports from './pages/customer/QualityReports'
import MyImpact from './pages/customer/MyImpact'
import CustomerRewards from './pages/customer/Rewards'
import CustomerSubscription from './pages/customer/Subscription'
import FoodBot from './pages/customer/FoodBot'
import PartnerQualityReports from './pages/partner/QualityReports'
import AdminQualityReports from './pages/admin/QualityReports'
import SuspendedPartners from './pages/admin/SuspendedPartners'
import PartnerDashboard from './pages/partner/Dashboard'
import BusinessAnalytics from './pages/admin/BusinessAnalytics'
import AdminDashboard from './pages/admin/Dashboard'
import Applications from './pages/admin/Applications'
import ApplicationDetail from './pages/admin/ApplicationDetail'
import AdminPartnerMap from './pages/admin/PartnerMap'
import Fraud from './pages/admin/Fraud'
import FraudDetail from './pages/admin/FraudDetail'
import Chat from './pages/Chat'

function NotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-heading">Page not found</h1>
      <Link to="/" className={buttonClass('secondary', 'mt-6')}>
        Go home
      </Link>
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route element={<GuestLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/dashboard" element={<DashboardRedirect />} />

          <Route element={<GuestRoute />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<RegisterCustomer />} />
            <Route path="/register/partner" element={<RegisterPartner />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route path="/messages" element={<Chat />} />
            <Route element={<ProtectedRoute roles={['customer']} />}>
              <Route path="/customer" element={<CustomerDashboard />} />
              <Route path="/customer/search" element={<CustomerDashboard />} />
              <Route path="/customer/map" element={<Navigate to="/customer" replace />} />
              <Route path="/customer/shops" element={<CustomerDashboard />} />
              <Route path="/customer/shops/:partnerId" element={<CustomerDashboard />} />
              <Route path="/customer/orders" element={<CustomerDashboard />} />
              <Route path="/customer/reviews" element={<CustomerDashboard />} />
              <Route path="/customer/quality-reports" element={<CustomerQualityReports />} />
              <Route path="/customer/impact" element={<MyImpact />} />
              <Route path="/customer/rewards" element={<CustomerRewards />} />
              <Route path="/customer/subscription" element={<CustomerSubscription />} />
              <Route path="/customer/foodbot" element={<FoodBot />} />
              <Route path="/customer/profile" element={<CustomerProfile />} />
              <Route path="/customer/email" element={<EmailInbox />} />
            </Route>

            <Route element={<ProtectedRoute roles={['partner']} />}>
              <Route path="/partner/email" element={<EmailInbox />} />
              <Route path="/partner" element={<PartnerDashboard />} />
              <Route path="/partner/orders" element={<PartnerDashboard />} />
              <Route path="/partner/listings" element={<PartnerDashboard />} />
              <Route path="/partner/quality-reports" element={<PartnerQualityReports />} />
              <Route path="/partner/reviews" element={<PartnerDashboard />} />
              <Route path="/partner/analytics" element={<PartnerDashboard />} />
              <Route path="/partner/profile" element={<PartnerDashboard />} />
              <Route path="/partner/history" element={<PartnerDashboard />} />
            </Route>

            <Route element={<ProtectedRoute roles={['admin']} />}>
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/admin/applications" element={<Applications />} />
              <Route path="/admin/applications/:id" element={<ApplicationDetail />} />
              <Route path="/admin/quality-reports" element={<AdminQualityReports />} />
              <Route path="/admin/suspended-partners" element={<SuspendedPartners />} />
              <Route path="/admin/analytics" element={<BusinessAnalytics />} />
              <Route path="/admin/map" element={<AdminPartnerMap />} />
              <Route path="/admin/fraud" element={<Fraud />} />
              <Route path="/admin/fraud/:id" element={<FraudDetail />} />
            </Route>
          </Route>
        </Route>
      </Routes>
    </AuthProvider>
  )
}
