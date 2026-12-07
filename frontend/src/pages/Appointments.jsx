
import { useState } from 'react'
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  Modal,
  Notice,
  PageHeader,
  PetAvatar,
  Select,
  Table,
  Td,
  statusTone
} from '../components/ui'
import { SLOTS, fmtDate, today } from '../lib/format'
import { navigate } from '../router'
import { useAuth } from '../store/AuthContext'
import { useScoped } from '../store/useScoped'

const FILTERS = ['All', 'Pending', 'Confirmed', 'Completed', 'Cancelled']

export default function Appointments() {
  const c = useScoped()
  const { user } = useAuth()

  const [filter, setFilter] = useState('All')
  const [when, setWhen] = useState('upcoming')
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [updatingId, setUpdatingId] = useState(null)

  const [form, setForm] = useState({
    petId: '',
    doctorId: '',
    date: today(),
    time: '',
    reason: ''
  })

  const set = (k) => (e) =>
    setForm({
      ...form,
      [k]: e.target.value,
      ...(k !== 'reason' && k !== 'petId' ? { time: '' } : {})
    })

  const t = today()

  const isDoctor = user.role === 'doctor'
  const isStaff = user.role === 'admin' || user.role === 'receptionist'

  let list = c.appointments

  if (isDoctor) {
    list = list.filter((a) => a.doctorId === user.doctorId)
  }

  if (when === 'today') {
    list = list.filter((a) => a.date === t)
  }

  if (when === 'upcoming') {
    list = list.filter((a) => a.date >= t)
  }

  if (filter !== 'All') {
    list = list.filter((a) => a.status === filter)
  }

  list = [...list].sort((a, b) =>
    (a.date + a.time).localeCompare(b.date + b.time)
  )

  // Book appointment through backend API
  const book = async (e) => {
    e.preventDefault()
    setError('')

    if (!form.time) {
      setError('Please choose a time slot.')
      return
    }

    setSubmitting(true)

    try {
      const res = await c.bookAppointment(form)

      if (!res.ok) {
        setError(res.error || 'Unable to book appointment.')
        return
      }

      setOpen(false)

      setForm({
        petId: '',
        doctorId: '',
        date: today(),
        time: '',
        reason: ''
      })
    } catch (err) {
      setError(err.message || 'Something went wrong.')
    } finally {
      setSubmitting(false)
    }
  }

  // Update appointment status through backend API
  const updateStatus = async (appointmentId, status) => {
    setError('')
    setUpdatingId(appointmentId)

    try {
      const res = await c.setAppointmentStatus(appointmentId, status)

      if (!res.ok) {
        setError(res.error || `Unable to ${status.toLowerCase()} appointment.`)
      }
    } catch (err) {
      setError(err.message || 'Unable to update appointment.')
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <>
      <PageHeader
        title="Appointments"
        subtitle={isDoctor ? 'Your schedule' : 'Book and manage visits'}
        action={
          !isDoctor && (
            <Button
              icon="plus"
              onClick={() => {
                setError('')
                setOpen(true)
              }}
            >
              Book appointment
            </Button>
          )
        }
      />

      {error && !open && (
        <div className="mb-4">
          <Notice tone="red">{error}</Notice>
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-full border px-3 py-1.5 text-sm ${
                filter === f
                  ? 'border-brand-600 bg-brand-50 text-brand-700'
                  : 'border-line bg-white text-muted hover:bg-surface'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="w-40">
          <Select value={when} onChange={(e) => setWhen(e.target.value)}>
            <option value="today">Today</option>
            <option value="upcoming">Upcoming</option>
            <option value="all">All dates</option>
          </Select>
        </div>
      </div>

      <Card>
        <Table
          head={['When', 'Pet', 'Doctor', 'Reason', 'Status', '']}
          empty={list.length ? '' : 'No appointments match.'}
        >
          {list.map((a) => {
            const pet = c.petOf(a.petId)
            const canManage =
              a.status === 'Pending' || a.status === 'Confirmed'

            return (
              <tr key={a.id}>
                <Td className="whitespace-nowrap">
                  <p className="font-medium">{fmtDate(a.date)}</p>
                  <p className="text-xs tabular-nums text-muted">{a.time}</p>
                </Td>

                <Td>
                  <div className="flex items-center gap-2.5">
                    <PetAvatar pet={pet} />
                    <span className="font-medium">{pet?.name || 'Unknown pet'}</span>
                  </div>
                </Td>

                <Td className="whitespace-nowrap text-muted">
                  {c.doctorOf(a.doctorId)?.name || 'Unknown doctor'}
                </Td>

                <Td className="text-muted">{a.reason}</Td>

                <Td>
                  <Badge tone={statusTone[a.status]}>
                    {a.status}
                  </Badge>
                </Td>

                <Td>
                  <div className="flex justify-end gap-2">
                    {isDoctor && canManage && (
                      <Button
                        size="sm"
                        icon="stethoscope"
                        onClick={() => navigate(`/consultation/${a.id}`)}
                      >
                        Start consultation
                      </Button>
                    )}

                    {isStaff && a.status === 'Pending' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={updatingId === a.id}
                        onClick={() => updateStatus(a.id, 'Confirmed')}
                      >
                        {updatingId === a.id ? 'Updating...' : 'Confirm'}
                      </Button>
                    )}

                    {!isDoctor && canManage && (
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={updatingId === a.id}
                        onClick={() => updateStatus(a.id, 'Cancelled')}
                      >
                        {updatingId === a.id ? 'Updating...' : 'Cancel'}
                      </Button>
                    )}
                  </div>
                </Td>
              </tr>
            )
          })}
        </Table>
      </Card>

      {open && (
        <Modal
          title="Book appointment"
          onClose={() => !submitting && setOpen(false)}
          wide
        >
          <form onSubmit={book} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Pet">
                <Select
                  value={form.petId}
                  onChange={set('petId')}
                  required
                >
                  <option value="">Select pet</option>
                  {c.pets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({c.ownerOf(p.ownerId)?.name})
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Doctor">
                <Select
                  value={form.doctorId}
                  onChange={set('doctorId')}
                  required
                >
                  <option value="">Select doctor</option>
                  {c.doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} · {d.specialization}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Date">
                <Input
                  type="date"
                  min={t}
                  value={form.date}
                  onChange={set('date')}
                  required
                />
              </Field>

              <Field label="Reason">
                <Input
                  value={form.reason}
                  onChange={set('reason')}
                  placeholder="e.g. Vaccination"
                  required
                />
              </Field>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium">Time slot</p>

              {form.doctorId && form.date ? (
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                  {SLOTS.map((s) => {
                    const taken = c.isSlotTaken(
                      form.doctorId,
                      form.date,
                      s
                    )

                    return (
                      <button
                        type="button"
                        key={s}
                        disabled={taken}
                        onClick={() =>
                          setForm({ ...form, time: s })
                        }
                        className={`rounded-lg border px-2 py-1.5 text-sm tabular-nums ${
                          form.time === s
                            ? 'border-brand-600 bg-brand-600 text-white'
                            : taken
                              ? 'cursor-not-allowed border-line bg-surface text-muted/60 line-through'
                              : 'border-line hover:border-brand-500'
                        }`}
                      >
                        {s}
                      </button>
                    )
                  })}
                </div>
              ) : (
                <p className="text-sm text-muted">
                  Choose a doctor and date to see free slots.
                </p>
              )}

              <p className="mt-2 text-xs text-muted">
                Struck-through slots are already booked, so double-booking is not possible.
              </p>
            </div>

            {error && <Notice tone="red">{error}</Notice>}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={submitting}
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>

              <Button type="submit" disabled={submitting}>
                {submitting ? 'Booking...' : 'Book appointment'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
