import { useState } from "react";
import SetupKeyStep from "./SetupKeyStep";
import SetupPackStep from "./SetupPackStep";
import SetupWorkspaceStep from "./SetupWorkspaceStep";
import { cn } from "@/lib/utils";

const STEPS = ["Key", "Workspace", "Pack"];

export default function SetupWizard({ onFinish }) {
  const [step, setStep] = useState(0);

  return (
    <div className="rounded-2xl border border-border bg-card/60 p-5">
      <div className="mb-5 flex items-center gap-2">
        {STEPS.map((label, index) => (
          <div key={label} className="flex items-center gap-2">
            <span
              className={cn(
                "flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em]",
                index <= step ? "text-primary" : "text-muted-foreground",
              )}
            >
              <span
                className={cn(
                  "grid size-4 place-items-center rounded-full border text-[9px]",
                  index < step
                    ? "border-primary bg-primary text-primary-foreground"
                    : index === step
                      ? "border-primary text-primary"
                      : "border-border text-muted-foreground",
                )}
              >
                {index + 1}
              </span>
              {label}
            </span>
            {index < STEPS.length - 1 ? <span className="h-px w-5 bg-border" /> : null}
          </div>
        ))}
      </div>

      {step === 0 ? <SetupKeyStep onDone={() => setStep(1)} /> : null}
      {step === 1 ? <SetupWorkspaceStep onDone={() => setStep(2)} /> : null}
      {step === 2 ? <SetupPackStep onFinish={onFinish} /> : null}
    </div>
  );
}