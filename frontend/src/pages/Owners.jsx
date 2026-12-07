
import { useState } from 'react'
import {
  Button,
  Card,
  Field,
  Input,
  Modal,
  PageHeader,
  SearchInput,
  Table,
  Td,
  Textarea,
  Notice,
} from '../components/ui'
import { useScoped } from '../store/useScoped'
import { countAnimals } from '../data/petOptions'

export default function Owners() {
  const c = useScoped()

  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const blank = {
    name: '',
    phone: '',
    email: '',
    address: '',
    password: '',
  }

  const [form, setForm] = useState(blank)

  const set = (k) => (e) =>
    setForm((prev) => ({ ...prev, [k]: e.target.value }))

  const list = c.owners.filter((o) =>
    `${o.name} ${o.phone} ${o.email}`
      .toLowerCase()
      .includes(q.toLowerCase()),
  )

  const duplicate = c.owners.find(
    (o) => form.phone && o.phone === form.phone,
  )

  const save = async (e) => {
    e.preventDefault()
    setError('')

    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    if (duplicate) {
      setError('This phone number already belongs to another owner.')
      return
    }

    setSaving(true)

    try {
      await c.addOwner(form)
      setForm(blank)
      setOpen(false)
    } catch (err) {
      setError(err.message || 'Failed to create owner.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Owners"
        subtitle={`${c.owners.length} registered owners`}
        action={
          <Button
            icon="plus"
            onClick={() => {
              setError('')
              setOpen(true)
            }}
          >
            Add owner
          </Button>
        }
      />

      {c.apiError && (
        <div className="mb-4">
          <Notice tone="red">{c.apiError}</Notice>
        </div>
      )}

      <Card>
        <div className="border-b border-line p-4">
          <SearchInput
            value={q}
            onChange={setQ}
            placeholder="Search by name, phone or email"
          />
        </div>

        <Table
          head={['Owner', 'Phone', 'Email', 'Animals']}
          empty={c.loading ? 'Loading owners...' : 'No owners found.'}
        >
          {list.map((o) => (
            <tr key={o.id} className="hover:bg-surface/60">
              <Td>
                <p className="font-medium">{o.name}</p>
                <p className="text-xs text-muted">{o.address}</p>
              </Td>
              <Td className="whitespace-nowrap">{o.phone}</Td>
              <Td className="text-muted">{o.email}</Td>
              <Td className="tabular-nums">
                {countAnimals(c.pets.filter(
                  (p) => String(p.ownerId) === String(o.id),
                ))}
              </Td>
            </tr>
          ))}
        </Table>
      </Card>

      {open && (
        <Modal title="Add owner" onClose={() => setOpen(false)}>
          <form onSubmit={save} className="space-y-4">
            <Field label="Full name">
              <Input
                value={form.name}
                onChange={set('name')}
                required
              />
            </Field>

            <Field
              label="Phone"
              hint={
                duplicate
                  ? `This phone number already belongs to ${duplicate.name}.`
                  : undefined
              }
            >
              <Input
                value={form.phone}
                onChange={set('phone')}
                required
              />
            </Field>

            <Field label="Email">
              <Input
                type="email"
                value={form.email}
                onChange={set('email')}
                required
              />
            </Field>

            <Field label="Address">
              <Textarea
                value={form.address}
                onChange={set('address')}
                rows={2}
              />
            </Field>

            <Field
              label="Account password"
              hint="At least 8 characters. Share this securely with the owner."
            >
              <Input
                type="password"
                value={form.password}
                onChange={set('password')}
                required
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
                {saving ? 'Saving...' : 'Save owner'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
