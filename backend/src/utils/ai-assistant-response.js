const FIRST_ANSWER_HEADING = /(?:^|\r?\n)[ \t]*## Understanding[ \t]*(?:\r?\n|$)/m;

const GENERIC_REQUESTS = [
  /^(?:please )?(?:explain|describe|analyze|assess|review)(?: (?:the|main|current|registered|health|details|record|case|issue|problem|concern|animal|pet|this|my|a|an|and|identify|any|additional|information|needed)){0,12}$/,
  /^(?:what is|what's) (?:the )?(?:main )?(?:issue|problem|matter|wrong)(?: with (?:my|the) (?:animal|pet))?$/,
  /^(?:please )?(?:help(?: me)?|give advice|tell me what to do)$/
];

function createAnswerFilter(emit) {
  let pending = "";
  let started = false;

  return {
    async push(text) {
      if (!text) return;
      if (started) {
        await emit(text);
        return;
      }

      pending += text;
      const heading = FIRST_ANSWER_HEADING.exec(pending);
      if (!heading) return;

      const answerStart = heading.index + heading[0].lastIndexOf("## Understanding");
      await emit(pending.slice(answerStart));
      pending = "";
      started = true;
    },
    async finish() {
      if (!started && pending) await emit(pending);
      pending = "";
    }
  };
}

function isGenericSymptomRequest(value) {
  const normalized = String(value || "")
    .toLowerCase()
    .replace(/[^\w\s']/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return GENERIC_REQUESTS.some((pattern) => pattern.test(normalized));
}

module.exports = { createAnswerFilter, isGenericSymptomRequest };
