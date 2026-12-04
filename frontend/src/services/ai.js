// AI clinical-support service.
//
// For now this returns SAMPLE output so the screens can be built and reviewed.
// The rest of the app only depends on the shape returned by requestSuggestions(),
// so the real AI provider (ChatGPT API or a veterinary model) can be connected
// later by calling the backend here instead of mockSuggest().
//
// Rules the UI enforces: suggestions are drafts, the veterinarian must accept,
// edit or reject them, and nothing reaches a record without that decision.

const delay = (ms) => new Promise((r) => setTimeout(r, ms))

const has = (text, words) => words.some((w) => text.includes(w))

function mockSuggest({ symptoms, species }) {
  const s = symptoms.toLowerCase()

  if (has(s, ['vomit', 'diarr', 'stomach', 'appetite'])) {
    return {
      conditions: [
        { name: 'Gastroenteritis', likelihood: 'High', reasoning: 'Vomiting or loose stools with reduced appetite are typical signs.' },
        { name: 'Dietary indiscretion', likelihood: 'Medium', reasoning: 'Common after eating something unusual.' },
        { name: 'Intestinal parasites', likelihood: 'Low', reasoning: 'Possible if deworming is overdue.' },
      ],
      tests: ['Physical examination and hydration check', 'Faecal examination', 'Blood panel if symptoms persist'],
      treatments: ['Short fasting followed by a bland diet', 'Fluid support if dehydrated', 'Monitor for 24 to 48 hours'],
      medicines: [
        { name: 'Anti-emetic', dosage: 'Weight-based, confirm with formulary', duration: '3 to 5 days', warning: 'Avoid if obstruction is suspected.' },
        { name: 'Probiotic', dosage: 'Per product label', duration: '5 to 7 days', warning: '' },
      ],
      warnings: ['Seek urgent review if vomiting is repeated, blood is present, or the pet is lethargic.'],
    }
  }

  if (has(s, ['itch', 'scratch', 'skin', 'hair loss', 'rash'])) {
    return {
      conditions: [
        { name: 'Flea allergy dermatitis', likelihood: 'High', reasoning: 'Itching with hair loss is a common pattern.' },
        { name: 'Skin infection (bacterial or fungal)', likelihood: 'Medium', reasoning: 'Often secondary to scratching.' },
        { name: 'Environmental or food allergy', likelihood: 'Medium', reasoning: 'Recurring itching may point to allergy.' },
      ],
      tests: ['Skin scraping or cytology', 'Flea comb check', 'Fungal culture if lesions are circular'],
      treatments: ['Parasite control', 'Medicated shampoo', 'Prevent further scratching'],
      medicines: [
        { name: 'Flea and parasite preventive', dosage: 'Weight-based, confirm with formulary', duration: 'Monthly', warning: 'Check species suitability.' },
        { name: 'Antimicrobial (if infection confirmed)', dosage: 'Weight-based, confirm with formulary', duration: '7 to 14 days', warning: 'Only after examination or tests.' },
      ],
      warnings: ['Some products are unsafe for cats. Confirm species before prescribing.'],
    }
  }

  if (has(s, ['limp', 'lame', 'joint', 'stiff', 'leg', 'walk'])) {
    return {
      conditions: [
        { name: 'Soft tissue strain', likelihood: 'Medium', reasoning: 'Limping after activity suggests strain.' },
        { name: 'Osteoarthritis', likelihood: 'Medium', reasoning: 'More likely in older or heavier pets.' },
        { name: 'Ligament injury', likelihood: 'Low', reasoning: 'Consider if limping is sudden and severe.' },
      ],
      tests: ['Orthopaedic examination', 'X-ray of the affected limb'],
      treatments: ['Rest and restricted exercise', 'Weight management', 'Physiotherapy if needed'],
      medicines: [
        { name: 'Pain relief (veterinary NSAID)', dosage: 'Weight-based, confirm with formulary', duration: '5 to 7 days', warning: 'Check kidney and liver status first.' },
        { name: 'Joint supplement', dosage: 'Per product label', duration: 'Ongoing', warning: '' },
      ],
      warnings: ['Do not give human painkillers to pets.'],
    }
  }

  if (has(s, ['cough', 'sneez', 'breath', 'nose', 'eye'])) {
    return {
      conditions: [
        { name: 'Upper respiratory infection', likelihood: 'High', reasoning: 'Sneezing, nasal or eye discharge and cough are typical.' },
        { name: 'Kennel cough', likelihood: species === 'Dog' ? 'Medium' : 'Low', reasoning: 'Dry cough in dogs exposed to other dogs.' },
      ],
      tests: ['Chest and throat examination', 'Temperature check', 'Chest X-ray if breathing is laboured'],
      treatments: ['Rest and isolation from other pets', 'Humidified environment', 'Review in 3 to 5 days'],
      medicines: [
        { name: 'Antimicrobial (if bacterial infection suspected)', dosage: 'Weight-based, confirm with formulary', duration: '7 to 10 days', warning: 'Use only if indicated.' },
      ],
      warnings: ['Laboured breathing is an emergency.'],
    }
  }

  return {
    conditions: [
      { name: 'Non-specific illness', likelihood: 'Medium', reasoning: 'The symptoms entered are not specific. Add more detail for better suggestions.' },
    ],
    tests: ['Full physical examination', 'Temperature, weight and hydration check', 'Basic blood panel if signs continue'],
    treatments: ['Supportive care', 'Monitor and review in a few days'],
    medicines: [],
    warnings: ['Add more symptoms, duration and any changes in eating, drinking or behaviour.'],
  }
}

export async function requestSuggestions(input) {
  // Replace with: const res = await fetch('/api/ai/suggest', { method: 'POST', body: JSON.stringify(input) })
  await delay(1100)
  return {
    ...mockSuggest(input),
    generatedAt: new Date().toISOString(),
    source: 'Sample output (AI service not yet connected)',
  }
}
