import { useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import SplashScreen from '@/components/SplashScreen'
import { useAuth } from '@/lib/auth'
import { can } from '@/lib/format'
import AppLayout from '@/components/AppLayout'
import LoginPage from '@/pages/Login'
import ResetPasswordPage from '@/pages/ResetPassword'
import LandingPage from '@/pages/Landing'
import AboutPage from '@/pages/About'
import PrivacyPage from '@/pages/Privacy'
import TermsPage from '@/pages/Terms'
import DashboardPage from '@/pages/Dashboard'
import VouchersPage from '@/pages/Vouchers'
import VoucherFormPage from '@/pages/VoucherForm'
import VoucherDetailPage from '@/pages/VoucherDetail'
import ExcelToVoucherPage from '@/pages/ExcelToVoucher'
import ProjectsPage from '@/pages/Projects'
import ProjectDetailPage from '@/pages/ProjectDetail'
import AccountsPage from '@/pages/Accounts'
import UsersPage from '@/pages/Users'
import SettingsPage from '@/pages/Settings'
import HelpPage from '@/pages/Help'

// The loading screen stays at least this long on first open, so it reads as a brand moment rather than a flicker
const SPLASH_MIN_MS = 900

export default function App() {
  const { user, loading } = useAuth()
  const [splashTime, setSplashTime] = useState(true)
  useEffect(() => {
    const t = setTimeout(() => setSplashTime(false), SPLASH_MIN_MS)
    return () => clearTimeout(t)
  }, [])

  if (loading || splashTime) return <SplashScreen />

  if (!user) {
    return (
      <Routes>
        <Route index element={<LandingPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="privacy" element={<PrivacyPage />} />
        <Route path="terms" element={<TermsPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }

  return (
    <Routes>
      <Route path="reset-password" element={<ResetPasswordPage />} />
      <Route path="about" element={<AboutPage />} />
      <Route path="privacy" element={<PrivacyPage />} />
      <Route path="terms" element={<TermsPage />} />
      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="vouchers" element={<VouchersPage />} />
        <Route path="vouchers/new" element={can(user, 'write') ? <VoucherFormPage /> : <Navigate to="/vouchers" />} />
        <Route path="vouchers/:id" element={<VoucherDetailPage />} />
        <Route path="vouchers/:id/edit" element={can(user, 'write') ? <VoucherFormPage /> : <Navigate to="/vouchers" />} />
        <Route path="excel-to-voucher" element={<ExcelToVoucherPage />} />
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="projects/:id" element={<ProjectDetailPage />} />
        <Route path="accounts" element={<AccountsPage />} />
        <Route path="users" element={can(user, 'admin') ? <UsersPage /> : <Navigate to="/" />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="company" element={<Navigate to="/settings?tab=company" replace />} />
        <Route path="help" element={<HelpPage />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Route>
    </Routes>
  )
}
