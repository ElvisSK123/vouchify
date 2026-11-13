import { Children, isValidElement, type ReactElement, type ReactNode } from 'react'
import { Select as SelectPrimitive } from 'radix-ui'
import { CheckIcon, ChevronDownIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Radix does not allow an empty value on an item, so "" (e.g. "All statuses") travels as this. */
const EMPTY = '__empty__'

type OptionProps = { value?: string | number; disabled?: boolean; children?: ReactNode }

/** Reads <option> elements (also inside fragments, arrays and `cond && <option>`). */
function readOptions(children: ReactNode) {
  const out: { value: string; label: ReactNode; disabled: boolean }[] = []
  const walk = (nodes: ReactNode) => {
    Children.forEach(nodes, (child) => {
      if (!isValidElement(child)) return
      const el = child as ReactElement<OptionProps>
      if (el.type === 'option') out.push({ value: String(el.props.value ?? ''), label: el.props.children, disabled: Boolean(el.props.disabled) })
      else walk(el.props.children)
    })
  }
  walk(children)
  return out
}

export type SelectFieldProps = {
  value?: string | number
  onChange?: (e: { target: { value: string } }) => void
  children?: ReactNode
  className?: string
  disabled?: boolean
  required?: boolean
  name?: string
  id?: string
  'aria-label'?: string
}

/**
 * A styled dropdown with the same props as a native <select> (value, onChange(e), <option> children),
 * so every list in the app opens the same Vouchify menu instead of the browser's grey list.
 * A disabled option with an empty value (e.g. "Choose a project…") becomes the placeholder.
 */
export default function SelectField({ value, onChange, children, className, disabled, required, name, id, ...rest }: SelectFieldProps) {
  const options = readOptions(children)
  const placeholder = options.find((o) => o.value === '' && o.disabled)
  const items = options.filter((o) => o !== placeholder)
  const current = value === undefined || value === null ? '' : String(value)
  const radixValue = current === '' ? (items.some((o) => o.value === '') ? EMPTY : '') : current

  return (
    <SelectPrimitive.Root
      value={radixValue}
      onValueChange={(v) => onChange?.({ target: { value: v === EMPTY ? '' : v } })}
      disabled={disabled}
      required={required}
      name={name}
    >
      <SelectPrimitive.Trigger
        id={id}
        aria-label={rest['aria-label']}
        data-slot="select-trigger"
        className={cn(
          'flex h-8 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-input bg-card px-2.5 text-left text-sm whitespace-nowrap transition-colors outline-none',
          'hover:border-[#C9D0DB] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20 data-[state=open]:border-ring data-[state=open]:ring-3 data-[state=open]:ring-ring/20',
          'disabled:cursor-not-allowed disabled:opacity-60 data-[placeholder]:text-muted-foreground',
          className,
        )}
      >
        <span className="min-w-0 truncate"><SelectPrimitive.Value placeholder={placeholder?.label ?? 'Choose…'} /></span>
        <SelectPrimitive.Icon asChild><ChevronDownIcon className="size-4 shrink-0 text-muted-foreground" /></SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          data-slot="select-content"
          position="popper"
          sideOffset={6}
          className="z-50 max-h-[min(var(--radix-select-content-available-height),22rem)] min-w-[max(var(--radix-select-trigger-width),10rem)] overflow-hidden text-popover-foreground data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0"
        >
          <SelectPrimitive.Viewport className="max-h-[inherit]">
            {items.map((o) => (
              <SelectPrimitive.Item
                key={o.value || EMPTY}
                value={o.value === '' ? EMPTY : o.value}
                disabled={o.disabled}
                data-slot="select-item"
                className="relative flex w-full items-center rounded-md text-sm outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50"
              >
                <SelectPrimitive.ItemText>{o.label}</SelectPrimitive.ItemText>
                <span className="pointer-events-none absolute right-2.5 flex size-4 items-center justify-center">
                  <SelectPrimitive.ItemIndicator><CheckIcon className="size-4" /></SelectPrimitive.ItemIndicator>
                </span>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}
