import Icon from '../components/Icon'
import { Link } from '../router'

const features = [
  {
    icon: 'paw',
    title: 'Complete animal profiles',
    text: 'Keep species, breed, health details and visit history together.',
  },
  {
    icon: 'calendar',
    title: 'Appointments made simple',
    text: 'Choose a physician, a time that works and the animal who needs care.',
  },
  {
    icon: 'syringe',
    title: 'Care reminders',
    text: 'Keep vaccinations and important follow-ups on your radar.',
  },
  {
    icon: 'stethoscope',
    title: 'Veterinary support',
    text: "Keep your physician connected to your animal's health journey.",
  },
]

export default function Welcome() {
  return (
    <div className="welcome-page">
      <header className="welcome-header">
        <div className="welcome-header-inner">
          <Link to="/" className="welcome-brand">
            <span className="welcome-brand-mark"><Icon name="paw" /></span>
            <span>PawCare AI</span>
          </Link>

          <nav className="welcome-nav" aria-label="Account">
            <Link to="/login" className="welcome-signin">Sign in</Link>
            <Link to="/register" className="welcome-register">Create an account</Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="welcome-hero">
          <div className="welcome-hero-copy">
            <p className="welcome-kicker">
              <span className="welcome-kicker-dot" />
              Thoughtful care for every animal
            </p>
            <h1>Better care for<br />every companion.</h1>
            <p className="welcome-intro">
              Your animal&apos;s health journey, organized in one calm and
              dependable place. Connect care, appointments and records with
              your veterinary team.
            </p>

            <div className="welcome-hero-actions">
              <Link to="/register" className="welcome-primary-action">
                Get started
                <Icon name="arrowLeft" className="welcome-action-arrow" />
              </Link>
              <Link to="/login" className="welcome-secondary-action">
                I already have an account
              </Link>
            </div>

            <div className="welcome-trust-note">
              <span className="welcome-trust-icon"><Icon name="check" /></span>
              <span>For animal owners and veterinary professionals</span>
            </div>
          </div>

          <div className="welcome-visual" aria-label="Animal care platform preview">
            <div className="welcome-visual-rings" aria-hidden="true" />
            <div className="welcome-visual-orb welcome-visual-orb-one" aria-hidden="true" />
            <div className="welcome-visual-orb welcome-visual-orb-two" aria-hidden="true" />
            <div className="welcome-preview-card">
              <div className="welcome-preview-heading">
                <span className="welcome-preview-paw"><Icon name="paw" /></span>
                <div>
                  <span>Your animal&apos;s care</span>
                  <strong>All in one place</strong>
                </div>
                <span className="welcome-preview-status">Connected</span>
              </div>

              <div className="welcome-preview-divider" />

              <div className="welcome-preview-row">
                <span className="welcome-preview-icon welcome-preview-icon-teal"><Icon name="receipt" /></span>
                <span><strong>Health records</strong><small>Visits, treatments and prescriptions</small></span>
                <Icon name="check" className="welcome-preview-check" />
              </div>

              <div className="welcome-preview-row">
                <span className="welcome-preview-icon welcome-preview-icon-amber"><Icon name="calendar" /></span>
                <span><strong>Appointments</strong><small>Book and keep track of visits</small></span>
                <Icon name="check" className="welcome-preview-check" />
              </div>

              <div className="welcome-preview-row">
                <span className="welcome-preview-icon welcome-preview-icon-green"><Icon name="syringe" /></span>
                <span><strong>Care reminders</strong><small>Stay on top of vaccinations</small></span>
                <Icon name="check" className="welcome-preview-check" />
              </div>

              <div className="welcome-preview-footer">
                <Icon name="stethoscope" />
                <span>Care coordinated with your veterinary team</span>
              </div>
            </div>
            <span className="welcome-visual-caption">A little more peace of mind, every day.</span>
          </div>
        </section>

        <section className="welcome-features" aria-labelledby="welcome-features-title">
          <div className="welcome-section-heading">
            <p className="welcome-kicker">Care, connected</p>
            <h2 id="welcome-features-title">Everything your animal needs, in one place.</h2>
            <p>Simple tools for the everyday moments and the important ones.</p>
          </div>

          <div className="welcome-feature-grid">
            {features.map((feature) => (
              <article className="welcome-feature-card" key={feature.title}>
                <span className="welcome-feature-icon"><Icon name={feature.icon} /></span>
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="welcome-footer">
        <span>© PawCare AI</span>
        <span>Physicians can register directly; administrator and receptionist accounts are managed by the clinic.</span>
        <Link to="/login">Clinic staff sign in</Link>
      </footer>
    </div>
  )
}
