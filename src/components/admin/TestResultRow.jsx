import React, { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Loader2,
  Play,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const CATEGORY_LABEL = { pure: "לוגיקה", live: "נתונים" };

// One test in the settings' test list: name, run button, and an expandable
// panel showing what the test checked plus every step it ran (✓ / ✗).
export default function TestResultRow({
  test,
  result,
  isRunning,
  onRun,
  onOpenDemo,
}) {
  const [open, setOpen] = useState(false);
  const steps = result?.steps || [];
  const status = isRunning ? "running" : result?.status || "idle";

  const statusIcon =
    status === "running" ? (
      <Loader2 className="w-4 h-4 text-blue-600 animate-spin shrink-0" />
    ) : status === "passed" ? (
      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
    ) : status === "failed" ? (
      <XCircle className="w-4 h-4 text-red-600 shrink-0" />
    ) : (
      <Circle className="w-3.5 h-3.5 text-gray-300 shrink-0" />
    );

  return (
    <div
      className={`rounded-xl border ${
        status === "failed"
          ? "border-red-200 bg-red-50/40"
          : status === "passed"
            ? "border-emerald-200 bg-emerald-50/40"
            : "border-gray-100 bg-white"
      }`}
    >
      <div className="flex items-center gap-2 p-2.5">
        {statusIcon}

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-medium text-gray-800 break-words">
              {test.name}
            </span>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded-full border ${
                test.category === "pure"
                  ? "bg-blue-50 text-blue-700 border-blue-200"
                  : "bg-purple-50 text-purple-700 border-purple-200"
              }`}
            >
              {CATEGORY_LABEL[test.category] || test.category}
            </span>
            {result && (
              <span className="text-[10px] text-gray-400 tabular-nums">
                {result.durationMs}ms · {steps.length} שלבים
              </span>
            )}
          </div>
          {test.description && (
            <p
              className="text-xs text-gray-500 mt-0.5 line-clamp-2 text-left"
              dir="ltr"
            >
              {test.description}
            </p>
          )}
        </div>

        {test.demo && onOpenDemo && (
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1 shrink-0 text-xs rounded-lg"
            onClick={() => onOpenDemo(test.demo)}
            title="הפעלת סיור מודרך צעד-אחר-צעד על המערכת"
          >
            <Sparkles className="w-3.5 h-3.5" /> סיור
          </Button>
        )}

        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-1 shrink-0 text-xs rounded-lg"
          onClick={() => onRun(test)}
          disabled={isRunning}
        >
          {isRunning ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Play className="w-3.5 h-3.5" />
          )}
          הרץ
        </Button>

        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0 shrink-0"
          onClick={() => setOpen((prev) => !prev)}
          title="הצגת מה נבדק והשלבים"
        >
          {open ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
        </Button>
      </div>

      {open && (
        <div className="border-t border-gray-100 px-3 py-2.5 space-y-2 bg-white/70 rounded-b-xl">
          <div>
            <p className="text-[11px] font-semibold text-gray-500 mb-0.5">
              מה נבדק (באנגלית)
            </p>
            <p
              className="text-xs text-gray-700 leading-relaxed text-left"
              dir="ltr"
            >
              {test.description || test.name}
            </p>
          </div>

          {test.explanation && (
            <div>
              <p className="text-[11px] font-semibold text-gray-500 mb-0.5">
                הסבר
              </p>
              <p className="text-xs text-gray-600 leading-relaxed">
                {test.explanation}
              </p>
            </div>
          )}

          {!result && !isRunning && (
            <p className="text-xs text-gray-400">
              טרם הורץ — לחצו "הרץ" כדי לראות את השלבים.
            </p>
          )}

          {isRunning && (
            <p className="text-xs text-blue-600 flex items-center gap-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> מריץ את השלבים...
            </p>
          )}

          {result && steps.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold text-gray-500 mb-1">
                שלבים ({steps.filter((step) => step.ok).length}/{steps.length}{" "}
                עברו)
              </p>
              <ul className="space-y-1">
                {steps.map((step, index) => (
                  <li
                    key={`${test.id}-step-${index}`}
                    className="flex items-start gap-1.5 text-xs"
                  >
                    {step.ok ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <span
                        className={
                          step.ok ? "text-gray-700" : "text-red-700 font-medium"
                        }
                      >
                        {step.label}
                      </span>
                      {step.detail && (
                        <span
                          className={`block text-[11px] ${
                            step.ok ? "text-gray-400" : "text-red-600"
                          }`}
                          dir="auto"
                        >
                          {step.detail}
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result?.error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2 break-words">
              {result.error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}