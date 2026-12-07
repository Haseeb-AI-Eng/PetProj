
import { apiFetch, apiRequest } from './api'

export function getAssistantModelStatus() {
  return apiRequest('/ai-assistant/status')
}

export async function requestSuggestions(input, onToken) {
  const response = await apiFetch('/ai-assistant/chat', {
    method: 'POST',
    body: JSON.stringify({
      petName: input.petName,
      species: input.species,
      speciesDetails: input.speciesDetails || '',
      breed: input.breed,
      age: input.ageYears ? `${input.ageYears} years` : '',
      gender: input.gender || '',
      weightKg: input.weightKg || null,
      animalCount: input.animalCount || 1,
      healthHistory: input.healthHistory || '',
      examinationDetails: input.examinationDetails || {},
      medicalHistory: input.medicalHistory || [],
      vaccinationHistory: input.vaccinationHistory || [],
      symptoms: input.symptoms,
      duration: input.duration || '',
    }),
  })

  if (!response.ok) {
    const contentType = response.headers.get('content-type') || ''
    const data = contentType.includes('application/json')
      ? await response.json()
      : await response.text()
    throw new Error(
      (data && (data.error || data.message)) ||
        `Request failed (${response.status})`
    )
  }

  if (!response.body) {
    throw new Error('The AI service did not provide a response stream.')
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let pending = ''
  let answer = ''
  let model = ''

  const readEvent = (line) => {
    if (!line.trim()) return

    const event = JSON.parse(line)
    if (event.error) throw new Error(event.error)

    if (event.token) {
      answer += event.token
      onToken?.(event.token)
    }

    if (event.model) model = event.model
  }

  while (true) {
    const { value, done } = await reader.read()
    pending += decoder.decode(value || new Uint8Array(), { stream: !done })
    const lines = pending.split(/\r?\n/)
    pending = lines.pop() || ''
    lines.forEach(readEvent)
    if (done) break
  }
  readEvent(pending)

  return {
    answer: answer || 'No response generated.',
    generatedAt: new Date().toISOString(),
    source: `Local Ollama model: ${model || 'MedGemma'}`,
  }
}
