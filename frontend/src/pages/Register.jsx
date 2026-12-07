
import { useState } from 'react'
import Icon from '../components/Icon'
import { Notice } from '../components/ui'
import { Link, navigate } from '../router'
import { useAuth } from '../store/AuthContext'

export default function Register() {
  const { registerAccount } = useAuth()
  const [accountType, setAccountType] = useState('owner')

  const [f, setF] = useState({
    name: '',
    phone: '',
    email: '',
    password: '',
    confirm: '',
  })

  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const set = (k) => (e) => {
    setF((prev) => ({ ...prev, [k]: e.target.value }))
  }

  const submit = async (e) => {
    e.preventDefault()
    setError('')

    if (f.password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    if (f.password !== f.confirm) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)

    try {
      await registerAccount({
        full_name: f.name.trim(),
        email: f.email.trim(),
        password: f.password,
        phone: f.phone.trim(),
        account_type: accountType,
      })

      navigate('/dashboard')
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-page auth-register">
      <section className="auth-main">
        <form onSubmit={submit} className="auth-card auth-register-card">
          <h1>Create your account</h1>
          <p className="auth-subtitle">Choose how you will use PawCare AI.</p>

          <div className="auth-account-types" role="group" aria-label="Account type">
            <button
              type="button"
              className={`auth-account-type${accountType === 'owner' ? ' auth-account-type-selected' : ''}`}
              aria-pressed={accountType === 'owner'}
              onClick={() => setAccountType('owner')}
            >
              <strong>Animal owner</strong>
              <span>Manage my animals</span>
            </button>
            <button
              type="button"
              className={`auth-account-type${accountType === 'physician' ? ' auth-account-type-selected' : ''}`}
              aria-pressed={accountType === 'physician'}
              onClick={() => setAccountType('physician')}
            >
              <strong>Physician</strong>
              <span>Join as a general physician</span>
            </button>
          </div>

          <div className="auth-fields">
            <label className="auth-field">
              <span>Full name</span>
              <input
                className="auth-input"
                value={f.name}
                onChange={set('name')}
                placeholder="Your full name"
                autoComplete="name"
                required
              />
            </label>

            <label className="auth-field">
              <span>Email</span>
              <input
                className="auth-input"
                type="email"
                value={f.email}
                onChange={set('email')}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </label>

            <label className="auth-field">
              <span>Phone</span>
              <input
                className="auth-input"
                type="tel"
                value={f.phone}
                onChange={set('phone')}
                placeholder="+1 555 000 0000"
                autoComplete="tel"
                required
              />
            </label>

            <label className="auth-field">
              <span>Password</span>
              <input
                className="auth-input"
                type="password"
                value={f.password}
                onChange={set('password')}
                placeholder="At least 8 characters"
                autoComplete="new-password"
                minLength={8}
                required
              />
            </label>

            <label className="auth-field">
              <span>Confirm password</span>
              <input
                className="auth-input"
                type="password"
                value={f.confirm}
                onChange={set('confirm')}
                placeholder="Re-enter your password"
                autoComplete="new-password"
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
            {loading ? 'Creating account...' : accountType === 'physician' ? 'Create physician account' : 'Create account'}
          </button>

          <p className="auth-switch">
            Already registered? <Link to="/login">Sign in</Link>
          </p>
        </form>
      </section>

      <section className="auth-panel" aria-label={`PawCare AI for ${accountType === 'physician' ? 'physicians' : 'animal owners'}`}>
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
          {accountType === 'physician' ? (
            <>
              <h2>Better context<br />for every<br />patient visit.</h2>
              <p>Manage your appointments in one organized place.</p>
              <p>Keep conversations connected to each patient visit.</p>
              <p>Join PawCare AI as a general physician.</p>
            </>
          ) : (
            <>
              <h2>Care that follows<br />your animal<br />everywhere.</h2>
              <p>Register cats, dogs, cows, goats, hens and more.</p>
              <p>Keep vaccinations, surgeries and prescriptions together.</p>
              <p>Get AI guidance, then see a veterinarian you trust.</p>
            </>
          )}
        </div>

        <div className="auth-highlights">
          <span>Health records</span>
          <span>AI triage</span>
          <span>Smart reminders</span>
        </div>
      </section>
    </main>
  )
}
