import { useState } from 'react'
import Icon from '../components/Icon'
import { Badge, Card, PetAvatar, Table, Td, statusTone } from '../components/ui'
import { ageText, daysUntil, fmtDate } from '../lib/format'
import { animalSpeciesLabel } from '../data/petOptions'
import { Link } from '../router'
import { useScoped } from '../store/useScoped'

const TABS = ['Medical history', 'Vaccinations', 'Appointments']

export default function PetDetail({ id }) {
  const c = useScoped()
  const [tab, setTab] = useState(TABS[0])
  const pet = c.pets.find((p) => p.id === id)

  if (!pet) return <p className="py-12 text-center text-muted">Animal not found.</p>

  const owner = c.ownerOf(pet.ownerId)
  const records = c.records.filter((r) => r.petId === pet.id).sort((a, b) => b.date.localeCompare(a.date))
  const vacc = c.vaccinations.filter((v) => v.petId === pet.id)
  const appts = c.appointments.filter((a) => a.petId === pet.id).sort((a, b) => b.date.localeCompare(a.date))

  return (
    <>
      <Link to="/pets" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <Icon name="arrowLeft" className="h-4 w-4" /> Back to animals
      </Link>

      <Card className="p-5">
        <div className="flex flex-wrap items-center gap-5">
          <PetAvatar pet={pet} size="lg" />
          <div className="flex-1">
            <h1 className="text-2xl font-semibold tracking-tight">{pet.name}</h1>
            <p className="text-sm text-muted">
              {[pet.breed, animalSpeciesLabel(pet), pet.gender]
                .filter(Boolean)
                .join(' · ')}
              {pet.animalCount > 1 ? ` · Group of ${pet.animalCount}` : ''}
            </p>
          </div>
          <dl className="grid grid-cols-3 gap-6 text-sm">
            <div><dt className="text-xs text-muted">Age</dt><dd className="font-medium">{ageText(pet.dob)}</dd></div>
            <div><dt className="text-xs text-muted">Weight per animal</dt><dd className="font-medium">{pet.weight ? `${pet.weight} kg` : '—'}</dd></div>
            <div><dt className="text-xs text-muted">Owner</dt><dd className="font-medium">{owner?.name}</dd></div>
          </dl>
        </div>
      </Card>

      {(pet.registrationSymptoms || pet.registrationDiagnosis || pet.registrationTreatment || pet.registrationNotes || pet.healthHistory) && (
        <Card className="mt-4 p-5">
          <h2 className="mb-3 text-sm font-semibold">Registration health details</h2>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            {pet.registrationSymptoms && <div><dt className="text-xs text-muted">Symptoms</dt><dd className="whitespace-pre-wrap">{pet.registrationSymptoms}</dd></div>}
            {pet.registrationDiagnosis && <div><dt className="text-xs text-muted">Diagnosis</dt><dd className="whitespace-pre-wrap">{pet.registrationDiagnosis}</dd></div>}
            {pet.registrationTreatment && <div><dt className="text-xs text-muted">Treatment</dt><dd className="whitespace-pre-wrap">{pet.registrationTreatment}</dd></div>}
            {(pet.registrationNotes || pet.healthHistory) && <div className="sm:col-span-2"><dt className="text-xs text-muted">Notes</dt><dd className="whitespace-pre-wrap">{pet.registrationNotes || pet.healthHistory}</dd></div>}
          </dl>
        </Card>
      )}

      <div className="mt-6 flex gap-1 border-b border-line">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-medium ${tab === t ? 'border-brand-600 text-brand-700' : 'border-transparent text-muted hover:text-ink'}`}>
            {t}
          </button>
        ))}
      </div>

      <div className="mt-5">
        {tab === 'Medical history' && (
          <div className="space-y-4">
            {records.map((r) => (
              <Card key={r.id} className="p-5">
                <div className="flex items-center justify-between">
                  <p className="font-semibold">{r.diagnosis || 'Consultation'}</p>
                  <span className="text-sm text-muted">{fmtDate(r.date)} · {c.doctorOf(r.doctorId)?.name}</span>
                </div>
                {(r.symptoms || r.treatment || r.notes) && <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                  {r.symptoms && <div><dt className="text-xs text-muted">Symptoms</dt><dd>{r.symptoms}</dd></div>}
                  {r.treatment && <div><dt className="text-xs text-muted">Treatment</dt><dd>{r.treatment}</dd></div>}
                  {r.notes && <div className="sm:col-span-2"><dt className="text-xs text-muted">Notes</dt><dd>{r.notes}</dd></div>}
                </dl>}
                {r.prescriptions.length > 0 && (
                  <div className="mt-4 rounded-lg bg-surface p-3 text-sm">
                    <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted">Prescription</p>
                    {r.prescriptions.map((p, i) => (
                      <p key={i}>{p.medicine} · {p.dose} · {p.frequency} · {p.duration}</p>
                    ))}
                  </div>
                )}
              </Card>
            ))}
            {!records.length && <p className="py-10 text-center text-sm text-muted">No medical records yet.</p>}
          </div>
        )}

        {tab === 'Vaccinations' && (
          <Card>
            <Table head={['Vaccine', 'Given', 'Next due', 'Status']} empty={vacc.length ? '' : 'No vaccinations recorded.'}>
              {vacc.map((v) => {
                const d = daysUntil(v.nextDue)
                return (
                  <tr key={v.id}>
                    <Td className="font-medium">{v.vaccine}</Td>
                    <Td>{fmtDate(v.givenOn)}</Td>
                    <Td>{fmtDate(v.nextDue)}</Td>
                    <Td><Badge tone={d < 0 ? 'red' : d <= 30 ? 'amber' : 'green'}>{d < 0 ? 'Overdue' : d <= 30 ? 'Due soon' : 'Up to date'}</Badge></Td>
                  </tr>
                )
              })}
            </Table>
          </Card>
        )}

        {tab === 'Appointments' && (
          <Card>
            <Table head={['Date', 'Time', 'Doctor', 'Reason', 'Status']} empty={appts.length ? '' : 'No appointments.'}>
              {appts.map((a) => (
                <tr key={a.id}>
                  <Td>{fmtDate(a.date)}</Td>
                  <Td className="tabular-nums">{a.time}</Td>
                  <Td className="text-muted">{c.doctorOf(a.doctorId).name}</Td>
                  <Td className="text-muted">{a.reason}</Td>
                  <Td><Badge tone={statusTone[a.status]}>{a.status}</Badge></Td>
                </tr>
              ))}
            </Table>
          </Card>
        )}
      </div>
    </>
  )
}
