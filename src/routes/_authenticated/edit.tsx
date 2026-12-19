import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import { ItemList, TextField } from "@/components/site/editor-fields";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { siteContentSchema, type SiteContent } from "@/lib/site-content";
import { editorAccessQuery, siteContentQuery } from "@/lib/site-content-query";
import { saveSiteContent } from "@/lib/site-content.functions";

export const Route = createFileRoute("/_authenticated/edit")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(siteContentQuery),
      context.queryClient.ensureQueryData(editorAccessQuery),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Edit your site" },
      { name: "description", content: "Change the text, projects and links on your portfolio." },
      { property: "og:title", content: "Edit your site" },
      {
        property: "og:description",
        content: "Change the text, projects and links on your portfolio.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: EditPage,
  errorComponent: EditError,
  notFoundComponent: EditError,
});

function EditError() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6 text-center">
      <div>
        <h1 className="text-xl font-bold">The editor didn't load</h1>
        <p className="mt-2 text-muted-foreground">Please refresh the page to try again.</p>
        <Link to="/" className="mt-6 inline-block font-mono text-sm text-primary">
          ← Back to the site
        </Link>
      </div>
    </main>
  );
}

const timelineFields = [
  { key: "title", label: "Title" },
  { key: "place", label: "Place" },
  { key: "period", label: "Period", placeholder: "2024 – 2028" },
  { key: "details", label: "Details", kind: "textarea" },
] as const;

const emptyTimelineEntry = { title: "", place: "", period: "", details: "" };

// Drops blank paragraphs and blank comma-separated words before checking and saving.
function tidy(content: SiteContent): SiteContent {
  const words = (list: string[]) => list.map((word) => word.trim()).filter(Boolean);
  return {
    ...content,
    about: content.about.map((p) => p.trim()).filter(Boolean),
    skillGroups: content.skillGroups.map((group) => ({ ...group, items: words(group.items) })),
    projects: content.projects.map((project) => ({ ...project, tags: words(project.tags) })),
  };
}

const sectionNames: Record<string, string> = {
  name: "Your name",
  role: "Your role",
  tagline: "Short intro",
  about: "About",
  facts: "Quick facts",
  skillGroups: "Skills",
  projects: "Projects",
  education: "Education",
  experience: "Experience",
  achievements: "Achievements",
  contactLinks: "Contact links",
};

function EditPage() {
  const { data: content } = useSuspenseQuery(siteContentQuery);
  const { data: access } = useSuspenseQuery(editorAccessQuery);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<SiteContent>(content);

  const save = useServerFn(saveSiteContent);
  const mutation = useMutation({
    mutationFn: (data: SiteContent) => save({ data }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: siteContentQuery.queryKey });
      toast.success("Saved. Your site is updated.");
    },
    onError: () => toast.error("Your changes could not be saved. Please try again."),
  });

  function set<K extends keyof SiteContent>(key: K, value: SiteContent[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function handleSave() {
    const parsed = siteContentSchema.safeParse(tidy(draft));
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const section = sectionNames[String(issue?.path[0] ?? "")] ?? "One of the fields";
      toast.error(`${section}: ${issue?.message ?? "please check this section"}`);
      return;
    }
    setDraft(parsed.data);
    mutation.mutate(parsed.data);
  }

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  if (!access.isAdmin) {
    return (
      <main className="flex min-h-screen items-center justify-center px-6 text-center">
        <div className="max-w-sm">
          <h1 className="text-xl font-bold">This account can't edit the site</h1>
          <p className="mt-2 text-muted-foreground">
            Only the site owner can make changes. Sign in with the owner's account instead.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Button variant="outline" onClick={() => void handleSignOut()}>
              Sign out
            </Button>
            <Button asChild>
              <Link to="/">Back to the site</Link>
            </Button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-6 py-3">
          <h1 className="min-w-0 truncate text-lg font-bold">Edit your site</h1>
          <div className="flex shrink-0 items-center gap-2">
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <Link to="/">View site</Link>
            </Button>
            <Button variant="ghost" size="sm" onClick={() => void handleSignOut()}>
              Sign out
            </Button>
            <Button size="sm" disabled={mutation.isPending} onClick={handleSave}>
              {mutation.isPending ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-6 py-10">
        <Panel title="Introduction">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="name"
              label="Your name"
              value={draft.name}
              onChange={(v) => set("name", v)}
            />
            <TextField
              id="role"
              label="Your role"
              value={draft.role}
              onChange={(v) => set("role", v)}
            />
          </div>
          <TextField
            id="tagline"
            label="Short intro"
            multiline
            value={draft.tagline}
            onChange={(v) => set("tagline", v)}
          />
        </Panel>

        <Panel title="About">
          <ItemList
            id="about"
            itemName="Paragraph"
            items={draft.about.map((text) => ({ text }))}
            fields={[{ key: "text", label: "Text", kind: "textarea" }]}
            empty={{ text: "" }}
            onChange={(items) =>
              set(
                "about",
                items.map((item) => item.text),
              )
            }
          />
        </Panel>

        <Panel title="Quick facts">
          <ItemList
            id="facts"
            itemName="Fact"
            items={draft.facts}
            fields={[
              { key: "label", label: "Label", placeholder: "Studying" },
              { key: "value", label: "Value" },
            ]}
            empty={{ label: "", value: "" }}
            onChange={(items) => set("facts", items)}
          />
        </Panel>

        <Panel title="Skills">
          <ItemList
            id="skills"
            itemName="Skill group"
            items={draft.skillGroups}
            fields={[
              { key: "title", label: "Group name" },
              {
                key: "items",
                label: "Skills, separated by commas",
                kind: "list",
                placeholder: "Python, Java, SQL",
              },
            ]}
            empty={{ title: "", items: [] }}
            onChange={(items) => set("skillGroups", items)}
          />
        </Panel>

        <Panel title="Projects">
          <ItemList
            id="projects"
            itemName="Project"
            items={draft.projects}
            fields={[
              { key: "title", label: "Title" },
              { key: "tags", label: "Tags, separated by commas", kind: "list" },
              { key: "summary", label: "Summary", kind: "textarea" },
              { key: "codeUrl", label: "Code link", placeholder: "https://github.com/..." },
              { key: "liveUrl", label: "Live demo link", placeholder: "https://..." },
            ]}
            empty={{ title: "", summary: "", tags: [], codeUrl: "", liveUrl: "" }}
            onChange={(items) => set("projects", items)}
          />
        </Panel>

        <Panel title="Education">
          <ItemList
            id="education"
            itemName="Entry"
            items={draft.education}
            fields={[...timelineFields]}
            empty={emptyTimelineEntry}
            onChange={(items) => set("education", items)}
          />
        </Panel>

        <Panel title="Experience">
          <ItemList
            id="experience"
            itemName="Entry"
            items={draft.experience}
            fields={[...timelineFields]}
            empty={emptyTimelineEntry}
            onChange={(items) => set("experience", items)}
          />
        </Panel>

        <Panel title="Achievements">
          <ItemList
            id="achievements"
            itemName="Achievement"
            items={draft.achievements}
            fields={[
              { key: "title", label: "Title" },
              { key: "issuer", label: "Given by" },
              { key: "year", label: "Year" },
            ]}
            empty={{ title: "", issuer: "", year: "" }}
            onChange={(items) => set("achievements", items)}
          />
        </Panel>

        <Panel title="Contact links">
          <ItemList
            id="contact"
            itemName="Link"
            items={draft.contactLinks}
            fields={[
              { key: "label", label: "Label", placeholder: "Email" },
              { key: "value", label: "Text shown", placeholder: "you@example.com" },
              { key: "href", label: "Link", placeholder: "mailto:you@example.com" },
            ]}
            empty={{ label: "", value: "", href: "" }}
            onChange={(items) => set("contactLinks", items)}
          />
        </Panel>
      </main>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-lg border border-border bg-card p-6">
      <h2 className="text-lg font-medium">{title}</h2>
      {children}
    </section>
  );
}
