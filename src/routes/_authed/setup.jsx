import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import SetupWizard from "@/components/setup/SetupWizard";

export const Route = createFileRoute("/_authed/setup")({
  ssr: false,
  head: () => ({ meta: [{ title: "Setup · BYOK" }] }),
  component: SetupPage,
});

function SetupPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const finish = async () => {
    await queryClient.invalidateQueries({ queryKey: ["workspace"] });
    await queryClient.invalidateQueries({ queryKey: ["keys"] });
    navigate({ to: "/" });
  };

  return (
    <div className="scrollbar-slim flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[720px] px-5 py-10">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">Two minutes</p>
        <h1 className="mt-1 font-display text-[24px] font-semibold tracking-tight text-foreground">Set up your workspace</h1>
        <p className="mt-1.5 max-w-[58ch] text-[13px] leading-relaxed text-muted-foreground">
          One key, one storage choice, one budget. Nothing else is required before your first question.
        </p>

        <div className="mt-5">
          <SetupWizard onFinish={finish} />
        </div>
      </div>
    </div>
  );
}