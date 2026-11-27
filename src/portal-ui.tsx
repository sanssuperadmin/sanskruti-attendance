import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { GraduationCap, LoaderCircle } from 'lucide-react'

export type ButtonVariant = 'primary' | 'soft' | 'outline' | 'quiet' | 'danger'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  icon?: ReactNode
}

export function Button({ variant = 'primary', icon, className = '', children, ...props }: ButtonProps) {
  return (
    <button className={`ui-button ui-button--${variant} ${className}`.trim()} {...props}>
      {icon}
      <span>{children}</span>
    </button>
  )
}

export function IconButton({ label, children, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button className={`icon-action ${className}`.trim()} aria-label={label} title={label} {...props}>
      {children}
    </button>
  )
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <a className={`brand-lockup${compact ? ' brand-lockup--compact' : ''}`} href="#/dashboard" aria-label="Sanskruti Attendance home">
      <span className="brand-mark"><img src="/assets/logo.svg" alt="" /></span>
      <span className="brand-copy"><strong>Sanskruti</strong><small>STAFF WORKSPACE</small></span>
      <span className="brand-cap" aria-hidden="true"><GraduationCap /></span>
    </a>
  )
}

export function Avatar({ name, src, size = 'md' }: { name: string; src?: string | null; size?: 'sm' | 'md' | 'lg' }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'S'
  return (
    <span className={`user-avatar user-avatar--${size}`} aria-hidden="true">
      {src ? <img src={src} alt="" onError={(event) => { event.currentTarget.hidden = true }} /> : null}
      <span>{initials}</span>
    </span>
  )
}

export function LoadingState({ label = 'Loading your workspace' }: { label?: string }) {
  return (
    <div className="loading-state" role="status" aria-live="polite">
      <span className="loading-orbit"><LoaderCircle aria-hidden="true" /></span>
      <span>{label}</span>
    </div>
  )
}

export function Surface({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`surface ${className}`.trim()}>{children}</section>
}
