
import { useState } from 'react'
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
} from '../components/ui'
import { ageText } from '../lib/format'
import { PET_BREEDS, PET_SPECIES } from '../data/petOptions'
import { Link } from '../router'
import { useAuth } from '../store/AuthContext'
import { useScoped } from '../store/useScoped'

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
    breed: '',
    gender: 'Male',
    dob: '',
    weight: '',
  }

  const [form, setForm] = useState(blank)

  const set = (k) => (e) =>
    setForm((prev) => ({ ...prev, [k]: e.target.value }))

  const list = c.pets.filter(
    (p) =>
      (species === 'All' || p.species === species) &&
      (
        p.name +
        p.breed +
        (c.ownerOf(p.ownerId)?.name || p.ownerName || '')
      )
        .toLowerCase()
        .includes(q.toLowerCase()),
  )

  const save = async (e) => {
    e.preventDefault()
    setError('')

    if (!form.ownerId) {
      setError('Please select an owner.')
      return
    }

    setSaving(true)

    try {
      await c.addPet({
        ...form,
        weight: Number(form.weight),
      })

      setForm(blank)
      setOpen(false)
    } catch (err) {
      setError(err.message || 'Failed to register pet.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader
        title={user.role === 'owner' ? 'My pets' : 'Pets'}
        subtitle={`${c.pets.length} registered`}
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
              Add pet
            </Button>
          )
        }
      />

      {c.apiError && (
        <div className="mb-4">
          <Notice tone="red">{c.apiError}</Notice>
        </div>
      )}

      <div className="mb-4 flex flex-wrap gap-3">
        <SearchInput
          value={q}
          onChange={setQ}
          placeholder="Search by pet, breed or owner"
        />

        <div className="flex gap-1.5">
          {['All', ...PET_SPECIES].map((s) => (
            <button
              key={s}
              onClick={() => setSpecies(s)}
              className={`rounded-full border px-3 py-1.5 text-sm ${
                species === s
                  ? 'border-brand-600 bg-brand-50 text-brand-700'
                  : 'border-line bg-white text-muted hover:bg-surface'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((p) => (
          <Link key={p.id} to={`/pets/${p.id}`}>
            <Card className="p-4 transition-shadow hover:shadow-md">
              <div className="flex items-center gap-3">
                <PetAvatar pet={p} />

                <div className="min-w-0">
                  <p className="font-semibold">{p.name}</p>
                  <p className="truncate text-sm text-muted">
                    {p.breed} · {p.species}
                  </p>
                </div>
              </div>

              <dl className="mt-4 grid grid-cols-3 gap-2 text-sm">
                <div>
                  <dt className="text-xs text-muted">Age</dt>
                  <dd className="font-medium">{ageText(p.dob)}</dd>
                </div>

                <div>
                  <dt className="text-xs text-muted">Weight</dt>
                  <dd className="font-medium">{p.weight} kg</dd>
                </div>

                <div>
                  <dt className="text-xs text-muted">Gender</dt>
                  <dd className="font-medium">{p.gender}</dd>
                </div>
              </dl>

              <p className="mt-3 border-t border-line pt-3 text-sm text-muted">
                Owner: {c.ownerOf(p.ownerId)?.name || p.ownerName || 'Unknown'}
              </p>
            </Card>
          </Link>
        ))}
      </div>

      {!list.length && (
        <p className="py-12 text-center text-sm text-muted">
          {c.loading ? 'Loading pets...' : 'No pets found.'}
        </p>
      )}

      {open && (
        <Modal title="Add pet" onClose={() => setOpen(false)}>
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

            <Field label="Pet name">
              <Input
                value={form.name}
                onChange={set('name')}
                required
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Species">
                <Select value={form.species} onChange={set('species')}>
                  {PET_SPECIES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </Select>
              </Field>

              <Field label="Gender">
                <Select value={form.gender} onChange={set('gender')}>
                  <option>Male</option>
                  <option>Female</option>
                </Select>
              </Field>
            </div>

            <Field label="Breed (optional)">
              <Input
                value={form.breed}
                onChange={set('breed')}
                placeholder="e.g. Persian, Labrador, or mixed breed"
                list="pet-breed-options"
              />
              <datalist id="pet-breed-options">
                {(PET_BREEDS[form.species] || []).map((breed) => (
                  <option key={breed} value={breed} />
                ))}
              </datalist>
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Date of birth">
                <Input
                  type="date"
                  value={form.dob}
                  onChange={set('dob')}
                  required
                />
              </Field>

              <Field label="Weight (kg)">
                <Input
                  type="number"
                  step="0.1"
                  min="0"
                  value={form.weight}
                  onChange={set('weight')}
                  required
                />
              </Field>
            </div>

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
                {saving ? 'Saving...' : 'Save pet'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
