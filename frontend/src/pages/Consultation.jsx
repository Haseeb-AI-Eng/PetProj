import { useState } from 'react'
import Icon from '../components/Icon'
import { Badge, Button, Card, CardHeader, Field, Input, Notice, PageHeader, PetAvatar, Textarea } from '../components/ui'
import { ageText, ageYears, fmtDate } from '../lib/format'
import { Link, navigate } from '../router'
import { requestSuggestions } from '../services/ai'
import { useScoped } from '../store/useScoped'

const likelihoodTone = { High: 'red', Medium: 'amber', Low: 'gray' }
const blankRx = { medicine: '', dose: '', frequency: '', duration: '' }

export default function Consultation({ id }) {
  const c = useScoped()
  const appt = c.appointments.find((a) => a.id === id)
  const [form, setForm] = useState({ symptoms: appt?.reason || '', diagnosis: '', treatment: '', notes: '' })
  const [rx, setRx] = useState([])
  const [newRx, setNewRx] = useState(blankRx)
  const [ai, setAi] = useState({ status: 'idle', data: null, decisions: {} })

  if (!appt) return <p className="py-12 text-center text-muted">Appointment not found.</p>

  const pet = c.petOf(appt.petId)
  const owner = c.ownerOf(pet.ownerId)
  const history = c.records.filter((r) => r.petId === pet.id).sort((a, b) => b.date.localeCompare(a.date))
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const ask = async () => {
    setAi({ status: 'loading', data: null, decisions: {} })
    // Only clinical details are sent. No owner name, phone or address.
    const data = await requestSuggestions({
      species: pet.species, breed: pet.breed, ageYears: ageYears(pet.dob), weightKg: pet.weight,
      symptoms: form.symptoms, history: history.map((h) => h.diagnosis),
    })
    setAi({ status: 'done', data, decisions: {} })
  }

  const decide = (key, value) => setAi((s) => ({ ...s, decisions: { ...s.decisions, [key]: value } }))

  const accept = (key, apply) => {
    decide(key, 'accepted')
    apply()
  }

  const append = (field, text) => setForm((f) => ({ ...f, [field]: f[field] ? `${f[field]}\n${text}` : text }))

  const addRx = () => {
    if (!newRx.medicine) return
    setRx([...rx, newRx])
    setNewRx(blankRx)
  }

  const save = (e) => {
    e.preventDefault()
    const decisions = Object.values(ai.decisions)
    c.saveConsultation({
      appointment: appt, form, prescriptions: rx,
      ai: ai.data ? { suggested: decisions.length, accepted: decisions.filter((d) => d === 'accepted').length, rejected: decisions.filter((d) => d === 'rejected').length } : null,
    })
    navigate('/appointments')
  }

  const Decision = ({ k, onAccept }) =>
    ai.decisions[k] ? (
      <Badge tone={ai.decisions[k] === 'accepted' ? 'green' : 'gray'}>{ai.decisions[k] === 'accepted' ? 'Accepted' : 'Rejected'}</Badge>
    ) : (
      <div className="flex gap-1.5">
        <Button size="sm" variant="secondary" icon="check" onClick={() => accept(k, onAccept)}>Use</Button>
        <Button size="sm" variant="ghost" icon="x" onClick={() => decide(k, 'rejected')}>Reject</Button>
      </div>
    )

  return (
    <>
      <Link to="/appointments" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <Icon name="arrowLeft" className="h-4 w-4" /> Back to appointments
      </Link>
      <PageHeader title="Consultation" subtitle={`${fmtDate(appt.date)} at ${appt.time} · ${c.doctorOf(appt.doctorId).name}`} />

      <div className="grid gap-6 lg:grid-cols-5">
        <form onSubmit={save} className="space-y-6 lg:col-span-3">
          <Card className="p-5">
            <div className="flex items-center gap-4">
              <PetAvatar pet={pet} size="lg" />
              <div className="flex-1">
                <p className="text-lg font-semibold">{pet.name}</p>
                <p className="text-sm text-muted">{pet.breed} · {pet.gender} · {ageText(pet.dob)} · {pet.weight} kg</p>
                <p className="text-sm text-muted">Owner: {owner?.name}</p>
              </div>
            </div>
            {history.length > 0 && (
              <p className="mt-4 rounded-lg bg-surface px-3 py-2 text-sm text-muted">
                Previous: {history.slice(0, 2).map((h) => `${h.diagnosis} (${fmtDate(h.date)})`).join(', ')}
              </p>
            )}
          </Card>

          <Card>
            <CardHeader title="Examination" />
            <div className="space-y-4 p-5">
              <Field label="Symptoms"><Textarea value={form.symptoms} onChange={set('symptoms')} required /></Field>
              <Field label="Diagnosis"><Textarea value={form.diagnosis} onChange={set('diagnosis')} required rows={2} /></Field>
              <Field label="Treatment"><Textarea value={form.treatment} onChange={set('treatment')} /></Field>
              <Field label="Notes"><Textarea value={form.notes} onChange={set('notes')} rows={2} /></Field>
            </div>
          </Card>

          <Card>
            <CardHeader title="Prescription" />
            <div className="space-y-4 p-5">
              {rx.map((r, i) => (
                <div key={i} className="flex items-center justify-between rounded-lg bg-surface px-3 py-2 text-sm">
                  <span>{r.medicine} · {r.dose} · {r.frequency} · {r.duration}</span>
                  <button type="button" onClick={() => setRx(rx.filter((_, j) => j !== i))} className="text-muted hover:text-red-600" aria-label="Remove"><Icon name="x" className="h-4 w-4" /></button>
                </div>
              ))}
              <div className="grid gap-3 sm:grid-cols-4">
                {[['medicine', 'Medicine'], ['dose', 'Dose'], ['frequency', 'Frequency'], ['duration', 'Duration']].map(([k, l]) => (
                  <Field key={k} label={l}><Input value={newRx[k]} onChange={(e) => setNewRx({ ...newRx, [k]: e.target.value })} /></Field>
                ))}
              </div>
              <Button type="button" variant="secondary" icon="plus" onClick={addRx}>Add medicine</Button>
            </div>
          </Card>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => navigate('/appointments')}>Cancel</Button>
            <Button type="submit">Save and complete visit</Button>
          </div>
        </form>

        <aside className="lg:col-span-2">
          <Card className="lg:sticky lg:top-6">
            <CardHeader title="AI clinical support" action={<Badge tone="blue">Draft only</Badge>} />
            <div className="space-y-4 p-5">
              <p className="text-sm text-muted">Uses the symptoms and the pet's details to suggest possible conditions, tests, treatments and medicines. You decide what goes into the record.</p>
              <Button type="button" icon="sparkles" onClick={ask} disabled={!form.symptoms || ai.status === 'loading'} className="w-full">
                {ai.status === 'loading' ? 'Analysing...' : ai.data ? 'Ask again' : 'Get AI suggestions'}
              </Button>

              {ai.data && (
                <div className="space-y-5">
                  <Notice tone="amber">
                    <div className="flex gap-2"><Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>AI-generated suggestions. They can be wrong and must be reviewed by the veterinarian before use.</span></div>
                  </Notice>

                  <section>
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Possible conditions</h3>
                    <ul className="space-y-2.5">
                      {ai.data.conditions.map((x, i) => (
                        <li key={i} className="rounded-lg border border-line p-3">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-medium">{x.name}</p>
                            <Badge tone={likelihoodTone[x.likelihood]}>{x.likelihood}</Badge>
                          </div>
                          <p className="mt-1 text-xs text-muted">{x.reasoning}</p>
                          <div className="mt-2"><Decision k={`c${i}`} onAccept={() => append('diagnosis', x.name)} /></div>
                        </li>
                      ))}
                    </ul>
                  </section>

                  {ai.data.tests.length > 0 && (
                    <section>
                      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Suggested tests</h3>
                      <ul className="list-disc space-y-1 pl-5 text-sm">{ai.data.tests.map((x) => <li key={x}>{x}</li>)}</ul>
                    </section>
                  )}

                  <section>
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Treatment options</h3>
                    <ul className="space-y-2">
                      {ai.data.treatments.map((x, i) => (
                        <li key={i} className="flex items-center justify-between gap-2 text-sm">
                          <span>{x}</span>
                          <Decision k={`t${i}`} onAccept={() => append('treatment', x)} />
                        </li>
                      ))}
                    </ul>
                  </section>

                  {ai.data.medicines.length > 0 && (
                    <section>
                      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Medicines to consider</h3>
                      <ul className="space-y-2.5">
                        {ai.data.medicines.map((m, i) => (
                          <li key={i} className="rounded-lg border border-line p-3 text-sm">
                            <p className="font-medium">{m.name}</p>
                            <p className="text-xs text-muted">{m.dosage} · {m.duration}</p>
                            {m.warning && <p className="mt-1 text-xs text-amber-700">{m.warning}</p>}
                            <div className="mt-2">
                              <Decision k={`m${i}`} onAccept={() => setNewRx({ medicine: m.name, dose: '', frequency: '', duration: m.duration })} />
                            </div>
                          </li>
                        ))}
                      </ul>
                      <p className="mt-2 text-xs text-muted">Using a medicine fills the prescription form. Enter the dose yourself.</p>
                    </section>
                  )}

                  {ai.data.warnings.map((w) => <p key={w} className="text-xs text-amber-800">{w}</p>)}
                  <p className="border-t border-line pt-3 text-xs text-muted">{ai.data.source}. Your decisions are logged with the visit.</p>
                </div>
              )}
            </div>
          </Card>
        </aside>
      </div>
    </>
  )
}
