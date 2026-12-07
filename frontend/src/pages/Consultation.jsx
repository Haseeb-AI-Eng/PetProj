
import { useState } from 'react'
import Icon from '../components/Icon'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  Notice,
  PageHeader,
  PetAvatar,
  Textarea
} from '../components/ui'
import { ageText, ageYears, fmtDate } from '../lib/format'
import { Link, navigate } from '../router'
import { requestSuggestions } from '../services/ai'
import { useScoped } from '../store/useScoped'

const blankRx = {
  medicine: '',
  dose: '',
  frequency: '',
  duration: ''
}

export default function Consultation({ id }) {
  const c = useScoped()
  const appt = c.appointments.find((a) => a.id === id)

  const [form, setForm] = useState({
    symptoms: appt?.reason || '',
    diagnosis: '',
    treatment: '',
    notes: ''
  })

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

  if (!appt) {
    return (
      <p className="py-12 text-center text-muted">
        Appointment not found.
      </p>
    )
  }

  const pet = c.petOf(appt.petId)
  const owner = c.ownerOf(pet.ownerId)

  const history = c.records
    .filter((r) => r.petId === pet.id)
    .sort((a, b) => b.date.localeCompare(a.date))

  const set = (k) => (e) => {
    setForm((previous) => ({
      ...previous,
      [k]: e.target.value
    }))
  }

  // Copy an AI response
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

  // Send a message to the local MedGemma model
  const sendToAI = async (question, isFirstMessage = false) => {
    if (!question.trim() || ai.status === 'loading') return

    const userMessage = {
      role: 'user',
      content: question
    }

    const previousMessages = isFirstMessage ? [] : messages

    setMessages((previous) => [...previous, userMessage])
    setChatInput('')

    setAi((previous) => ({
      ...previous,
      status: 'loading'
    }))

    try {
      const conversationContext = previousMessages
        .map((message) => {
          return `${message.role === 'user' ? 'Veterinarian' : 'MedGemma'}: ${message.content}`
        })
        .join('\n\n')

      const symptoms = isFirstMessage
        ? form.symptoms
        : `${form.symptoms}

Previous conversation:
${conversationContext}

Veterinarian's follow-up question:
${question}

Please answer the follow-up question using the pet information and previous conversation.`

      const data = await requestSuggestions({
        petName: pet.name,
        species: pet.species,
        breed: pet.breed,
        ageYears: ageYears(pet.dob),
        gender: pet.gender,
        weightKg: pet.weight,
        symptoms,
        history: history.map((h) => h.diagnosis)
      })

      const answer =
        data?.answer || 'The AI did not return a response.'

      setMessages((previous) => [
        ...previous,
        {
          role: 'assistant',
          content: answer,
          source: data?.source,
          generatedAt: data?.generatedAt
        }
      ])

      setAi((previous) => ({
        ...previous,
        status: 'done',
        data,
        decisions: previous.decisions
      }))
    } catch (error) {
      console.error('AI Veterinary Assistant Error:', error)

      setMessages((previous) => [
        ...previous,
        {
          role: 'assistant',
          content: `Unable to connect to the AI service. ${error.message || ''}`,
          error: true
        }
      ])

      setAi((previous) => ({
        ...previous,
        status: 'error',
        data: {
          answer: error.message || 'Unable to connect to AI service.'
        }
      }))
    }
  }

  // Start a new analysis using examination symptoms
  const ask = () => {
    if (!form.symptoms.trim() || ai.status === 'loading') return

    setMessages([])
    setAi({
      status: 'idle',
      data: null,
      decisions: {}
    })

    sendToAI(form.symptoms, true)
  }

  // Send follow-up question
  const sendMessage = (e) => {
    e.preventDefault()

    if (!chatInput.trim() || ai.status === 'loading') return

    sendToAI(chatInput.trim())
  }

  // Record veterinarian review
  const decide = (key, value) => {
    setAi((previous) => ({
      ...previous,
      decisions: {
        ...previous.decisions,
        [key]: value
      }
    }))
  }

  // Add prescription
  const addRx = () => {
    if (!newRx.medicine.trim()) return

    setRx((previous) => [...previous, newRx])
    setNewRx(blankRx)
  }

  // Save completed consultation
  const save = (e) => {
    e.preventDefault()

    const decisions = Object.values(ai.decisions)

    c.saveConsultation({
      appointment: appt,
      form,
      prescriptions: rx,
      ai: ai.data
        ? {
            source: ai.data.source,
            suggested: decisions.length,
            accepted: decisions.filter(
              (d) => d === 'accepted'
            ).length,
            rejected: decisions.filter(
              (d) => d === 'rejected'
            ).length
          }
        : null
    })

    navigate('/appointments')
  }

  return (
    <>
      <Link
        to="/appointments"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"
      >
        <Icon name="arrowLeft" className="h-4 w-4" />
        Back to appointments
      </Link>

      <PageHeader
        title="Consultation"
        subtitle={`${fmtDate(appt.date)} at ${appt.time} · ${c.doctorOf(appt.doctorId).name}`}
      />

      {/* Main layout: Form 5 columns, AI Chat 7 columns */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">

        {/* LEFT: Consultation Form */}
        <form
          onSubmit={save}
          className="min-w-0 space-y-6 lg:col-span-5"
        >
          {/* Pet Information */}
          <Card className="p-5">
            <div className="flex items-center gap-4">
              <PetAvatar pet={pet} size="lg" />

              <div className="min-w-0 flex-1">
                <p className="text-lg font-semibold">
                  {pet.name}
                </p>

                <p className="text-sm text-muted">
                  {pet.breed} · {pet.gender} · {ageText(pet.dob)} · {pet.weight} kg
                </p>

                <p className="text-sm text-muted">
                  Owner: {owner?.name}
                </p>
              </div>
            </div>

            {history.length > 0 && (
              <p className="mt-4 rounded-lg bg-surface px-3 py-2 text-sm text-muted">
                Previous:{' '}
                {history
                  .slice(0, 2)
                  .map(
                    (h) =>
                      `${h.diagnosis} (${fmtDate(h.date)})`
                  )
                  .join(', ')}
              </p>
            )}
          </Card>

          {/* Examination */}
          <Card>
            <CardHeader title="Examination" />

            <div className="space-y-4 p-5">
              <Field label="Symptoms">
                <Textarea
                  value={form.symptoms}
                  onChange={set('symptoms')}
                  required
                />
              </Field>

              <Field label="Diagnosis">
                <Textarea
                  value={form.diagnosis}
                  onChange={set('diagnosis')}
                  required
                  rows={2}
                />
              </Field>

              <Field label="Treatment">
                <Textarea
                  value={form.treatment}
                  onChange={set('treatment')}
                />
              </Field>

              <Field label="Notes">
                <Textarea
                  value={form.notes}
                  onChange={set('notes')}
                  rows={2}
                />
              </Field>
            </div>
          </Card>

          {/* Prescription */}
          <Card>
            <CardHeader title="Prescription" />

            <div className="space-y-4 p-5">
              {rx.map((r, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between gap-2 rounded-lg bg-surface px-3 py-2 text-sm"
                >
                  <span className="min-w-0 break-words">
                    {r.medicine} · {r.dose} · {r.frequency} · {r.duration}
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      setRx((previous) =>
                        previous.filter((_, j) => j !== i)
                      )
                    }
                    className="shrink-0 text-muted hover:text-red-600"
                    aria-label="Remove"
                  >
                    <Icon name="x" className="h-4 w-4" />
                  </button>
                </div>
              ))}

              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ['medicine', 'Medicine'],
                  ['dose', 'Dose'],
                  ['frequency', 'Frequency'],
                  ['duration', 'Duration']
                ].map(([k, label]) => (
                  <Field key={k} label={label}>
                    <Input
                      value={newRx[k]}
                      onChange={(e) =>
                        setNewRx({
                          ...newRx,
                          [k]: e.target.value
                        })
                      }
                    />
                  </Field>
                ))}
              </div>

              <Button
                type="button"
                variant="secondary"
                icon="plus"
                onClick={addRx}
              >
                Add medicine
              </Button>
            </div>
          </Card>

          {/* Save Consultation */}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => navigate('/appointments')}
            >
              Cancel
            </Button>

            <Button type="submit">
              Save and complete visit
            </Button>
          </div>
        </form>

        {/* RIGHT: Larger AI Chat */}
        <aside className="min-w-0 lg:col-span-7">
          <Card className="flex flex-col overflow-hidden lg:sticky lg:top-6">

            {/* Chat Header */}
            <CardHeader
              title="MedGemma Assistant"
              action={
                <Badge tone="blue">
                  MedGemma · Local
                </Badge>
              }
            />

            {/* Pet Context */}
            <div className="border-b border-line bg-surface px-5 py-4">
              <div className="flex items-center gap-3">
                <PetAvatar pet={pet} size="sm" />

                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    Consultation for {pet.name}
                  </p>

                  <p className="text-xs text-muted">
                    {pet.species} · {pet.breed} · {ageText(pet.dob)} · {pet.weight} kg
                  </p>
                </div>
              </div>
            </div>

            {/* Chat Messages */}
            <div className="flex min-h-[500px] max-h-[70vh] flex-col gap-5 overflow-y-auto bg-surface/40 p-5">

              {messages.length === 0 && (
                <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
                  <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
                    <Icon
                      name="sparkles"
                      className="h-8 w-8 text-primary"
                    />
                  </div>

                  <h3 className="text-lg font-semibold">
                    Welcome to MedGemma
                  </h3>

                  <p className="mt-2 max-w-sm text-sm leading-6 text-muted">
                    Your local AI veterinary assistant. Start an
                    analysis using the symptoms entered in the
                    Examination form.
                  </p>

                  <Button
                    type="button"
                    className="mt-5"
                    icon="sparkles"
                    onClick={ask}
                    disabled={!form.symptoms.trim()}
                  >
                    Analyze Pet Symptoms
                  </Button>
                </div>
              )}

              {messages.map((message, index) => (
                <div
                  key={index}
                  className={`flex gap-3 ${
                    message.role === 'user'
                      ? 'justify-end'
                      : 'justify-start'
                  }`}
                >
                  {message.role === 'assistant' && (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10">
                      <Icon
                        name="bot"
                        className="h-5 w-5 text-primary"
                      />
                    </div>
                  )}

                  <div
                    className={`min-w-0 max-w-[90%] rounded-2xl px-4 py-4 shadow-sm ${
                      message.role === 'user'
                        ? 'rounded-br-sm bg-primary text-white'
                        : 'rounded-bl-sm border border-line bg-white text-ink'
                    }`}
                  >
                    <p className="mb-2 text-xs font-semibold opacity-70">
                      {message.role === 'user'
                        ? 'You'
                        : 'MedGemma'}
                    </p>

                    <div className="whitespace-pre-wrap break-words text-sm leading-7">
                      {message.content}
                    </div>

                    {message.role === 'assistant' && (
                      <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3">
                        <span className="text-xs text-muted">
                          AI response
                        </span>

                        <button
                          type="button"
                          onClick={() =>
                            copyMessage(message.content, index)
                          }
                          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-muted hover:bg-surface hover:text-ink"
                        >
                          <Icon
                            name={
                              copiedIndex === index
                                ? 'check'
                                : 'copy'
                            }
                            className="h-4 w-4"
                          />

                          {copiedIndex === index
                            ? 'Copied!'
                            : 'Copy'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {/* Typing Indicator */}
              {ai.status === 'loading' && (
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10">
                    <Icon
                      name="bot"
                      className="h-5 w-5 text-primary"
                    />
                  </div>

                  <div className="rounded-2xl rounded-bl-sm border border-line bg-white px-5 py-4">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-primary" />
                      <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-primary [animation-delay:150ms]" />
                      <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-primary [animation-delay:300ms]" />

                      <span className="ml-2 text-sm text-muted">
                        MedGemma is thinking...
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Disclaimer */}
            <div className="border-t border-line px-5 py-3">
              <Notice tone="amber">
                <p className="text-xs leading-5">
                  AI guidance is educational only. It is not a
                  confirmed diagnosis or prescription. A qualified
                  veterinarian must review the recommendations.
                </p>
              </Notice>
            </div>

            {/* Chat Input */}
            <form
              onSubmit={sendMessage}
              className="border-t border-line bg-white p-4"
            >
              <div className="flex items-end gap-3">
                <div className="min-w-0 flex-1">
                  <Textarea
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Message MedGemma..."
                    rows={2}
                  />
                </div>

                <Button
                  type="submit"
                  icon="send"
                  disabled={
                    !chatInput.trim() ||
                    ai.status === 'loading' ||
                    messages.length === 0
                  }
                  className="shrink-0"
                >
                  Send
                </Button>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-muted">
                  Powered by local Ollama
                </span>

                <button
                  type="button"
                  onClick={ask}
                  disabled={
                    !form.symptoms.trim() ||
                    ai.status === 'loading'
                  }
                  className="text-xs font-medium text-primary hover:underline disabled:opacity-50"
                >
                  <Icon
                    name="refreshCw"
                    className="mr-1 inline h-3 w-3"
                  />
                  New analysis
                </button>
              </div>
            </form>

            {/* Veterinarian Review */}
            {ai.status === 'done' && ai.data?.answer && (
              <div className="border-t border-line p-5">
                <h3 className="mb-2 text-sm font-semibold">
                  Veterinarian Review
                </h3>

                <p className="mb-3 text-xs leading-5 text-muted">
                  Review the AI conversation and record your decision.
                  This does not automatically save a diagnosis or treatment.
                </p>

                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    icon="check"
                    onClick={() =>
                      decide('analysis', 'accepted')
                    }
                  >
                    Accept Review
                  </Button>

                  <Button
                    size="sm"
                    variant="ghost"
                    icon="x"
                    onClick={() =>
                      decide('analysis', 'rejected')
                    }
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
