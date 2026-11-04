import { useEffect, useRef, useState } from 'react'
import { TIER_CLASS, TIER_LABEL } from '../format.js'

export function SliceMark({ className = 'h-8 w-8' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#1c1915" />
      <path d="M16 5.5a10.5 10.5 0 1 0 9.2 5.4L16 16.2Z" fill="#f4efe6" />
      <path d="M16 5.5a10.5 10.5 0 0 1 9.2 5.4L16 16.2Z" fill="#e0b089" />
    </svg>
  )
}

export function TierBadge({ tier }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium tracking-[0.14em] uppercase ${TIER_CLASS[tier] || TIER_CLASS.unresolved}`}
    >
      {TIER_LABEL[tier] || tier}
    </span>
  )
}

export function CategoryPicker({ value, options, onChange, disabled }) {
  const [open, setOpen] = useState(false)
  const [dropUp, setDropUp] = useState(false)
  const rootRef = useRef(null)
  const buttonRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    function onPointer(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    function onKey(event) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function toggle() {
    const rect = buttonRef.current?.getBoundingClientRect()
    setDropUp(rect ? rect.bottom > window.innerHeight - 280 : false)
    setOpen((current) => !current)
  }

  return (
    <div className="relative" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={toggle}
        className="inline-flex items-center gap-1 rounded-full border border-transparent px-2 py-1 text-left text-sm hover:border-line hover:bg-white disabled:opacity-50"
      >
        {value || 'Uncategorised'}
        <span aria-hidden="true" className="text-muted">
          ▾
        </span>
      </button>
      {open && (
        <ul
          role="listbox"
          aria-label="Category"
          className={`absolute z-30 max-h-64 w-44 overflow-auto rounded-md border border-line bg-sheet py-1 shadow-sheet ${dropUp ? 'bottom-full mb-1' : 'top-full mt-1'}`}
        >
          {options.map((category) => (
            <li key={category}>
              <button
                type="button"
                role="option"
                aria-selected={category === value}
                className={`block w-full px-3 py-1.5 text-left text-sm hover:bg-paper ${category === value ? 'font-medium' : ''}`}
                onClick={() => {
                  setOpen(false)
                  onChange(category)
                }}
              >
                {category}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function Skeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div className="h-28 animate-pulse rounded-md bg-line/70" />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="h-64 animate-pulse rounded-md bg-line/70" />
        <div className="h-64 animate-pulse rounded-md bg-line/70" />
      </div>
    </div>
  )
}
