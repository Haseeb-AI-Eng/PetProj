
import { apiRequest } from './api'

export async function requestSuggestions(input) {
  const data = await apiRequest('/ai-assistant/chat', {
    method: 'POST',
    body: JSON.stringify({
      petName: input.petName,
      species: input.species,
      breed: input.breed,
      age: input.ageYears ? `${input.ageYears} years` : '',
      gender: input.gender || '',
      symptoms: input.symptoms,
      duration: input.duration || '',
    }),
  })

  return {
    answer: data.answer,
    generatedAt: new Date().toISOString(),
    source: `Local Ollama model: ${data.model}`,
  }
}
