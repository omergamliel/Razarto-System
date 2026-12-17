import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Database,
  Download,
  FlaskConical,
  ListChecks,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { exportAllData } from "@/lib/testing/exportData";
import {
  unitTests,
  dataTests,
  runUnitTest,
  runDataTest,
} from "@/lib/testing/testRunner";
import {
  buildConstraintThresholdDemo,
  buildGroupCoverageDemo,
} from "@/lib/testing/demoScenarios";
import TestResultRow from "./TestResultRow";
import UnitTestDemoModal from "./UnitTestDemoModal";

// Settings → "בדיקות מערכת".
//
// Unit tests (לוגיקה) only call pure helpers on demo data: they never read or
// write an entity, so they cannot change real data. Data tests (נתונים) do
// create their own [TEST] fixtures — they're kept behind a separate, confirmed
// action so the unit-test button never risks production records.
export default function TestsTab({
  people = [],
  shifts = [],
  shiftGroups = [],
  considerationThreshold = 0,
}) {
  const queryClient = useQueryClient();
  const [results, setResults] = useState({});
  const [runningId, setRunningId] = useState(null);
  const [isRunningAll, setIsRunningAll] = useState(false);
  // { testId } for a single data test, { all: true } for the whole data suite.
  const [gate, setGate] = useState(null);
  const [showDataTests, setShowDataTests] = useState(false);
  const [demo, setDemo] = useState(null);

  const store = (result) =>
    setResults((prev) => ({ ...prev, [result.id]: result }));

  const unitResults = unitTests
    .map((test) => results[test.id])
    .filter(Boolean);
  const unitPassed = unitResults.filter((r) => r.status === "passed").length;
  const unitFailed = unitResults.filter((r) => r.status === "failed").length;

  const runAllUnit = async () => {
    setIsRunningAll(true);
    setResults((prev) => {
      const next = { ...prev };
      unitTests.forEach((test) => delete next[test.id]);
      return next;
    });
    for (const test of unitTests) {
      setRunningId(test.id);
      store(await runUnitTest(test.id));
    }
    setRunningId(null);
    setIsRunningAll(false);
  };

  const runSingle = async (test) => {
    if (test.category === "live") {
      setGate({ testId: test.id });
      return;
    }
    setRunningId(test.id);
    store(await runUnitTest(test.id));
    setRunningId(null);
  };

  // Confirmed data run: one test or the whole data suite.
  const runDataSuite = async () => {
    const testId = gate?.testId || null;
    setGate(null);
    setIsRunningAll(true);
    const targets = testId
      ? dataTests.filter((test) => test.id === testId)
      : dataTests;
    for (const test of targets) {
      setRunningId(test.id);
      store(await runDataTest(test.id));
    }
    setRunningId(null);
    setIsRunningAll(false);
    // The transient [TEST] fixtures are gone; make sure no shared cache still
    // holds one of them.
    queryClient.invalidateQueries(["shifts"]);
    queryClient.invalidateQueries(["swap-requests"]);
    queryClient.invalidateQueries(["coverages"]);
    queryClient.invalidateQueries(["authorized-people"]);
  };

  // Builds an in-memory demo world from the real data — read-only.
  const openDemo = (kind) => {
    try {
      if (kind === "group-coverage") {
        setDemo(buildGroupCoverageDemo({ shifts, people, shiftGroups }));
      } else if (kind === "constraint-threshold") {
        setDemo(
          buildConstraintThresholdDemo({
            people,
            threshold: considerationThreshold,
          }),
        );
      }
    } catch (error) {
      setDemo({
        title: "לא ניתן להריץ את הדמו",
        subtitle: null,
        steps: [
          {
            title: "שגיאה",
            description: error?.message || String(error),
            tone: "alert",
            items: [],
          },
        ],
      });
    }
  };

  return (
    <div className="space-y-4 md:space-y-6 overflow-y-auto">
      {/* ---- Unit tests: no entity is read or written ---- */}
      <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div>
            <p className="text-sm font-semibold text-gray-800 flex items-center gap-1.5">
              <ListChecks className="w-4 h-4 text-blue-600" />
              בדיקות יחידה (לוגיקה)
            </p>
            <p className="text-xs text-gray-500 max-w-xl mt-1 leading-relaxed">
              בדיקות היחידה מריצות פונקציות לוגיות על נתוני דמו בלבד — הן אינן
              קוראות ואינן כותבות שום רשומה בישויות, ולכן אינן משנות נתוני אמת.
              אפשר להריץ כל בדיקה בנפרד, וללחוץ על החץ כדי לראות מה נבדק ואילו
              שלבים עברו או נכשלו.
            </p>
          </div>
          <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            onClick={runAllUnit}
            disabled={isRunningAll}
            className="h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white gap-2"
          >
            {isRunningAll ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> מריץ בדיקות...
              </>
            ) : (
              <>
                <FlaskConical className="w-4 h-4" /> הרץ את כל בדיקות היחידה
              </>
            )}
          </Button>
          {unitResults.length > 0 && (
            <span className="text-xs text-gray-600">
              {unitPassed}/{unitTests.length} עברו
              {unitFailed > 0 && (
                <span className="text-red-600 font-medium">
                  {" "}
                  · {unitFailed} נכשלו
                </span>
              )}
            </span>
          )}
        </div>
      </div>

      <div className="bg-white p-3 rounded-2xl border border-gray-100 shadow-sm space-y-1.5">
        {unitTests.map((test) => (
          <TestResultRow
            key={test.id}
            test={test}
            result={results[test.id]}
            isRunning={runningId === test.id}
            onRun={runSingle}
            onOpenDemo={openDemo}
          />
        ))}
      </div>

      {/* ---- Data tests: they write temporary [TEST] records ---- */}
      <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-sm">
        <button
          type="button"
          onClick={() => setShowDataTests((prev) => !prev)}
          className="w-full flex items-start justify-between gap-3 text-right"
        >
          <div>
            <p className="text-sm font-semibold text-gray-800 flex items-center gap-1.5">
              <Database className="w-4 h-4 text-amber-600" />
              בדיקות נתונים ({dataTests.length})
            </p>
            <p className="text-xs text-gray-500 max-w-xl mt-1 leading-relaxed">
              בדיקות אלו בודקות תהליכים מלאים מול מסד הנתונים: הן יוצרות רשומות
              זמניות המסומנות בקידומת "[TEST]" ומוחקות אותן מיד בסיום כל בדיקה.
              הן אינן נוגעות ברשומות אמיתיות, אך כן כותבות למסד — לכן הן
              מופרדות מבדיקות היחידה ודורשות אישור.
            </p>
          </div>
          {showDataTests ? (
            <ChevronUp className="w-4 h-4 text-gray-400 shrink-0 mt-1" />
          ) : (
            <ChevronDown className="w-4 h-4 text-gray-400 shrink-0 mt-1" />
          )}
        </button>

        {showDataTests && (
          <div className="mt-3 space-y-2">
            <Button
              variant="outline"
              onClick={() => setGate({ all: true })}
              disabled={isRunningAll}
              className="h-10 rounded-xl gap-2"
            >
              <FlaskConical className="w-4 h-4" /> הרץ את כל בדיקות הנתונים
            </Button>
            <div className="space-y-1.5">
              {dataTests.map((test) => (
                <TestResultRow
                  key={test.id}
                  test={test}
                  result={results[test.id]}
                  isRunning={runningId === test.id}
                  onRun={runSingle}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ---- Export/confirm gate before writing anything ---- */}
      <Dialog open={!!gate} onOpenChange={(open) => !open && setGate(null)}>
        <DialogContent dir="rtl" className="text-right">
          <DialogHeader className="text-right sm:text-right">
            <DialogTitle className="flex items-center gap-2 text-amber-700">
              <AlertTriangle className="w-5 h-5" />
              לפני שממשיכים
            </DialogTitle>
            <DialogDescription className="text-right">
              בדיקות הנתונים יוצרות משתמשים, משמרות ובקשות זמניים בפועל במסד
              הנתונים החי, ומוחקות אותם אוטומטית מיד בסיום כל בדיקה — נתונים
              אמיתיים לא נגעים בהם. ליתר ביטחון (למשל אם הדפדפן ייסגר באמצע
              ההרצה), מומלץ לייצא גיבוי של הנתונים לפני שממשיכים.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setGate(null)}>
              ביטול
            </Button>
            <Button
              variant="outline"
              onClick={() => exportAllData()}
              className="gap-2"
            >
              <Download className="w-4 h-4" />
              ייצוא נתונים
            </Button>
            <Button
              onClick={runDataSuite}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              המשך בכל זאת
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <UnitTestDemoModal
        open={!!demo}
        scenario={demo}
        onClose={() => setDemo(null)}
      />
    </div>
  );
}