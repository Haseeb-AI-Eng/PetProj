
import { useState } from 'react'
import Icon from '../components/Icon'
import { Link } from '../router'
import { NAV_BY_ROLE, ROLE_LABEL, useAuth } from '../store/AuthContext'

const NAV = {
  dashboard: { label: 'Dashboard', icon: 'dashboard', to: '/dashboard', group: 'Overview' },
  owners: { label: 'Pet Owners', icon: 'users', to: '/owners', group: 'Management' },
  pets: { label: 'Animals', icon: 'paw', to: '/pets', group: 'Management' },
  appointments: { label: 'Appointments', icon: 'calendar', to: '/appointments', group: 'Clinical' },
  'farm-visits': { label: 'Farm Visits', icon: 'stethoscope', to: '/farm-visits', group: 'Clinical' },
  vaccinations: { label: 'Vaccinations', icon: 'syringe', to: '/vaccinations', group: 'Clinical' },
  billing: { label: 'Billing & Invoices', icon: 'receipt', to: '/billing', group: 'Finance' },
  staff: { label: 'Staff Management', icon: 'users', to: '/staff', group: 'Administration' },
}

export default function AppLayout({ path, children }) {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const isOwner = user?.role === 'owner'
  const role = user?.role || 'owner'

  const items = (NAV_BY_ROLE[role] || [])
    .map((key) => NAV[key])
    .filter(Boolean)
    .map((item) => {
      if (!isOwner) return item
      if (item.to === '/pets') return { ...item, label: 'My Animals' }
      if (item.to === '/billing') return { ...item, label: 'My Invoices' }
      return item
    })

  const active = (to) =>
    path === to ||
    path.startsWith(to + '/') ||
    (to === '/appointments' && path.startsWith('/consultation'))

  const currentPage = items.find((item) => active(item.to))
  const initials = (user?.name || 'U')
    .replace(/^Dr\.\s*/i, '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()

  const brand = isOwner ? 'PawCare AI' : 'PawCare AI'
  const groups = [...new Set(items.map((item) => item.group))]

  const sidebar = (
    <div className="app-sidebar-inner">
      <Link to="/dashboard" className="app-brand" onClick={() => setOpen(false)}>
        <span className="app-brand-mark">
          <Icon name="paw" />
        </span>
        <span className="app-brand-copy">
          <strong>{brand}</strong>
          <small>{isOwner ? 'Your animal care portal' : 'Veterinary Management'}</small>
        </span>
      </Link>

      <div className="app-sidebar-label">WORKSPACE</div>

      <nav className="app-navigation">
        {groups.map((group) => (
          <div className="app-nav-group" key={group}>
            <p className="app-nav-heading">{group}</p>
            {items.filter((item) => item.group === group).map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                aria-current={active(item.to) ? 'page' : undefined}
                className={`app-nav-link ${active(item.to) ? 'app-nav-link-active' : ''}`}
              >
                <span className="app-nav-icon">
                  <Icon name={item.icon} />
                </span>
                <span>{item.label}</span>
                {active(item.to) && <span className="app-nav-indicator" />}
              </Link>
            ))}
          </div>
        ))}
      </nav>

      <div className="app-sidebar-bottom">
        <div className="app-sidebar-help">
          <span className="app-help-icon">
            <Icon name="heart" />
          </span>
          <div>
            <strong>Animal care, simplified</strong>
            <small>Manage every visit in one place</small>
          </div>
        </div>

        <div className="app-user-panel">
          <div className="app-user-avatar">{initials}</div>
          <div className="app-user-details">
            <strong>{user?.name || 'User'}</strong>
            <small>{ROLE_LABEL[role] || 'User'}</small>
          </div>
          <button
            onClick={logout}
            className="app-logout-button"
            aria-label="Sign out"
            title="Sign out"
          >
            <Icon name="logout" />
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className={`app-shell ${isOwner ? 'owner-layout' : ''}`}>
      <aside className="app-sidebar">
        {sidebar}
      </aside>

      {open && (
        <div className="app-mobile-overlay" onClick={() => setOpen(false)}>
          <aside
            className="app-sidebar app-mobile-sidebar"
            onClick={(event) => event.stopPropagation()}
          >
            {sidebar}
          </aside>
        </div>
      )}

      <div className="app-main-area">
        <header className="app-header">
          <div className="app-header-left">
            <button
              className="app-mobile-menu"
              onClick={() => setOpen(true)}
              aria-label="Open navigation"
            >
              <Icon name="menu" />
            </button>

            <div>
              <p className="app-header-eyebrow">
                {isOwner ? 'ANIMAL CARE PORTAL' : 'CLINIC WORKSPACE'}
              </p>
              <h1 className="app-header-title">
                {currentPage?.label || 'Dashboard'}
              </h1>
            </div>
          </div>

          <div className="app-header-right">
            <div className="app-header-status">
              <span className="app-status-dot" />
              <span>{isOwner ? 'Account active' : 'Workspace active'}</span>
            </div>

            <div className="app-header-profile">
              <div className="app-header-avatar">{initials}</div>
              <div>
                <strong>{user?.name || 'User'}</strong>
                <small>{ROLE_LABEL[role] || 'User'}</small>
              </div>
            </div>
          </div>
        </header>

        <main className="app-content">
          {children}
        </main>

        <footer className="app-footer">
          <span>© {new Date().getFullYear()} PawCare AI</span>
          <span>Veterinary Practice Management System</span>
        </footer>
      </div>
    </div>
  )
}
