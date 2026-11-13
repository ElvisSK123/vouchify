import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from '@/lib/auth'
import FounderLayout from '@/components/founder/FounderLayout'
import Login from '@/pages/Login'
import Overview from '@/pages/Overview'
import Users from '@/pages/Users'
import UserDetail from '@/pages/UserDetail'
import Companies from '@/pages/Companies'
import CompanyDetail from '@/pages/CompanyDetail'
import Subscriptions from '@/pages/Subscriptions'
import Payments from '@/pages/Payments'
import Usage from '@/pages/Usage'
import System from '@/pages/System'
import Audit from '@/pages/Audit'
import Support from '@/pages/Support'
import Settings from '@/pages/Settings'

/** Vouchify Admin: the founder's separate site. Every page needs a founder account; the API checks it again on each request. */
export default function App() {
  const { user, loading } = useAuth()
  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-[#F8F9F7] text-sm text-[#5F6B7E]">Loading…</div>
  }
  if (!user) return <Login />
  return (
    <Routes>
      <Route element={<FounderLayout />}>
        <Route index element={<Overview />} />
        <Route path="users" element={<Users />} />
        <Route path="users/:id" element={<UserDetail />} />
        <Route path="companies" element={<Companies />} />
        <Route path="companies/:id" element={<CompanyDetail />} />
        <Route path="subscriptions" element={<Subscriptions />} />
        <Route path="payments" element={<Payments />} />
        <Route path="usage" element={<Usage />} />
        <Route path="system" element={<System />} />
        <Route path="audit" element={<Audit />} />
        <Route path="support" element={<Support />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
