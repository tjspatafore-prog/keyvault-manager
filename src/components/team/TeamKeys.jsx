import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { KeyRound, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PROVIDERS } from "@/lib/models";
import { deleteTeamKey, saveTeamKey } from "@/lib/server-fns";

const PROVIDER_IDS = Object.keys(PROVIDERS);

/** Admin-managed keys the whole team can use — never readable by anyone, admins included. */
export default function TeamKeys({ keys = [], isAdmin }) {
  const router = useRouter();
  const [provider, setProvider] = useState(PROVIDER_IDS[0]);
  const [label, setLabel] = useState("");
  const [value, setValue] = useState("");
  const [access, setAccess] = useState("usage");
  const [busy, setBusy] = useState(false);

  const save = async (event) => {
    event.preventDefault();
    if (value.trim().length < 12) {
      toast.error("That key looks too short.");
      return;
    }
    setBusy(true);
    try {
      await saveTeamKey({
        data: { provider, label: label.trim(), api_key: value.trim(), member_access: access },
      });
      setValue("");
      setLabel("");
      await router.invalidate();
      toast.success("Team key saved");
    } catch (err) {
      toast.error(err?.message || "Could not save that key.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (key) => {
    try {
      await deleteTeamKey({ data: { id: key.id } });
      await router.invalidate();
      toast.success("Team key removed");
    } catch (err) {
      toast.error(err?.message || "Could not remove that key.");
    }
  };

  return (
    <section className="rounded-xl border border-border bg-card/50 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Team keys</p>
          <p className="mt-1 max-w-[58ch] text-[12.5px] leading-relaxed text-muted-foreground">
            One key per provider that every member can spend. It is read on the server only and never shown back —
            not even to admins.
          </p>
        </div>
        <KeyRound className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      </div>

      {isAdmin ? (
        <form onSubmit={save} className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_1.2fr_auto]">
          <Select value={provider} onValueChange={setProvider}>
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PROVIDER_IDS.map((id) => (
                <SelectItem key={id} value={id}>
                  {PROVIDERS[id].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            placeholder="Label — e.g. company card"
            className="h-9 text-[12.5px]"
            maxLength={60}
          />
          <Input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={PROVIDERS[provider]?.keyHint ?? "API key"}
            className="h-9 font-mono text-[12px]"
            type="password"
          />
          <div className="flex items-center gap-2">
            <Select value={access} onValueChange={setAccess}>
              <SelectTrigger className="h-9 w-[132px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="usage">Members can use</SelectItem>
                <SelectItem value="none">Admins only</SelectItem>
              </SelectContent>
            </Select>
            <Button type="submit" size="sm" disabled={busy} className="rounded-lg">
              Save
            </Button>
          </div>
        </form>
      ) : null}

      {keys.length ? (
        <ul className="mt-3 divide-y divide-border/60">
          {keys.map((key) => (
            <li key={key.id} className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-medium text-foreground">
                  {PROVIDERS[key.provider]?.label ?? key.provider}
                  {key.label ? <span className="text-muted-foreground"> · {key.label}</span> : null}
                </p>
                <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  ····{key.last_four || "----"} ·{" "}
                  {key.member_access === "usage" ? "members can use" : "admins only"}
                </p>
              </div>
              {isAdmin ? (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Remove team key"
                  onClick={() => remove(key)}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[12.5px] text-muted-foreground">
          No team keys yet. {isAdmin ? "Add one above." : "An admin can add one."}
        </p>
      )}
    </section>
  );
}