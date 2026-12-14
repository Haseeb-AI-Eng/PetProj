
import { useEffect, useRef, useState } from 'react'
import Icon from '../components/Icon'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  PetAvatar,
  Textarea
} from '../components/ui'
import { ageText, ageYears, fmtDate } from '../lib/format'
import { animalSpeciesLabel } from '../data/petOptions'
import { Link, navigate } from '../router'
import {
  getAssistantModelStatus,
  requestSuggestions
} from '../services/ai'
import { useScoped } from '../store/useScoped'

const blankRx = {
  medicine: '',
  dose: '',
  frequency: '',
  duration: '',
  instructions: ''
}

const blankForm = {
  symptoms: '',
  diagnosis: '',
  treatment: '',
  notes: '',
  weight: ''
}

function renderInlineMarkdown(text = '') {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index}>{part.slice(2, -2)}</strong>
    }

    if (part.startsWith('*') && part.endsWith('*')) {
      return <em key={index}>{part.slice(1, -1)}</em>
    }

    return part.replace(/\*/g, '')
  })
}

function renderAssistantContent(content = '') {
  return content.split('\n').map((line, index, lines) => {
    const heading = line.match(/^\s{0,3}#{1,6}\s*(.*)$/)
    const boldHeading = line.match(/^\s*\*\*(.*?)\*\*\s*$/)
    const bullet = line.match(/^(\s*)[*+-]\s+(.*)$/)

    const headingText = heading?.[1] ?? boldHeading?.[1]

    return (
      <span key={index}>
        {headingText !== undefined ? (
          <strong className="font-semibold text-ink">
            {renderInlineMarkdown(headingText)}
          </strong>
        ) : bullet ? (
          <>
            <span className="text-primary">• </span>
            {renderInlineMarkdown(bullet[2])}
          </>
        ) : (
          renderInlineMarkdown(line)
        )}
        {index < lines.length - 1 && <br />}
      </span>
    )
  })
}

function plainAssistantContent(content = '') {
  return content
    .replace(/^\s*#{1,6}\s*/gm, '')
    .replace(/^\s*[*+-]\s+/gm, '• ')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\*/g, '')
}

function formatVaccinationDate(value) {
  return value ? fmtDate(value) : 'Not recorded'
}

export default function Consultation({ id }) {
  const c = useScoped()

  const appt = c.appointments.find(
    (appointment) => String(appointment.id) === String(id)
  )

  const appointmentPetIds =
    Array.isArray(appt?.petIds) && appt.petIds.length
      ? [...new Set(appt.petIds.map(String))]
      : appt?.petId
        ? [String(appt.petId)]
        : []

  const appointmentPets = appointmentPetIds
    .map((petId) => c.petOf(petId))
    .filter(Boolean)

  const [selectedPetId, setSelectedPetId] = useState(
    String(appt?.petId || appointmentPetIds[0] || '')
  )

  const [form, setForm] = useState(blankForm)
  const [rx, setRx] = useState([])
  const [newRx, setNewRx] = useState(blankRx)

  const [ai, setAi] = useState({
    status: 'idle',
    data: null,
    decisions: {}
  })

  const [messages, setMessages] = useState([])
  const [chatInput, setChatInput] = useState('')
  const [copiedIndex, setCopiedIndex] = useState(null)
  const [modelStatus, setModelStatus] = useState(null)
  const [saving, setSaving] = useState(false)

  const abortControllerRef = useRef(null)
  const messagesEndRef = useRef(null)

  const selectedPet = c.petOf(selectedPetId)

  const existingRecord = c.records.find(
    (record) =>
      String(record.appointmentId) === String(appt?.id) &&
      String(record.petId) === String(selectedPetId)
  )

  const owner = selectedPet
    ? c.ownerOf(selectedPet.ownerId)
    : null

  const history = c.records
    .filter(
      (record) =>
        String(record.petId) === String(selectedPetId) &&
        String(record.id) !== String(existingRecord?.id || '')
    )
    .sort((a, b) =>
      String(b.date || '').localeCompare(String(a.date || ''))
    )

  const vaccinationHistory = c.vaccinations
    .filter(
      (vaccination) =>
        String(vaccination.petId) === String(selectedPetId)
    )
    .sort((a, b) =>
      String(b.date || '').localeCompare(String(a.date || ''))
    )

  useEffect(() => {
    const nextPetId = String(
      appt?.petId || appointmentPetIds[0] || ''
    )

    abortControllerRef.current?.abort()

    setSelectedPetId(nextPetId)
    setForm(blankForm)
    setRx([])
    setNewRx(blankRx)
    setMessages([])
    setChatInput('')
    setAi({ status: 'idle', data: null, decisions: {} })
    setModelStatus(null)
    setSaving(false)
  }, [id])

  useEffect(() => {
    if (!selectedPet) return

    setForm({
      ...blankForm,
      symptoms: selectedPet.registrationSymptoms || '',
      diagnosis: '',
      treatment: '',
      notes: '',
      weight: selectedPet.weight ? String(selectedPet.weight) : ''
    })
  }, [selectedPetId])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'end'
    })
  }, [messages])

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    if (ai.status !== 'loading') return undefined

    let cancelled = false
    let checking = false
    let interval

    const updateModelStatus = async () => {
      if (checking) return

      checking = true

      try {
        const status = await getAssistantModelStatus()

        if (!cancelled) {
          setModelStatus(status)
        }

        if (
          status?.status === 'ready' ||
          status?.status === 'error'
        ) {
          window.clearInterval(interval)
        }
      } catch (error) {
        window.clearInterval(interval)

        if (!cancelled) {
          setModelStatus({
            status: 'error',
            error: error.message
          })
        }
      } finally {
        checking = false
      }
    }

    updateModelStatus()
    interval = window.setInterval(updateModelStatus, 1500)

    return () => {
      cancelled = true
      window.clearInterval(interval)
    }
  }, [ai.status])

  const updateForm = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value
    }))
  }

  const copyMessage = async (text, index) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedIndex(index)
      window.setTimeout(() => setCopiedIndex(null), 2000)
    } catch (error) {
      console.error('Copy failed:', error)
      alert('Unable to copy. Please copy the text manually.')
    }
  }

  const sendToAI = async (question, isFirstMessage = false) => {
    if (!question.trim() || ai.status === 'loading' || !selectedPet) {
      return
    }

    const userMessage = {
      role: 'user',
      content: question
    }

    const previousMessages = isFirstMessage ? [] : messages
    const controller = new AbortController()

    abortControllerRef.current = controller

    setMessages((previous) => [
      ...previous,
      userMessage,
      { role: 'assistant', content: '', streaming: true }
    ])

    setChatInput('')

    setAi((previous) => ({
      ...previous,
      status: 'loading'
    }))

    try {
      const conversationContext = previousMessages
        .map((message) =>
          `${message.role === 'user' ? 'Veterinarian' : 'MedGemma'}: ${message.content}`
        )
        .join('\n\n')

      const symptoms = isFirstMessage
        ? question
        : `${selectedPet.registrationSymptoms || 'No symptoms were provided during registration.'}

Current consultation details:
Symptoms: ${form.symptoms || 'Not recorded'}
Diagnosis entered by veterinarian: ${form.diagnosis || 'Not recorded'}
Treatment entered by veterinarian: ${form.treatment || 'Not recorded'}
Examination notes: ${form.notes || 'Not recorded'}

Previous conversation:
${conversationContext}

Veterinarian's follow-up question:
${question}

Please answer the follow-up question using the selected animal's information and previous conversation.`

      const data = await requestSuggestions({
        petId: selectedPet.id,
        petName: selectedPet.name,
        species: selectedPet.species,
        speciesDetails: selectedPet.speciesDetails,
        animalCount: selectedPet.animalCount,
        breed: selectedPet.breed,
        ageYears: ageYears(selectedPet.dob),
        gender: selectedPet.gender,
        weightKg: form.weight || selectedPet.weight,
        healthHistory: selectedPet.healthHistory,
        symptoms,
        examinationDetails: {
          symptoms: form.symptoms || selectedPet.registrationSymptoms,
          diagnosis: form.diagnosis || selectedPet.registrationDiagnosis,
          treatment: form.treatment || selectedPet.registrationTreatment,
          notes: form.notes || selectedPet.registrationNotes || selectedPet.healthHistory
        },
        medicalHistory: history.map((record) => ({
          date: record.date,
          symptoms: record.symptoms,
          diagnosis: record.diagnosis,
          treatment: record.treatment,
          notes: record.notes,
          prescriptions: record.prescriptions
        })),
        vaccinationHistory: vaccinationHistory.map((vaccination) => ({
          date: vaccination.date,
          vaccine: vaccination.vaccine,
          nextDue: vaccination.nextDue,
          notes: vaccination.notes
        }))
      }, (token) => {
        setMessages((previous) => {
          const lastIndex = previous.length - 1
          const lastMessage = previous[lastIndex]

          if (
            lastMessage?.role !== 'assistant' ||
            !lastMessage.streaming
          ) {
            return previous
          }

          return previous.map((message, index) =>
            index === lastIndex
              ? { ...message, content: message.content + token }
              : message
          )
        })
      }, {
        signal: controller.signal
      })

      const answer =
        data?.answer || 'The AI did not return a response.'

      setMessages((previous) =>
        previous.map((message, index) =>
          index === previous.length - 1 &&
          message.role === 'assistant'
            ? {
                ...message,
                content: message.content || answer,
                streaming: false,
                source: data?.source,
                generatedAt: data?.generatedAt
              }
            : message
        )
      )

      setAi((previous) => ({
        ...previous,
        status: 'done',
        data,
        decisions: previous.decisions
      }))
    } catch (error) {
      if (
        error.name === 'AbortError' ||
        controller.signal.aborted
      ) {
        setMessages((previous) =>
          previous.map((message, index) =>
            index === previous.length - 1 &&
            message.role === 'assistant'
              ? {
                  ...message,
                  streaming: false,
                  stopped: true
                }
              : message
          )
        )

        setAi((previous) => ({
          ...previous,
          status: 'idle',
          data: null
        }))

        return
      }

      console.error('AI Veterinary Assistant Error:', error)

      const errorMessage =
        `Unable to connect to the AI service. ${error.message || ''}`

      setMessages((previous) =>
        previous.map((message, index) =>
          index === previous.length - 1 &&
          message.role === 'assistant'
            ? {
                ...message,
                content: [
                  message.content,
                  errorMessage
                ].filter(Boolean).join('\n\n'),
                streaming: false,
                error: true
              }
            : message
        )
      )

      setAi((previous) => ({
        ...previous,
        status: 'error',
        data: {
          answer: error.message || 'Unable to connect to AI service.'
        }
      }))
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null
      }
    }
  }

  const ask = () => {
    if (ai.status === 'loading') return

    setMessages([])
    setAi({
      status: 'idle',
      data: null,
      decisions: {}
    })

    sendToAI(
      form.symptoms?.trim() ||
        selectedPet?.registrationSymptoms?.trim() ||
        'Review the registered health details and identify any additional information needed.',
      true
    )
  }

  const stopGeneration = () => {
    abortControllerRef.current?.abort()
  }

  const sendMessage = (event) => {
    event.preventDefault()

    if (!chatInput.trim() || ai.status === 'loading') return

    sendToAI(chatInput.trim())
  }

  const decide = (key, value) => {
    setAi((previous) => ({
      ...previous,
      decisions: {
        ...previous.decisions,
        [key]: value
      }
    }))
  }

  const addRx = () => {
    if (!newRx.medicine.trim()) return

    setRx((previous) => [
      ...previous,
      { ...newRx }
    ])

    setNewRx(blankRx)
  }

  const selectAnimal = (nextPetId) => {
    if (String(nextPetId) === String(selectedPetId)) return

    abortControllerRef.current?.abort()

    setSelectedPetId(String(nextPetId))
    setRx([])
    setNewRx(blankRx)
    setMessages([])
    setChatInput('')
    setAi({
      status: 'idle',
      data: null,
      decisions: {}
    })
    setModelStatus(null)
  }

  const save = async (event) => {
    event.preventDefault()

    if (saving) return

    if (ai.status === 'loading') {
      alert('Please stop or finish AI generation before saving.')
      return
    }

    if (!form.symptoms.trim()) {
      alert('Please enter the animal symptoms.')
      return
    }

    if (!form.diagnosis.trim()) {
      alert('Please enter the veterinarian diagnosis.')
      return
    }

    if (
      form.weight !== '' &&
      (!Number.isFinite(Number(form.weight)) || Number(form.weight) < 0)
    ) {
      alert('Please enter a valid animal weight.')
      return
    }

    if (existingRecord) {
      alert('A consultation record already exists for this animal and appointment.')
      return
    }

    setSaving(true)

    try {
      const decisions = Object.values(ai.decisions)

      const result = await c.saveConsultation({
        appointment: appt,
        petId: selectedPet.id,
        form: {
          symptoms: form.symptoms,
          diagnosis: form.diagnosis,
          treatment: form.treatment,
          notes: form.notes,
          weight: form.weight
        },
        prescriptions: rx,
        ai: ai.data
          ? {
              source: ai.data.source,
              suggested: decisions.length,
              accepted: decisions.filter(
                (decision) => decision === 'accepted'
              ).length,
              rejected: decisions.filter(
                (decision) => decision === 'rejected'
              ).length
            }
          : null
      })

      if (!result?.ok) {
        alert(result?.error || 'Unable to save consultation.')
        return
      }

      if (result.warning) {
        alert(
          `Medical record saved successfully.\n\nWarning: ${result.warning}`
        )
      }

      if (result.allAnimalsConsulted) {
        alert(
          'All animals in this appointment have individual consultation records. Appointment completed.'
        )
        navigate('/appointments')
        return
      }

      const remainingPet = appointmentPets.find((appointmentPet) => {
        const alreadyConsulted = c.records.some(
          (record) =>
            String(record.appointmentId) === String(appt.id) &&
            String(record.petId) === String(appointmentPet.id)
        )

        return (
          !alreadyConsulted &&
          String(appointmentPet.id) !== String(selectedPet.id)
        )
      })

      if (remainingPet) {
        alert(
          `Consultation for ${selectedPet.name} saved. Next animal: ${remainingPet.name}.`
        )
        selectAnimal(String(remainingPet.id))
      } else {
        alert('Consultation saved successfully.')
        navigate('/appointments')
      }
    } catch (error) {
      console.error('Consultation save error:', error)
      alert(error.message || 'Unable to save consultation.')
    } finally {
      setSaving(false)
    }
  }

  if (!appt) {
    return (
      <p className="py-12 text-center text-muted">
        Appointment not found.
      </p>
    )
  }

  if (!selectedPet) {
    return (
      <p className="py-12 text-center text-muted">
        Animal record not found for this appointment.
      </p>
    )
  }

  const completedAnimalIds = appointmentPetIds.filter((petId) =>
    c.records.some(
      (record) =>
        String(record.appointmentId) === String(appt.id) &&
        String(record.petId) === String(petId)
    )
  )

  const remainingAnimalCount =
    appointmentPetIds.length - completedAnimalIds.length

  const suggestedPrompts = [
    {
      icon: 'activity',
      title: 'Review symptoms',
      prompt: 'Analyze the registered symptoms and identify important clinical considerations.'
    },
    {
      icon: 'clipboardList',
      title: 'Health history',
      prompt: 'Review this animal’s medical and vaccination history and summarize relevant concerns.'
    },
    {
      icon: 'heartPulse',
      title: 'Clinical assessment',
      prompt: 'What additional examination information would help the veterinarian assess this animal?'
    },
    {
      icon: 'messageCircle',
      title: 'Ask a question',
      prompt: 'What additional information should I collect during this consultation?'
    }
  ]

  return (
    <>
      <Link
        to="/appointments"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"
      >
        <Icon name="arrowLeft" className="h-4 w-4" />
        Back to appointments
      </Link>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink">
            Veterinary Consultation
          </h1>
          <p className="mt-1 text-sm text-muted">
            Appointment #{appt.id} · {fmtDate(appt.date)}
          </p>
        </div>

        <Badge tone={remainingAnimalCount === 0 ? 'green' : 'info'}>
          {completedAnimalIds.length}/{appointmentPetIds.length} animals consulted
        </Badge>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <form
          onSubmit={save}
          className="min-w-0 space-y-6 lg:col-span-5"
        >
          {appointmentPets.length > 1 && (
            <Card className="p-5">
              <CardHeader
                title="Multiple Animal Appointment"
                subtitle="Each animal needs an individual consultation record."
              />

              <div className="mt-4">
                <Field label="Select animal">
                  <select
                    value={selectedPetId}
                    onChange={(event) => selectAnimal(event.target.value)}
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                  >
                    {appointmentPets.map((appointmentPet) => {
                      const isCompleted = c.records.some(
                        (record) =>
                          String(record.appointmentId) === String(appt.id) &&
                          String(record.petId) === String(appointmentPet.id)
                      )

                      return (
                        <option
                          key={appointmentPet.id}
                          value={appointmentPet.id}
                        >
                          {isCompleted ? '✓ ' : ''}
                          {appointmentPet.name} — {animalSpeciesLabel(appointmentPet)}
                          {appointmentPet.animalCount > 1
                            ? ` (Group of ${appointmentPet.animalCount})`
                            : ''}
                          {isCompleted ? ' — Consulted' : ''}
                        </option>
                      )
                    })}
                  </select>
                </Field>
              </div>

              <p className="mt-3 text-xs text-muted">
                Save the selected animal's consultation before moving to another animal.
              </p>
            </Card>
          )}

          {existingRecord && (
            <Card className="border border-amber-300 p-4">
              <div className="flex items-start gap-2">
                <Icon name="alertCircle" className="mt-0.5 h-5 w-5 text-amber-600" />
                <div>
                  <p className="font-medium text-ink">
                    Consultation already saved
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    This animal already has a medical record for this appointment.
                  </p>
                </div>
              </div>
            </Card>
          )}

          <Card className="p-5">
            <CardHeader
              title="Animal Information"
              subtitle="Selected animal's registered details"
            />

            <div className="mt-4 flex items-center gap-4">
              <PetAvatar pet={selectedPet} size="lg" />
              <div className="min-w-0">
                <h2 className="font-semibold text-ink">
                  {selectedPet.name}
                </h2>
                <p className="text-sm text-muted">
                  {animalSpeciesLabel(selectedPet)}
                  {selectedPet.animalCount > 1
                    ? ` · Group of ${selectedPet.animalCount}`
                    : ''}
                </p>
                <p className="text-xs text-muted">
                  {selectedPet.breed || 'Breed not specified'}
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-xs text-muted">Owner</p>
                <p className="font-medium">{owner?.name || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-muted">Phone</p>
                <p className="font-medium">{owner?.phone || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-muted">Age</p>
                <p className="font-medium">
                  {ageText(selectedPet.dob) || '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted">Weight</p>
                <p className="font-medium">
                  {selectedPet.weight
                    ? `${selectedPet.weight} kg`
                    : '—'}
                </p>
              </div>
            </div>

            {appt.visitType && appt.visitType !== 'clinic' && (
              <div className="mt-4 rounded-lg bg-surface p-3 text-sm">
                <p className="font-medium">
                  {appt.visitType === 'farm' ? 'Farm Visit' : 'Home Visit'}
                </p>
                <p className="mt-1 text-muted">
                  {appt.visitAddress || 'Address not provided'}
                  {appt.visitCity ? `, ${appt.visitCity}` : ''}
                </p>
                {appt.contactPerson && (
                  <p className="mt-1 text-muted">
                    Contact: {appt.contactPerson}
                    {appt.contactPhone ? ` · ${appt.contactPhone}` : ''}
                  </p>
                )}
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-xs text-muted">Appointment time</p>
                <p className="font-medium">{appt.time || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-muted">Duration</p>
                <p className="font-medium">
                  {appt.estimatedDurationMinutes || 30} minutes
                </p>
              </div>
            </div>

            {appt.reason && (
              <div className="mt-3">
                <p className="text-xs text-muted">Appointment reason</p>
                <p className="text-sm">{appt.reason}</p>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <CardHeader
              title="Registered Health Details"
              subtitle="Information recorded during registration"
            />

            <div className="mt-4 space-y-3 text-sm">
              <div>
                <p className="text-xs font-medium text-muted">Symptoms</p>
                <p>{selectedPet.registrationSymptoms || 'No symptoms recorded.'}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted">Previous diagnosis</p>
                <p>{selectedPet.registrationDiagnosis || 'No diagnosis recorded.'}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted">Previous treatment</p>
                <p>{selectedPet.registrationTreatment || 'No treatment recorded.'}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted">Health history</p>
                <p>{selectedPet.healthHistory || 'No health history recorded.'}</p>
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <CardHeader
              title="Previous Medical Records"
              subtitle={`Individual records for ${selectedPet.name}`}
            />

            <div className="mt-4 space-y-3">
              {history.length === 0 ? (
                <p className="text-sm text-muted">
                  No previous medical records.
                </p>
              ) : (
                history.map((record) => (
                  <div
                    key={record.id}
                    className="rounded-lg border border-line p-3"
                  >
                    <p className="text-xs text-muted">{fmtDate(record.date)}</p>

                    {record.symptoms && (
                      <p className="mt-2 text-sm">
                        <strong>Symptoms:</strong> {record.symptoms}
                      </p>
                    )}

                    {record.diagnosis && (
                      <p className="mt-1 text-sm">
                        <strong>Diagnosis:</strong> {record.diagnosis}
                      </p>
                    )}

                    {record.treatment && (
                      <p className="mt-1 text-sm">
                        <strong>Treatment:</strong> {record.treatment}
                      </p>
                    )}

                    {record.notes && (
                      <p className="mt-1 text-sm">
                        <strong>Notes:</strong> {record.notes}
                      </p>
                    )}

                    {record.prescriptions?.length > 0 && (
                      <div className="mt-2">
                        <p className="text-xs font-medium">Prescriptions</p>
                        {record.prescriptions.map((prescription, index) => (
                          <p key={index} className="text-sm text-muted">
                            {prescription.medicine || prescription.medicine_name}
                            {' — '}
                            {prescription.dose || prescription.dosage || ''}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card className="p-5">
            <CardHeader
              title="Vaccination History"
              subtitle={`Vaccinations recorded for ${selectedPet.name}`}
            />

            <div className="mt-4 space-y-3">
              {vaccinationHistory.length === 0 ? (
                <p className="text-sm text-muted">
                  No vaccination records found.
                </p>
              ) : (
                vaccinationHistory.map((vaccination) => (
                  <div
                    key={vaccination.id}
                    className="rounded-lg border border-line p-3"
                  >
                    <p className="font-medium text-sm">
                      {vaccination.vaccine || 'Unnamed vaccine'}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      Vaccination date: {formatVaccinationDate(vaccination.date)}
                    </p>
                    <p className="text-xs text-muted">
                      Next due: {formatVaccinationDate(vaccination.nextDue)}
                    </p>
                    {vaccination.notes && (
                      <p className="mt-2 text-sm text-muted">
                        {vaccination.notes}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card className="p-5">
            <CardHeader
              title="Consultation Examination"
              subtitle="Enter the veterinarian's clinical findings"
            />

            <div className="mt-4 space-y-4">
              <Field label="Symptoms">
                <Textarea
                  value={form.symptoms}
                  onChange={(event) => updateForm('symptoms', event.target.value)}
                  placeholder="Describe the animal's symptoms..."
                  rows={3}
                  disabled={Boolean(existingRecord)}
                />
              </Field>

              <Field label="Diagnosis">
                <Textarea
                  value={form.diagnosis}
                  onChange={(event) => updateForm('diagnosis', event.target.value)}
                  placeholder="Enter veterinarian's diagnosis..."
                  rows={3}
                  disabled={Boolean(existingRecord)}
                />
              </Field>

              <Field label="Treatment">
                <Textarea
                  value={form.treatment}
                  onChange={(event) => updateForm('treatment', event.target.value)}
                  placeholder="Enter treatment decided by veterinarian..."
                  rows={3}
                  disabled={Boolean(existingRecord)}
                />
              </Field>

              <Field label="Current Weight (kg)">
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.weight}
                  onChange={(event) => updateForm('weight', event.target.value)}
                  placeholder="Enter current weight"
                  disabled={Boolean(existingRecord)}
                />
              </Field>

              <Field label="Examination Notes">
                <Textarea
                  value={form.notes}
                  onChange={(event) => updateForm('notes', event.target.value)}
                  placeholder="Additional clinical observations..."
                  rows={3}
                  disabled={Boolean(existingRecord)}
                />
              </Field>
            </div>
          </Card>

          <Card className="p-5">
            <CardHeader
              title="Add Prescription"
              subtitle="Record medicines prescribed by the veterinarian"
            />

            <div className="mt-4 space-y-3">
              <Field label="Medicine">
                <Input
                  value={newRx.medicine}
                  onChange={(event) =>
                    setNewRx((previous) => ({
                      ...previous,
                      medicine: event.target.value
                    }))
                  }
                  placeholder="Medicine name"
                  disabled={Boolean(existingRecord)}
                />
              </Field>

              <Field label="Dose">
                <Input
                  value={newRx.dose}
                  onChange={(event) =>
                    setNewRx((previous) => ({
                      ...previous,
                      dose: event.target.value
                    }))
                  }
                  placeholder="Dose"
                  disabled={Boolean(existingRecord)}
                />
              </Field>

              <Field label="Frequency">
                <Input
                  value={newRx.frequency}
                  onChange={(event) =>
                    setNewRx((previous) => ({
                      ...previous,
                      frequency: event.target.value
                    }))
                  }
                  placeholder="Frequency"
                  disabled={Boolean(existingRecord)}
                />
              </Field>

              <Field label="Duration">
                <Input
                  value={newRx.duration}
                  onChange={(event) =>
                    setNewRx((previous) => ({
                      ...previous,
                      duration: event.target.value
                    }))
                  }
                  placeholder="Duration"
                  disabled={Boolean(existingRecord)}
                />
              </Field>

              <Field label="Instructions">
                <Textarea
                  value={newRx.instructions}
                  onChange={(event) =>
                    setNewRx((previous) => ({
                      ...previous,
                      instructions: event.target.value
                    }))
                  }
                  placeholder="Additional instructions"
                  rows={2}
                  disabled={Boolean(existingRecord)}
                />
              </Field>

              <Button
                type="button"
                variant="secondary"
                icon="plus"
                onClick={addRx}
                disabled={!newRx.medicine.trim() || Boolean(existingRecord)}
              >
                Add Medicine
              </Button>
            </div>

            {rx.length > 0 && (
              <div className="mt-4 space-y-2">
                {rx.map((prescription, index) => (
                  <div
                    key={`${prescription.medicine}-${index}`}
                    className="flex items-start justify-between gap-3 rounded-lg border border-line p-3"
                  >
                    <div className="min-w-0 text-sm">
                      <p className="font-medium">{prescription.medicine}</p>
                      <p className="text-muted">
                        {[
                          prescription.dose,
                          prescription.frequency,
                          prescription.duration
                        ].filter(Boolean).join(' · ') || 'Details not provided'}
                      </p>
                      {prescription.instructions && (
                        <p className="mt-1 text-xs text-muted">
                          {prescription.instructions}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setRx((previous) =>
                          previous.filter((_, itemIndex) => itemIndex !== index)
                        )
                      }
                      className="shrink-0 text-xs text-red-600"
                      disabled={Boolean(existingRecord)}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Button
            type="submit"
            className="w-full"
            disabled={
              saving ||
              ai.status === 'loading' ||
              Boolean(existingRecord)
            }
          >
            {saving
              ? 'Saving Consultation...'
              : existingRecord
                ? 'Consultation Already Saved'
                : `Save ${selectedPet.name}'s Consultation`}
          </Button>

          {appointmentPets.length > 1 && (
            <p className="text-center text-xs text-muted">
              The appointment will be completed after all animals have individual medical records.
            </p>
          )}
        </form>

        {/* POLISHED AI CHAT */}
        <aside className="min-w-0 space-y-6 lg:col-span-7">
          <Card className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
            {/* Chat Header */}
            <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-slate-800 to-primary-950 p-5 text-white">
              <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary/20 blur-2xl" />

              <div className="relative flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-white/10 shadow-inner">
                    <Icon name="bot" className="h-7 w-7 text-white" />
                  </div>

                  <div>
                    <h2 className="text-base font-semibold tracking-wide">
                      MedGemma Assistant
                    </h2>
                    <p className="mt-1 text-xs text-slate-300">
                      Veterinary AI Support
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3 py-1.5">
                  <span className={`h-2 w-2 rounded-full ${
                    ai.status === 'loading'
                      ? 'animate-pulse bg-amber-400'
                      : ai.status === 'error'
                        ? 'bg-red-400'
                        : 'bg-emerald-400'
                  }`} />
                  <span className="text-xs font-medium text-white">
                    {ai.status === 'loading'
                      ? 'Thinking'
                      : ai.status === 'error'
                        ? 'Unavailable'
                        : 'Ready'}
                  </span>
                </div>
              </div>

              <div className="relative mt-5 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2">
                  <Icon name="pawPrint" className="h-4 w-4 shrink-0 text-primary-300" />
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">
                      Current patient
                    </p>
                    <p className="truncate text-sm font-medium text-white">
                      {selectedPet.name}
                    </p>
                  </div>
                </div>

                <Badge tone="info">
                  {animalSpeciesLabel(selectedPet)}
                </Badge>
              </div>
            </div>

            {/* Safety Notice */}
            <div className="flex items-start gap-2 border-b border-line bg-amber-50/70 px-4 py-3">
              <Icon name="shieldCheck" className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <p className="text-xs leading-5 text-amber-900">
                AI provides clinical decision support only. Diagnosis, treatment and prescriptions must be reviewed and approved by a veterinarian.
              </p>
            </div>

            {/* Chat Conversation */}
            <div className="flex min-h-[380px] max-h-[560px] flex-col overflow-y-auto bg-slate-50/80 p-4 sm:p-5">
              {messages.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
                  <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl border border-primary/10 bg-white shadow-sm">
                    <Icon name="stethoscope" className="h-8 w-8 text-primary" />
                  </div>

                  <h3 className="text-lg font-semibold text-ink">
                    How can I help today?
                  </h3>

                  <p className="mt-2 max-w-sm text-sm leading-6 text-muted">
                    Analyze {selectedPet.name}'s health information, review medical history or ask a veterinary question.
                  </p>

                  <div className="mt-6 grid w-full max-w-md gap-2 text-left sm:grid-cols-2">
                    {suggestedPrompts.map((item) => (
                      <button
                        key={item.title}
                        type="button"
                        disabled={ai.status === 'loading'}
                        onClick={() => sendToAI(item.prompt, true)}
                        className="group rounded-xl border border-line bg-white p-3 text-left transition hover:border-primary/40 hover:bg-primary/5 hover:shadow-sm disabled:opacity-50"
                      >
                        <div className="flex items-center gap-2">
                          <Icon name={item.icon} className="h-4 w-4 text-primary" />
                          <span className="text-sm font-medium text-ink">
                            {item.title}
                          </span>
                        </div>
                        <p className="mt-2 text-xs leading-5 text-muted">
                          {item.prompt}
                        </p>
                      </button>
                    ))}
                  </div>

                  <Button
                    type="button"
                    className="mt-6"
                    icon="sparkles"
                    onClick={ask}
                    disabled={ai.status === 'loading'}
                  >
                    Start AI Analysis
                  </Button>
                </div>
              ) : (
                <div className="space-y-5">
                  {messages.map((message, index) => (
                    <div
                      key={index}
                      className={`flex gap-2.5 ${
                        message.role === 'user'
                          ? 'flex-row-reverse'
                          : 'flex-row'
                      }`}
                    >
                      <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                        message.role === 'user'
                          ? 'bg-primary text-white'
                          : 'border border-primary/10 bg-white text-primary shadow-sm'
                      }`}>
                        <Icon
                          name={message.role === 'user' ? 'user' : 'bot'}
                          className="h-4 w-4"
                        />
                      </div>

                      <div className={`min-w-0 max-w-[88%] ${
                        message.role === 'user' ? 'text-right' : 'text-left'
                      }`}>
                        <p className="mb-1.5 px-1 text-[11px] font-semibold text-muted">
                          {message.role === 'user' ? 'You' : 'MedGemma'}
                        </p>

                        <div className={`rounded-2xl px-4 py-3 text-left shadow-sm ${
                          message.role === 'user'
                            ? 'rounded-tr-sm bg-primary text-white'
                            : 'rounded-tl-sm border border-line bg-white text-ink'
                        }`}>
                          <div className="break-words text-sm leading-7">
                            {message.role === 'assistant'
                              ? renderAssistantContent(message.content)
                              : message.content}

                            {message.streaming && (
                              <span className="ml-1 inline-block h-4 w-1 animate-pulse rounded-sm bg-primary align-middle" />
                            )}
                          </div>

                          {message.stopped && (
                            <p className="mt-2 border-t border-line pt-2 text-xs text-muted">
                              Response stopped. This answer may be incomplete.
                            </p>
                          )}

                          {message.error && (
                            <p className="mt-2 text-xs text-red-600">
                              AI service error. Please try again.
                            </p>
                          )}
                        </div>

                        {message.role === 'assistant' && message.content && (
                          <div className="mt-1.5 flex items-center gap-3 px-1">
                            <button
                              type="button"
                              onClick={() => copyMessage(
                                plainAssistantContent(message.content),
                                index
                              )}
                              className="inline-flex items-center gap-1 text-xs text-muted transition hover:text-primary"
                            >
                              <Icon
                                name={copiedIndex === index ? 'check' : 'copy'}
                                className="h-3.5 w-3.5"
                              />
                              {copiedIndex === index ? 'Copied' : 'Copy'}
                            </button>

                            {message.source && (
                              <span className="text-[10px] text-muted">
                                Source: {message.source}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}

                  {ai.status === 'loading' &&
                    !messages.some(
                      (message) => message.streaming && message.content
                    ) && (
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-primary/10 bg-white text-primary">
                          <Icon name="bot" className="h-4 w-4" />
                        </div>

                        <div className="rounded-2xl rounded-tl-sm border border-line bg-white px-4 py-3 shadow-sm">
                          <div className="flex items-center gap-2">
                            <span className="flex gap-1">
                              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary" />
                              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:150ms]" />
                              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:300ms]" />
                            </span>
                            <span className="text-xs text-muted">
                              {modelStatus?.status === 'downloading'
                                ? 'Loading MedGemma model...'
                                : 'MedGemma is thinking...'}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Chat Composer */}
            <form
              onSubmit={sendMessage}
              className="border-t border-line bg-white p-4"
            >
              <div className="rounded-2xl border border-line bg-slate-50 p-2 transition focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/10">
                <Textarea
                  value={chatInput}
                  onChange={(event) => setChatInput(event.target.value)}
                  placeholder={`Ask MedGemma about ${selectedPet.name}...`}
                  rows={2}
                  disabled={ai.status === 'loading'}
                />

                <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-2">
                  <span className="px-1 text-[10px] text-muted">
                    AI responses require veterinarian review
                  </span>

                  {ai.status === 'loading' ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      icon="square"
                      onClick={stopGeneration}
                    >
                      Stop
                    </Button>
                  ) : (
                    <Button
                      type="submit"
                      size="sm"
                      icon="send"
                      disabled={!chatInput.trim()}
                    >
                      Send
                    </Button>
                  )}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="text-[10px] text-muted">
                  Powered by local AI
                </span>

                <button
                  type="button"
                  onClick={ask}
                  disabled={ai.status === 'loading'}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline disabled:opacity-40"
                >
                  <Icon name="refreshCw" className="h-3.5 w-3.5" />
                  New analysis
                </button>
              </div>
            </form>

            {/* Veterinarian Review */}
            {ai.status === 'done' && ai.data?.answer && (
              <div className="border-t border-line bg-white p-5">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <Icon name="clipboardCheck" className="h-5 w-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-ink">
                      Veterinarian Review
                    </h3>
                    <p className="mt-1 text-xs leading-5 text-muted">
                      Review the AI response and record your decision. The final clinical decision remains with the veterinarian.
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    icon="check"
                    onClick={() => decide('analysis', 'accepted')}
                  >
                    Accept Review
                  </Button>

                  <Button
                    size="sm"
                    variant="ghost"
                    icon="x"
                    onClick={() => decide('analysis', 'rejected')}
                  >
                    Reject Review
                  </Button>
                </div>

                {ai.decisions.analysis && (
                  <div className="mt-3">
                    <Badge
                      tone={
                        ai.decisions.analysis === 'accepted'
                          ? 'green'
                          : 'gray'
                      }
                    >
                      {ai.decisions.analysis === 'accepted'
                        ? 'Review Accepted'
                        : 'Review Rejected'}
                    </Badge>
                  </div>
                )}

                {ai.data.source && (
                  <p className="mt-3 text-xs text-muted">
                    Source: {ai.data.source}
                  </p>
                )}

                {ai.data.generatedAt && (
                  <p className="mt-1 text-xs text-muted">
                    Generated: {new Date(ai.data.generatedAt).toLocaleString()}
                  </p>
                )}
              </div>
            )}
          </Card>
        </aside>
      </div>
    </>
  )
}
