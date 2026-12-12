import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { KeyRound, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import ThreadRail from "./ThreadRail";
import Omnibar from "@/components/omnibar/Omnibar";
import { useThreads } from "@/hooks/useThreads";

export default function AppShell({ children }) {
  const [open, setOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const { threads, isLoading, removeThread } = useThreads();

  const rail = (
    <ThreadRail
      threads={threads}
      loading={isLoading}
      onDelete={removeThread}
      onNavigate={() => setOpen(false)}
      onOpenCommand={() => {
        setOpen(false);
        setCommandOpen(true);
      }}
    />
  );

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-[260px] shrink-0 border-r border-border bg-[hsl(230_25%_6%)] lg:block">
        <div className="sticky top-0 h-screen">{rail}</div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-border px-3 lg:hidden">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Open history">
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[286px] border-border bg-[hsl(230_25%_6%)] p-0">
              {rail}
            </SheetContent>
          </Sheet>
          <span className="font-display text-sm font-semibold tracking-tight">BYOK</span>
          <Button asChild variant="ghost" size="icon" aria-label="API keys">
            <Link to="/settings">
              <KeyRound className="size-5" />
            </Link>
          </Button>
        </header>

        <main className="flex min-h-0 flex-1 flex-col">{children}</main>
      </div>

      <Omnibar open={commandOpen} onOpenChange={setCommandOpen} />
    </div>
  );
}