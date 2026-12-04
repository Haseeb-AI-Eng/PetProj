import Icon from '../components/Icon'
import Logo, { LogoMark } from '../components/Logo'
import { Link } from '../router'

const features = [
  { icon: 'paw', title: 'Pet records', text: 'Every pet profile, treatment and prescription in one place.' },
  { icon: 'calendar', title: 'Easy appointments', text: 'Book a free slot with your doctor, with no double-booking.' },
  { icon: 'syringe', title: 'Vaccination reminders', text: 'Never miss a due date for your pet.' },
  { icon: 'sparkles', title: 'AI clinical support', text: 'Helps veterinarians review symptoms and treatment options.' },
]

const btnPrimary = 'inline-flex items-center justify-center rounded-lg bg-brand-600 px-6 py-3 text-sm font-semibold text-white hover:bg-brand-700'
const btnSecondary = 'inline-flex items-center justify-center rounded-lg border border-line bg-white px-6 py-3 text-sm font-semibold text-ink hover:bg-surface'

export default function Welcome() {
  return (
    <div className="min-h-full bg-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          <Link to="/login" className="rounded-lg px-4 py-2 text-sm font-medium text-muted hover:bg-surface hover:text-ink">Sign in</Link>
          <Link to="/register" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">Register</Link>
        </nav>
      </header>

      <section className="mx-auto max-w-6xl px-6 pb-16 pt-12 sm:pt-20">
        <div className="mx-auto max-w-2xl text-center">
          <div className="mb-6 flex justify-center"><LogoMark className="h-20 w-20" /></div>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Care for every pet, all in one place.</h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-muted">
            Book appointments, keep medical records, track vaccinations and manage billing with PetCare Clinic.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to="/register" className={btnPrimary}>Create an account</Link>
            <Link to="/login" className={btnSecondary}>Sign in</Link>
          </div>
          <p className="mt-4 text-sm text-muted">Pet owners can register here. Clinic staff accounts are created by the administrator.</p>
        </div>

        <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <div key={f.title} className="rounded-xl border border-line bg-surface p-5">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-brand-100 text-brand-700">
                <Icon name={f.icon} />
              </div>
              <h2 className="font-semibold">{f.title}</h2>
              <p className="mt-1 text-sm text-muted">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-line py-6 text-center text-sm text-muted">PetCare Clinic Management System</footer>
    </div>
  )
}