
import { useMemo, useState } from 'react'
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
  Textarea,
} from '../components/ui'
import { SLOTS, fmtDate, today } from '../lib/format'
import { navigate } from '../router'
import {
  animalSpeciesLabel,
  PET_BREEDS,
  PET_SPECIES,
} from '../data/petOptions'
import { useAuth } from '../store/AuthContext'
import { useScoped } from '../store/useScoped'

const FILTERS = [
  'All',
  'Pending',
  'Confirmed',
  'Completed',
  'Cancelled',
]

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

const BLANK_FORM = {
  petIds: [],
  doctorId: '',
  date: today(),
  time: '',
  reason: '',
  visitType: 'clinic',
  visitAddress: '',
  visitCity: '',
  contactPerson: '',
  contactPhone: '',
  estimatedDurationMinutes: '30',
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

  const [form, setForm] = useState({ ...BLANK_FORM })

  const t = today()

  const isOwner = user.role === 'owner'
  const isDoctor = user.role === 'doctor'
  const isStaff =
    user.role === 'admin' ||
    user.role === 'receptionist'

  const availablePets = c.pets || []

  const selectedPets = useMemo(
    () =>
      availablePets.filter((pet) =>
        form.petIds.includes(String(pet.id))
      ),
    [availablePets, form.petIds]
  )

  const selectedAnimalCount = selectedPets.reduce(
    (total, pet) =>
      total + Number(pet.animalCount || 1),
    0
  )

  const duration = Number(
    form.estimatedDurationMinutes || 30
  )

  const set = (key) => (event) => {
    const value = event.target.value

    setForm((previous) => ({
      ...previous,
      [key]: value,
      ...(key === 'doctorId' ||
      key === 'date' ||
      key === 'estimatedDurationMinutes'
        ? { time: '' }
        : {}),
    }))
  }

  const setPetField = (key) => (event) =>
    setPetDraft((previous) => ({
      ...previous,
      [key]: event.target.value,
      ...(key === 'species'
        ? { breed: '', speciesDetails: '' }
        : {}),
    }))

  const togglePet = (petId) => {
    const id = String(petId)

    setForm((previous) => ({
      ...previous,
      petIds: previous.petIds.includes(id)
        ? previous.petIds.filter((item) => item !== id)
        : [...previous.petIds, id],
      time: '',
    }))
  }

  const resetForm = () => {
    setForm({ ...BLANK_FORM, date: today() })
    setError('')
  }

  // REGISTER A NEW ANIMAL

  const registerPet = async (event) => {
    event.preventDefault()
    setPetError('')
    setSavingPet(true)

    try {
      const pet = await c.addPet({
        ...petDraft,
        ownerId: user.ownerId,
        weight: petDraft.weight
          ? Number(petDraft.weight)
          : null,
        animalCount: Number(petDraft.animalCount),
      })

      setForm((previous) => ({
        ...previous,
        petIds: [
          ...new Set([
            ...previous.petIds,
            String(pet.id),
          ]),
        ],
      }))

      setPetDraft({ ...BLANK_PET })
      setAddPetOpen(false)
    } catch (err) {
      setPetError(
        err.message || 'Unable to register your animal.'
      )
    } finally {
      setSavingPet(false)
    }
  }

  // FILTER APPOINTMENTS

  let list = c.appointments || []

  if (isDoctor) {
    list = list.filter(
      (appointment) =>
        String(appointment.doctorId) ===
        String(user.doctorId)
    )
  }

  if (when === 'today') {
    list = list.filter(
      (appointment) => appointment.date === t
    )
  }

  if (when === 'upcoming') {
    list = list.filter(
      (appointment) => appointment.date >= t
    )
  }

  if (filter !== 'All') {
    list = list.filter(
      (appointment) => appointment.status === filter
    )
  }

  list = [...list].sort((a, b) =>
    (a.date + a.time).localeCompare(b.date + b.time)
  )

  // BOOK APPOINTMENT

  const book = async (event) => {
    event.preventDefault()
    setError('')

    if (!form.petIds.length) {
      setError('Please select at least one animal.')
      return
    }

    if (!form.doctorId) {
      setError('Please select a veterinarian.')
      return
    }

    if (!form.time) {
      setError('Please choose an available time slot.')
      return
    }

    if (!form.reason.trim()) {
      setError('Please enter the reason for the visit.')
      return
    }

    if (
      !Number.isInteger(duration) ||
      duration < 15 ||
      duration > 1440
    ) {
      setError(
        'Appointment duration must be between 15 and 1440 minutes.'
      )
      return
    }

    if (
      form.visitType !== 'clinic' &&
      !form.visitAddress.trim()
    ) {
      setError(
        'Address is required for farm and home visits.'
      )
      return
    }

    setSubmitting(true)

    try {
      const payload = {
        ...form,
        petIds: form.petIds,
        estimatedDurationMinutes: duration,
      }

      const result = await c.bookAppointment(payload)

      if (!result.ok) {
        setError(
          result.error || 'Unable to book appointment.'
        )
        return
      }

      setOpen(false)
      resetForm()
    } catch (err) {
      setError(
        err.message || 'Something went wrong.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  // UPDATE APPOINTMENT STATUS

  const updateStatus = async (appointmentId, status) => {
    setError('')
    setUpdatingId(appointmentId)

    try {
      const result = await c.setAppointmentStatus(
        appointmentId,
        status
      )

      if (!result.ok) {
        setError(
          result.error ||
          `Unable to ${status.toLowerCase()} appointment.`
        )
      }
    } catch (err) {
      setError(
        err.message || 'Unable to update appointment.'
      )
    } finally {
      setUpdatingId(null)
    }
  }

  // GET ALL ANIMALS ATTACHED TO AN APPOINTMENT

  const getAppointmentPets = (appointment) => {
    if (
      Array.isArray(appointment.pets) &&
      appointment.pets.length
    ) {
      return appointment.pets.map(
        (pet) =>
          c.petOf(pet.id) || {
            ...pet,
            id: String(pet.id),
          }
      )
    }

    const ids =
      appointment.petIds?.length
        ? appointment.petIds
        : [appointment.petId]

    return ids
      .filter(Boolean)
      .map((id) => c.petOf(id))
      .filter(Boolean)
  }

  return (
    <>
      <PageHeader
        title="Appointments"
        subtitle={
          isDoctor
            ? 'Your schedule'
            : 'Book and manage clinic, farm and home visits'
        }
        action={
          !isDoctor && (
            <Button
              icon="plus"
              onClick={() => {
                resetForm()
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
          {FILTERS.map((item) => (
            <button
              key={item}
              onClick={() => setFilter(item)}
              className={`rounded-full border px-3 py-1.5 text-sm ${
                filter === item
                  ? 'border-brand-600 bg-brand-50 text-brand-700'
                  : 'border-line bg-white text-muted hover:bg-surface'
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="w-40">
          <Select
            value={when}
            onChange={(event) =>
              setWhen(event.target.value)
            }
          >
            <option value="today">Today</option>
            <option value="upcoming">Upcoming</option>
            <option value="all">All dates</option>
          </Select>
        </div>
      </div>

      <Card>
        <Table
          head={[
            'When',
            'Visit',
            'Animal(s)',
            'Doctor',
            'Reason',
            'Status',
            '',
          ]}
          empty={
            list.length
              ? ''
              : 'No appointments match.'
          }
        >
          {list.map((appointment) => {
            const appointmentPets =
              getAppointmentPets(appointment)

            const primaryPet = appointmentPets[0]

            const canManage =
              appointment.status === 'Pending' ||
              appointment.status === 'Confirmed'

            return (
              <tr key={appointment.id}>
                <Td className="whitespace-nowrap">
                  <p className="font-medium">
                    {fmtDate(appointment.date)}
                  </p>
                  <p className="text-xs tabular-nums text-muted">
                    {appointment.time}
                  </p>
                  <p className="text-xs text-muted">
                    {appointment.estimatedDurationMinutes || 30} min
                  </p>
                </Td>

                <Td>
                  <div className="space-y-1">
                    <Badge tone="info">
                      {appointment.visitType === 'farm'
                        ? 'Farm Visit'
                        : appointment.visitType === 'home'
                          ? 'Home Visit'
                          : 'Clinic Visit'}
                    </Badge>

                    {appointment.visitType !== 'clinic' && (
                      <p className="max-w-40 text-xs text-muted">
                        {appointment.visitAddress}
                        {appointment.visitCity
                          ? `, ${appointment.visitCity}`
                          : ''}
                      </p>
                    )}
                  </div>
                </Td>

                <Td>
                  <div className="flex items-start gap-2.5">
                    <PetAvatar pet={primaryPet} />

                    <div className="min-w-0">
                      {appointmentPets.map((pet) => (
                        <p
                          key={pet.id}
                          className="font-medium"
                        >
                          {pet.name || 'Unknown animal'}
                          {Number(pet.animalCount) > 1
                            ? ` · ${pet.animalCount} animals`
                            : ''}
                        </p>
                      ))}

                      {appointmentPets.length > 1 && (
                        <p className="mt-1 text-xs text-muted">
                          {appointmentPets.length} registered groups/records
                        </p>
                      )}
                    </div>
                  </div>
                </Td>

                <Td className="whitespace-nowrap text-muted">
                  {c.doctorOf(appointment.doctorId)?.name ||
                    appointment.doctorName ||
                    'Unknown doctor'}
                </Td>

                <Td className="text-muted">
                  {appointment.reason}
                </Td>

                <Td>
                  <Badge tone={statusTone[appointment.status]}>
                    {appointment.status}
                  </Badge>
                </Td>

                <Td>
                  <div className="flex justify-end gap-2">
                    {isDoctor && canManage && (
                      <Button
                        size="sm"
                        icon="stethoscope"
                        onClick={() =>
                          navigate(
                            `/consultation/${appointment.id}`
                          )
                        }
                      >
                        Start consultation
                      </Button>
                    )}

                    {isStaff &&
                      appointment.status === 'Pending' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={
                            updatingId === appointment.id
                          }
                          onClick={() =>
                            updateStatus(
                              appointment.id,
                              'Confirmed'
                            )
                          }
                        >
                          {updatingId === appointment.id
                            ? 'Updating...'
                            : 'Confirm'}
                        </Button>
                      )}

                    {!isDoctor && canManage && (
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={
                          updatingId === appointment.id
                        }
                        onClick={() =>
                          updateStatus(
                            appointment.id,
                            'Cancelled'
                          )
                        }
                      >
                        {updatingId === appointment.id
                          ? 'Updating...'
                          : 'Cancel'}
                      </Button>
                    )}
                  </div>
                </Td>
              </tr>
            )
          })}
        </Table>
      </Card>

      {/* BOOK APPOINTMENT MODAL */}

      {open && (
        <Modal
          title="Book appointment"
          onClose={() =>
            !submitting && setOpen(false)
          }
          wide
        >
          <form
            onSubmit={book}
            className="space-y-5"
          >
            {/* VISIT TYPE */}

            <div>
              <Field label="Visit type">
                <Select
                  value={form.visitType}
                  onChange={set('visitType')}
                  required
                >
                  <option value="clinic">
                    Clinic Visit
                  </option>
                  <option value="farm">
                    Farm Visit
                  </option>
                  <option value="home">
                    Home Visit
                  </option>
                </Select>
              </Field>

              <p className="mt-1 text-xs text-muted">
                Select where the veterinarian will provide the service.
              </p>
            </div>

            {/* ANIMAL SELECTION */}

            <div>
              <Field label="Select registered animals">
                <div className="max-h-56 space-y-2 overflow-y-auto rounded-lg border border-line p-3">
                  {availablePets.length === 0 ? (
                    <p className="text-sm text-muted">
                      No registered animals available.
                    </p>
                  ) : (
                    availablePets.map((pet) => {
                      const checked =
                        form.petIds.includes(String(pet.id))

                      return (
                        <label
                          key={pet.id}
                          className="flex cursor-pointer items-start gap-3 rounded-lg p-2 hover:bg-surface"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              togglePet(pet.id)
                            }
                            className="mt-1 h-4 w-4 accent-current"
                          />

                          <span className="min-w-0 text-sm">
                            <span className="block font-medium">
                              {pet.name}
                            </span>

                            <span className="block text-xs text-muted">
                              {animalSpeciesLabel(pet)}
                              {pet.animalCount > 1
                                ? ` · ${pet.animalCount} animals`
                                : ''}
                              {pet.breed
                                ? ` · ${pet.breed}`
                                : ''}
                              {!isOwner &&
                                ` · ${c.ownerOf(pet.ownerId)?.name || 'Owner'}`}
                            </span>
                          </span>
                        </label>
                      )
                    })
                  )}
                </div>
              </Field>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted">
                  {selectedPets.length} record(s) selected
                  {' · '}
                  {selectedAnimalCount} animal(s) in total
                </p>

                {isOwner && (
                  <button
                    type="button"
                    className="text-sm font-medium text-brand-700 hover:underline"
                    onClick={() => {
                      setPetError('')
                      setPetDraft({ ...BLANK_PET })
                      setAddPetOpen(true)
                    }}
                  >
                    + Register an animal
                  </button>
                )}
              </div>
            </div>

            {/* OFFSITE VISIT DETAILS */}

            {form.visitType !== 'clinic' && (
              <div className="space-y-3 rounded-lg border border-line p-4">
                <h3 className="font-semibold">
                  {form.visitType === 'farm'
                    ? 'Farm visit details'
                    : 'Home visit details'}
                </h3>

                <Field label="Complete address">
                  <Textarea
                    value={form.visitAddress}
                    onChange={set('visitAddress')}
                    placeholder="House, street, farm or location details"
                    rows={2}
                    required
                  />
                </Field>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="City">
                    <Input
                      value={form.visitCity}
                      onChange={set('visitCity')}
                      placeholder="Enter city"
                    />
                  </Field>

                  <Field label="Contact person">
                    <Input
                      value={form.contactPerson}
                      onChange={set('contactPerson')}
                      placeholder="Person available at location"
                    />
                  </Field>

                  <Field label="Contact phone">
                    <Input
                      type="tel"
                      value={form.contactPhone}
                      onChange={set('contactPhone')}
                      placeholder="Contact number"
                    />
                  </Field>
                </div>
              </div>
            )}

            {/* DOCTOR AND DATE */}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Veterinarian">
                <Select
                  value={form.doctorId}
                  onChange={set('doctorId')}
                  required
                >
                  <option value="">
                    {c.doctors.length
                      ? 'Select veterinarian'
                      : 'No registered veterinarians available'}
                  </option>

                  {c.doctors.map((doctor) => (
                    <option
                      key={doctor.id}
                      value={doctor.id}
                    >
                      {doctor.name} · {doctor.specialization}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Appointment date">
                <Input
                  type="date"
                  min={t}
                  value={form.date}
                  onChange={set('date')}
                  required
                />
              </Field>

              <Field label="Estimated duration (minutes)">
                <Select
                  value={form.estimatedDurationMinutes}
                  onChange={set(
                    'estimatedDurationMinutes'
                  )}
                  required
                >
                  <option value="15">15 minutes</option>
                  <option value="30">30 minutes</option>
                  <option value="45">45 minutes</option>
                  <option value="60">1 hour</option>
                  <option value="90">1 hour 30 minutes</option>
                  <option value="120">2 hours</option>
                  <option value="180">3 hours</option>
                  <option value="240">4 hours</option>
                  <option value="480">8 hours</option>
                </Select>
              </Field>

              <Field label="Reason for visit">
                <Input
                  value={form.reason}
                  onChange={set('reason')}
                  placeholder="e.g. Vaccination, checkup, emergency"
                  required
                />
              </Field>
            </div>

            {/* AVAILABLE TIME SLOTS */}

            <div>
              <p className="mb-2 text-sm font-medium">
                Available time slots
              </p>

              {form.doctorId && form.date ? (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                  {SLOTS.map((slot) => {
                    const taken = c.isSlotTaken(
                      form.doctorId,
                      form.date,
                      slot,
                      duration
                    )

                    return (
                      <button
                        type="button"
                        key={slot}
                        disabled={taken}
                        onClick={() =>
                          setForm((previous) => ({
                            ...previous,
                            time: slot,
                          }))
                        }
                        className={`rounded-lg border px-2 py-2 text-sm tabular-nums ${
                          form.time === slot
                            ? 'border-brand-600 bg-brand-600 text-white'
                            : taken
                              ? 'cursor-not-allowed border-line bg-surface text-muted/60 line-through'
                              : 'border-line hover:border-brand-500'
                        }`}
                      >
                        {slot}
                      </button>
                    )
                  })}
                </div>
              ) : (
                <p className="text-sm text-muted">
                  Select a veterinarian and date to see available slots.
                </p>
              )}

              <p className="mt-2 text-xs text-muted">
                Unavailable slots are blocked when the requested duration overlaps an existing appointment.
              </p>
            </div>

            {/* SELECTED ANIMALS SUMMARY */}

            {selectedPets.length > 0 && (
              <div className="rounded-lg bg-surface p-3">
                <p className="mb-2 text-sm font-semibold">
                  Appointment summary
                </p>

                {selectedPets.map((pet) => (
                  <p
                    key={pet.id}
                    className="text-sm text-muted"
                  >
                    • {pet.name} — {animalSpeciesLabel(pet)}
                    {pet.animalCount > 1
                      ? ` (${pet.animalCount} animals)`
                      : ''}
                  </p>
                ))}

                <p className="mt-2 text-sm font-medium">
                  Total animals: {selectedAnimalCount}
                </p>
              </div>
            )}

            {error && (
              <Notice tone="red">
                {error}
              </Notice>
            )}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={submitting}
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>

              <Button
                type="submit"
                disabled={submitting}
              >
                {submitting
                  ? 'Booking...'
                  : 'Book appointment'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* REGISTER ANIMAL MODAL */}

      {addPetOpen && (
        <Modal
          title="Register an animal"
          onClose={() =>
            !savingPet && setAddPetOpen(false)
          }
        >
          <form
            onSubmit={registerPet}
            className="space-y-4"
          >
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
                <Select
                  value={petDraft.species}
                  onChange={setPetField('species')}
                  required
                >
                  {PET_SPECIES.map((species) => (
                    <option
                      key={species}
                      value={species}
                    >
                      {species === 'Other'
                        ? 'Other (describe)'
                        : species}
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
                  required={
                    Number(petDraft.animalCount) === 1
                  }
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Mixed / unknown">
                    Mixed / unknown
                  </option>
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
                {(PET_BREEDS[petDraft.species] || []).map(
                  (breed) => (
                    <option
                      key={breed}
                      value={breed}
                    />
                  )
                )}
              </datalist>
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Date of birth (optional for groups)">
                <Input
                  type="date"
                  max={t}
                  value={petDraft.dob}
                  onChange={setPetField('dob')}
                  required={
                    Number(petDraft.animalCount) === 1
                  }
                />
              </Field>

              <Field label="Weight per animal (kg)">
                <Input
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={petDraft.weight}
                  onChange={setPetField('weight')}
                  required={
                    Number(petDraft.animalCount) === 1
                  }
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
                placeholder="Relevant health background, allergies or additional details"
                rows={3}
              />
            </Field>

            {petError && (
              <Notice tone="red">
                {petError}
              </Notice>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setAddPetOpen(false)}
                disabled={savingPet}
              >
                Cancel
              </Button>

              <Button
                type="submit"
                disabled={savingPet}
              >
                {savingPet
                  ? 'Saving...'
                  : 'Save and select animal'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
