import LegalPage, { type LegalSection } from '@/components/landing/LegalPage'
import { CONTACT } from '@/components/landing/SiteFooter'

/*
 * Privacy Policy. Describes what the application really stores and where it is hosted.
 * Have it reviewed by a lawyer before relying on it; update it when providers or features change.
 */

const UPDATED = '13 November 2026'

const SECTIONS: LegalSection[] = [
  {
    id: 'who-we-are',
    title: 'Who we are',
    body: (
      <p>
        Vouchify is a journal voucher and payment application operated from Kigali, Rwanda. In this policy, “Vouchify”, “we” and “us”
        mean the Vouchify service and its operator. You can reach us at <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a> or{' '}
        <a href={`tel:${CONTACT.phone}`}>{CONTACT.phoneDisplay}</a>.
      </p>
    ),
  },
  {
    id: 'what-we-collect',
    title: 'Information we collect',
    body: (
      <>
        <p>We only collect what we need to run Vouchify for your company:</p>
        <ul>
          <li><strong>Account details:</strong> your name, email address, role and a protected (hashed) version of your password. We never store your password in readable form.</li>
          <li><strong>Google sign-in:</strong> if you sign in with Google, Google shares your name and email address with us. We do not receive your Google password.</li>
          <li><strong>Company details:</strong> company name, tax number (TIN), address, phone, email and currency that an administrator enters.</li>
          <li><strong>Financial records:</strong> the spreadsheets you upload and the vouchers, projects, accounts, amounts, payee names, bank account details and invoice details they contain or that you enter.</li>
          <li><strong>Activity history:</strong> who created, submitted, approved, rejected or paid each voucher, and when.</li>
          <li><strong>Technical information:</strong> your IP address and basic request logs, used to keep the service secure (for example, to limit repeated sign-in attempts) and to fix problems.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'how-we-use',
    title: 'How we use information',
    body: (
      <>
        <ul>
          <li>To provide Vouchify: reading your files, generating and numbering vouchers, checking balances, creating PDFs and exports.</li>
          <li>To run your company workspace: team members, roles, approvals and notifications.</li>
          <li>To keep the service and your data secure, and to prevent misuse.</li>
          <li>To provide support when you contact us, and to improve Vouchify.</li>
        </ul>
        <p>We do not sell your information, and we do not use your financial records for advertising.</p>
      </>
    ),
  },
  {
    id: 'legal-basis',
    title: 'Why we are allowed to use it',
    body: (
      <p>
        We process personal data in line with Rwanda’s Law No. 058/2021 relating to the protection of personal data and privacy. We use your
        information to perform our agreement with your company, to meet legal obligations, for our legitimate interest in keeping the service
        secure, and, where required, with your consent.
      </p>
    ),
  },
  {
    id: 'your-company-data',
    title: 'Your company’s data',
    body: (
      <p>
        The financial records in a workspace belong to that company. Each company has its own private workspace: people in one company cannot see
        another company’s data. Within a company, what each person can do depends on the role an administrator gives them.
      </p>
    ),
  },
  {
    id: 'service-providers',
    title: 'Service providers and where data is stored',
    body: (
      <>
        <p>We use trusted providers to run Vouchify. They process data only to provide their service to us:</p>
        <ul>
          <li><strong>Render</strong> hosts the application.</li>
          <li><strong>Neon</strong> hosts the database, in the European Union (Frankfurt, Germany).</li>
          <li><strong>GitHub</strong> stores our source code and keeps our private nightly database backups.</li>
          <li><strong>Google</strong> provides “Continue with Google” sign-in, if you choose to use it.</li>
          <li><strong>Resend</strong> sends emails such as password resets and notifications, when email is switched on.</li>
        </ul>
        <p>
          This means your data is stored and processed outside Rwanda. We choose providers with strong security practices. If your organisation
          requires data to stay in Rwanda, contact us before you start.
        </p>
      </>
    ),
  },
  {
    id: 'retention',
    title: 'How long we keep information',
    body: (
      <ul>
        <li>We keep your company’s data for as long as its workspace is active.</li>
        <li>When an administrator deletes the company in Settings, its members, vouchers, files, projects and accounts are permanently deleted.</li>
        <li>When a member is removed, they can no longer sign in, but their name stays on vouchers they prepared or approved, because these are accounting records.</li>
        <li>Database backups are kept for 30 days and then deleted automatically.</li>
      </ul>
    ),
  },
  {
    id: 'security',
    title: 'How we protect information',
    body: (
      <ul>
        <li>All connections use HTTPS encryption.</li>
        <li>Passwords are stored only as secure hashes.</li>
        <li>Repeated failed sign-in attempts are limited.</li>
        <li>Access inside a company is controlled by roles (Administrator, Accountant, Approver, Viewer).</li>
        <li>The database is backed up every night.</li>
      </ul>
    ),
  },
  {
    id: 'your-rights',
    title: 'Your rights',
    body: (
      <>
        <p>
          You can ask to access, correct or delete your personal data, to object to how we use it, or to receive a copy of it. You can change your
          own name and password in Settings, and administrators can export their voucher register at any time.
        </p>
        <p>
          To make a request, contact <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>. If you are not satisfied with our answer, you can
          contact Rwanda’s National Cyber Security Authority (NCSA), which supervises personal data protection.
        </p>
      </>
    ),
  },
  {
    id: 'cookies',
    title: 'Cookies and browser storage',
    body: (
      <p>
        Vouchify keeps you signed in by saving a sign-in token in your browser’s storage, and remembers small preferences such as whether the
        sidebar is collapsed. We do not use advertising or tracking cookies. If you use “Continue with Google”, Google may set its own cookies.
      </p>
    ),
  },
  {
    id: 'children',
    title: 'Children',
    body: <p>Vouchify is a business tool and is not intended for anyone under 18.</p>,
  },
  {
    id: 'changes',
    title: 'Changes to this policy',
    body: <p>We may update this policy as Vouchify changes. We will change the date at the top of this page, and tell administrators about important changes.</p>,
  },
  {
    id: 'contact',
    title: 'Contact us',
    body: (
      <p>
        Questions about privacy: <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a> or <a href={`tel:${CONTACT.phone}`}>{CONTACT.phoneDisplay}</a>,
        Kigali, Rwanda.
      </p>
    ),
  },
]

export default function PrivacyPage() {
  return (
    <LegalPage
      path="/privacy"
      title="Privacy Policy"
      updated={UPDATED}
      intro={<p>This policy explains what information Vouchify collects, how we use it, where it is stored and the choices you have.</p>}
      sections={SECTIONS}
    />
  )
}
