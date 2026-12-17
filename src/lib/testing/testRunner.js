import { pureTests } from "./pureTests";
import { liveTests } from "./liveTests";
import { createTestContext } from "./fixtures";
import { beginStepRecording, collectSteps } from "./assert";

// Unit tests ("לוגיקה") never touch an entity — they only call pure helpers, so
// running them can never create, change or delete a real record.
export const unitTests = pureTests;

// Data tests ("נתונים") do write: each creates its own [TEST] fixtures and
// deletes them in a finally block. They're kept in a separate list so the
// unit-test run never risks real data.
export const dataTests = liveTests;

export const allTests = [...unitTests, ...dataTests];

export const findTest = (id) => allTests.find((test) => test.id === id) || null;

async function runOne(test, run) {
  const startedAt = performance.now();
  beginStepRecording();
  let status = "passed";
  let error = null;
  try {
    await run();
  } catch (runError) {
    status = "failed";
    error = runError?.message || String(runError);
  }
  const steps = collectSteps();
  // A failure that came from the code under test (not from an assertion) still
  // needs a visible red step explaining where it stopped.
  if (status === "failed" && !steps.some((step) => !step.ok)) {
    steps.push({ label: "הבדיקה נעצרה בשגיאה", ok: false, detail: error });
  }
  return {
    id: test.id,
    name: test.name,
    description: test.description || null,
    category: test.category,
    status,
    error,
    steps,
    durationMs: Math.round(performance.now() - startedAt),
  };
}

// Runs a single unit (pure-logic) test — no backend I/O at all.
export async function runUnitTest(id) {
  const test = unitTests.find((item) => item.id === id);
  if (!test) throw new Error(`Unknown test: ${id}`);
  return runOne(test, () => test.run());
}

// Runs a single data test. The fixture sandbox is cleaned up even when the test
// throws, and a cleanup failure is reported as its own step.
export async function runDataTest(id) {
  const test = dataTests.find((item) => item.id === id);
  if (!test) throw new Error(`Unknown test: ${id}`);
  const ctx = createTestContext();
  const result = await runOne(test, () => test.run(ctx));
  try {
    await ctx.cleanup();
  } catch (cleanupError) {
    result.steps.push({
      label: "ניקוי רשומות הבדיקה",
      ok: false,
      detail: cleanupError?.message || String(cleanupError),
    });
  }
  return result;
}

export async function runPureTests() {
  const results = [];
  for (const test of unitTests) {
    results.push(await runUnitTest(test.id));
  }
  return results;
}

export async function runLiveTests() {
  const results = [];
  for (const test of dataTests) {
    results.push(await runDataTest(test.id));
  }
  return results;
}

export async function runFullSuite() {
  const pureResults = await runPureTests();
  const liveResults = await runLiveTests();
  return [...pureResults, ...liveResults];
}