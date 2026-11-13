/**
 * Vouchify subscription plans: the single place for prices, limits and features.
 * Prices are in Rwandan francs (RWF). Yearly billing gives YEARLY_DISCOUNT off and is charged once a year.
 *
 * `soon: true` marks a feature that is planned but not in the app yet; the pricing table labels it "Soon"
 * so nothing is advertised as available before it exists.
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
    description: 'For small businesses getting started with voucher automation.',
    monthly: 15_000,
    cta: { label: 'Get Started', kind: 'signup' },
    features: [
      { text: '2 team members', strong: true },
      { text: '100 vouchers per month', strong: true },
      { text: 'Excel and CSV uploads' },
      { text: 'Automatic voucher generation' },
      { text: 'Debit and credit validation' },
      { text: 'PDF downloads' },
      { text: 'Standard voucher layout' },
      { text: 'Basic support' },
    ],
  },
  {
    id: 'professional',
    name: 'Professional',
    description: 'For growing businesses and finance teams.',
    monthly: 45_000,
    popular: true,
    cta: { label: 'Choose Professional', kind: 'signup' },
    features: [
      { text: '10 team members', strong: true },
      { text: '1,000 vouchers per month', strong: true },
      { text: 'Everything in Starter', strong: true },
      { text: 'Advanced Excel column matching' },
      { text: 'English, French and Chinese file headings' },
      { text: 'Amounts in words' },
      { text: 'Voucher editing and management' },
      { text: 'Bulk PDF and ZIP downloads' },
      { text: 'Approval workflow' },
      { text: 'Voucher history' },
      { text: 'Multiple voucher templates', soon: true },
      { text: 'Priority support' },
    ],
  },
  {
    id: 'business',
    name: 'Business',
    description: 'For organizations managing larger volumes of financial transactions.',
    monthly: 100_000,
    cta: { label: 'Choose Business', kind: 'signup' },
    features: [
      { text: '25 team members', strong: true },
      { text: '5,000 vouchers per month', strong: true },
      { text: 'Everything in Professional', strong: true },
      { text: 'Role-based team permissions' },
      { text: 'Project-based voucher organization' },
      { text: 'Full approval and payment history' },
      { text: 'Financial activity dashboard' },
      { text: 'Voucher register export to Excel' },
      { text: 'Supporting document attachments', soon: true },
      { text: 'Custom voucher templates', soon: true },
      { text: 'Priority assistance' },
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    description: 'For large organizations with specialized requirements.',
    monthly: null,
    cta: { label: 'Contact Sales', kind: 'sales' },
    features: [
      { text: 'Custom team member limits', strong: true },
      { text: 'Custom voucher processing limits', strong: true },
      { text: 'Separate workspaces for each company' },
      { text: 'Advanced permissions' },
      { text: 'Dedicated onboarding' },
      { text: 'Custom reporting on request' },
      { text: 'Custom integrations', soon: true },
      { text: 'Enterprise support' },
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
