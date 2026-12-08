
import { useState } from 'react'
import Icon from '../components/Icon'
import { Link } from '../router'
import { NAV_BY_ROLE, ROLE_LABEL, useAuth } from '../store/AuthContext'

const NAV = {
  dashboard: { label: 'Dashboard', icon: 'dashboard', to: '/dashboard' },
  owners: { label: 'Owners', icon: 'users', to: '/owners' },
  pets: { label: 'Animals', icon: 'paw', to: '/pets' },
  appointments: { label: 'Appointments', icon: 'calendar', to: '/appointments' },
  'farm-visits': { label: 'Farm visits', icon: 'stethoscope', to: '/farm-visits' },
  billing: { label: 'Billing', icon: 'receipt', to: '/billing' },
  vaccinations: { label: 'Vaccinations', icon: 'syringe', to: '/vaccinations' },
  staff: { label: 'Staff Management', icon: 'users', to: '/staff' },
}

export default function AppLayout({ path, children }) {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const isOwner = user?.role === 'owner'

  const items = (NAV_BY_ROLE[user.role] || [])
    .map((k) => NAV[k])
    .filter(Boolean)
    .map((item) => {
      if (!isOwner) return item
      if (item.to === '/pets') return { ...item, label: 'My animals' }
      if (item.to === '/billing') return { ...item, label: 'Invoices' }
      return item
    })

  const active = (to) =>
    path === to ||
    path.startsWith(to + '/') ||
    (to === '/appointments' && path.startsWith('/consultation'))

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className={`flex items-center gap-2.5 px-5 py-5 ${isOwner ? 'owner-brand' : ''}`}>
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
          <Icon name="paw" className="h-5 w-5" />
        </div>

        <div className="leading-tight">
          <p className="text-sm font-semibold">{isOwner ? 'PawCare AI' : 'Animal Care Clinic'}</p>
          {!isOwner && <p className="text-xs text-muted">Management System</p>}
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {items.map((it) => (
          <Link
            key={it.to}
            to={it.to}
            onClick={() => setOpen(false)}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              isOwner
                ? `owner-nav-link ${active(it.to) ? 'owner-nav-active' : ''}`
                : active(it.to)
                  ? 'bg-brand-50 text-brand-700'
                  : 'text-muted hover:bg-surface hover:text-ink'
            }`}
          >
            <Icon name={it.icon} className="h-5 w-5" />
            {it.label}
          </Link>
        ))}
      </nav>

      <div className="border-t border-line p-4">
        <div className="mb-3 flex items-center gap-3">
          <div className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold ${isOwner ? 'owner-avatar' : 'bg-brand-100 text-brand-700'}`}>
            {user.name.replace('Dr. ', '').slice(0, 1)}
          </div>

          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className={`text-xs ${isOwner ? 'owner-role' : 'text-muted'}`}>{ROLE_LABEL[user.role]}</p>
          </div>
        </div>

        <button
          onClick={logout}
          className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm ${isOwner ? 'owner-signout' : 'text-muted hover:bg-surface hover:text-ink'}`}
        >
          <Icon name="logout" className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </div>
  )

  return (
    <div className={`min-h-full lg:pl-64 ${isOwner ? 'owner-layout' : ''}`}>
      <aside className={`fixed inset-y-0 left-0 z-30 hidden w-64 border-r lg:block ${isOwner ? 'owner-sidebar' : 'border-line bg-white'}`}>
        {sidebar}
      </aside>

      {open && (
        <div
          className="fixed inset-0 z-40 lg:hidden"
          onClick={() => setOpen(false)}
        >
          <div className="absolute inset-0 bg-ink/40" />

          <aside
            className={`absolute inset-y-0 left-0 w-64 shadow-xl ${isOwner ? 'owner-sidebar' : 'bg-white'}`}
            onClick={(e) => e.stopPropagation()}
          >
            {sidebar}
          </aside>
        </div>
      )}

      <header className={`app-topbar sticky top-0 z-20 flex items-center gap-3 border-b px-4 py-3 lg:hidden ${isOwner ? 'owner-mobile-header' : 'border-line bg-white'}`}>
        <button
          onClick={() => setOpen(true)}
          className={`rounded-md p-1.5 ${isOwner ? 'owner-mobile-menu' : 'text-muted hover:bg-surface'}`}
          aria-label="Open menu"
        >
          <Icon name="menu" />
        </button>

        <span className="text-sm font-semibold">{isOwner ? 'PawCare AI' : 'Animal Care Clinic'}</span>
      </header>

      <main className={`mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8 ${isOwner ? 'owner-main' : ''}`}>
        {children}
      </main>
    </div>
  )
}
