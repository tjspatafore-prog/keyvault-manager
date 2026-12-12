import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { formatUsd } from "@/lib/cost";

/** Daily estimated spend for the selected window. */
export default function UsageChart({ data }) {
  if (!data?.length) {
    return (
      <p className="py-10 text-center text-[12.5px] text-muted-foreground">
        No runs in this window yet. Ask something and it will show up here.
      </p>
    );
  }

  return (
    <div className="h-[180px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 4 }}>
          <XAxis
            dataKey="date"
            tickFormatter={(value) => String(value).slice(5)}
            tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "hsl(var(--accent) / 0.4)" }}
            contentStyle={{
              background: "hsl(var(--popover))",
              border: "1px solid hsl(var(--border))",
              borderRadius: 8,
              fontSize: 11,
              fontFamily: "var(--font-mono)",
            }}
            formatter={(value) => [formatUsd(value), "estimated"]}
          />
          <Bar dataKey="cost" fill="hsl(var(--primary))" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}