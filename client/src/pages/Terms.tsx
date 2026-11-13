import { Link } from 'react-router-dom'
import LegalPage, { type LegalSection } from '@/components/landing/LegalPage'
import { CONTACT } from '@/components/landing/SiteFooter'

/*
 * Terms and Conditions. Have them reviewed by a lawyer before relying on them.
 * A signed agreement with a client (e.g. price, support hours) takes priority over these general terms.
 */

const UPDATED = '13 November 2026'

const SECTIONS: LegalSection[] = [
  {
    id: 'agreement',
    title: 'Agreement',
    body: (
      <p>
        These terms apply when you or your company use Vouchify. By creating an account or using the service, you accept them. If you accept them for
        a company, you confirm that you are allowed to do so. If your company has signed a separate written agreement with us, that agreement takes
        priority where it differs from these terms.
      </p>
    ),
  },
  {
    id: 'the-service',
    title: 'The service',
    body: (
      <p>
        Vouchify helps companies turn Excel and CSV files into journal vouchers, check that debits and credits balance, run an approval workflow and
        produce PDF vouchers and exports. We may improve or change features over time.
      </p>
    ),
  },
  {
    id: 'accounts',
    title: 'Accounts and company workspaces',
    body: (
      <ul>
        <li>Each company has its own workspace. Its administrators decide who has access and what role each person has.</li>
        <li>Give accurate information and keep your password private. You are responsible for activity under your account.</li>
        <li>Tell us straight away if you think someone has used your account without permission.</li>
      </ul>
    ),
  },
  {
    id: 'your-data',
    title: 'Your data and your responsibility',
    body: (
      <>
        <p>
          Your company keeps ownership of the files and records it puts into Vouchify. You allow us to store and process them only to provide the
          service, as described in our <Link to="/privacy">Privacy Policy</Link>.
        </p>
        <p>
          Vouchify checks balances and flags possible problems, and it never changes your amounts silently. It does not replace professional
          accounting judgement: your company remains responsible for reviewing vouchers before approving or paying them, and for its accounts and tax filings.
        </p>
      </>
    ),
  },
  {
    id: 'acceptable-use',
    title: 'Acceptable use',
    body: (
      <ul>
        <li>Do not use Vouchify for anything unlawful or fraudulent.</li>
        <li>Do not try to access another company’s data, break the security of the service or overload it.</li>
        <li>Do not upload files that you have no right to use.</li>
      </ul>
    ),
  },
  {
    id: 'fees',
    title: 'Plans, fees and payment',
    body: (
      <ul>
        <li>Paid plans and prices are shown on our <Link to="/#pricing">pricing</Link> or agreed in writing. Prices are in Rwandan francs (RWF).</li>
        <li>Yearly plans are charged once a year, in advance. Monthly plans are charged each month, in advance.</li>
        <li>Any one-time setup or implementation fee is agreed in writing before work starts.</li>
        <li>Applicable taxes are added where the law requires.</li>
        <li>If payment is overdue, we may suspend access after giving notice. Your data is kept during a suspension.</li>
      </ul>
    ),
  },
  {
    id: 'availability',
    title: 'Availability, support and backups',
    body: (
      <p>
        We work to keep Vouchify available and to fix problems quickly, but we cannot promise it will never be interrupted, for example during
        maintenance. We back up the database every night. We recommend that you also export your voucher register regularly.
      </p>
    ),
  },
  {
    id: 'ending',
    title: 'Ending your use',
    body: (
      <p>
        You can stop using Vouchify at any time. An administrator can permanently delete the company and its data in Settings. We may suspend or end
        access if these terms are seriously broken, after giving notice where reasonable.
      </p>
    ),
  },
  {
    id: 'ip',
    title: 'Our software',
    body: <p>Vouchify, its design and its software belong to us. These terms give you the right to use the service, not to copy or resell it.</p>,
  },
  {
    id: 'liability',
    title: 'Limitation of liability',
    body: (
      <p>
        To the extent the law allows, we are not liable for indirect losses such as lost profits, and our total liability is limited to the fees your
        company paid us in the 12 months before the claim. Nothing in these terms limits liability that cannot be limited by law.
      </p>
    ),
  },
  {
    id: 'law',
    title: 'Governing law',
    body: <p>These terms are governed by the laws of the Republic of Rwanda. Disputes will be handled by the competent courts in Kigali, after first trying to resolve them together.</p>,
  },
  {
    id: 'changes',
    title: 'Changes and contact',
    body: (
      <p>
        We may update these terms and will change the date at the top of this page; important changes will be shared with administrators in advance.
        Questions: <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a> or <a href={`tel:${CONTACT.phone}`}>{CONTACT.phoneDisplay}</a>.
      </p>
    ),
  },
]

export default function TermsPage() {
  return (
    <LegalPage
      path="/terms"
      title="Terms and Conditions"
      updated={UPDATED}
      intro={<p>These terms explain the rules for using Vouchify, what you can expect from us and what we expect from you.</p>}
      sections={SECTIONS}
    />
  )
}
