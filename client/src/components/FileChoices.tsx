import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { api } from '@/lib/api'
import type { Account } from '@/lib/types'
import type { AccountChoice, ChoiceValues, Choices, Grouping } from '@/lib/batch'
import { NativeSelect } from '@/components/common'

const GROUPINGS: { value: Grouping; label: string }[] = [
  { value: 'auto', label: 'Automatic' },
  { value: 'row', label: 'One voucher per row' },
  { value: 'date', label: 'One voucher per date' },
  { value: 'supplier', label: 'One voucher per supplier' },
  { value: 'all', label: 'All rows in one voucher' },
]

const key = (a: AccountChoice | null | undefined) => (a ? `${a.code}|${a.name}` : '')

/**
 * Settings for files without voucher numbers or accounts (payment lists, bank and mobile-money statements):
 * how rows become vouchers, the account for the lines and the account paid from. A quiet bar, not a warning:
 * Vouchify's choice is already filled in and the customer changes it only if they want to.
 */
export default function FileChoices({ choices, value, disabled, onChange }: {
  choices: Choices
  value: ChoiceValues
  disabled?: boolean
  onChange: (next: ChoiceValues) => void
}) {
  const accounts = useQuery({ queryKey: ['accounts'], queryFn: () => api<Account[]>('/accounts') })
  const list = (accounts.data ?? []).filter((a) => a.active).sort((a, b) => a.code.localeCompare(b.code))
  const byKey = new Map(list.map((a) => [key(a), { code: a.code, name: a.name }]))

  // Account picker that also keeps a chosen account that is no longer in the list
  const accountSelect = (label: string, current: AccountChoice | null | undefined, empty: string, set: (a: AccountChoice | null) => void) => (
    <NativeSelect aria-label={label} className="h-9 w-full text-sm" value={key(current)} disabled={disabled} onChange={(e) => set(byKey.get(e.target.value) ?? null)}>
      <option value="">{empty}</option>
      {current && !byKey.has(key(current)) && <option value={key(current)}>{current.code} · {current.name}</option>}
      {list.map((a) => <option key={a.id} value={key(a)}>{a.code} · {a.name}</option>)}
    </NativeSelect>
  )

  const fields: { label: string; control: React.ReactNode }[] = []
  if (choices.grouping) {
    fields.push({
      label: 'Vouchers',
      control: (
        <NativeSelect aria-label="How rows become vouchers" className="h-9 w-full text-sm" value={value.grouping ?? 'auto'} disabled={disabled}
          onChange={(e) => onChange({ ...value, grouping: e.target.value as Grouping })}>
          {GROUPINGS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
        </NativeSelect>
      ),
    })
  }
  if (choices.lineAccount) {
    fields.push({ label: 'Account for each line', control: accountSelect('Account for each line', value.lineAccount, 'Supplier or description', (a) => onChange({ ...value, lineAccount: a })) })
  }
  if (choices.paidFrom) {
    fields.push({ label: 'Paid from', control: accountSelect('Paid from', value.paidFrom, 'Choose bank, cash or mobile money', (a) => onChange({ ...value, paidFrom: a })) })
  }
  if (!fields.length) return null

  return (
    <div className="rounded-lg border px-4 py-3">
      <div className="grid gap-3 sm:grid-cols-3">
        {fields.map((f) => (
          <label key={f.label} className="grid gap-1 text-xs font-medium text-muted-foreground">
            {f.label}
            {f.control}
          </label>
        ))}
      </div>
      {(choices.lineAccount || choices.paidFrom) && !accounts.isLoading && list.length === 0 && (
        <p className="mt-2 text-xs text-muted-foreground">
          Accounts come from your <Link to="/accounts" className="font-medium text-primary underline underline-offset-4">Chart of accounts</Link>.
        </p>
      )}
    </div>
  )
}
