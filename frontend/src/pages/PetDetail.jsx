
import { useMemo, useState } from 'react'
import Icon from '../components/Icon'
import {
  Badge,
  Card,
  PetAvatar,
  Table,
  Td,
  statusTone,
} from '../components/ui'
import { ageText, daysUntil, fmtDate } from '../lib/format'
import { animalSpeciesLabel } from '../data/petOptions'
import { Link } from '../router'
import { useScoped } from '../store/useScoped'

const TABS = ['Medical history', 'Vaccinations', 'Appointments']

const InfoItem = ({ label, value, icon }) => (
  <div className="rounded-xl border border-line bg-white p-3">
    <div className="flex items-center gap-2 text-xs text-muted">
      {icon && <span>{icon}</span>}
      {label}
    </div>
    <p className="mt-2 break-words text-sm font-semibold text-ink">
      {value || 'Not available'}
    </p>
  </div>
)

const EmptyState = ({ title, description }) => (
  <Card className="p-8 text-center">
    <div className="text-3xl">📋</div>
    <h3 className="mt-3 font-semibold">{title}</h3>
    <p className="mt-1 text-sm text-muted">{description}</p>
  </Card>
)

export default function PetDetail({ id }) {
  const c = useScoped()
  const [tab, setTab] = useState(TABS[0])

  const pet = c.pets.find((p) => String(p.id) === String(id))

  const records = useMemo(
    () =>
      c.records
        .filter((r) => String(r.petId) === String(id))
        .sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    [c.records, id],
  )

  const vaccinations = useMemo(
    () =>
      c.vaccinations.filter(
        (v) => String(v.petId) === String(id),
      ),
    [c.vaccinations, id],
  )

  const appointments = useMemo(
    () =>
      c.appointments
        .filter((a) => String(a.petId) === String(id))
        .sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    [c.appointments, id],
  )

  if (!pet) {
    return (
      <EmptyState
        title="Animal not found"
        description="This animal profile may have been removed or is not available to your account."
      />
    )
  }

  const owner = c.ownerOf(pet.ownerId)
  const isGroup = Number(pet.animalCount) > 1

  const overdueVaccines = vaccinations.filter(
    (v) => v.nextDue && daysUntil(v.nextDue) < 0,
  ).length

  const dueSoonVaccines = vaccinations.filter((v) => {
    if (!v.nextDue) return false
    const days = daysUntil(v.nextDue)
    return days >= 0 && days <= 30
  }).length

  const registrationDetails = [
    ['Symptoms', pet.registrationSymptoms],
    ['Diagnosis', pet.registrationDiagnosis],
    ['Treatment', pet.registrationTreatment],
    ['Notes', pet.registrationNotes || pet.healthHistory],
  ].filter((item) => item[1])

  return (
    <>
      <Link
        to="/pets"
        className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-muted transition hover:text-brand-700"
      >
        <Icon name="arrowLeft" className="h-4 w-4" />
        Back to animals
      </Link>

      {/* Profile header */}
      <Card className="overflow-hidden">
        <div className="h-2 bg-brand-600" />

        <div className="p-5 sm:p-6">
          <div className="flex flex-col gap-5 xl:flex-row xl:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-4">
              <PetAvatar pet={pet} size="lg" />

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-bold tracking-tight">
                    {pet.name}
                  </h1>

                  <Badge tone={isGroup ? 'amber' : 'green'}>
                    {isGroup ? 'Group profile' : 'Individual'}
                  </Badge>
                </div>

                <p className="mt-1 text-sm text-muted">
                  {[pet.breed, animalSpeciesLabel(pet), pet.gender]
                    .filter(Boolean)
                    .join(' · ')}
                </p>

                {isGroup && (
                  <p className="mt-2 text-sm font-medium text-amber-700">
                    Group size: {pet.animalCount} animals
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:min-w-[390px]">
              <InfoItem
                label="Age"
                value={isGroup ? 'Group' : ageText(pet.dob)}
                icon="🎂"
              />
              <InfoItem
                label="Weight"
                value={
                  pet.weight
                    ? `${pet.weight} kg${isGroup ? ' / animal' : ''}`
                    : 'Not recorded'
                }
                icon="⚖️"
              />
              <InfoItem
                label="Owner"
                value={owner?.name || pet.ownerName || 'Unknown'}
                icon="👤"
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Record summary */}
      <section className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <InfoItem
          label="Medical records"
          value={records.length}
          icon="🩺"
        />
        <InfoItem
          label="Vaccination records"
          value={vaccinations.length}
          icon="💉"
        />
        <InfoItem
          label="Appointments"
          value={appointments.length}
          icon="📅"
        />
        <InfoItem
          label="Vaccines overdue"
          value={overdueVaccines}
          icon="⚠️"
        />
      </section>

      {/* Registration health details */}
      {registrationDetails.length > 0 && (
        <Card className="mt-5 p-5">
          <div className="mb-4">
            <h2 className="font-semibold">Initial Health Information</h2>
            <p className="mt-1 text-sm text-muted">
              Health details provided when this animal was registered.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {registrationDetails.map(([label, value]) => (
              <div key={label}>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">
                  {label}
                </p>
                <p className="whitespace-pre-wrap text-sm leading-6">
                  {value}
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Record navigation */}
      <section className="mt-7">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Health & Activity Records</h2>
            <p className="mt-1 text-sm text-muted">
              View the animal's clinical history and activity.
            </p>
          </div>

          {dueSoonVaccines > 0 && (
            <Badge tone="amber">
              {dueSoonVaccines} vaccination(s) due soon
            </Badge>
          )}
        </div>

        <div className="flex gap-1 overflow-x-auto border-b border-line">
          {TABS.map((item) => {
            const count =
              item === 'Medical history'
                ? records.length
                : item === 'Vaccinations'
                  ? vaccinations.length
                  : appointments.length

            return (
              <button
                key={item}
                onClick={() => setTab(item)}
                className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition ${
                  tab === item
                    ? 'border-brand-600 text-brand-700'
                    : 'border-transparent text-muted hover:text-ink'
                }`}
              >
                {item}
                <span className="rounded-full bg-surface px-2 py-0.5 text-xs">
                  {count}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Medical history */}
      <div className="mt-5">
        {tab === 'Medical history' && (
          <div className="space-y-4">
            {records.map((record) => (
              <Card key={record.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">
                      {record.diagnosis || 'Clinical Consultation'}
                    </h3>
                    <p className="mt-1 text-xs text-muted">
                      {fmtDate(record.date)}
                    </p>
                  </div>

                  <Badge tone="blue">Medical record</Badge>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {record.symptoms && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                        Symptoms
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm leading-6">
                        {record.symptoms}
                      </p>
                    </div>
                  )}

                  {record.treatment && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                        Treatment
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm leading-6">
                        {record.treatment}
                      </p>
                    </div>
                  )}

                  {record.notes && (
                    <div className="sm:col-span-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                        Clinical notes
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm leading-6">
                        {record.notes}
                      </p>
                    </div>
                  )}
                </div>

                {record.prescriptions?.length > 0 && (
                  <div className="mt-5 rounded-xl border border-line bg-surface p-4">
                    <h4 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">
                      Prescriptions
                    </h4>

                    <div className="space-y-2">
                      {record.prescriptions.map((prescription, index) => (
                        <div
                          key={prescription.id || index}
                          className="flex flex-wrap justify-between gap-2 border-b border-line pb-2 last:border-0 last:pb-0"
                        >
                          <span className="text-sm font-medium">
                            {prescription.medicine}
                          </span>
                          <span className="text-sm text-muted">
                            {[prescription.dose, prescription.frequency, prescription.duration]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-4 border-t border-line pt-3 text-xs text-muted">
                  Attending veterinarian:{' '}
                  {c.doctorOf(record.doctorId)?.name || 'Not recorded'}
                </div>
              </Card>
            ))}

            {!records.length && (
              <EmptyState
                title="No medical history"
                description="Clinical records will appear here after consultations are recorded."
              />
            )}
          </div>
        )}

        {/* Vaccinations */}
        {tab === 'Vaccinations' && (
          <div className="space-y-4">
            {(overdueVaccines > 0 || dueSoonVaccines > 0) && (
              <div className="grid gap-3 sm:grid-cols-2">
                <InfoItem
                  label="Overdue vaccinations"
                  value={overdueVaccines}
                  icon="⚠️"
                />
                <InfoItem
                  label="Due within 30 days"
                  value={dueSoonVaccines}
                  icon="📅"
                />
              </div>
            )}

            <Card>
              <Table
                head={['Vaccine', 'Given', 'Next due', 'Status']}
                empty={vaccinations.length ? '' : 'No vaccinations recorded.'}
              >
                {vaccinations.map((vaccine) => {
                  const days = vaccine.nextDue
                    ? daysUntil(vaccine.nextDue)
                    : null

                  const tone =
                    days === null
                      ? 'gray'
                      : days < 0
                        ? 'red'
                        : days <= 30
                          ? 'amber'
                          : 'green'

                  const label =
                    days === null
                      ? 'No due date'
                      : days < 0
                        ? 'Overdue'
                        : days <= 30
                          ? 'Due soon'
                          : 'Up to date'

                  return (
                    <tr key={vaccine.id}>
                      <Td className="font-medium">{vaccine.vaccine}</Td>
                      <Td>{fmtDate(vaccine.givenOn)}</Td>
                      <Td>
                        {vaccine.nextDue ? fmtDate(vaccine.nextDue) : '—'}
                      </Td>
                      <Td>
                        <Badge tone={tone}>{label}</Badge>
                      </Td>
                    </tr>
                  )
                })}
              </Table>
            </Card>
          </div>
        )}

        {/* Appointments */}
        {tab === 'Appointments' && (
          <Card>
            <Table
              head={['Date', 'Time', 'Doctor', 'Reason', 'Status']}
              empty={appointments.length ? '' : 'No appointments recorded.'}
            >
              {appointments.map((appointment) => (
                <tr key={appointment.id}>
                  <Td>{fmtDate(appointment.date)}</Td>
                  <Td className="tabular-nums">
                    {appointment.time || '—'}
                  </Td>
                  <Td className="text-muted">
                    {c.doctorOf(appointment.doctorId)?.name || 'Not assigned'}
                  </Td>
                  <Td className="text-muted">
                    {appointment.reason || '—'}
                  </Td>
                  <Td>
                    <Badge tone={statusTone[appointment.status] || 'gray'}>
                      {appointment.status || 'Unknown'}
                    </Badge>
                  </Td>
                </tr>
              ))}
            </Table>
          </Card>
        )}
      </div>
    </>
  )
}
