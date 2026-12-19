import type { ReactNode } from "react";

import { Reveal } from "./reveal";

export function Section({
  id,
  number,
  title,
  intro,
  children,
}: {
  id: string;
  number: string;
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 py-16 sm:py-20">
      <Reveal className="mx-auto max-w-5xl px-6">
        <div className="flex items-center gap-4">
          <h2 id={`${id}-title`} className="text-2xl font-bold tracking-tight sm:text-3xl">
            <span aria-hidden="true" className="mr-3 text-lg font-normal text-primary">
              {number}.
            </span>
            {title}
          </h2>
          <span aria-hidden="true" className="h-px flex-1 bg-linear-to-r from-border to-transparent" />
        </div>
        {intro ? <p className="mt-3 max-w-2xl text-muted-foreground">{intro}</p> : null}
        <div className="mt-10">{children}</div>
      </Reveal>
    </section>
  );
}
