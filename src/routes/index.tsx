import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import type { CSSProperties } from "react";

import { GlassButton, GlassCard } from "@/components/liquid-glass";
import { Section } from "@/components/site/section";
import { SiteHeader } from "@/components/site/site-header";
import { Timeline } from "@/components/site/timeline";
import { siteContentQuery } from "@/lib/site-content-query";

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(siteContentQuery),
  head: ({ loaderData }) => {
    const name = loaderData?.name ?? "Portfolio";
    const title = loaderData ? `${name} — ${loaderData.role}` : name;
    const description = `Portfolio of ${name}: projects, skills, education and ways to get in touch.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: Index,
});

const chip =
  "inline-block rounded-md border border-primary/25 bg-primary/10 px-2.5 py-1 font-mono text-xs text-primary";

function Index() {
  const { data: site } = useSuspenseQuery(siteContentQuery);

  return (
    <div id="top" className="min-h-screen bg-background text-foreground">
      <SiteHeader name={site.name} />
      <main>
        <section className="bg-grid-glow border-b border-border">
          <div className="mx-auto grid max-w-5xl items-center gap-12 px-6 py-20 sm:py-28 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div className="min-w-0">
              <p className="font-mono text-sm text-muted-foreground">
                <span className="text-primary">$</span> whoami
              </p>
              <h1 className="text-glow mt-4 text-4xl font-bold tracking-tight sm:text-6xl">
                {site.name}
              </h1>
              <p className="mt-4 font-mono text-lg text-primary sm:text-xl">
                <span className="typed" style={{ "--chars": site.role.length } as CSSProperties}>
                  {site.role}
                </span>
              </p>
              <p className="mt-6 max-w-xl text-lg text-muted-foreground">{site.tagline}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <GlassButton
                  asChild
                  size="lg"
                  material="tinted"
                  className="bg-primary text-primary-foreground rounded-md font-mono"
                >
                  <a href="#projects">See my projects</a>
                </GlassButton>
                <GlassButton asChild size="lg" material="clear" className="rounded-md font-mono">
                  <a href="#contact">Get in touch</a>
                </GlassButton>
              </div>
            </div>

            {site.facts.length > 0 ? (
              <GlassCard
                aria-hidden="true"
                blur={6}
                tint={0.58}
                className="min-w-0 rounded-xl"
              >
                <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
                  <span className="size-3 rounded-full bg-destructive/70" />
                  <span className="size-3 rounded-full bg-chart-4/70" />
                  <span className="size-3 rounded-full bg-primary/70" />
                  <span className="ml-2 font-mono text-xs text-muted-foreground">about.js</span>
                </div>
                <pre className="overflow-x-auto p-5 font-mono text-sm leading-7">
                  <code>
                    <span className="text-chart-3">const</span> me = {"{"}
                    {"\n"}
                    {site.facts.map((fact) => (
                      <span key={fact.label}>
                        {"  "}
                        <span className="text-primary-glow">
                          {fact.label.toLowerCase().replace(/\s+/g, "_")}
                        </span>
                        : <span className="text-primary">"{fact.value}"</span>,{"\n"}
                      </span>
                    ))}
                    {"}"};
                  </code>
                </pre>
              </GlassCard>
            ) : null}
          </div>
        </section>

        <Section id="about" number="01" title="About">
          <div className="grid gap-10 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div className="space-y-4 text-lg text-foreground/90">
              {site.about.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
            <dl className="space-y-5 rounded-lg border border-border bg-card p-6">
              {site.facts.map((fact) => (
                <div key={fact.label}>
                  <dt className="font-mono text-xs tracking-wider text-primary uppercase">
                    {fact.label}
                  </dt>
                  <dd className="mt-1 font-medium">{fact.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Section>

        <Section
          id="skills"
          number="02"
          title="Skills"
          intro="The languages, subjects and tools I work with."
        >
          <div className="grid gap-6 sm:grid-cols-2">
            {site.skillGroups.map((group) => (
              <div key={group.title} className="glow-hover rounded-lg border border-border bg-card p-6">
                <h3 className="font-medium">{group.title}</h3>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {group.items.map((item) => (
                    <li key={item} className={chip}>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Section>

        <Section id="projects" number="03" title="Projects" intro="A few things I've built.">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {site.projects.map((project) => (
              <article
                key={project.title}
                className="glow-hover flex flex-col rounded-lg border border-border bg-card p-6"
              >
                <h3 className="text-lg font-medium">{project.title}</h3>
                <p className="mt-3 flex-1 text-muted-foreground">{project.summary}</p>
                <ul className="mt-5 flex flex-wrap gap-2">
                  {project.tags.map((tag) => (
                    <li key={tag} className={chip}>
                      {tag}
                    </li>
                  ))}
                </ul>
                {project.codeUrl || project.liveUrl ? (
                  <div className="mt-6 flex gap-5">
                    {project.codeUrl ? (
                      <ProjectLink href={project.codeUrl} label="Code" project={project.title} />
                    ) : null}
                    {project.liveUrl ? (
                      <ProjectLink href={project.liveUrl} label="Live demo" project={project.title} />
                    ) : null}
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        </Section>

        <Section id="education" number="04" title="Education">
          <Timeline entries={site.education} />
        </Section>

        <Section id="experience" number="05" title="Experience">
          <Timeline entries={site.experience} />
        </Section>

        <Section id="achievements" number="06" title="Achievements">
          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {site.achievements.map((item) => (
              <li
                key={item.title}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4 px-6 py-4"
              >
                <div className="min-w-0">
                  <p className="font-medium">{item.title}</p>
                  <p className="text-sm text-muted-foreground">{item.issuer}</p>
                </div>
                <p className="shrink-0 font-mono text-sm text-primary">{item.year}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section
          id="contact"
          number="07"
          title="Contact"
          intro="Have a project, an internship or a question? Reach me here."
        >
          <ul className="grid gap-4 sm:grid-cols-3">
            {site.contactLinks.map((link) => (
              <li key={link.label}>
                <a
                  href={link.href}
                  {...(link.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}
                  className="glow-hover block rounded-lg border border-border bg-card p-5"
                >
                  <span className="block font-mono text-xs tracking-wider text-primary uppercase">
                    {link.label}
                  </span>
                  <span className="mt-1 block truncate font-medium">{link.value}</span>
                </a>
              </li>
            ))}
          </ul>
        </Section>
      </main>
      <footer className="border-t border-border py-8">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 font-mono text-sm text-muted-foreground">
          <p>
            © {new Date().getFullYear()} {site.name}
          </p>
          <Link to="/edit" className="transition-colors hover:text-primary">
            Edit this site
          </Link>
        </div>
      </footer>
    </div>
  );
}

function ProjectLink({ href, label, project }: { href: string; label: string; project: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={`${label} for ${project}`}
      className="inline-flex items-center gap-1 font-mono text-sm text-primary underline-offset-4 hover:underline"
    >
      {label}
      <ArrowUpRight className="size-4" aria-hidden="true" />
    </a>
  );
}
