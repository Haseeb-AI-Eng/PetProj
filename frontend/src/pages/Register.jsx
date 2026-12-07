
import { useState } from 'react'
import Logo from '../components/Logo'
import { Button, Field, Input, Notice } from '../components/ui'
import { Link, navigate } from '../router'
import { useAuth } from '../store/AuthContext'

export default function Register() {
  const { registerOwner } = useAuth()

  const [f, setF] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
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
      await registerOwner({
        full_name: f.name.trim(),
        email: f.email.trim(),
        password: f.password,
        phone: f.phone.trim(),
        address: f.address.trim(),
      })

      navigate('/dashboard')
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="grid min-h-full lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-brand-900 p-12 text-white lg:flex">
        <Link to="/">
          <Logo light />
        </Link>

        <div>
          <h1 className="max-w-md text-3xl font-semibold leading-tight">
            Join as a pet owner.
          </h1>

          <ul className="mt-5 max-w-md space-y-2 text-brand-200">
            <li>Register your pets and keep their records safe.</li>
            <li>Book appointments with your veterinarian.</li>
            <li>See prescriptions, invoices and vaccination dates.</li>
          </ul>
        </div>

        <p className="text-sm text-brand-200">
          Pet Clinic Management System
        </p>
      </div>

      <div className="flex items-center justify-center px-6 py-10">
        <form onSubmit={submit} className="w-full max-w-sm">
          <div className="mb-6 lg:hidden">
            <Link to="/">
              <Logo />
            </Link>
          </div>

          <h2 className="text-2xl font-semibold tracking-tight">
            Create your account
          </h2>

          <p className="mt-1 text-sm text-muted">
            For pet owners. Clinic staff accounts are created by the administrator.
          </p>

          <div className="mt-6 space-y-4">
            <Field label="Full name">
              <Input
                value={f.name}
                onChange={set('name')}
                required
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Phone">
                <Input
                  value={f.phone}
                  onChange={set('phone')}
                  required
                />
              </Field>

              <Field label="Email">
                <Input
                  type="email"
                  value={f.email}
                  onChange={set('email')}
                  required
                />
              </Field>
            </div>

            <Field label="Address">
              <Input
                value={f.address}
                onChange={set('address')}
              />
            </Field>

            <Field label="Password" hint="At least 8 characters">
              <Input
                type="password"
                value={f.password}
                onChange={set('password')}
                required
              />
            </Field>

            <Field label="Confirm password">
              <Input
                type="password"
                value={f.confirm}
                onChange={set('confirm')}
                required
              />
            </Field>
          </div>

          {error && (
            <div className="mt-4">
              <Notice tone="red">{error}</Notice>
            </div>
          )}

          <Button
            type="submit"
            className="mt-6 w-full"
            disabled={loading}
          >
            {loading ? 'Creating account...' : 'Create account'}
          </Button>

          <p className="mt-4 text-center text-sm text-muted">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-brand-700 hover:underline">
              Sign in
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}
