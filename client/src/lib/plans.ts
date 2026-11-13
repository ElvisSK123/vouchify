/**
 * Vouchify subscription plans: the single place for prices, limits and features.
 * Prices are in Rwandan francs (RWF). Yearly billing gives YEARLY_DISCOUNT off and is charged once a year.
 *
 * Only list what the application does today. `soon: true` exists for a planned feature;
 * the pricing table shows it greyed out with a "Soon" tag.
 */

export const CURRENCY = 'RWF'
export const YEARLY_DISCOUNT = 0.2

export type Billing = 'monthly' | 'yearly'

export interface PlanFeature {
  text: string
  /** Shown in bold, e.g. limits */
  strong?: boolean
  soon?: boolean
}

export interface Plan {
  id: 'starter' | 'professional' | 'business' | 'enterprise'
  name: string
  description: string
  /** Monthly price in RWF; null = custom pricing */
  monthly: number | null
  features: PlanFeature[]
  cta: { label: string; kind: 'signup' | 'sales' }
  popular?: boolean
}

export const PLANS: Plan[] = [
  {
    id: 'starter',
    name: 'Starter',
    description: 'For small businesses turning their first spreadsheets into vouchers.',
    monthly: 35_000,
    cta: { label: 'Get Started', kind: 'signup' },
    features: [
      { text: '3 team members', strong: true },
      { text: '300 vouchers per month', strong: true },
      { text: 'Excel and CSV upload in any layout' },
      { text: 'Automatic voucher generation and numbering' },
      { text: 'Debit and credit balance checks' },
      { text: 'Amount in words on every voucher' },
      { text: 'PDF vouchers ready to print and sign' },
      { text: 'Manual voucher entry and editing' },
      { text: 'Email support' },
    ],
  },
  {
    id: 'professional',
    name: 'Professional',
    description: 'For finance teams that prepare, approve and pay vouchers every week.',
    monthly: 95_000,
    popular: true,
    cta: { label: 'Choose Professional', kind: 'signup' },
    features: [
      { text: '10 team members', strong: true },
      { text: '2,000 vouchers per month', strong: true },
      { text: 'Everything in Starter', strong: true },
      { text: 'Column matching for any spreadsheet' },
      { text: 'English, French and Chinese file headings' },
      { text: 'Vouchers in any currency' },
      { text: 'Flags for vouchers that need review, with the reason' },
      { text: 'Approval workflow: submit, approve, reject, pay' },
      { text: 'Accountant, Approver and Viewer roles' },
      { text: 'Bulk PDF and ZIP downloads' },
      { text: 'Voucher history: who did what, and when' },
      { text: 'Priority support' },
    ],
  },
  {
    id: 'business',
    name: 'Business',
    description: 'For organizations managing high volumes across several projects.',
    monthly: 220_000,
    cta: { label: 'Choose Business', kind: 'signup' },
    features: [
      { text: '30 team members', strong: true },
      { text: '10,000 vouchers per month', strong: true },
      { text: 'Everything in Professional', strong: true },
      { text: 'Projects with totals and their own voucher pages' },
      { text: 'Bulk approve, pay or submit selected vouchers' },
      { text: 'Every uploaded file kept and reopenable' },
      { text: 'Financial activity dashboard' },
      { text: 'Voucher register and Excel exports' },
      { text: 'Chart of accounts management' },
      { text: 'Guided onboarding for your team' },
      { text: 'Priority assistance' },
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    description: 'For groups and large organizations with specific needs.',
    monthly: null,
    cta: { label: 'Contact Sales', kind: 'sales' },
    features: [
      { text: 'Unlimited team members', strong: true },
      { text: 'Custom voucher volumes', strong: true },
      { text: 'Everything in Business', strong: true },
      { text: 'Separate workspaces for each company or subsidiary' },
      { text: 'Migration of your existing data' },
      { text: 'On-site training for your staff' },
      { text: 'Custom reports on request' },
      { text: 'Dedicated account manager' },
    ],
  },
]

/** Price shown per month for the chosen billing (yearly = monthly less the discount). */
export function pricePerMonth(plan: Plan, billing: Billing): number | null {
  if (plan.monthly == null) return null
  return billing === 'yearly' ? Math.round(plan.monthly * (1 - YEARLY_DISCOUNT)) : plan.monthly
}

/** Amount charged once a year on yearly billing. */
export function yearlyTotal(plan: Plan): number | null {
  const m = pricePerMonth(plan, 'yearly')
  return m == null ? null : m * 12
}

export const formatRwf = (n: number) => n.toLocaleString('en-US')
