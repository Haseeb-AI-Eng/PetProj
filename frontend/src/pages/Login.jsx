
import { useState } from 'react'
import Icon from '../components/Icon'
import { Button, Field, Input, Notice } from '../components/ui'
import { Link, navigate } from '../router'
import { useAuth } from '../store/AuthContext'

export default function Login() {
  const { loginWithCredentials } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('owner')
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
    <div className="grid min-h-full lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-brand-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10">
            <Icon name="paw" className="h-5 w-5" />
          </div>
          <span className="font-semibold">PetCare Clinic</span>
        </div>

        <div>
          <h1 className="max-w-md text-3xl font-semibold leading-tight">
            One place for every pet, appointment and treatment.
          </h1>
          <p className="mt-4 max-w-md text-brand-200">
            Records, scheduling, vaccinations, billing and AI-assisted clinical support, built for clinic staff and pet owners.
          </p>
        </div>

        <p className="text-sm text-brand-200">Pet Clinic Management System</p>
      </div>

      <div className="flex items-center justify-center px-6 py-12">
        <form onSubmit={submit} className="w-full max-w-sm">
          <h2 className="text-2xl font-semibold tracking-tight">Sign in</h2>
          <p className="mt-1 text-sm text-muted">
            Sign in to access your PetCare Clinic account.
          </p>

          <div className="mt-5 space-y-4">
            <Field label="Account Type">
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100"
                required
              >
                <option value="owner">Pet Owner</option>
                <option value="receptionist">Receptionist</option>
                <option value="doctor">Veterinarian</option>
                <option value="admin">Administrator</option>
              </select>
            </Field>

            <Field label="Email">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                required
              />
            </Field>

            <Field label="Password">
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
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
            {loading ? 'Signing in...' : 'Sign in'}
          </Button>

          <p className="mt-4 text-center text-sm text-muted">
            New pet owner?{' '}
            <Link to="/register" className="font-medium text-brand-700 hover:underline">
              Create an account
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}
