
import { useMemo, useState } from 'react'
import {
  Button,
  Card,
  Field,
  Input,
  Modal,
  PageHeader,
  PetAvatar,
  SearchInput,
  Select,
  Notice,
  Textarea,
} from '../components/ui'
import { ageText } from '../lib/format'
import {
  animalSpeciesLabel,
  countAnimals,
  PET_BREEDS,
  PET_SPECIES,
  PET_SPECIES_GROUPS,
} from '../data/petOptions'
import { Link } from '../router'
import { useAuth } from '../store/AuthContext'
import { useScoped } from '../store/useScoped'

const StatCard = ({ label, value, detail, icon }) => (
  <Card className="p-4">
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="text-sm text-muted">{label}</p>
        <p className="mt-1 text-2xl font-bold">{value}</p>
        <p className="mt-1 text-xs text-muted">{detail}</p>
      </div>
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-xl">
        {icon}
      </div>
    </div>
  </Card>
)

export default function Pets() {
  const c = useScoped()
  const { user } = useAuth()

  const [q, setQ] = useState('')
  const [species, setSpecies] = useState('All')
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const blank = {
    ownerId: user.role === 'owner' ? user.ownerId : '',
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

  const [form, setForm] = useState(blank)

  const set = (k) => (e) =>
    setForm((prev) => ({
      ...prev,
      [k]: e.target.value,
      ...(k === 'species'
        ? { speciesDetails: '', breed: '' }
        : {}),
    }))

  const stats = useMemo(() => {
    const groups = c.pets.filter(
      (animal) => Number(animal.animalCount) > 1,
    )

    const individualRecords = c.pets.length - groups.length

    const speciesCount = new Set(
      c.pets.map((animal) => animalSpeciesLabel(animal)),
    ).size

    return {
      total: countAnimals(c.pets),
      records: c.pets.length,
      groups: groups.length,
      individuals: individualRecords,
      species: speciesCount,
    }
  }, [c.pets])

  const speciesOptions = useMemo(() => {
    const present = [...new Set(c.pets.map((animal) => animal.species))]
    return PET_SPECIES.filter((item) => present.includes(item))
  }, [c.pets])

  const speciesCounts = useMemo(() => {
    return c.pets.reduce((result, animal) => {
      result[animal.species] =
        (result[animal.species] || 0) +
        (Number(animal.animalCount) || 1)

      return result
    }, {})
  }, [c.pets])

  const list = useMemo(() => {
    const query = q.trim().toLowerCase()

    return c.pets.filter((p) => {
      const matchesSpecies =
        species === 'All' || p.species === species

      const searchable = [
        p.name,
        p.species,
        p.speciesDetails,
        p.breed,
        c.ownerOf(p.ownerId)?.name,
        p.ownerName,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      return matchesSpecies && searchable.includes(query)
    })
  }, [c.pets, c.owners, q, species])

  const save = async (e) => {
    e.preventDefault()
    setError('')

    if (!form.ownerId) {
      setError('Please select an owner.')
      return
    }

    if (!form.name.trim()) {
      setError('Please enter an animal or group name.')
      return
    }

    const animalCount = Number(form.animalCount)

    if (!Number.isInteger(animalCount) || animalCount < 1) {
      setError('Animal count must be a whole number greater than zero.')
      return
    }

    if (form.species === 'Other' && !form.speciesDetails.trim()) {
      setError('Please describe the animal or group.')
      return
    }

    setSaving(true)

    try {
      await c.addPet({
        ...form,
        name: form.name.trim(),
        speciesDetails: form.speciesDetails.trim(),
        breed: form.breed.trim(),
        weight: form.weight ? Number(form.weight) : null,
        animalCount,
      })

      setForm(blank)
      setOpen(false)
    } catch (err) {
      setError(err.message || 'Failed to register animal.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader
        title={user.role === 'owner' ? 'My animals' : 'Animal Management'}
        subtitle="Manage animal profiles, species, groups and health records."
        action={
          user.role !== 'doctor' && (
            <Button
              icon="plus"
              onClick={() => {
                setError('')
                setForm(blank)
                setOpen(true)
              }}
            >
              Add animal
            </Button>
          )
        }
      />

      {c.apiError && (
        <div className="mb-4">
          <Notice tone="red">{c.apiError}</Notice>
        </div>
      )}

      {/* Animal Overview */}
      <section className="mb-6">
        <div className="mb-3">
          <h2 className="text-lg font-semibold">Animal Overview</h2>
          <p className="text-sm text-muted">
            Summary of registered animals and animal groups.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total animals"
            value={stats.total}
            detail="Animals across all records"
            icon="🐾"
          />

          <StatCard
            label="Individual records"
            value={stats.individuals}
            detail="Single-animal profiles"
            icon="🐕"
          />

          <StatCard
            label="Group records"
            value={stats.groups}
            detail="Herds, flocks and groups"
            icon="🐄"
          />

          <StatCard
            label="Species registered"
            value={stats.species}
            detail="Different species"
            icon="🌿"
          />
        </div>
      </section>

      {/* Species Filters */}
      <section className="mb-5">
        <div className="mb-3">
          <h2 className="text-lg font-semibold">Browse by Species</h2>
          <p className="text-sm text-muted">
            Select a species to filter its animal records.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSpecies('All')}
            className={`rounded-full border px-4 py-2 text-sm font-medium ${
              species === 'All'
                ? 'border-brand-600 bg-brand-50 text-brand-700'
                : 'border-line bg-white text-muted hover:bg-surface'
            }`}
          >
            All ({stats.total})
          </button>

          {speciesOptions.map((item) => (
            <button
              key={item}
              onClick={() => setSpecies(item)}
              className={`rounded-full border px-4 py-2 text-sm font-medium ${
                species === item
                  ? 'border-brand-600 bg-brand-50 text-brand-700'
                  : 'border-line bg-white text-muted hover:bg-surface'
              }`}
            >
              {item} ({speciesCounts[item] || 0})
            </button>
          ))}
        </div>
      </section>

      {/* Animal Directory */}
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Animal Directory</h2>
            <p className="text-sm text-muted">
              {list.length} records found
            </p>
          </div>

          <SearchInput
            value={q}
            onChange={setQ}
            placeholder="Search animal, breed or owner..."
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((p) => {
            const isGroup = Number(p.animalCount) > 1

            const ownerName =
              c.ownerOf(p.ownerId)?.name ||
              p.ownerName ||
              'Unknown'

            return (
              <Link key={p.id} to={`/pets/${p.id}`}>
                <Card className="h-full p-4 transition-shadow hover:shadow-md">
                  <div className="flex items-start gap-3">
                    <PetAvatar pet={p} />

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold">{p.name}</p>

                        {isGroup && (
                          <span className="rounded-full bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700">
                            Group
                          </span>
                        )}
                      </div>

                      <p className="mt-1 truncate text-sm text-muted">
                        {[p.breed, animalSpeciesLabel(p)]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-surface p-3 text-sm">
                    <div>
                      <p className="text-xs text-muted">Age</p>
                      <p className="mt-1 font-medium">
                        {isGroup ? 'Group' : ageText(p.dob)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-muted">Count</p>
                      <p className="mt-1 font-medium">
                        {p.animalCount || 1}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-muted">Gender</p>
                      <p className="mt-1 truncate font-medium">
                        {p.gender || 'Unknown'}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3 text-sm">
                    <span className="truncate text-muted">
                      Owner: {ownerName}
                    </span>

                    <span className="shrink-0 font-medium text-brand-700">
                      View profile →
                    </span>
                  </div>
                </Card>
              </Link>
            )
          })}
        </div>

        {!list.length && (
          <Card className="mt-2 p-8 text-center">
            <div className="text-4xl">🐾</div>

            <h3 className="mt-3 font-semibold">
              No animals found
            </h3>

            <p className="mt-1 text-sm text-muted">
              {c.loading
                ? 'Loading animal records...'
                : 'Try changing your search or species filter.'}
            </p>

            {q || species !== 'All' ? (
              <Button
                className="mt-4"
                variant="secondary"
                onClick={() => {
                  setQ('')
                  setSpecies('All')
                }}
              >
                Clear filters
              </Button>
            ) : null}
          </Card>
        )}
      </section>

      {/* Animal Registration Modal */}
      {open && (
        <Modal
          title="Register New Animal"
          onClose={() => !saving && setOpen(false)}
        >
          <form onSubmit={save} className="space-y-4">
            {user.role !== 'owner' && (
              <Field label="Owner">
                <Select
                  value={form.ownerId}
                  onChange={set('ownerId')}
                  required
                >
                  <option value="">Select owner</option>

                  {c.owners.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </Select>
              </Field>
            )}

            <Field label="Animal or group name">
              <Input
                value={form.name}
                onChange={set('name')}
                placeholder="e.g. Bella or Farm flock"
                required
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              {/* Category-based Species Dropdown */}
              <Field label="Animal Category & Species">
                <Select
                  value={form.species}
                  onChange={set('species')}
                  required
                >
                  {Object.entries(PET_SPECIES_GROUPS).map(
                    ([category, speciesList]) => (
                      <optgroup key={category} label={category}>
                        {speciesList.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </optgroup>
                    ),
                  )}

                  <optgroup label="Other">
                    <option value="Other">
                      Other (describe)
                    </option>
                  </optgroup>
                </Select>
              </Field>

              <Field label="Number of animals">
                <Input
                  type="number"
                  min="1"
                  step="1"
                  value={form.animalCount}
                  onChange={set('animalCount')}
                  required
                />
              </Field>

              <Field label="Gender">
                <Select
                  value={form.gender}
                  onChange={set('gender')}
                >
                  <option>Male</option>
                  <option>Female</option>
                  <option>Mixed / unknown</option>
                </Select>
              </Field>
            </div>

            {form.species === 'Other' && (
              <Field label="Describe the animal or group">
                <Input
                  value={form.speciesDetails}
                  onChange={set('speciesDetails')}
                  placeholder="e.g. poultry flock of laying hens"
                  required
                />
              </Field>
            )}

            <Field label="Breed or variety (optional)">
              <Input
                value={form.breed}
                onChange={set('breed')}
                placeholder="Enter or select breed"
                list="pet-breed-options"
              />

              <datalist id="pet-breed-options">
                {(PET_BREEDS[form.species] || []).map((breed) => (
                  <option key={breed} value={breed} />
                ))}
              </datalist>
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Date of birth (optional for groups)">
                <Input
                  type="date"
                  value={form.dob}
                  onChange={set('dob')}
                  required={Number(form.animalCount) === 1}
                />
              </Field>

              <Field label="Weight per animal (kg, optional for groups)">
                <Input
                  type="number"
                  step="0.1"
                  min="0"
                  value={form.weight}
                  onChange={set('weight')}
                  required={Number(form.animalCount) === 1}
                />
              </Field>
            </div>

            <Field label="Symptoms (optional)">
              <Textarea
                value={form.registrationSymptoms}
                onChange={set('registrationSymptoms')}
                placeholder="Current symptoms or group health concerns"
                rows={3}
              />
            </Field>

            <Field label="Diagnosis (optional)">
              <Textarea
                value={form.registrationDiagnosis}
                onChange={set('registrationDiagnosis')}
                rows={2}
              />
            </Field>

            <Field label="Treatment (optional)">
              <Textarea
                value={form.registrationTreatment}
                onChange={set('registrationTreatment')}
                rows={3}
              />
            </Field>

            <Field label="Notes (optional)">
              <Textarea
                value={form.registrationNotes}
                onChange={set('registrationNotes')}
                placeholder="Health background, allergies or additional details"
                rows={3}
              />
            </Field>

            {error && <Notice tone="red">{error}</Notice>}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setOpen(false)}
                disabled={saving}
              >
                Cancel
              </Button>

              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save animal'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
