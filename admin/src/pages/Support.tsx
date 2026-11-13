import { Link } from 'react-router-dom'
import { LifeBuoy, Mail, Phone } from 'lucide-react'
import { CONTACT } from '@/lib/founder'
import { EmptyState, FounderHeader, Panel } from '@/components/founder/kit'

/**
 * Vouchify has no ticket system yet, so this page says so plainly instead of showing invented tickets.
 * Customers reach the team by email and phone (shown on Help & Support and the website footer).
 */
export default function FounderSupport() {
  return (
    <div>
      <FounderHeader title="Support" description="Customer requests and their status." />
      <Panel>
        <EmptyState icon={LifeBuoy} title="No support ticket system yet">
          Customers contact Vouchify by email and phone today, so requests arrive in your inbox rather than here. When a ticket system is added,
          requests with their company, subject, priority and status will be listed on this page.
        </EmptyState>
        <div className="mx-auto grid max-w-lg gap-2 pb-4 sm:grid-cols-2">
          <a href={`mailto:${CONTACT.email}`} className="flex items-center gap-2.5 rounded-lg border border-[#E6E8E3] px-3.5 py-3 text-sm hover:border-[#C9D3E3]"><Mail className="size-4 text-[#3267D6]" /> {CONTACT.email}</a>
          <a href={`tel:${CONTACT.phone}`} className="flex items-center gap-2.5 rounded-lg border border-[#E6E8E3] px-3.5 py-3 text-sm hover:border-[#C9D3E3]"><Phone className="size-4 text-[#3267D6]" /> {CONTACT.phoneDisplay}</a>
        </div>
        <p className="pb-2 text-center text-xs text-[#8A93A3]">To see problems customers hit inside the app, use <Link to="/usage" className="text-[#3267D6] hover:underline">Usage analytics</Link> and <Link to="/system" className="text-[#3267D6] hover:underline">System monitoring</Link>.</p>
      </Panel>
    </div>
  )
}
