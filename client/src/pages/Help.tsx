import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, FileSpreadsheet, FolderKanban, ReceiptText, ShieldCheck, Users } from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { roleLabels } from '@/lib/format'
import { Card } from '@/components/ui/card'
import { PageHeader, SectionTitle, StatusBadge } from '@/components/common'
import type { VoucherStatus } from '@/lib/types'

const guides = [
  { icon: FileSpreadsheet, title: 'Turn an Excel file into vouchers', to: '/excel-to-voucher', steps: ['Drop an .xlsx, .xls or .csv file on Excel to Voucher.', 'Check the column matching if Vouchify asks for it.', 'Review vouchers marked “Needs review” or “Unbalanced”.', 'Save them to Vouchers, or download PDFs or a ZIP.'] },
  { icon: ReceiptText, title: 'Create a voucher by hand', to: '/vouchers/new', steps: ['Click New voucher.', 'Choose the project, payee, payment mode and amount.', 'Add the debit and credit lines until the voucher balances.', 'Save as draft, then Submit for approval.'] },
  { icon: FolderKanban, title: 'Organise by project', to: '/projects', steps: ['Create a project with its code and cash account.', 'Every voucher belongs to one project.', 'Open a project to see its totals and all its vouchers.', 'Archive finished projects; their vouchers stay.'] },
  { icon: Users, title: 'Add your team', to: '/users', steps: ['An administrator opens Team members and clicks Add user.', 'Enter the colleague’s name, work email, role and a temporary password.', 'Give them the email and temporary password; they can change the password after signing in.', 'Remove people who leave from Team members.'] },
]

const flow: { status: VoucherStatus; text: string }[] = [
  { status: 'DRAFT', text: 'Being prepared. Can be edited or deleted.' },
  { status: 'SUBMITTED', text: 'Locked and waiting for an approver.' },
  { status: 'APPROVED', text: 'Approved; ready to pay and print without the draft mark.' },
  { status: 'PAID', text: 'Payment made. Final.' },
  { status: 'REJECTED', text: 'Sent back with a reason; the preparer corrects and resubmits.' },
  { status: 'VOID', text: 'Cancelled by an administrator; keeps its number, excluded from totals.' },
]

const roles = [
  { role: 'ADMIN' as const, text: 'Everything, plus team members, company settings and voiding.' },
  { role: 'ACCOUNTANT' as const, text: 'Creates, imports, submits and marks vouchers as paid.' },
  { role: 'APPROVER' as const, text: 'Approves or rejects submitted vouchers.' },
  { role: 'VIEWER' as const, text: 'Reads and downloads only.' },
]

const faq = [
  { q: 'Why is a voucher “Unbalanced”?', a: 'Its debit total and credit total differ. Vouchify never changes your amounts to make them match: open the voucher, check the lines in the Excel file, and correct them.' },
  { q: 'What does “Needs review” mean?', a: 'The voucher balances, but something is missing or unusual (for example no supplier, no date, or a reversed amount). The reason is listed under “rows need attention” in the file.' },
  { q: 'Can I upload the same file twice?', a: 'Yes. Saving again never creates duplicates: vouchers already saved from that file are recognised and skipped.' },
  { q: 'Which currency is used?', a: 'The currency in the file. If the file has none, your company currency from Settings → Company. You can also choose one currency for a whole file.' },
  { q: 'Can someone from another company see our vouchers?', a: 'No. Every company has its own private workspace: users, projects, files and vouchers are never shared.' },
  { q: 'What happens when a member is removed?', a: 'They can no longer sign in. Vouchers they prepared stay unchanged and keep their name, because they are accounting records.' },
]

export default function HelpPage() {
  const { user } = useAuth()
  return (
    <>
      <PageHeader crumbs={[{ label: 'Dashboard', to: '/' }, { label: 'Help & Support' }]} title="Help & Support" description="Short guides to the main tasks, how approvals work, and answers to common questions." />

      <div className="grid gap-4 md:grid-cols-2">
        {guides.map((g) => (
          <Card key={g.title} className="gap-0 p-5">
            <div className="mb-3 flex items-center gap-3">
              <span className="flex size-8 items-center justify-center rounded-md border bg-white text-primary"><g.icon className="size-4" /></span>
              <h2 className="text-sm font-semibold">{g.title}</h2>
            </div>
            <ol className="grid gap-1.5 text-sm text-muted-foreground">
              {g.steps.map((s, i) => (
                <li key={s} className="flex gap-2.5"><span className="w-5 shrink-0 text-xs font-semibold text-foreground tabular-nums">{String(i + 1).padStart(2, '0')}</span>{s}</li>
              ))}
            </ol>
            <Link to={g.to} className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">Open <ArrowRight className="size-3.5" /></Link>
          </Card>
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div>
          <SectionTitle>How a voucher moves through approval</SectionTitle>
          <Card className="gap-0 py-0">
            <ul className="divide-y">
              {flow.map((f) => (
                <li key={f.status} className="flex items-start gap-3 px-4 py-3 text-sm">
                  <span className="w-36 shrink-0"><StatusBadge status={f.status} /></span>
                  <span className="text-muted-foreground">{f.text}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
        <div>
          <SectionTitle>Roles</SectionTitle>
          <Card className="gap-0 py-0">
            <ul className="divide-y">
              {roles.map((r) => (
                <li key={r.role} className="flex items-start gap-3 px-4 py-3 text-sm">
                  <span className="w-28 shrink-0 font-medium">{roleLabels[r.role]}{user?.role === r.role && <span className="ml-1 text-xs font-normal text-primary">(you)</span>}</span>
                  <span className="text-muted-foreground">{r.text}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      <div className="mt-8">
        <SectionTitle>Questions</SectionTitle>
        <Card className="gap-0 py-0">
          {faq.map((f) => (
            <details key={f.q} className="group border-b px-4 last:border-0">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-3.5 text-sm font-medium">
                {f.q}
                <ArrowRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
              </summary>
              <p className="pb-4 text-sm text-muted-foreground">{f.a}</p>
            </details>
          ))}
        </Card>
      </div>

      <Card className="mt-8 flex-row items-start gap-4 p-5">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-md border bg-white text-primary"><ShieldCheck className="size-4" /></span>
        <div className="text-sm">
          <div className="font-semibold">Need more help?</div>
          <p className="mt-1 text-muted-foreground">
            {user?.role === 'ADMIN'
              ? 'As an administrator you manage roles in Team members and company details in Settings. For an account problem, check the member’s role and whether their account is active.'
              : 'Contact an administrator of your company: they can change your role, reset your password, or fix company settings.'}
            {' '}The <Link to="/accounts" className="font-medium text-primary hover:underline"><BookOpen className="mr-0.5 inline size-3.5" />chart of accounts</Link> lists the account codes used on vouchers.
          </p>
        </div>
      </Card>
    </>
  )
}
