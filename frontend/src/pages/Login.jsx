import { useState } from 'react'
import Icon from '../components/Icon'
import { Button, Field, Input } from '../components/ui'
import { DEMO_USERS } from '../data/mock'
import { Link, navigate } from '../router'
import { ROLE_LABEL, useAuth } from '../store/AuthContext'

export default function Login() {
  const { login } = useAuth()
  const [role, setRole] = useState('admin')
  const [email, setEmail] = useState('admin@petcare.example')
  const [password, setPassword] = useState('password')

  const pickRole = (r) => {
    setRole(r)
    setEmail(`${r}@petcare.example`)
  }

  const submit = (e) => {
    e.preventDefault()
    login(DEMO_USERS[role])
    navigate('/dashboard')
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
          <h1 className="max-w-md text-3xl font-semibold leading-tight">One place for every pet, appointment and treatment.</h1>
          <p className="mt-4 max-w-md text-brand-200">Records, scheduling, vaccinations, billing and AI-assisted clinical support, built for clinic staff and pet owners.</p>
        </div>
        <p className="text-sm text-brand-200">Pet Clinic Management System</p>
      </div>

      <div className="flex items-center justify-center px-6 py-12">
        <form onSubmit={submit} className="w-full max-w-sm">
          <h2 className="text-2xl font-semibold tracking-tight">Sign in</h2>
          <p className="mt-1 text-sm text-muted">Choose a role to preview the system. Real authentication will be added with the backend.</p>

          <div className="mt-6 grid grid-cols-2 gap-2">
            {Object.keys(DEMO_USERS).map((r) => (
              <button
                type="button"
                key={r}
                onClick={() => pickRole(r)}
                className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                  role === r ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-line bg-white text-muted hover:bg-surface'
                }`}
              >
                {ROLE_LABEL[r]}
              </button>
            ))}
          </div>

          <div className="mt-5 space-y-4">
            <Field label="Email">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </Field>
            <Field label="Password">
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </Field>
          </div>
          <Button type="submit" className="mt-6 w-full">Sign in</Button>
                    <p className="mt-4 text-center text-sm text-muted">
            New pet owner? <Link to="/register" className="font-medium text-brand-700 hover:underline">Create an account</Link>
          </p>
        </form>
      </div>
    </div>
  )
}
