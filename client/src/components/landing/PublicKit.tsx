import { useEffect, useRef, useState, type ReactNode } from 'react'
import { motion, useInView } from 'framer-motion'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

/* Building blocks shared by the public pages (About, Privacy, Terms) on the brand blue. */

const ease = [0.22, 1, 0.36, 1] as const

/**
 * Fades content up once as it scrolls into view (skipped when the visitor prefers reduced motion).
 * Anything already scrolled to or past is shown too, so jumping to the bottom never leaves a section invisible.
 */
export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '-60px' })
  const [reached, setReached] = useState(false)
  useEffect(() => {
    if (reached) return
    const check = () => { if (ref.current && ref.current.getBoundingClientRect().top < window.innerHeight) setReached(true) }
    check()
    window.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    return () => { window.removeEventListener('scroll', check); window.removeEventListener('resize', check) }
  }, [reached])
  const show = inView || reached
  return (
    <motion.div
      ref={ref}
      className={className}
      initial={{ opacity: 0, y: 18 }}
      animate={show ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
      transition={{ duration: 0.6, delay: show && !inView ? 0 : delay, ease }}
    >
      {children}
    </motion.div>
  )
}

/** Small label above a heading, in sentence case. */
export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-[14px] font-medium text-sky-200">{children}</p>
}

export function Heading({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cn('text-3xl leading-[1.12] font-semibold tracking-[-0.025em] text-white sm:text-[2.6rem]', className)}>{children}</h2>
}

export function IconTile({ icon: Icon }: { icon: LucideIcon }) {
  return <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white"><Icon className="size-[18px]" /></span>
}
