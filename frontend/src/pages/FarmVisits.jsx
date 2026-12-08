import { useEffect, useState } from 'react'
import { Badge, Button, Card, Field, Input, Notice, PageHeader, Select, Textarea } from '../components/ui'
import { fmtDate, money, today } from '../lib/format'
import { apiRequest } from '../services/api'
import { useAuth } from '../store/AuthContext'
import { useScoped } from '../store/useScoped'

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const DEFAULT_WINDOW = { day_of_week: '1', start_time: '09:00', end_time: '17:00' }

const statusLabel = (status) => status?.replace(/_/g, ' ') || 'Unknown'
const statusTone = (status) => ({
  pending: 'amber',
  accepted: 'blue',
  on_the_way: 'blue',
  completed: 'green',
  declined: 'red',
  cancelled: 'gray',
})[status] || 'gray'

export default function FarmVisits() {
  const { user } = useAuth()
  const clinic = useScoped()
  const isPhysician = user.role === 'doctor'
  const canRequest = ['owner', 'admin', 'receptionist'].includes(user.role)

  const [visits, setVisits] = useState([])
  const [settings, setSettings] = useState({
    offers_farm_visits: true,
    service_area: '',
    max_distance_km: '',
    visit_fee: '',
  })
  const [windows, setWindows] = useState([])
  const [availableNow, setAvailableNow] = useState(false)
  const [availableHours, setAvailableHours] = useState('4')
  const [visitForm, setVisitForm] = useState({
    pet_id: '',
    scheduled_date: today(),
    scheduled_time: '',
    estimated_duration_min: '60',
    visit_address: '',
    location_notes: '',
    contact_phone: user.phone || '',
    reason: '',
    urgency: 'routine',
  })
  const [nowMode, setNowMode] = useState(false)
  const [physicians, setPhysicians] = useState([])
  const [selectedPhysician, setSelectedPhysician] = useState('')
  const [searching, setSearching] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [updatingId, setUpdatingId] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadVisits = async () => {
    const data = await apiRequest('/farm-visits')
    setVisits(data.visits || [])
  }

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const [visitData, availability] = await Promise.all([
          apiRequest('/farm-visits'),
          isPhysician ? apiRequest('/farm-visits/availability/me') : Promise.resolve(null),
        ])
        if (!active) return
        setVisits(visitData.visits || [])
        if (availability) {
          setSettings((current) => ({ ...current, ...(availability.settings || {}) }))
          const availableUntil = availability.settings?.available_now_until
          setAvailableNow(
            Boolean(availability.settings?.available_now) &&
              (!availableUntil || new Date(availableUntil).getTime() > Date.now()),
          )
          setWindows((availability.windows || []).map((window) => ({
            day_of_week: String(window.day_of_week),
            start_time: window.start_time,
            end_time: window.end_time,
          })))
        }
      } catch (loadError) {
        if (active) setError(loadError.message || 'Unable to load farm visits.')
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [isPhysician])

  const searchPhysicians = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    setPhysicians([])
    setSelectedPhysician('')
    setSearching(true)
    try {
      const params = new URLSearchParams({
        duration: String(visitForm.estimated_duration_min || 60),
        ...(nowMode
          ? { now: 'true' }
          : { date: visitForm.scheduled_date, time: visitForm.scheduled_time }),
      })
      const data = await apiRequest(`/farm-visits/available-physicians?${params}`)
      setPhysicians(data.physicians || [])
      if (!data.physicians?.length) setNotice('No physicians are available for this time. Try another date or time.')
    } catch (searchError) {
      setError(searchError.message || 'Unable to check physician availability.')
    } finally {
      setSearching(false)
    }
  }

  const requestVisit = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    if (!selectedPhysician) {
      setError('Choose an available physician before sending your request.')
      return
    }
    setSaving(true)
    try {
      await apiRequest('/farm-visits', {
        method: 'POST',
        body: JSON.stringify({
          ...visitForm,
          veterinarian_id: Number(selectedPhysician),
          estimated_duration_min: Number(visitForm.estimated_duration_min),
          request_now: nowMode,
        }),
      })
      setNotice('Your farm-visit request was sent.')
      setPhysicians([])
      setSelectedPhysician('')
      await loadVisits()
    } catch (requestError) {
      setError(requestError.message || 'Unable to request a farm visit.')
    } finally {
      setSaving(false)
    }
  }

  const saveAvailability = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    setSaving(true)
    try {
      await apiRequest('/farm-visits/availability/me', {
        method: 'PUT',
        body: JSON.stringify({
          ...settings,
          max_distance_km: settings.max_distance_km === '' ? null : Number(settings.max_distance_km),
          visit_fee: settings.visit_fee === '' ? null : Number(settings.visit_fee),
          windows: windows.map((window) => ({
            ...window,
            day_of_week: Number(window.day_of_week),
          })),
        }),
      })
      setNotice('Farm-visit availability saved.')
    } catch (saveError) {
      setError(saveError.message || 'Unable to save availability.')
    } finally {
      setSaving(false)
    }
  }

  const toggleAvailableNow = async () => {
    setError('')
    setNotice('')
    setSaving(true)
    try {
      const data = await apiRequest('/farm-visits/availability/available-now', {
        method: 'POST',
        body: JSON.stringify({ available: !availableNow, hours: Number(availableHours) }),
      })
      setAvailableNow(Boolean(data.available_now))
      setNotice(data.message)
    } catch (toggleError) {
      setError(toggleError.message || 'Unable to update immediate availability.')
    } finally {
      setSaving(false)
    }
  }

  const updateVisitStatus = async (visit, status) => {
    setError('')
    setNotice('')
    setUpdatingId(visit.id)
    try {
      await apiRequest(`/farm-visits/${visit.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      await loadVisits()
    } catch (statusError) {
      setError(statusError.message || 'Unable to update this visit.')
    } finally {
      setUpdatingId(null)
    }
  }

  const updateWindow = (index, key, value) => {
    setWindows((current) => current.map((window, i) => i === index ? { ...window, [key]: value } : window))
  }

  return (
    <>
      <PageHeader
        title="Farm visits"
        subtitle={isPhysician ? 'Set your service area and weekly availability, then manage requests.' : 'Find an available physician to visit your animal.'}
      />

      {error && <div className="mb-4"><Notice tone="red">{error}</Notice></div>}
      {notice && <div className="mb-4"><Notice>{notice}</Notice></div>}

      {isPhysician && (
        <Card className="mb-6 p-5">
          <h2 className="mb-4 text-base font-semibold">Farm-visit availability</h2>
          <form onSubmit={saveAvailability} className="space-y-5">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={Boolean(settings.offers_farm_visits)}
                onChange={(event) => setSettings((current) => ({ ...current, offers_farm_visits: event.target.checked }))}
              />
              Offer farm visits
            </label>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Service area">
                <Input value={settings.service_area || ''} onChange={(event) => setSettings((current) => ({ ...current, service_area: event.target.value }))} placeholder="City, district, or region" />
              </Field>
              <Field label="Maximum distance (km)">
                <Input type="number" min="0" max="5000" value={settings.max_distance_km ?? ''} onChange={(event) => setSettings((current) => ({ ...current, max_distance_km: event.target.value }))} />
              </Field>
              <Field label="Visit fee (Rs)">
                <Input type="number" min="0" max="100000000" value={settings.visit_fee ?? ''} onChange={(event) => setSettings((current) => ({ ...current, visit_fee: event.target.value }))} />
              </Field>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold">Weekly schedule</h3>
                <Button type="button" variant="secondary" size="sm" onClick={() => setWindows((current) => [...current, { ...DEFAULT_WINDOW }])}>Add time window</Button>
              </div>
              {windows.length === 0 && <p className="mb-3 text-sm text-muted">No weekly hours configured. Immediate availability can still be enabled below.</p>}
              <div className="space-y-3">
                {windows.map((window, index) => (
                  <div key={`${index}-${window.day_of_week}`} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
                    <Field label={index === 0 ? 'Day' : ''}>
                      <Select value={window.day_of_week} onChange={(event) => updateWindow(index, 'day_of_week', event.target.value)}>
                        {DAYS.map((day, dayIndex) => <option key={day} value={dayIndex}>{day}</option>)}
                      </Select>
                    </Field>
                    <Field label={index === 0 ? 'From' : ''}><Input type="time" value={window.start_time} onChange={(event) => updateWindow(index, 'start_time', event.target.value)} required /></Field>
                    <Field label={index === 0 ? 'Until' : ''}><Input type="time" value={window.end_time} onChange={(event) => updateWindow(index, 'end_time', event.target.value)} required /></Field>
                    <Button type="button" variant="danger" size="sm" onClick={() => setWindows((current) => current.filter((_, i) => i !== index))}>Remove</Button>
                  </div>
                ))}
              </div>
            </div>
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save schedule'}</Button>
          </form>

          <div className="mt-6 border-t border-line pt-5">
            <h3 className="text-sm font-semibold">Available now</h3>
            <p className="mt-1 text-sm text-muted">This switch expires automatically after the selected number of hours.</p>
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <Field label="Hours (1–12)">
                <Input type="number" min="1" max="12" value={availableHours} onChange={(event) => setAvailableHours(event.target.value)} />
              </Field>
              <Button type="button" variant={availableNow ? 'danger' : 'secondary'} onClick={toggleAvailableNow} disabled={saving}>
                {availableNow ? 'Turn off availability' : 'I am available now'}
              </Button>
            </div>
          </div>
        </Card>
      )}

      {canRequest && (
        <Card className="mb-6 p-5">
          <h2 className="mb-4 text-base font-semibold">Request a farm visit</h2>
          <form onSubmit={searchPhysicians} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Animal" hint="Select a registered animal.">
                <Select required value={visitForm.pet_id} onChange={(event) => setVisitForm((current) => ({ ...current, pet_id: event.target.value }))}>
                  <option value="">Select an animal</option>
                  {clinic.pets.map((pet) => <option key={pet.id} value={pet.id}>{pet.name} · {pet.species} {pet.animalCount > 1 ? `(${pet.animalCount} animals)` : ''}</option>)}
                </Select>
              </Field>
              <Field label="Visit duration (minutes)">
                <Input type="number" min="15" max="480" step="15" required value={visitForm.estimated_duration_min} onChange={(event) => setVisitForm((current) => ({ ...current, estimated_duration_min: event.target.value }))} />
              </Field>
              <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2">
                <input type="checkbox" checked={nowMode} onChange={(event) => setNowMode(event.target.checked)} />
                I need a physician as soon as possible
              </label>
              {!nowMode && (
                <>
                  <Field label="Date"><Input type="date" min={today()} required value={visitForm.scheduled_date} onChange={(event) => setVisitForm((current) => ({ ...current, scheduled_date: event.target.value }))} /></Field>
                  <Field label="Start time"><Input type="time" required value={visitForm.scheduled_time} onChange={(event) => setVisitForm((current) => ({ ...current, scheduled_time: event.target.value }))} /></Field>
                </>
              )}
            </div>
            <Button type="submit" disabled={searching || !visitForm.pet_id || (!nowMode && !visitForm.scheduled_time)}>
              {searching ? 'Checking availability...' : 'Find available physicians'}
            </Button>
          </form>

          {physicians.length > 0 && (
            <form onSubmit={requestVisit} className="mt-5 space-y-4 border-t border-line pt-5">
              <h3 className="text-sm font-semibold">Available physicians</h3>
              <div className="grid gap-3 md:grid-cols-2">
                {physicians.map((physician) => (
                  <label key={physician.id} className={`cursor-pointer rounded-lg border p-4 ${String(selectedPhysician) === String(physician.id) ? 'border-brand-600 bg-brand-50' : 'border-line'}`}>
                    <input className="sr-only" type="radio" name="physician" value={physician.id} checked={String(selectedPhysician) === String(physician.id)} onChange={() => setSelectedPhysician(String(physician.id))} />
                    <span className="font-semibold">{physician.full_name}</span>
                    <span className="mt-1 block text-sm text-muted">{physician.specialization || physician.qualification || 'Veterinarian'}</span>
                    <span className="mt-2 block text-sm">{physician.service_area || 'Service area not specified'}{physician.max_distance_km != null ? ` · up to ${physician.max_distance_km} km` : ''}</span>
                    <span className="mt-1 block text-sm font-medium">{physician.visit_fee == null ? 'Fee to be confirmed' : money(physician.visit_fee)}</span>
                    {physician.phone && <span className="mt-1 block text-xs text-muted">{physician.phone}</span>}
                  </label>
                ))}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Visit address">
                  <Input required value={visitForm.visit_address} onChange={(event) => setVisitForm((current) => ({ ...current, visit_address: event.target.value }))} placeholder="Farm, home, or other address" />
                </Field>
                <Field label="Contact phone">
                  <Input type="tel" value={visitForm.contact_phone} onChange={(event) => setVisitForm((current) => ({ ...current, contact_phone: event.target.value }))} />
                </Field>
                <Field label="Location directions (optional)">
                  <Input value={visitForm.location_notes} onChange={(event) => setVisitForm((current) => ({ ...current, location_notes: event.target.value }))} />
                </Field>
                <Field label="Urgency">
                  <Select value={visitForm.urgency} onChange={(event) => setVisitForm((current) => ({ ...current, urgency: event.target.value }))}>
                    <option value="routine">Routine</option><option value="urgent">Urgent</option><option value="emergency">Emergency</option>
                  </Select>
                </Field>
                <Field label="Reason for visit">
                  <Textarea value={visitForm.reason} onChange={(event) => setVisitForm((current) => ({ ...current, reason: event.target.value }))} />
                </Field>
              </div>
              <Button type="submit" disabled={saving}>{saving ? 'Sending request...' : 'Request this physician'}</Button>
            </form>
          )}
        </Card>
      )}

      <Card>
        <div className="border-b border-line px-5 py-4">
          <h2 className="font-semibold">{isPhysician ? 'Farm-visit requests' : 'Your farm visits'}</h2>
          <p className="mt-1 text-sm text-muted">Request status and appointment details.</p>
        </div>
        {loading ? <p className="p-5 text-sm text-muted">Loading visits...</p> : visits.length === 0 ? (
          <p className="p-5 text-sm text-muted">No farm visits yet.</p>
        ) : (
          <div className="divide-y divide-line">
            {visits.map((visit) => {
              const busy = String(updatingId) === String(visit.id)
              return (
                <article key={visit.id} className="space-y-3 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">{visit.pet_name} · {visit.species}</h3>
                      <p className="mt-1 text-sm text-muted">
                        {isPhysician ? `Owner: ${visit.owner_name || 'Owner'}` : `Physician: ${visit.veterinarian_name || 'Veterinarian'}`}
                        {' · '}{fmtDate(visit.scheduled_date)} at {String(visit.scheduled_time || '').slice(0, 5)}
                        {' · '}{visit.estimated_duration_min} min
                      </p>
                    </div>
                    <Badge tone={statusTone(visit.status)}>{statusLabel(visit.status)}</Badge>
                  </div>
                  <p className="text-sm"><span className="font-medium">Address:</span> {visit.visit_address}</p>
                  {visit.location_notes && <p className="text-sm text-muted">{visit.location_notes}</p>}
                  {visit.reason && <p className="text-sm"><span className="font-medium">Reason:</span> {visit.reason}</p>}
                  <p className="text-sm text-muted">Urgency: {visit.urgency} · Fee: {visit.fee_estimate == null ? 'To be confirmed' : money(visit.fee_estimate)}</p>
                  {visit.decline_reason && <p className="text-sm text-red-700">Reason: {visit.decline_reason}</p>}
                  {visit.physician_notes && <p className="text-sm text-muted">Physician notes: {visit.physician_notes}</p>}
                  <div className="flex flex-wrap gap-2">
                    {isPhysician && visit.status === 'pending' && <>
                      <Button size="sm" onClick={() => updateVisitStatus(visit, 'accepted')} disabled={busy}>Accept</Button>
                      <Button size="sm" variant="danger" onClick={() => updateVisitStatus(visit, 'declined')} disabled={busy}>Decline</Button>
                    </>}
                    {isPhysician && visit.status === 'accepted' && <Button size="sm" onClick={() => updateVisitStatus(visit, 'on_the_way')} disabled={busy}>On the way</Button>}
                    {isPhysician && ['accepted', 'on_the_way'].includes(visit.status) && <Button size="sm" variant="secondary" onClick={() => updateVisitStatus(visit, 'completed')} disabled={busy}>Mark completed</Button>}
                    {((canRequest && ['pending', 'accepted'].includes(visit.status)) || (['admin', 'receptionist'].includes(user.role) && ['pending', 'accepted'].includes(visit.status))) && (
                      <Button size="sm" variant="ghost" onClick={() => updateVisitStatus(visit, 'cancelled')} disabled={busy}>Cancel request</Button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </Card>
    </>
  )
}
