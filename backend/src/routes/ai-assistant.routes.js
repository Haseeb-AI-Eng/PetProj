
const express = require("express");

const router = express.Router();

const OLLAMA_URL = process.env.OLLAMA_URL || "http://localhost:11434";
const OLLAMA_MODEL =
  process.env.OLLAMA_MODEL ||
  "hf.co/unsloth/medgemma-1.5-4b-it-GGUF:UD-Q4_K_XL";

// POST: AI Veterinary Assistant
router.post("/chat", async (req, res) => {
  try {
    const {
      petName,
      species,
      breed,
      age,
      gender,
      symptoms,
      duration
    } = req.body;

    if (!species || !symptoms) {
      return res.status(400).json({
        success: false,
        message: "Pet species and symptoms are required."
      });
    }

    const prompt = `
You are a cautious AI veterinary information assistant.

Pet Information:
Name: ${petName || "Not provided"}
Species: ${species}
Breed: ${breed || "Not provided"}
Age: ${age || "Not provided"}
Gender: ${gender || "Not provided"}
Symptoms: ${symptoms}
Duration: ${duration || "Not provided"}

Provide:
1. Understanding of reported symptoms.
2. Possible general explanations, not a confirmed diagnosis.
3. Safe immediate care suggestions.
4. Warning signs requiring urgent veterinary attention.
5. Questions a veterinarian may ask.

Important rules:
- Never claim a confirmed diagnosis.
- Never prescribe medicines or dosages.
- Never recommend human medicines.
- For emergency symptoms, advise immediate veterinary care.
- Encourage consultation with a qualified veterinarian.
- Use simple language.
`;

    const response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        messages: [
          {
            role: "user",
            content: prompt
          }
        ],
        stream: false
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Ollama Error ${response.status}: ${errorText}`);
    }

    const data = await response.json();

    res.json({
      success: true,
      message: "AI response generated successfully",
      model: OLLAMA_MODEL,
      answer: data.message?.content || "No response generated."
    });

  } catch (error) {
    console.error("Ollama Assistant Error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to generate AI response.",
      error: error.message
    });
  }
});

module.exports = router;
