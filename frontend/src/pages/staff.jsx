
import { useEffect, useState } from 'react'
import { apiRequest } from '../services/api'

const EMPTY_FORM = {
  full_name: '',
  email: '',
  password: '',
  phone: '',
  role: 'veterinarian',
  specialization: '',
  qualification: '',
  joining_date: '',
  salary: '',
}

const formatDate = (value) => {
  if (!value) return '—'
  return new Date(value).toLocaleDateString()
}

export default function Staff() {
  const [staff, setStaff] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)

  const loadStaff = async () => {
    setLoading(true)
    setError('')

    try {
      const data = await apiRequest('/staff')
      setStaff(data.staff || [])
    } catch (err) {
      setError(err.message || 'Unable to load staff members.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadStaff()
  }, [])

  const handleChange = (e) => {
    const { name, value } = e.target

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  const openAddForm = () => {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setError('')
    setSuccess('')
    setShowForm(true)
  }

  const openEditForm = (member) => {
    setEditingId(member.id)

    setForm({
      full_name: member.full_name || '',
      email: member.email || '',
      password: '',
      phone: member.phone || '',
      role: member.role || 'veterinarian',
      specialization: member.specialization || '',
      qualification: member.qualification || '',
      joining_date: member.joining_date
        ? String(member.joining_date).slice(0, 10)
        : '',
      salary: member.salary ?? '',
    })

    setError('')
    setSuccess('')
    setShowForm(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const payload = {
        ...form,
        salary: form.salary === '' ? null : Number(form.salary),
        joining_date: form.joining_date || null,
      }

      if (editingId) {
        if (!payload.password) {
          delete payload.password
        }

        await apiRequest(`/staff/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })

        setSuccess('Staff member updated successfully.')
      } else {
        await apiRequest('/staff', {
          method: 'POST',
          body: JSON.stringify(payload),
        })

        setSuccess('Staff member added successfully.')
      }

      setShowForm(false)
      setForm(EMPTY_FORM)
      setEditingId(null)
      await loadStaff()
    } catch (err) {
      setError(err.message || 'Unable to save staff member.')
    } finally {
      setSaving(false)
    }
  }

  const deactivateStaff = async (member) => {
    const confirmed = window.confirm(
      `Are you sure you want to deactivate ${member.full_name}?`
    )

    if (!confirmed) return

    setError('')
    setSuccess('')

    try {
      await apiRequest(`/staff/${member.id}`, {
        method: 'DELETE',
      })

      setSuccess('Staff member deactivated successfully.')
      await loadStaff()
    } catch (err) {
      setError(err.message || 'Unable to deactivate staff member.')
    }
  }

  const doctors = staff.filter(
    (member) => member.role === 'veterinarian'
  ).length

  const receptionists = staff.filter(
    (member) => member.role === 'receptionist'
  ).length

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-ink">Staff Management</h1>
          <p className="mt-1 text-sm text-muted">
            Manage clinic veterinarians and receptionists.
          </p>
        </div>

        <button
          onClick={openAddForm}
          className="rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-700"
        >
          + Add Staff Member
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {success}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-white p-5">
          <p className="text-sm text-muted">Total Staff</p>
          <p className="mt-2 text-2xl font-bold text-ink">{staff.length}</p>
        </div>

        <div className="rounded-xl border border-line bg-white p-5">
          <p className="text-sm text-muted">Veterinarians</p>
          <p className="mt-2 text-2xl font-bold text-ink">{doctors}</p>
        </div>

        <div className="rounded-xl border border-line bg-white p-5">
          <p className="text-sm text-muted">Receptionists</p>
          <p className="mt-2 text-2xl font-bold text-ink">{receptionists}</p>
        </div>
      </div>

      {showForm && (
        <div className="rounded-xl border border-line bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-ink">
              {editingId ? 'Edit Staff Member' : 'Add New Staff Member'}
            </h2>

            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-sm text-muted hover:text-ink"
            >
              Close
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium">
                  Full Name *
                </label>
                <input
                  name="full_name"
                  value={form.full_name}
                  onChange={handleChange}
                  required
                  className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                  placeholder="Enter full name"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Email *
                </label>
                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  required
                  className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                  placeholder="Enter email"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Password {editingId ? '(Leave blank to keep current)' : '*'}
                </label>
                <input
                  type="password"
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  required={!editingId}
                  minLength={8}
                  className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                  placeholder="Minimum 8 characters"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Phone
                </label>
                <input
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                  placeholder="Enter phone number"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Staff Role *
                </label>
                <select
                  name="role"
                  value={form.role}
                  onChange={handleChange}
                  required
                  className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm"
                >
                  <option value="veterinarian">Veterinarian</option>
                  <option value="receptionist">Receptionist</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Specialization
                </label>
                <input
                  name="specialization"
                  value={form.specialization}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                  placeholder="e.g. Surgery, General Veterinary"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Qualification
                </label>
                <input
                  name="qualification"
                  value={form.qualification}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                  placeholder="e.g. DVM"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Joining Date
                </label>
                <input
                  type="date"
                  name="joining_date"
                  value={form.joining_date}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Salary
                </label>
                <input
                  type="number"
                  min="0"
                  name="salary"
                  value={form.salary}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                  placeholder="Enter salary"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
              >
                {saving
                  ? 'Saving...'
                  : editingId
                    ? 'Update Staff'
                    : 'Save Staff'}
              </button>

              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-line px-5 py-2.5 text-sm font-medium text-muted hover:bg-surface"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-line bg-white">
        <div className="border-b border-line p-5">
          <h2 className="font-semibold text-ink">Staff Members</h2>
        </div>

        {loading ? (
          <p className="p-6 text-sm text-muted">Loading staff members...</p>
        ) : staff.length === 0 ? (
          <p className="p-6 text-sm text-muted">
            No active staff members found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3 font-medium">Email</th>
                  <th className="px-4 py-3 font-medium">Phone</th>
                  <th className="px-4 py-3 font-medium">Joining Date</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-line">
                {staff.map((member) => (
                  <tr key={member.id}>
                    <td className="px-4 py-3 font-medium text-ink">
                      {member.full_name}
                    </td>

                    <td className="px-4 py-3">
                      {member.role === 'veterinarian'
                        ? 'Veterinarian'
                        : 'Receptionist'}
                    </td>

                    <td className="px-4 py-3">{member.email}</td>
                    <td className="px-4 py-3">{member.phone || '—'}</td>
                    <td className="px-4 py-3">
                      {formatDate(member.joining_date)}
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex gap-3">
                        <button
                          onClick={() => openEditForm(member)}
                          className="font-medium text-brand-700 hover:underline"
                        >
                          Edit
                        </button>

                        <button
                          onClick={() => deactivateStaff(member)}
                          className="font-medium text-red-600 hover:underline"
                        >
                          Deactivate
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
