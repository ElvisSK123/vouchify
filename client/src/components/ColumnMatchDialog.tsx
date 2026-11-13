import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Loader2, RotateCcw, Wand2 } from 'lucide-react'
import { COLUMN_USES, type ColumnUse, type SheetLayout } from '@/lib/batch'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { NativeSelect } from '@/components/common'

const FORMAT_LABEL: Record<SheetLayout['format'], string> = {
  standard: 'Journal voucher template',
  erp: 'Chinese ERP export (凭证明细), read automatically',
  generic: 'Columns recognised from their headings',
  unreadable: 'Columns not recognised',
}

type Row = { header: string; sample: string; use: ColumnUse; sheets: string[] }

/**
 * Shows what each Excel column was understood as and lets the person change it.
 * Headings are matched by text, so one choice applies to every sheet with that heading.
 */
export default function ColumnMatchDialog({
  open, onOpenChange, layouts, busy, custom, onApply, onReset,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  layouts: SheetLayout[]
  busy: boolean
  /** True when the current result already uses a matching chosen here */
  custom: boolean
  onApply: (mapping: Record<string, ColumnUse>) => void
  onReset: () => void
}) {
  const editable = layouts.filter((l) => l.format !== 'erp')
  const initial = useMemo(() => {
    const rows = new Map<string, Row>()
    for (const l of editable) {
      for (const c of l.columns) {
        const existing = rows.get(c.header)
        if (existing) existing.sheets.push(l.sheet)
        else rows.set(c.header, { header: c.header, sample: c.sample, use: c.use, sheets: [l.sheet] })
      }
    }
    return [...rows.values()]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layouts])
  const [rows, setRows] = useState<Row[]>(initial)
  useEffect(() => setRows(initial), [initial, open])

  const used = (u: ColumnUse) => rows.filter((r) => r.use === u).length
  const hasAmount = ['debit', 'credit', 'amount'].some((u) => used(u as ColumnUse) > 0)
  const doubles = COLUMN_USES.filter((u) => u.value !== 'detail' && u.value !== 'skip' && used(u.value) > 1)
  const multiSheet = editable.length > 1
  const erp = layouts.filter((l) => l.format === 'erp')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Column matching</DialogTitle>
          <DialogDescription>
            Vouchify reads each column by its heading. Check what each one is used for, change anything that is wrong, then read the file again.
            Every column marked as a detail is printed on the voucher.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-2 text-xs">
          {layouts.map((l) => (
            <span key={l.sheet} className="rounded-full border bg-muted px-2.5 py-1 text-muted-foreground">
              <b className="text-foreground">{l.sheet}</b> · headings on row {l.headerRow} · {FORMAT_LABEL[l.format]}
            </span>
          ))}
        </div>

        {editable.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {erp.length ? 'This file is a Chinese ERP export. Its columns are always read the same way, so there is nothing to match.' : 'No columns were found in this file.'}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-3">Excel heading</TableHead>
                  <TableHead>Example</TableHead>
                  <TableHead className="w-64">Use as</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r, i) => (
                  <TableRow key={r.header}>
                    <TableCell className="pl-3 font-medium">
                      {r.header}
                      {multiSheet && r.sheets.length < editable.length && <div className="text-xs font-normal text-muted-foreground">{r.sheets.join(', ')}</div>}
                    </TableCell>
                    <TableCell className="max-w-48 truncate text-muted-foreground" title={r.sample}>{r.sample || '—'}</TableCell>
                    <TableCell>
                      <NativeSelect
                        aria-label={`Use of column ${r.header}`}
                        value={r.use}
                        onChange={(e) => setRows((list) => list.map((x, j) => (j === i ? { ...x, use: e.target.value as ColumnUse } : x)))}
                      >
                        {COLUMN_USES.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
                      </NativeSelect>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {editable.length > 0 && (
          <div className="grid gap-2 text-sm">
            {!hasAmount && (
              <div className="flex items-start gap-2 rounded-md bg-amber-50 px-3 py-2 text-amber-900">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" /> Choose at least one amount column: Debit and Credit, or a single Amount.
              </div>
            )}
            {doubles.length > 0 && (
              <div className="flex items-start gap-2 rounded-md bg-amber-50 px-3 py-2 text-amber-900">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" /> More than one column is set to {doubles.map((d) => `“${d.label}”`).join(', ')}. Only the first one is used; the others become details.
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              No voucher number column? Rows are grouped where debits equal credits, or each row becomes its own voucher.
              A voucher with only one side (such as a payment list) gets a balancing Payment line.
            </p>
          </div>
        )}

        <DialogFooter className="gap-2 sm:justify-between">
          {custom ? (
            <Button variant="ghost" onClick={onReset} disabled={busy}>
              <RotateCcw /> Back to automatic matching
            </Button>
          ) : <span />}
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            {editable.length > 0 && (
              <Button
                disabled={busy || !hasAmount}
                onClick={() => onApply(Object.fromEntries(rows.map((r) => [r.header, r.use])))}
              >
                {busy ? <Loader2 className="animate-spin" /> : <Wand2 />} Read the file again
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
