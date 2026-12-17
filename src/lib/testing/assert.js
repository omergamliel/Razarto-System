// Dependency-free assertion helpers for the in-app test runner (see
// testRunner.js) — there is no Vitest/Jest in this repo (base44's SDK is
// injected at runtime and isn't installable locally), so these tests run
// inside the live app instead of a Node test environment.
//
// While a test runs, the runner installs a step recorder: every assertion
// becomes a visible step in the settings' test list ("מה נבדק" → "שלבים"),
// so a manager can see exactly which check passed or failed.

let currentSteps = null;

export function beginStepRecording() {
  currentSteps = [];
}

export function collectSteps() {
  const steps = currentSteps || [];
  currentSteps = null;
  return steps;
}

// An explicit step for work that isn't an assertion (setup, "run the
// algorithm", "build the demo world"...).
export function recordStep(label, detail = null) {
  if (!currentSteps || !label) return;
  currentSteps.push({ label, ok: true, detail: detail || null });
}

function pushStep(label, ok, detail = null) {
  if (!currentSteps) return;
  currentSteps.push({ label, ok, detail });
}

export function assert(condition, message) {
  const label = message || "Assertion failed";
  if (!condition) {
    pushStep(label, false, "התנאי לא התקיים");
    throw new Error(label);
  }
  pushStep(label, true);
}

export function assertEqual(actual, expected, label) {
  const isEqual =
    actual === expected ||
    (Number.isNaN(actual) && Number.isNaN(expected));
  const text = label || "Values differ";
  if (!isEqual) {
    const detail = `צפוי ${JSON.stringify(expected)}, התקבל ${JSON.stringify(actual)}`;
    pushStep(text, false, detail);
    throw new Error(
      `${text}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
    );
  }
  pushStep(text, true);
}