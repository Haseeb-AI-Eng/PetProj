
import AppLayout from './layouts/AppLayout'
import Appointments from './pages/Appointments'
import Billing from './pages/Billing'
import Consultation from './pages/Consultation'
import Dashboard from './pages/Dashboard'
import FarmVisits from './pages/FarmVisits'
import Login from './pages/Login'
import Register from './pages/Register'
import Welcome from './pages/Welcome'
import Owners from './pages/Owners'
import PetDetail from './pages/PetDetail'
import Pets from './pages/Pets'
import Vaccinations from './pages/Vaccinations'
import Staff from './pages/Staff'

import { matchRoute, navigate, usePath } from './router'
import { AuthProvider, NAV_BY_ROLE, useAuth } from './store/AuthContext'
import { ClinicProvider } from './store/ClinicContext'

// `section` links a route to the sidebar permission list in AuthContext.
const routes = [
  { path: '/dashboard', section: 'dashboard', render: () => <Dashboard /> },
  { path: '/owners', section: 'owners', render: () => <Owners /> },
  { path: '/pets', section: 'pets', render: () => <Pets /> },
  { path: '/pets/:id', section: 'pets', render: ({ id }) => <PetDetail id={id} /> },
  { path: '/appointments', section: 'appointments', render: () => <Appointments /> },
  { path: '/consultation/:id', section: 'appointments', roles: ['doctor'], render: ({ id }) => <Consultation id={id} /> },
  { path: '/farm-visits', section: 'farm-visits', render: () => <FarmVisits /> },
  { path: '/billing', section: 'billing', render: () => <Billing /> },
  { path: '/vaccinations', section: 'vaccinations', render: () => <Vaccinations /> },

  // Admin-only Staff Management
  { path: '/staff', section: 'staff', roles: ['admin'], render: () => <Staff /> },
]

function Router() {
  const path = usePath()
  const { user } = useAuth()

  if (!user) {
    if (path === '/login') return <Login />
    if (path === '/register') return <Register />
    if (path !== '/') queueMicrotask(() => navigate('/'))
    return <Welcome />
  }

  if (path === '/' || path === '/login' || path === '/register') {
    queueMicrotask(() => navigate('/dashboard'))
    return null
  }

  const hit = matchRoute(routes, path)

  const allowed =
    hit &&
    NAV_BY_ROLE[user.role]?.includes(hit.route.section) &&
    (!hit.route.roles || hit.route.roles.includes(user.role))

  return (
    <AppLayout path={path}>
      {allowed ? (
        hit.route.render(hit.params)
      ) : (
        <div className="py-20 text-center">
          <h1 className="text-xl font-semibold">Page not available</h1>
          <p className="mt-2 text-sm text-muted">
            This page does not exist or your role cannot open it.
          </p>
        </div>
      )}
    </AppLayout>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <ClinicProvider>
        <Router />
      </ClinicProvider>
    </AuthProvider>
  )
}
