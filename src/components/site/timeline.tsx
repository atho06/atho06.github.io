import type { TimelineEntry } from "@/lib/site-content";

export function Timeline({ entries }: { entries: TimelineEntry[] }) {
  return (
    <ol className="space-y-10 border-l border-border pl-8">
      {entries.map((entry) => (
        <li key={`${entry.title}-${entry.period}`} className="relative">
          <span
            aria-hidden="true"
            className="absolute top-1.5 -left-[2.3rem] size-2.5 rounded-full bg-primary shadow-[0_0_12px_var(--primary)]"
          />
          <p className="font-mono text-sm text-primary">{entry.period}</p>
          <h3 className="mt-1 text-lg font-medium">{entry.title}</h3>
          <p className="text-sm text-muted-foreground">{entry.place}</p>
          <p className="mt-3 max-w-2xl text-foreground/90">{entry.details}</p>
        </li>
      ))}
    </ol>
  );
}
