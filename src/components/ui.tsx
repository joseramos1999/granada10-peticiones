import { useEffect, useRef, type ReactNode } from 'react'

export function Logo({ className = '' }: { className?: string }) {
  return <img src="/logo-g10.png" alt="Granada10" width={720} height={463} className={`h-auto select-none ${className}`} />
}

export function Cover({ src, size = 48, className = '' }: { src: string; size?: number; className?: string }) {
  return src ? (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      className={`shrink-0 rounded-md bg-panel object-cover ${className}`}
      style={{ width: size, height: size }}
    />
  ) : (
    <div className={`shrink-0 rounded-md bg-panel ${className}`} style={{ width: size, height: size }} />
  )
}

/** Barra diagonal del logo, usada como marca de sección. */
export function Slash() {
  return <span aria-hidden className="mr-2 inline-block font-light text-accent">/</span>
}

export function InstagramIcon({ className = 'size-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden className={className}>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  )
}

export const formatDuration = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/** Capa modal: bloquea el scroll, cierra con Escape y enfoca el primer botón. */
export function Modal({
  children,
  onClose,
  label,
  position = 'center',
}: {
  children: ReactNode
  onClose?: () => void
  label: string
  position?: 'center' | 'bottom'
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    // Foco para lectores de pantalla y teclado, sin anillo visible al abrir.
    ref.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus({ focusVisible: false } as FocusOptions)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  return (
    <div
      className={`anim-fade fixed inset-0 z-50 flex bg-black/80 backdrop-blur-sm ${
        position === 'bottom' ? 'items-end' : 'items-center'
      } justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))]`}
      onClick={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="anim-rise w-full max-w-md rounded-2xl border border-line bg-panel p-6 shadow-2xl"
      >
        {children}
      </div>
    </div>
  )
}

export function PrimaryButton(props: React.ButtonHTMLAttributes<HTMLButtonElement> & { autoFocusMe?: boolean }) {
  const { className = '', autoFocusMe, ...rest } = props
  return (
    <button
      {...rest}
      data-autofocus={autoFocusMe ? '' : undefined}
      className={`flex min-h-13 w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 text-base font-bold text-black transition active:scale-[.98] disabled:opacity-50 ${className}`}
    />
  )
}

export function GhostButton(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { className = '', ...rest } = props
  return (
    <button
      {...rest}
      className={`flex min-h-12 w-full items-center justify-center rounded-xl px-5 text-sm font-semibold text-muted transition active:text-white ${className}`}
    />
  )
}
