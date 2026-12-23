export function Icon({ name, className = '' }: { name: string; className?: string }) {
  return (
    <span className={`material-symbols-outlined ${className}`} aria-hidden="true">
      {name}
    </span>
  )
}

export function Brand({ onDark = false }: { onDark?: boolean }) {
  return (
    <span className="flex items-center gap-3">
      <svg width="32" height="32" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <rect width="36" height="36" rx="10" fill={onDark ? '#282C59' : '#1B1F4B'} />
        <path d="M9.5 25V12.5L18 20L26.5 12.5V25" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M18 7L19.1 9.9L22 11L19.1 12.1L18 15L16.9 12.1L14 11L16.9 9.9Z" fill="#C9A24B" />
      </svg>
      <span className={`font-headline text-xl font-bold ${onDark ? 'text-white' : 'text-primary'}`}>מיינדו</span>
    </span>
  )
}
