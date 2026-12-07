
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

import { monthlyRevenue } from '../data/mock'
import { animalSpeciesLabel, countAnimals } from '../data/petOptions'
import { ageText, daysUntil, fmtDate, money, today } from '../lib/format'
import { Link } from '../router'
import { useAuth } from '../store/AuthContext'
import { invoiceTotal } from '../store/ClinicContext'
import { useScoped } from '../store/useScoped'

export default function Dashboard() {
  const { user } = useAuth()
  const c = useScoped()
  const t = today()

  const todays = c.appointments
    .filter((a) => a.date === t)
    .sort((a, b) => (a.time || '').localeCompare(b.time || ''))

  const dueSoon = c.vaccinations
    .filter((v) => daysUntil(v.nextDue) <= 30)
    .sort((a, b) => a.nextDue.localeCompare(b.nextDue))

  const revenue = c.invoices.reduce((s, i) => s + (Number(i.paid) || 0), 0)

  const outstanding = c.invoices.reduce(
    (s, i) => s + (invoiceTotal(i) - (Number(i.paid) || 0)),
    0
  )

  const isOwner = user?.role === 'owner'
  const max = Math.max(...monthlyRevenue.map((m) => m.amount), 1)

  const appointmentsToShow = isOwner
    ? c.appointments
        .filter(
          (a) => a.date >= t && a.status !== 'Cancelled'
        )
        .sort((a, b) =>
          (a.date + a.time).localeCompare(b.date + b.time)
        )
    : todays

  if (isOwner) {
    return <OwnerDashboard user={user} clinic={c} date={t} />
  }

  return (
    <>
      <PageHeader
        title={`Welcome, ${user?.name || 'User'}`}
        subtitle={
          isOwner
            ? 'Your animals, appointments and vaccinations at a glance.'
            : 'Here is what is happening at the clinic today.'
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {isOwner ? (
          <>
            <StatCard label="My animals" value={countAnimals(c.pets)} />

            <StatCard
              label="Upcoming visits"
              value={
                c.appointments.filter(
                  (a) => a.date >= t && a.status !== 'Cancelled'
                ).length
              }
            />

            <StatCard
              label="Vaccinations due"
              value={dueSoon.length}
              hint="Within 30 days or overdue"
            />

            <StatCard
              label="Outstanding"
              value={money(outstanding)}
            />
          </>
        ) : (
          <>
            <StatCard
              label="Today's appointments"
              value={todays.length}
              hint={`${todays.filter((a) => a.status === 'Pending').length} pending`}
            />

            <StatCard
              label="Registered animals"
              value={countAnimals(c.pets)}
              hint={`${c.owners.length} owners`}
            />

            <StatCard
              label="Veterinarians"
              value={c.doctors.length}
            />

            <StatCard
              label="Revenue collected"
              value={money(revenue)}
              hint={`${money(outstanding)} outstanding`}
            />
          </>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title={isOwner ? 'Upcoming appointments' : "Today's appointments"}
            action={
              <Link
                to="/appointments"
                className="text-sm font-medium text-brand-700 hover:underline"
              >
                View all
              </Link>
            }
          />

          <Table
            head={['Time', 'Animal', 'Doctor', 'Reason', 'Status']}
            empty={appointmentsToShow.length ? '' : 'No appointments.'}
          >
            {appointmentsToShow.map((a) => {
              const pet = c.petOf(a.petId)
              const doctor = c.doctorOf(a.doctorId)

              return (
                <tr key={a.id}>
                  <Td className="whitespace-nowrap font-medium tabular-nums">
                    {isOwner
                      ? `${fmtDate(a.date)}, ${a.time}`
                      : a.time || '—'}
                  </Td>

                  <Td>
                    <div className="flex items-center gap-2.5">
                      {pet ? (
                        <PetAvatar pet={pet} />
                      ) : (
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 text-sm text-gray-500">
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
                    {a.reason || 'Not specified'}
                  </Td>

                  <Td>
                    <Badge tone={statusTone[a.status] || 'gray'}>
                      {a.status || 'Unknown'}
                    </Badge>
                  </Td>
                </tr>
              )
            })}
          </Table>
        </Card>

        <Card>
          <CardHeader
            title="Vaccinations due"
            action={
              <Link
                to="/vaccinations"
                className="text-sm font-medium text-brand-700 hover:underline"
              >
                View all
              </Link>
            }
          />

          <ul className="divide-y divide-line">
            {dueSoon.slice(0, 5).map((v) => {
              const d = daysUntil(v.nextDue)
              const pet = c.petOf(v.petId)

              return (
                <li
                  key={v.id}
                  className="flex items-center justify-between gap-3 px-5 py-3 text-sm"
                >
                  <div>
                    <p className="font-medium">
                      {pet?.name || 'Unknown animal'}
                      <span className="font-normal text-muted">
                        {' '}· {v.vaccine || 'Vaccine'}
                      </span>
                    </p>

                    <p className="text-xs text-muted">
                      {fmtDate(v.nextDue)}
                    </p>
                  </div>

                  <Badge tone={d < 0 ? 'red' : 'amber'}>
                    {d < 0
                      ? `${-d} days overdue`
                      : `in ${d} days`}
                  </Badge>
                </li>
              )
            })}

            {!dueSoon.length && (
              <li className="px-5 py-8 text-center text-sm text-muted">
                Nothing due soon.
              </li>
            )}
          </ul>
        </Card>
      </div>

      {!isOwner &&
        (user?.role === 'admin' || user?.role === 'receptionist') && (
          <Card className="mt-6">
            <CardHeader title="Monthly revenue" />

            <div className="flex h-48 items-end gap-3 px-5 pb-5 pt-6 sm:gap-6">
              {monthlyRevenue.map((m) => (
                <div
                  key={m.month}
                  className="flex flex-1 flex-col items-center gap-2"
                >
                  <span className="text-xs tabular-nums text-muted">
                    {Math.round(m.amount / 1000)}k
                  </span>

                  <div
                    className="w-full max-w-14 rounded-t-md bg-brand-500"
                    style={{
                      height: `${(m.amount / max) * 100}px`,
                    }}
                  />

                  <span className="text-xs text-muted">
                    {m.month}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        )}
    </>
  )
}

function OwnerDashboard({ user, clinic, date }) {
  const pets = clinic.pets
  const pet = pets[0]
  const upcomingAppointment = [...clinic.appointments]
    .filter((appointment) => appointment.date >= date && appointment.status !== 'Cancelled')
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0]
  const appointmentPet = upcomingAppointment && clinic.petOf(upcomingAppointment.petId)
  const appointmentDoctor = upcomingAppointment && clinic.doctorOf(upcomingAppointment.doctorId)
  const petAppointment = pet && [...clinic.appointments]
    .filter((appointment) => appointment.petId === pet.id && appointment.doctorId)
    .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))[0]
  const petDoctor = petAppointment && clinic.doctorOf(petAppointment.doctorId)
  const petVaccinations = pet
    ? clinic.vaccinations.filter((vaccination) => vaccination.petId === pet.id && vaccination.nextDue)
    : []
  const healthEvents = [...clinic.vaccinations]
    .filter((vaccination) => vaccination.nextDue)
    .sort((a, b) => a.nextDue.localeCompare(b.nextDue))
    .slice(0, 3)
  const recentRecords = [...clinic.records]
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .slice(0, 3)
  const now = new Date()
  const greeting = now.getHours() < 12 ? 'Good morning' : now.getHours() < 18 ? 'Good afternoon' : 'Good evening'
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
          <h1 className="owner-page-title">{greeting}, {user?.name?.split(' ')[0] || 'there'}</h1>
        </div>
        <Link to="/appointments" className="owner-action">Book an appointment</Link>
      </header>

      <div className="owner-dashboard-grid">
        <Card className="owner-card owner-pet-card">
          {pet ? (
            <>
              <Link to="/pets" className="owner-pet-avatar" aria-label={`View ${pet.name}'s profile`}>
                {pet.name.slice(0, 1).toUpperCase()}
              </Link>
              <div className="owner-pet-details">
                <h2>{pet.name}</h2>
                <p>
                  {[animalSpeciesLabel(pet), pet.breed, pet.dob ? ageText(pet.dob) : null, pet.gender, pet.weight ? `${pet.weight} kg` : null]
                    .filter(Boolean)
                    .join(', ')}
                  {pet.animalCount > 1 ? ` · Group of ${pet.animalCount}` : ''}
                </p>
                <div className="owner-chip-row">
                  <span className="owner-chip owner-chip-green">
                    {petVaccinations.some((vaccination) => daysUntil(vaccination.nextDue) < 0)
                      ? 'Vaccination overdue'
                      : petVaccinations.some((vaccination) => daysUntil(vaccination.nextDue) >= 0)
                        ? 'Vaccinations current'
                        : 'Health records'}
                  </span>
                  {countAnimals(clinic.pets) > (Number(pet.animalCount) || 1) && (
                    <Link to="/pets" className="owner-chip owner-chip-amber">
                      +{countAnimals(clinic.pets) - (Number(pet.animalCount) || 1)} more animals
                    </Link>
                  )}
                </div>
                {petDoctor && (
                  <p className="owner-assigned-vet">Veterinarian: {petDoctor.name}</p>
                )}
              </div>
            </>
          ) : (
            <div className="owner-empty-card">
              <h2>No animals added yet</h2>
              <p>Add an animal profile to keep appointments and health records together.</p>
              <Link to="/pets" className="owner-inline-link">Add an animal</Link>
            </div>
          )}
        </Card>

        <Card className="owner-card owner-appointment-card">
          <p className="owner-card-label">Next appointment</p>
          {upcomingAppointment ? (
            <>
              <h2>{upcomingAppointment.reason || 'Veterinary appointment'}</h2>
              <p className="owner-appointment-date">
                {fmtDate(upcomingAppointment.date)}, {upcomingAppointment.time}
              </p>
              <p className="owner-card-muted">
                {[appointmentPet?.name, appointmentDoctor?.name].filter(Boolean).join(' · ')}
              </p>
              <Link to="/appointments" className="owner-inline-link">View appointment</Link>
            </>
          ) : (
            <div className="owner-empty-card">
              <h2>No upcoming visits</h2>
              <p>Book a checkup whenever your animal needs care.</p>
              <Link to="/appointments" className="owner-inline-link">Book an appointment</Link>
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
                  <span>{vaccination.vaccine || 'Vaccination'}{vaccination.petName ? ` · ${vaccination.petName}` : ''}</span>
                  <strong>{fmtDate(vaccination.nextDue)}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="owner-list-empty">No upcoming health reminders.</p>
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
                      <strong>{record.diagnosis || record.treatment || record.symptoms || 'Visit record'}</strong>
                      <small>{recordPet?.name || 'Animal'} · {fmtDate(record.date)}</small>
                    </span>
                    <span className="owner-chip owner-chip-green">Completed</span>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="owner-list-empty">Your visit records will appear here.</p>
          )}
        </Card>
      </div>
    </div>
  )
}
