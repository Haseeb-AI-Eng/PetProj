const test = require("node:test");
const assert = require("node:assert/strict");
const { createAnswerFilter, isGenericSymptomRequest } = require("../src/utils/ai-assistant-response");

test("filters internal text and streams from the user-facing answer heading", async () => {
  let output = "";
  const filter = createAnswerFilter((text) => { output += text; });

  await filter.push("thought: check all constraints\n## Constraint Checklist\nprivate notes");
  assert.equal(output, "");

  await filter.push("\n## Understanding\n- The animal has a cough.");
  assert.equal(output, "## Understanding\n- The animal has a cough.");

  await filter.push("\n## Next Step\n- Contact a veterinarian.");
  assert.equal(output, "## Understanding\n- The animal has a cough.\n## Next Step\n- Contact a veterinarian.");
});

test("preserves complete model output when the expected heading is absent", async () => {
  let output = "";
  const filter = createAnswerFilter((text) => { output += text; });

  await filter.push("A short fallback answer.");
  await filter.finish();

  assert.equal(output, "A short fallback answer.");
});

test("recognizes generic requests but not symptom descriptions", () => {
  assert.equal(isGenericSymptomRequest("Explain the main issue."), true);
  assert.equal(isGenericSymptomRequest("Review the registered health details and identify any additional information needed."), true);
  assert.equal(isGenericSymptomRequest("The dog has been coughing since yesterday."), false);
});
