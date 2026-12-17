import React, { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Info,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const TONES = {
  info: {
    card: "bg-blue-50 border-blue-200",
    title: "text-blue-900",
    dot: "bg-blue-500",
  },
  alert: {
    card: "bg-rose-50 border-rose-200",
    title: "text-rose-900",
    dot: "bg-rose-500",
  },
  ok: {
    card: "bg-emerald-50 border-emerald-200",
    title: "text-emerald-900",
    dot: "bg-emerald-500",
  },
};

// Walks the manager through a unit test's logic step by step. The steps are
// computed up front by the scenario builder from an in-memory copy of the data,
// so nothing here can touch a real record.
export default function UnitTestDemoModal({ open, onClose, scenario }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (open) setIndex(0);
  }, [open, scenario]);

  const steps = scenario?.steps || [];
  const step = steps[index];
  const tone = TONES[step?.tone] || TONES.info;
  const isLast = index >= steps.length - 1;

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        className="sm:max-w-[620px] text-right max-h-[88vh] overflow-y-auto"
        dir="rtl"
        closePosition="left-4 top-4"
      >
        <DialogHeader className="text-right sm:text-right">
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="w-5 h-5 text-amber-500" />
            {scenario?.title || "דמו צעד אחר צעד"}
          </DialogTitle>
          <DialogDescription className="text-right">
            {scenario?.subtitle}
          </DialogDescription>
        </DialogHeader>

        {steps.length === 0 ? (
          <p className="text-sm text-gray-500 py-6 text-center">
            אין שלבים להצגה.
          </p>
        ) : (
          <>
            {/* Progress dots */}
            <div className="flex items-center gap-1.5 justify-center">
              {steps.map((item, dotIndex) => (
                <button
                  key={`dot-${dotIndex}`}
                  type="button"
                  onClick={() => setIndex(dotIndex)}
                  className={`h-1.5 rounded-full transition-all ${
                    dotIndex === index
                      ? "w-6 bg-blue-600"
                      : dotIndex < index
                        ? "w-3 bg-emerald-400"
                        : "w-3 bg-gray-200"
                  }`}
                  title={`שלב ${dotIndex + 1}`}
                />
              ))}
            </div>

            <div className={`rounded-2xl border p-3.5 ${tone.card}`}>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <p className={`text-sm font-semibold ${tone.title}`}>
                  {step.title}
                </p>
                <span className="text-[11px] text-gray-500 shrink-0">
                  שלב {index + 1} מתוך {steps.length}
                </span>
              </div>
              {step.description && (
                <p className="text-xs text-gray-600 leading-relaxed mb-2">
                  {step.description}
                </p>
              )}
              <div className="flex flex-col gap-1">
                {(step.items || []).map((item, itemIndex) => (
                  <div
                    key={`item-${itemIndex}`}
                    className="grid grid-cols-[minmax(6rem,auto)_1fr] gap-2 text-xs bg-white/70 rounded-lg px-2 py-1.5"
                  >
                    <span className="text-gray-500">{item.label}</span>
                    <span className="text-gray-800 break-words" dir="auto">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 justify-between">
              <span className="text-[11px] text-gray-500 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                הדמו עובד על עותקים בזיכרון — שום רשומה לא נוצרת, משתנה או נמחקת
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 gap-1 rounded-xl"
                  onClick={() => setIndex((prev) => Math.max(0, prev - 1))}
                  disabled={index === 0}
                >
                  <ChevronRight className="w-4 h-4" /> הקודם
                </Button>
                {isLast ? (
                  <Button
                    size="sm"
                    className="h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
                    onClick={onClose}
                  >
                    סיום
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    className="h-9 gap-1 rounded-xl bg-blue-600 hover:bg-blue-700 text-white"
                    onClick={() =>
                      setIndex((prev) => Math.min(steps.length - 1, prev + 1))
                    }
                  >
                    הבא <ChevronLeft className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>

            {index > 0 && (
              <div className="border-t border-gray-100 pt-2">
                <p className="text-[11px] font-semibold text-gray-500 mb-1 flex items-center gap-1">
                  <Info className="w-3.5 h-3.5" /> שלבים שהושלמו
                </p>
                <ul className="space-y-0.5">
                  {steps.slice(0, index).map((item, doneIndex) => (
                    <li
                      key={`done-${doneIndex}`}
                      className="text-[11px] text-gray-500 flex items-center gap-1.5"
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${TONES[item.tone]?.dot || "bg-gray-300"}`}
                      />
                      {item.title}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}