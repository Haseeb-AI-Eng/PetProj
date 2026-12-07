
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
  statusTone,
  Textarea
} from '../components/ui'
import { SLOTS, fmtDate, today } from '../lib/format'
import { navigate } from '../router'
import { animalSpeciesLabel, PET_BREEDS, PET_SPECIES } from '../data/petOptions'
import { useAuth } from '../store/AuthContext'
import { useScoped } from '../store/useScoped'

const FILTERS = ['All', 'Pending', 'Confirmed', 'Completed', 'Cancelled']
const BLANK_PET = {
  name: '',
  species: 'Dog',
  speciesDetails: '',
  animalCount: '1',
  breed: '',
  gender: 'Male',
  dob: '',
  weight: '',
  registrationSymptoms: '',
  registrationDiagnosis: '',
  registrationTreatment: '',
  registrationNotes: '',
}

export default function Appointments() {
  const c = useScoped()
  const { user } = useAuth()

  const [filter, setFilter] = useState('All')
  const [when, setWhen] = useState('upcoming')
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [updatingId, setUpdatingId] = useState(null)
  const [addPetOpen, setAddPetOpen] = useState(false)
  const [petDraft, setPetDraft] = useState({ ...BLANK_PET })
  const [petError, setPetError] = useState('')
  const [savingPet, setSavingPet] = useState(false)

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

  const setPetField = (key) => (event) =>
    setPetDraft((previous) => ({
      ...previous,
      [key]: event.target.value,
      ...(key === 'species' ? { breed: '', speciesDetails: '' } : {}),
    }))

  const t = today()

  const isOwner = user.role === 'owner'
  const isDoctor = user.role === 'doctor'
  const isStaff = user.role === 'admin' || user.role === 'receptionist'

  const registerPet = async (event) => {
    event.preventDefault()
    setPetError('')
    setSavingPet(true)

    try {
      const pet = await c.addPet({
        ...petDraft,
        ownerId: user.ownerId,
        weight: petDraft.weight ? Number(petDraft.weight) : null,
        animalCount: Number(petDraft.animalCount),
      })

      setForm((previous) => ({ ...previous, petId: pet.id }))
      setPetDraft({ ...BLANK_PET })
      setAddPetOpen(false)
    } catch (err) {
      setPetError(err.message || 'Unable to register your animal.')
    } finally {
      setSavingPet(false)
    }
  }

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
                setAddPetOpen(false)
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
          head={['When', 'Animal', 'Doctor', 'Reason', 'Status', '']}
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
                    <span className="font-medium">
                      {pet?.name || 'Unknown animal'}
                      {pet?.animalCount > 1 ? ` · ${pet.animalCount} animals` : ''}
                    </span>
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
              <Field label="Animal">
                <Select
                  value={form.petId}
                  onChange={set('petId')}
                  required
                >
                  <option value="">
                    {c.pets.length ? 'Select your animal' : 'No animals registered yet'}
                  </option>
                  {c.pets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {animalSpeciesLabel(p)}
                      {p.animalCount > 1 ? ` · ${p.animalCount} animals` : ''}
                      {p.breed ? ` · ${p.breed}` : ''}
                      {!isOwner && ` (${c.ownerOf(p.ownerId)?.name || 'owner'})`}
                    </option>
                  ))}
                </Select>
              </Field>
              {isOwner && (
                <p className="text-sm text-muted sm:col-span-2">
                  {c.pets.length ? "Can't find your animal?" : 'No animals registered yet.'}{' '}
                  <button
                    type="button"
                    className="font-medium text-brand-700 hover:underline"
                    onClick={() => {
                      setPetError('')
                      setPetDraft({ ...BLANK_PET })
                      setAddPetOpen(true)
                    }}
                  >
                    Register an animal here
                  </button>
                </p>
              )}

              <Field label="Physician">
                <Select
                  value={form.doctorId}
                  onChange={set('doctorId')}
                  required
                >
                  <option value="">
                    {c.doctors.length
                      ? 'Select physician'
                      : 'No registered general physicians available'}
                  </option>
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

      {addPetOpen && (
        <Modal
          title="Register an animal"
          onClose={() => !savingPet && setAddPetOpen(false)}
        >
          <form onSubmit={registerPet} className="space-y-4">
            <Field label="Animal or group name">
              <Input
                value={petDraft.name}
                onChange={setPetField('name')}
                placeholder="e.g. Bella or Farm flock"
                required
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Species">
                <Select value={petDraft.species} onChange={setPetField('species')} required>
                  {PET_SPECIES.map((species) => (
                    <option key={species} value={species}>
                      {species === 'Other' ? 'Other (describe)' : species}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Number of animals">
                <Input
                  type="number"
                  min="1"
                  step="1"
                  value={petDraft.animalCount}
                  onChange={setPetField('animalCount')}
                  required
                />
              </Field>
              <Field label="Gender">
                <Select
                  value={petDraft.gender}
                  onChange={setPetField('gender')}
                  required={Number(petDraft.animalCount) === 1}
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Mixed / unknown">Mixed / unknown</option>
                </Select>
              </Field>
            </div>

            {petDraft.species === 'Other' && (
              <Field label="Describe the animal or group">
                <Input
                  value={petDraft.speciesDetails}
                  onChange={setPetField('speciesDetails')}
                  placeholder="e.g. poultry flock of laying hens"
                  required
                />
              </Field>
            )}

            <Field label="Breed (optional)">
              <Input
                value={petDraft.breed}
                onChange={setPetField('breed')}
                placeholder="Select a suggestion or enter a breed"
                list="appointment-pet-breed-options"
              />
              <datalist id="appointment-pet-breed-options">
                {(PET_BREEDS[petDraft.species] || []).map((breed) => (
                  <option key={breed} value={breed} />
                ))}
              </datalist>
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Date of birth (optional for groups)">
                <Input
                  type="date"
                  max={t}
                  value={petDraft.dob}
                  onChange={setPetField('dob')}
                  required={Number(petDraft.animalCount) === 1}
                />
              </Field>
              <Field label="Weight per animal (kg, optional for groups)">
                <Input
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={petDraft.weight}
                  onChange={setPetField('weight')}
                  required={Number(petDraft.animalCount) === 1}
                />
              </Field>
            </div>

            <Field label="Symptoms (optional)">
              <Textarea
                value={petDraft.registrationSymptoms}
                onChange={setPetField('registrationSymptoms')}
                placeholder="Current symptoms or flock health concerns"
                rows={3}
              />
            </Field>

            <Field label="Diagnosis (optional)">
              <Textarea
                value={petDraft.registrationDiagnosis}
                onChange={setPetField('registrationDiagnosis')}
                rows={2}
              />
            </Field>

            <Field label="Treatment (optional)">
              <Textarea
                value={petDraft.registrationTreatment}
                onChange={setPetField('registrationTreatment')}
                rows={3}
              />
            </Field>

            <Field label="Notes (optional)">
              <Textarea
                value={petDraft.registrationNotes}
                onChange={setPetField('registrationNotes')}
                placeholder="Relevant health background, allergies, or additional details"
                rows={3}
              />
            </Field>

            {petError && <Notice tone="red">{petError}</Notice>}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setAddPetOpen(false)}
                disabled={savingPet}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingPet}>
                {savingPet ? 'Saving...' : 'Save and select animal'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
