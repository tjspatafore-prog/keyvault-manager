import { createFileRoute } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import SharedResources from "@/components/team/SharedResources";
import TeamKeys from "@/components/team/TeamKeys";
import { useAuth } from "@/lib/AuthContext";
import { listAgents, listProjects, listSkills, listTeamKeys } from "@/lib/server-fns";

export const Route = createFileRoute("/_authed/team")({
  ssr: false,
  loader: async () => {
    const [keys, agents, skills, projects] = await Promise.all([
      listTeamKeys(),
      listAgents(),
      listSkills(),
      listProjects(),
    ]);
    return { keys, agents, skills, projects };
  },
  head: () => ({ meta: [{ title: "Team · BYOK" }] }),
  component: TeamPage,
});

function TeamPage() {
  const { keys, agents, skills, projects } = Route.useLoaderData();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const shared = (items) =>
    items
      .filter((item) => item.visibility === "team")
      .map((item) => ({ id: item.id, name: item.name, owner: item.created_by_id === user?.id ? "me" : "team" }));

  return (
    <div className="scrollbar-slim flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[880px] px-5 py-8">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">Teams</p>
        <h1 className="mt-1 font-display text-[24px] font-semibold tracking-tight text-foreground">
          Share the good parts, keep the rest yours
        </h1>
        <p className="mt-1.5 max-w-[62ch] text-[13px] leading-relaxed text-muted-foreground">
          Your workspace works exactly as before. Sharing is opt-in per agent, skill or project, and team keys are
          spent without ever being readable.
        </p>

        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          {[
            { title: "Opt-in sharing", body: "Nothing leaves your workspace until you switch it on." },
            { title: "Owner keeps control", body: "Shared items can be used by everyone, edited only by their owner." },
            { title: "Keys stay secret", body: "A team key is used on the server and never shown back." },
          ].map((card) => (
            <div key={card.title} className="rounded-xl border border-border bg-card/40 p-3">
              <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-foreground">
                <ShieldCheck className="size-3.5 text-primary" />
                {card.title}
              </p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">{card.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-4">
          <TeamKeys keys={keys} isAdmin={isAdmin} />
        </div>

        <SharedResources
          agents={shared(agents)}
          skills={shared(skills)}
          projects={shared(projects)}
        />
      </div>
    </div>
  );
}