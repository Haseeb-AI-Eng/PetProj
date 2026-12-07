
const express = require("express");

const router = express.Router();

const OLLAMA_URL = (process.env.OLLAMA_URL || "http://localhost:11434").replace(/\/+$/, "");
const OLLAMA_MODEL =
  process.env.OLLAMA_MODEL ||
  "hf.co/unsloth/medgemma-1.5-4b-it-GGUF:UD-Q4_K_XL";
const keepAliveSetting = process.env.OLLAMA_KEEP_ALIVE || "-1";
const OLLAMA_KEEP_ALIVE = /^-?\d+$/.test(keepAliveSetting)
  ? Number(keepAliveSetting)
  : keepAliveSetting;

let modelAvailable = false;
let modelAvailabilityCheck;
const modelStatus = {
  status: "not_loaded",
  detail: null,
  completed: 0,
  total: 0,
  error: null
};

async function ensureModelAvailable() {
  if (modelAvailable) return;

  if (!modelAvailabilityCheck) {
    modelAvailabilityCheck = (async () => {
      modelStatus.status = "checking";
      modelStatus.detail = "Checking local model";
      modelStatus.error = null;
      modelStatus.completed = 0;
      modelStatus.total = 0;

      try {
        const showResponse = await fetch(`${OLLAMA_URL}/api/show`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model: OLLAMA_MODEL })
        });

        if (showResponse.ok) {
          modelAvailable = true;
          modelStatus.status = "ready";
          modelStatus.detail = "MedGemma is available";
          return;
        }

        const showError = await showResponse.text();
        if (showResponse.status !== 404) {
          throw new Error(`Unable to check Ollama model ${OLLAMA_MODEL}: ${showError}`);
        }

        modelStatus.status = "downloading";
        modelStatus.detail = "Starting MedGemma download";

        const pullResponse = await fetch(`${OLLAMA_URL}/api/pull`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model: OLLAMA_MODEL, stream: true })
        });

        if (!pullResponse.ok) {
          const pullError = await pullResponse.text();
          throw new Error(`Unable to load Ollama model ${OLLAMA_MODEL}: ${pullError}`);
        }

        if (!pullResponse.body) {
          throw new Error("Ollama did not provide model download progress.");
        }

        const reader = pullResponse.body.getReader();
        const decoder = new TextDecoder();
        let pending = "";

        const recordProgress = (line) => {
          if (!line.trim()) return;
          const progress = JSON.parse(line);
          if (progress.error) throw new Error(progress.error);
          modelStatus.detail = progress.status || modelStatus.detail;
          if (Number.isFinite(progress.completed)) modelStatus.completed = progress.completed;
          if (Number.isFinite(progress.total)) modelStatus.total = progress.total;
        };

        while (true) {
          const { value, done } = await reader.read();
          pending += decoder.decode(value || new Uint8Array(), { stream: !done });
          const lines = pending.split(/\r?\n/);
          pending = lines.pop() || "";
          lines.forEach(recordProgress);
          if (done) break;
        }
        recordProgress(pending);

        modelAvailable = true;
        modelStatus.status = "ready";
        modelStatus.detail = "MedGemma is ready";
      } catch (error) {
        modelStatus.status = "error";
        modelStatus.error = error.message;
        throw error;
      }
    })().finally(() => {
      modelAvailabilityCheck = null;
    });
  }

  await modelAvailabilityCheck;
}

router.get("/status", (req, res) => {
  res.json({
    model: OLLAMA_MODEL,
    ...modelStatus
  });
});

async function writeStreamEvent(res, event) {
  if (res.destroyed) return;

  if (!res.write(`${JSON.stringify(event)}\n`)) {
    await new Promise((resolve) => {
      const resume = () => {
        res.off("drain", resume);
        res.off("close", resume);
        resolve();
      };
      res.once("drain", resume);
      res.once("close", resume);
    });
  }
}

// POST: AI Veterinary Assistant
router.post("/chat", async (req, res) => {
  const abortController = new AbortController();
  res.on("close", () => {
    if (!res.writableEnded) abortController.abort();
  });

  try {
    const {
      petName,
      speciesDetails,
      species,
      breed,
      age,
      gender,
      weightKg,
      animalCount,
      healthHistory,
      examinationDetails,
      medicalHistory,
      vaccinationHistory,
      symptoms,
      duration
    } = req.body;

    if (!species || !symptoms) {
      return res.status(400).json({
        success: false,
        message: "Animal species and symptoms are required."
      });
    }

    const groupSize = Number(animalCount) || 1;
    const isGroup = groupSize > 1;
    const currentDate = new Date().toISOString().slice(0, 10);
    const responseSections = isGroup
      ? `## Understanding
## Possible Explanations
## Care for the Affected Animal
## Group Health and Vaccination
## Warning Signs`
      : `## Understanding
## Possible Explanations
## Safe Immediate Care
## Warning Signs`;
    const groupInstructions = isGroup
      ? `
This record represents a group of ${groupSize} animals.
- Separate care for the animal with symptoms from advice for the whole group. Do not assume every animal has the same symptoms.
- In Group Health and Vaccination, summarize the vaccination records provided and flag only vaccines explicitly shown as due or overdue.
- If records are missing or do not show which animals are covered, say vaccination status is unknown; do not claim that all animals need a vaccine or invent a schedule. Recommend a veterinarian create a species-, age-, and region-appropriate group plan.`
      : "";

    const prompt = `
You are a cautious AI veterinary information assistant.

Animal Information:
Name: ${petName || "Not provided"}
Species: ${species}
Other animal/group details: ${speciesDetails || "Not provided"}
Profile: ${isGroup ? `Group of ${groupSize} animals` : "Single animal"}
Number of animals: ${groupSize}
Breed: ${breed || "Not provided"}
Age: ${age || "Not provided"}
Gender: ${gender || "Not provided"}
Weight per animal: ${weightKg ? `${weightKg} kg` : "Not provided"}
Registered health background:
${healthHistory || "Not provided"}

Health details recorded at animal registration:
${examinationDetails ? JSON.stringify(examinationDetails) : "Not provided"}

Previous medical history:
${Array.isArray(medicalHistory) && medicalHistory.length
    ? JSON.stringify(medicalHistory)
    : "Not provided"}

Vaccination history:
${Array.isArray(vaccinationHistory) && vaccinationHistory.length
    ? JSON.stringify(vaccinationHistory)
    : "Not provided"}

Symptoms: ${symptoms}
Duration: ${duration || "Not provided"}
Current date: ${currentDate}

Use these section headings, each on its own line:
${responseSections}

Keep each section concise, with at most two short points. Do not include a questions section.
Use numbered or hyphen bullets where useful. Do not use asterisks for headings or bullets.
${groupInstructions}

Important rules:
- Never claim a confirmed diagnosis.
- Never prescribe medicines or dosages.
- Never recommend human medicines.
- For emergency symptoms, advise immediate veterinary care.
- Encourage consultation with a qualified veterinarian.
- Refer to the patient as an animal, not a pet.
- Use simple language.
`;

    await ensureModelAvailable();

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
        stream: true,
        keep_alive: OLLAMA_KEEP_ALIVE,
        options: {
          num_predict: 384
        }
      }),
      signal: abortController.signal
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Ollama Error ${response.status}: ${errorText}`);
    }

    if (!response.body) {
      throw new Error("Ollama did not provide a response stream.");
    }

    res.status(200).set({
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no"
    });
    res.flushHeaders?.();

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let pending = "";

    const forwardChunk = async (line) => {
      if (!line.trim()) return;

      const chunk = JSON.parse(line);
      if (chunk.error) throw new Error(chunk.error);

      const token = chunk.message?.content;
      if (token) await writeStreamEvent(res, { token });
      if (chunk.done) {
        await writeStreamEvent(res, {
          done: true,
          model: chunk.model || OLLAMA_MODEL
        });
      }
    };

    while (!res.destroyed) {
      const { value, done } = await reader.read();
      pending += decoder.decode(value || new Uint8Array(), { stream: !done });
      const lines = pending.split(/\r?\n/);
      pending = lines.pop() || "";

      for (const line of lines) {
        await forwardChunk(line);
      }

      if (done) break;
    }

    await forwardChunk(pending);
    if (!res.destroyed) res.end();
  } catch (error) {
    if (res.destroyed) return;
    console.error("Ollama Assistant Error:", error.message);

    if (res.headersSent) {
      await writeStreamEvent(res, { error: error.message });
      res.end();
    } else {
      res.status(500).json({
        success: false,
        message: "Unable to generate AI response.",
        error: error.message
      });
    }
  }
});

module.exports = router;
