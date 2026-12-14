
import {
  Badge,
  Card,
  CardHeader,
  PageHeader,
  PetAvatar,
  StatCard,
  Table,
  Td,
  statusTone,
} from '../components/ui'

import { animalSpeciesLabel, countAnimals } from '../data/petOptions'
import {
  ageText,
  daysUntil,
  fmtDate,
  money,
  today,
} from '../lib/format'
import { Link } from '../router'
import { useAuth } from '../store/AuthContext'
import { invoiceTotal } from '../store/ClinicContext'
import { useScoped } from '../store/useScoped'

const QuickAction = ({ to, icon, title, description }) => (
  <Link
    to={to}
    className="group flex h-full items-center gap-3 rounded-2xl border border-line bg-white p-4 transition-all duration-200 hover:-translate-y-1 hover:border-brand-300 hover:shadow-lg"
  >
    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-2xl transition group-hover:bg-brand-100">
      {icon}
    </div>
    <div className="min-w-0 flex-1">
      <p className="font-semibold text-ink group-hover:text-brand-700">
        {title}
      </p>
      <p className="mt-1 text-xs leading-5 text-muted">{description}</p>
    </div>
    <span className="text-lg text-muted transition group-hover:translate-x-1 group-hover:text-brand-700">
      →
    </span>
  </Link>
)

const SectionHeading = ({ title, subtitle, action }) => (
  <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
    <div>
      <h2 className="text-lg font-bold tracking-tight text-ink">{title}</h2>
      {subtitle && (
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
      )}
    </div>
    {action}
  </div>
)

const MetricCard = ({
  label,
  value,
  detail,
  icon,
  accent = 'brand',
}) => {
  const accents = {
    brand: 'bg-brand-50 text-brand-700',
    blue: 'bg-blue-50 text-blue-700',
    amber: 'bg-amber-50 text-amber-700',
    violet: 'bg-violet-50 text-violet-700',
  }

  return (
    <Card className="relative overflow-hidden p-5 transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted">{label}</p>
          <p className="mt-3 break-words text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {value}
          </p>
          <p className="mt-2 text-xs text-muted">{detail}</p>
        </div>

        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-xl ${accents[accent] || accents.brand}`}>
          {icon}
        </div>
      </div>
      <div className="absolute bottom-0 left-0 h-1 w-full bg-brand-50">
        <div className="h-full w-2/3 rounded-r-full bg-brand-500" />
      </div>
    </Card>
  )
}

const EmptyMessage = ({ children }) => (
  <div className="py-8 text-center text-sm text-muted">{children}</div>
)

export default function Dashboard() {
  const { user } = useAuth()
  const c = useScoped()
  const t = today()
  const isOwner = user?.role === 'owner'

  const isCancelled = (status) =>
    String(status || '').toLowerCase() === 'cancelled'

  const isPending = (status) =>
    String(status || '').toLowerCase() === 'pending'

  const isCompleted = (status) =>
    String(status || '').toLowerCase() === 'completed'

  const todays = c.appointments
    .filter((a) => a.date === t)
    .sort((a, b) => (a.time || '').localeCompare(b.time || ''))

  const upcoming = c.appointments
    .filter((a) => a.date >= t && !isCancelled(a.status))
    .sort((a, b) =>
      (a.date + (a.time || '')).localeCompare(
        b.date + (b.time || ''),
      ),
    )

  const dueSoon = c.vaccinations
    .filter((v) => {
      if (!v.nextDue) return false
      return daysUntil(v.nextDue) <= 30
    })
    .sort((a, b) => a.nextDue.localeCompare(b.nextDue))

  const revenue = c.invoices.reduce(
    (sum, invoice) => sum + (Number(invoice.paid) || 0),
    0,
  )

  const outstanding = c.invoices.reduce(
    (sum, invoice) =>
      sum +
      Math.max(
        0,
        invoiceTotal(invoice) - (Number(invoice.paid) || 0),
      ),
    0,
  )

  const invoiceValue = c.invoices.reduce(
    (sum, invoice) => sum + invoiceTotal(invoice),
    0,
  )

  const collectionRate =
    invoiceValue > 0
      ? Math.min(100, Math.round((revenue / invoiceValue) * 100))
      : 0

  const speciesData = Object.values(
    c.pets.reduce((result, animal) => {
      const name = animalSpeciesLabel(animal) || 'Other'

      if (!result[name]) {
        result[name] = { name, count: 0 }
      }

      result[name].count += Number(animal.animalCount) || 1
      return result
    }, {}),
  ).sort((a, b) => b.count - a.count)

  const maxSpecies = Math.max(
    ...speciesData.map((item) => item.count),
    1,
  )

  const statusCounts = c.appointments.reduce((result, appointment) => {
    const status = appointment.status || 'Unknown'
    result[status] = (result[status] || 0) + 1
    return result
  }, {})

  const pendingAppointments = c.appointments.filter(
    (a) => isPending(a.status),
  ).length

  const completedAppointments = c.appointments.filter(
    (a) => isCompleted(a.status),
  ).length

  const canManageOwners =
    user?.role === 'admin' || user?.role === 'receptionist'

  const canManageBilling =
    user?.role === 'admin' || user?.role === 'receptionist'

  const canManageStaff = user?.role === 'admin'

  const greeting = (() => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good morning'
    if (hour < 18) return 'Good afternoon'
    return 'Good evening'
  })()

  const dateLabel = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  if (isOwner) {
    return <OwnerDashboard user={user} clinic={c} date={t} />
  }

  return (
    <div className="space-y-7 pb-8">
      {/* Welcome banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#103f37] via-[#176d5c] to-[#24947a] p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-24 h-72 w-72 rounded-full border-[35px] border-white/10" />
        <div className="pointer-events-none absolute -bottom-24 right-40 h-52 w-52 rounded-full bg-white/5" />

        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white/90">
              <span className="h-2 w-2 rounded-full bg-emerald-300" />
              Veterinary Management System
            </div>

            <p className="text-sm font-medium text-emerald-100">
              {dateLabel}
            </p>

            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              {greeting}, {user?.name?.split(' ')[0] || 'there'}!
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-6 text-emerald-50/90 sm:text-base">
              Here is your clinic overview. Monitor daily operations,
              animal health, appointments and financial activity from
              one place.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/appointments"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-brand-900 transition hover:bg-emerald-50"
              >
                <span>＋</span> Manage appointments
              </Link>

              <Link
                to="/pets"
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                <span>🐾</span> View animals
              </Link>
            </div>
          </div>

          <div className="relative min-w-[180px] rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm lg:max-w-[210px]">
            <p className="text-xs font-medium uppercase tracking-wider text-emerald-100">
              Today's schedule
            </p>
            <p className="mt-3 text-5xl font-bold tracking-tight">
              {todays.length}
            </p>
            <p className="mt-1 text-sm text-emerald-100">
              appointments today
            </p>
            <div className="mt-5 border-t border-white/20 pt-4 text-xs text-emerald-100">
              {pendingAppointments} pending · {completedAppointments} completed
            </div>
          </div>
        </div>
      </section>

      {c.apiError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {c.apiError}
        </div>
      )}

      {/* KPI cards */}
      <section>
        <SectionHeading
          title="Clinic at a glance"
          subtitle="A quick look at your clinic's key performance indicators."
        />

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="Registered animals"
            value={countAnimals(c.pets)}
            detail={`${c.pets.length} animal records`}
            icon="🐾"
            accent="brand"
          />

          <MetricCard
            label="Today's appointments"
            value={todays.length}
            detail={`${pendingAppointments} pending appointments`}
            icon="📅"
            accent="blue"
          />

          <MetricCard
            label="Veterinarians"
            value={c.doctors.length}
            detail={`${c.owners.length} registered owners`}
            icon="🩺"
            accent="violet"
          />

          <MetricCard
            label="Collected revenue"
            value={money(revenue)}
            detail={`${money(outstanding)} outstanding`}
            icon="💰"
            accent="amber"
          />
        </div>
      </section>

      {/* Quick actions */}
      <section>
        <SectionHeading
          title="Quick access"
          subtitle="Jump directly to frequently used clinic operations."
        />

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <QuickAction
            to="/appointments"
            icon="📅"
            title="Appointments"
            description="Manage schedules and patient visits."
          />

          <QuickAction
            to="/pets"
            icon="🐾"
            title="Animal directory"
            description="Register animals and manage profiles."
          />

          {canManageOwners && (
            <QuickAction
              to="/owners"
              icon="👥"
              title="Pet owners"
              description="Manage owners and contact information."
            />
          )}

          {canManageBilling && (
            <QuickAction
              to="/billing"
              icon="💳"
              title="Billing & payments"
            description="Review invoices and payment records."
            />
          )}

          {user?.role === 'doctor' && (
            <QuickAction
              to="/appointments"
              icon="🩺"
              title="Clinical schedule"
              description="Review your consultation schedule."
            />
          )}

          {user?.role === 'doctor' && (
            <QuickAction
              to="/farm-visits"
              icon="🚜"
              title="Farm visits"
              description="Manage livestock and farm appointments."
            />
          )}
        </div>
      </section>

      {/* Main content */}
      <div className="grid gap-5 xl:grid-cols-3">
        {/* Today's schedule */}
        <Card className="overflow-hidden xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <h2 className="font-bold text-ink">Today's schedule</h2>
              <p className="mt-1 text-xs text-muted">
                Appointments and clinical visits scheduled for today.
              </p>
            </div>

            <Link
              to="/appointments"
              className="text-sm font-semibold text-brand-700 hover:underline"
            >
              View all →
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-3 p-5">
            <div className="rounded-2xl bg-brand-50 p-3">
              <p className="text-xs text-brand-700">Scheduled</p>
              <p className="mt-1 text-2xl font-bold text-brand-900">
                {todays.length}
              </p>
            </div>

            <div className="rounded-2xl bg-amber-50 p-3">
              <p className="text-xs text-amber-700">Pending</p>
              <p className="mt-1 text-2xl font-bold text-amber-900">
                {pendingAppointments}
              </p>
            </div>

            <div className="rounded-2xl bg-emerald-50 p-3">
              <p className="text-xs text-emerald-700">Completed</p>
              <p className="mt-1 text-2xl font-bold text-emerald-900">
                {completedAppointments}
              </p>
            </div>
          </div>

          <Table
            head={['Time', 'Animal', 'Doctor', 'Reason', 'Status']}
            empty={todays.length ? '' : 'No appointments scheduled for today.'}
          >
            {todays.map((appointment) => {
              const pet = c.petOf(appointment.petId)
              const doctor = c.doctorOf(appointment.doctorId)

              return (
                <tr key={appointment.id}>
                  <Td className="whitespace-nowrap font-semibold tabular-nums">
                    {appointment.time || '—'}
                  </Td>

                  <Td>
                    <div className="flex items-center gap-2">
                      {pet ? (
                        <PetAvatar pet={pet} />
                      ) : (
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 text-sm">
                          ?
                        </div>
                      )}

                      <span className="font-medium">
                        {pet?.name || 'Unknown animal'}
                      </span>
                    </div>
                  </Td>

                  <Td className="text-muted">
                    {doctor?.name || 'Unassigned'}
                  </Td>

                  <Td className="text-muted">
                    {appointment.reason || 'Not specified'}
                  </Td>

                  <Td>
                    <Badge tone={statusTone[appointment.status] || 'gray'}>
                      {appointment.status || 'Unknown'}
                    </Badge>
                  </Td>
                </tr>
              )
            })}
          </Table>
        </Card>

        {/* Health alerts */}
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <h2 className="font-bold text-ink">Health alerts</h2>
              <p className="mt-1 text-xs text-muted">
                Vaccination reminders
              </p>
            </div>

            <Link
              to="/vaccinations"
              className="text-sm font-semibold text-brand-700 hover:underline"
            >
              View all
            </Link>
          </div>

          <div className="p-5">
            <div className="rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50 p-4">
              <p className="text-sm font-medium text-amber-800">
                Overdue or due within 30 days
              </p>
              <p className="mt-2 text-4xl font-bold text-amber-950">
                {dueSoon.length}
              </p>
              <p className="mt-1 text-xs text-amber-800">
                Vaccination reminders
              </p>
            </div>

            <div className="mt-4 divide-y divide-line">
              {dueSoon.slice(0, 5).map((vaccination) => {
                const days = daysUntil(vaccination.nextDue)
                const pet = c.petOf(vaccination.petId)

                return (
                  <div
                    key={vaccination.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {pet?.name || 'Unknown animal'}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {vaccination.vaccine || 'Vaccination'}
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        {fmtDate(vaccination.nextDue)}
                      </p>
                    </div>

                    <Badge tone={days < 0 ? 'red' : 'amber'}>
                      {days < 0 ? `${-days}d overdue` : `${days}d left`}
                    </Badge>
                  </div>
                )
              })}

              {!dueSoon.length && (
                <EmptyMessage>
                  No vaccination alerts at the moment.
                </EmptyMessage>
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* Analytics */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Species analytics */}
        <Card className="overflow-hidden">
          <div className="border-b border-line px-5 py-4">
            <h2 className="font-bold text-ink">
              Animal population
            </h2>
            <p className="mt-1 text-xs text-muted">
              Distribution of registered animals by species.
            </p>
          </div>

          <div className="space-y-5 p-5">
            {speciesData.slice(0, 8).map((item, index) => {
              const percentage = Math.round(
                (item.count / countAnimals(c.pets)) * 100,
              )

              return (
                <div key={item.name}>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-sm">
                        {index === 0 ? '🐾' : '🐄'}
                      </span>
                      <span className="text-sm font-semibold">
                        {item.name}
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="text-sm font-bold tabular-nums">
                        {item.count}
                      </span>
                      <span className="ml-2 text-xs text-muted">
                        {percentage}%
                      </span>
                    </div>
                  </div>

                  <div className="h-2.5 overflow-hidden rounded-full bg-surface">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-brand-600 to-brand-400 transition-all duration-500"
                      style={{
                        width: `${(item.count / maxSpecies) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              )
            })}

            {!speciesData.length && (
              <EmptyMessage>
                No animal records available.
              </EmptyMessage>
            )}

            <Link
              to="/pets"
              className="inline-block pt-1 text-sm font-semibold text-brand-700 hover:underline"
            >
              Explore animal directory →
            </Link>
          </div>
        </Card>

        {/* Appointment status */}
        <Card className="overflow-hidden">
          <div className="border-b border-line px-5 py-4">
            <h2 className="font-bold text-ink">Appointment overview</h2>
            <p className="mt-1 text-xs text-muted">
              Current status of clinic appointments.
            </p>
          </div>

          <div className="space-y-4 p-5">
            {Object.entries(statusCounts).map(([status, count]) => {
              const percentage = c.appointments.length
                ? Math.round((count / c.appointments.length) * 100)
                : 0

              return (
                <div key={status}>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm font-medium">{status}</span>
                    <span className="text-sm font-bold tabular-nums">
                      {count}
                    </span>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-surface">
                    <div
                      className="h-full rounded-full bg-brand-500 transition-all"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              )
            })}

            {!Object.keys(statusCounts).length && (
              <EmptyMessage>
                No appointment statistics available.
              </EmptyMessage>
            )}

            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-5">
              <div className="rounded-xl bg-surface p-4">
                <p className="text-xs text-muted">Upcoming visits</p>
                <p className="mt-2 text-2xl font-bold">
                  {upcoming.length}
                </p>
              </div>

              <div className="rounded-xl bg-surface p-4">
                <p className="text-xs text-muted">Completed visits</p>
                <p className="mt-2 text-2xl font-bold">
                  {completedAppointments}
                </p>
              </div>
            </div>

            <Link
              to="/appointments"
              className="inline-block text-sm font-semibold text-brand-700 hover:underline"
            >
              Manage appointments →
            </Link>
          </div>
        </Card>
      </div>

      {/* Financial overview */}
      {canManageBilling && (
        <section>
          <SectionHeading
            title="Financial performance"
            subtitle="Payment collection summary based on clinic invoices."
            action={
              <Link
                to="/billing"
                className="text-sm font-semibold text-brand-700 hover:underline"
              >
                Open billing →
              </Link>
            }
          />

          <Card className="p-5 sm:p-6">
            <div className="grid gap-6 lg:grid-cols-3">
              <div>
                <p className="text-sm text-muted">Collected payments</p>
                <p className="mt-2 text-2xl font-bold text-brand-800">
                  {money(revenue)}
                </p>
                <p className="mt-1 text-xs text-muted">
                  Total paid against invoices
                </p>
              </div>

              <div>
                <p className="text-sm text-muted">Outstanding balance</p>
                <p className="mt-2 text-2xl font-bold text-amber-700">
                  {money(outstanding)}
                </p>
                <p className="mt-1 text-xs text-muted">
                  Remaining invoice balance
                </p>
              </div>

              <div>
                <p className="text-sm text-muted">Total invoices</p>
                <p className="mt-2 text-2xl font-bold">
                  {c.invoices.length}
                </p>
                <p className="mt-1 text-xs text-muted">
                  Invoices recorded in the system
                </p>
              </div>
            </div>

            <div className="mt-6 border-t border-line pt-5">
              <div className="mb-2 flex items-center justify-between gap-3">
                <p className="text-sm font-semibold">
                  Payment collection progress
                </p>
                <p className="text-sm font-bold text-brand-700">
                  {collectionRate}%
                </p>
              </div>

              <div className="h-3 overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-brand-600 to-brand-400 transition-all duration-500"
                  style={{ width: `${collectionRate}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-muted">
                Calculated from total invoice value and payments received.
              </p>
            </div>
          </Card>
        </section>
      )}

      {/* Administration */}
      {canManageStaff && (
        <section>
          <SectionHeading
            title="Administration"
            subtitle="Manage your clinic team and operations."
          />

          <QuickAction
            to="/staff"
            icon="🩺"
            title="Staff management"
            description="View veterinarians and manage clinic team members."
          />
        </section>
      )}
    </div>
  )
}

function OwnerDashboard({ user, clinic, date }) {
  const pets = clinic.pets
  const pet = pets[0]

  const upcomingAppointment = [...clinic.appointments]
    .filter(
      (appointment) =>
        appointment.date >= date &&
        String(appointment.status || '').toLowerCase() !== 'cancelled',
    )
    .sort((a, b) =>
      (a.date + (a.time || '')).localeCompare(
        b.date + (b.time || ''),
      ),
    )[0]

  const appointmentPet =
    upcomingAppointment && clinic.petOf(upcomingAppointment.petId)

  const appointmentDoctor =
    upcomingAppointment && clinic.doctorOf(upcomingAppointment.doctorId)

  const petAppointment =
    pet &&
    [...clinic.appointments]
      .filter(
        (appointment) =>
          appointment.petId === pet.id && appointment.doctorId,
      )
      .sort((a, b) =>
        (b.date + (b.time || '')).localeCompare(
          a.date + (a.time || ''),
        ),
      )[0]

  const petDoctor =
    petAppointment && clinic.doctorOf(petAppointment.doctorId)

  const petVaccinations = pet
    ? clinic.vaccinations.filter(
        (vaccination) =>
          vaccination.petId === pet.id && vaccination.nextDue,
      )
    : []

  const healthEvents = [...clinic.vaccinations]
    .filter((vaccination) => vaccination.nextDue)
    .sort((a, b) => a.nextDue.localeCompare(b.nextDue))
    .slice(0, 3)

  const recentRecords = [...clinic.records]
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .slice(0, 3)

  const now = new Date()

  const greeting =
    now.getHours() < 12
      ? 'Good morning'
      : now.getHours() < 18
        ? 'Good afternoon'
        : 'Good evening'

  const dateLabel = now.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

  return (
    <div className="owner-dashboard">
      <header className="owner-dashboard-header">
        <div>
          <p className="owner-eyebrow">{dateLabel}</p>
          <h1 className="owner-page-title">
            {greeting}, {user?.name?.split(' ')[0] || 'there'}
          </h1>
        </div>

        <Link to="/appointments" className="owner-action">
          Book an appointment
        </Link>
      </header>

      <div className="owner-dashboard-grid">
        <Card className="owner-card owner-pet-card">
          {pet ? (
            <>
              <Link
                to="/pets"
                className="owner-pet-avatar"
                aria-label={`View ${pet.name}'s profile`}
              >
                {pet.name.slice(0, 1).toUpperCase()}
              </Link>

              <div className="owner-pet-details">
                <h2>{pet.name}</h2>

                <p>
                  {[
                    animalSpeciesLabel(pet),
                    pet.breed,
                    pet.dob ? ageText(pet.dob) : null,
                    pet.gender,
                    pet.weight ? `${pet.weight} kg` : null,
                  ]
                    .filter(Boolean)
                    .join(', ')}

                  {pet.animalCount > 1
                    ? ` · Group of ${pet.animalCount}`
                    : ''}
                </p>

                <div className="owner-chip-row">
                  <span className="owner-chip owner-chip-green">
                    {petVaccinations.some(
                      (vaccination) =>
                        daysUntil(vaccination.nextDue) < 0,
                    )
                      ? 'Vaccination overdue'
                      : petVaccinations.some(
                            (vaccination) =>
                              daysUntil(vaccination.nextDue) >= 0,
                          )
                        ? 'Vaccinations current'
                        : 'Health records'}
                  </span>

                  {countAnimals(clinic.pets) >
                    (Number(pet.animalCount) || 1) && (
                    <Link to="/pets" className="owner-chip owner-chip-amber">
                      +{countAnimals(clinic.pets) -
                        (Number(pet.animalCount) || 1)}{' '}
                      more animals
                    </Link>
                  )}
                </div>

                {petDoctor && (
                  <p className="owner-assigned-vet">
                    Veterinarian: {petDoctor.name}
                  </p>
                )}
              </div>
            </>
          ) : (
            <div className="owner-empty-card">
              <h2>No animals added yet</h2>
              <p>
                Add an animal profile to keep appointments and health
                records together.
              </p>
              <Link to="/pets" className="owner-inline-link">
                Add an animal
              </Link>
            </div>
          )}
        </Card>

        <Card className="owner-card owner-appointment-card">
          <p className="owner-card-label">Next appointment</p>

          {upcomingAppointment ? (
            <>
              <h2>
                {upcomingAppointment.reason || 'Veterinary appointment'}
              </h2>

              <p className="owner-appointment-date">
                {fmtDate(upcomingAppointment.date)},{' '}
                {upcomingAppointment.time}
              </p>

              <p className="owner-card-muted">
                {[appointmentPet?.name, appointmentDoctor?.name]
                  .filter(Boolean)
                  .join(' · ')}
              </p>

              <Link to="/appointments" className="owner-inline-link">
                View appointment
              </Link>
            </>
          ) : (
            <div className="owner-empty-card">
              <h2>No upcoming visits</h2>
              <p>Book a checkup whenever your animal needs care.</p>
              <Link to="/appointments" className="owner-inline-link">
                Book an appointment
              </Link>
            </div>
          )}
        </Card>

        <Card className="owner-card owner-list-card">
          <div className="owner-card-heading">
            <h2>Health calendar</h2>
          </div>

          {healthEvents.length ? (
            <ul className="owner-simple-list">
              {healthEvents.map((vaccination) => (
                <li key={vaccination.id}>
                  <span>
                    {vaccination.vaccine || 'Vaccination'}
                    {vaccination.petName
                      ? ` · ${vaccination.petName}`
                      : ''}
                  </span>
                  <strong>{fmtDate(vaccination.nextDue)}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="owner-list-empty">
              No upcoming health reminders.
            </p>
          )}
        </Card>

        <Card className="owner-card owner-list-card">
          <div className="owner-card-heading">
            <h2>Recent records</h2>
          </div>

          {recentRecords.length ? (
            <ul className="owner-simple-list owner-record-list">
              {recentRecords.map((record) => {
                const recordPet = clinic.petOf(record.petId)

                return (
                  <li key={record.id}>
                    <span>
                      <strong>
                        {record.diagnosis ||
                          record.treatment ||
                          record.symptoms ||
                          'Visit record'}
                      </strong>
                      <small>
                        {recordPet?.name || 'Animal'} · {fmtDate(record.date)}
                      </small>
                    </span>
                    <span className="owner-chip owner-chip-green">
                      Completed
                    </span>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="owner-list-empty">
              Your visit records will appear here.
            </p>
          )}
        </Card>
      </div>
    </div>
  )
}
