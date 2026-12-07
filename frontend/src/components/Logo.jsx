export function LogoMark({ className = 'h-9 w-9' }) {
  return (
    <svg viewBox="0 0 48 48" className={className} role="img" aria-label="Animal Care Clinic logo">
      <rect width="48" height="48" rx="12" fill="#168270" />
      <g fill="#fff">
        <ellipse cx="14.5" cy="22" rx="3.2" ry="4" transform="rotate(-18 14.5 22)" />
        <ellipse cx="21" cy="14.5" rx="3.3" ry="4.2" transform="rotate(-6 21 14.5)" />
        <ellipse cx="29.5" cy="14.5" rx="3.3" ry="4.2" transform="rotate(6 29.5 14.5)" />
        <ellipse cx="36" cy="22" rx="3.2" ry="4" transform="rotate(18 36 22)" />
        <path d="M25.2 24c-5.2 0-9.7 4.6-9.7 8.9 0 3 2.2 4.6 4.8 4.6 1.7 0 3-.8 4.9-.8s3.2.8 4.9.8c2.6 0 4.8-1.6 4.8-4.6 0-4.3-4.5-8.9-9.7-8.9z" />
      </g>
      <path d="M25.2 28v7M21.7 31.5h7" stroke="#168270" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}

export default function Logo({ light = false }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark />
      <div className="leading-tight">
        <p className={`text-sm font-semibold ${light ? 'text-white' : 'text-ink'}`}>Animal Care Clinic</p>
        <p className={`text-xs ${light ? 'text-brand-200' : 'text-muted'}`}>Management System</p>
      </div>
    </div>
  )
}