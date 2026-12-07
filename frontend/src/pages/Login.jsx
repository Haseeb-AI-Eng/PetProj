import { useState } from 'react'
import Icon from '../components/Icon'
import { Notice } from '../components/ui'
import { Link, navigate } from '../router'
import { useAuth } from '../store/AuthContext'

export default function Login() {
  const { loginWithCredentials } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('owner')
  const [staffMode, setStaffMode] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      await loginWithCredentials(email.trim(), password, role)
      navigate('/dashboard')
    } catch (err) {
      setError(err.message || 'Login failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-page auth-login">
      <section className="auth-panel" aria-label="About PawCare AI">
        <div className="auth-rings" aria-hidden="true" />
        <div className="auth-orbs" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </div>

        <Link to="/" className="auth-brand">
          <span className="auth-brand-mark"><Icon name="paw" /></span>
          <span>PawCare AI</span>
        </Link>

        <div className="auth-promo">
          <h1>Every patient&apos;s<br />story, in one place.</h1>
          <p>
            Medical records, AI health guidance, appointments and billing for
            owners, clinics and veterinarians.
          </p>
        </div>

        <div className="auth-highlights">
          <span>Health records</span>
          <span>AI triage</span>
          <span>Smart reminders</span>
        </div>
      </section>

      <section className="auth-main">
        <form onSubmit={submit} className="auth-card auth-login-card">
          <h2>Welcome back</h2>
          <p className="auth-subtitle">
            {staffMode
              ? 'Sign in to your clinic staff account.'
              : role === 'doctor'
                ? 'Sign in to manage appointments and AI consultations.'
                : 'Sign in to manage your animals and appointments.'}
          </p>

          <div className="auth-fields">
            <div>
              <label className="auth-field">
                <span>{staffMode ? 'Clinic staff role' : 'Sign in as'}</span>
                <select
                  className="auth-input"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  required
                >
                  {staffMode ? (
                    <>
                      <option value="receptionist">Receptionist</option>
                      <option value="admin">Administrator</option>
                    </>
                  ) : (
                    <>
                      <option value="owner">Animal owner</option>
                      <option value="doctor">Physician</option>
                    </>
                  )}
                </select>
              </label>
              <button
                type="button"
                className="auth-staff-toggle"
                onClick={() => {
                  setStaffMode((current) => !current)
                  setRole(staffMode ? 'owner' : 'receptionist')
                }}
              >
                {staffMode ? 'Back to owner or physician sign in' : 'Clinic staff sign in'}
              </button>
            </div>

            <label className="auth-field">
              <span>Email</span>
              <input
                className="auth-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </label>

            <label className="auth-field">
              <span>Password</span>
              <input
                className="auth-input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
              />
            </label>
          </div>

          {error && (
            <div className="auth-error">
              <Notice tone="red">{error}</Notice>
            </div>
          )}

          <button type="submit" className="auth-submit" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign in'}
          </button>

          <p className="auth-switch">
            New to PawCare AI?{' '}
            <Link to="/register">Create an account</Link>
          </p>
        </form>
      </section>
    </main>
  )
}
