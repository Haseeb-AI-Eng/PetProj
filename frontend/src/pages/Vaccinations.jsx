import { useState } from 'react'
import { Badge, Button, Card, Field, Input, Modal, PageHeader, Select, Table, Td } from '../components/ui'
import { daysUntil, fmtDate, iso, today } from '../lib/format'
import { animalSpeciesLabel } from '../data/petOptions'
import { useAuth } from '../store/AuthContext'
import { useScoped } from '../store/useScoped'

const status = (d) => (d < 0 ? ['Overdue', 'red'] : d <= 30 ? ['Due soon', 'amber'] : ['Up to date', 'green'])

export default function Vaccinations() {
  const c = useScoped()
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const blank = { petId: '', vaccine: '', givenOn: today(), nextDue: iso(365) }
  const [form, setForm] = useState(blank)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const canAdd = user.role === 'doctor'
  const canRemind = user.role === 'admin' || user.role === 'receptionist'
  const list = [...c.vaccinations].sort((a, b) => a.nextDue.localeCompare(b.nextDue))

  const save = (e) => {
    e.preventDefault()
    c.addVaccination({ ...form, doctorId: user.doctorId })
    setForm(blank)
    setOpen(false)
  }

  return (
    <>
      <PageHeader
        title="Vaccinations"
        subtitle="Upcoming and overdue vaccinations, soonest first"
        action={canAdd && <Button icon="plus" onClick={() => setOpen(true)}>Record vaccination</Button>}
      />
      <Card>
        <Table head={['Animal', 'Vaccine', 'Last given', 'Next due', 'Status', '']} empty={list.length ? '' : 'No vaccination records.'}>
          {list.map((v) => {
            const d = daysUntil(v.nextDue)
            const [label, tone] = status(d)
            const animal = c.petOf(v.petId)
            return (
              <tr key={v.id}>
                <Td className="font-medium">
                  {animal.name}
                  {animal.animalCount > 1 ? ` · ${animal.animalCount} animals` : ''}
                </Td>
                <Td>{v.vaccine}</Td>
                <Td className="whitespace-nowrap text-muted">{fmtDate(v.givenOn)}</Td>
                <Td className="whitespace-nowrap">{fmtDate(v.nextDue)}</Td>
                <Td><Badge tone={tone}>{label}</Badge></Td>
                <Td>
                  <div className="flex justify-end">
                    {canRemind && d <= 30 && (v.reminded ? <Badge tone="gray">Reminder sent</Badge> : <Button size="sm" variant="secondary" icon="bell" onClick={() => c.markReminded(v.id)}>Send reminder</Button>)}
                  </div>
                </Td>
              </tr>
            )
          })}
        </Table>
      </Card>

      {open && (
        <Modal title="Record vaccination" onClose={() => setOpen(false)}>
          <form onSubmit={save} className="space-y-4">
            <Field label="Animal">
              <Select value={form.petId} onChange={set('petId')} required>
                <option value="">Select animal</option>
                {c.pets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {animalSpeciesLabel(p)}
                    {p.animalCount > 1 ? ` · ${p.animalCount} animals` : ''}
                    {` (${c.ownerOf(p.ownerId)?.name})`}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Vaccine"><Input value={form.vaccine} onChange={set('vaccine')} placeholder="e.g. Rabies" required /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date given"><Input type="date" value={form.givenOn} onChange={set('givenOn')} required /></Field>
              <Field label="Next due"><Input type="date" value={form.nextDue} onChange={set('nextDue')} required /></Field>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit">Save</Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
