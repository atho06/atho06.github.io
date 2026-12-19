import { z } from "zod";

// The shape of everything the owner can edit. Used by the page, the edit screen and the server,
// so stored content is always checked against the same rules.

const text = (max: number) => z.string().trim().max(max);
const requiredText = (max: number) => text(max).min(1, "This can't be empty");

// Links are rendered as href values, so only web and email links are allowed.
export const linkSchema = text(300).refine(
  (value) => value === "" || /^(https?:\/\/|mailto:)/i.test(value),
  "Use a link that starts with https://, http:// or mailto:",
);

const timelineEntrySchema = z.object({
  title: requiredText(120),
  place: text(120),
  period: text(60),
  details: text(600),
});

export const siteContentSchema = z.object({
  name: requiredText(80),
  role: requiredText(80),
  tagline: text(300),
  about: z.array(requiredText(800)).max(6),
  facts: z.array(z.object({ label: requiredText(40), value: requiredText(120) })).max(8),
  skillGroups: z
    .array(z.object({ title: requiredText(60), items: z.array(requiredText(40)).max(30) }))
    .max(12),
  projects: z
    .array(
      z.object({
        title: requiredText(120),
        summary: text(600),
        tags: z.array(requiredText(40)).max(12),
        codeUrl: linkSchema,
        liveUrl: linkSchema,
      }),
    )
    .max(30),
  education: z.array(timelineEntrySchema).max(15),
  experience: z.array(timelineEntrySchema).max(20),
  achievements: z
    .array(z.object({ title: requiredText(120), issuer: text(120), year: text(20) }))
    .max(30),
  contactLinks: z
    .array(z.object({ label: requiredText(40), value: requiredText(120), href: linkSchema }))
    .max(10),
});

export type SiteContent = z.infer<typeof siteContentSchema>;
export type TimelineEntry = SiteContent["education"][number];

export const navItems = [
  { label: "About", href: "#about" },
  { label: "Skills", href: "#skills" },
  { label: "Projects", href: "#projects" },
  { label: "Education", href: "#education" },
  { label: "Experience", href: "#experience" },
  { label: "Achievements", href: "#achievements" },
  { label: "Contact", href: "#contact" },
] as const;

// Starting content, also shown if the stored content can't be read.
export const defaultContent: SiteContent = {
  name: "Athirasree A S",
  role: "Computer Science Student",
  tagline:
    "I build small, useful software and I'm learning how the pieces fit together, from algorithms to the web.",
  about: [
    "I'm a computer science student who enjoys turning ideas into working programs. I like problems that start messy and end with something people can actually use.",
    "Right now I'm focused on web development, data structures and getting better at writing code other people can read.",
  ],
  facts: [
    { label: "Studying", value: "B.Tech Computer Science" },
    { label: "Interests", value: "Web, algorithms, AI" },
    { label: "Open to", value: "Internships and projects" },
  ],
  skillGroups: [
    { title: "Languages", items: ["Python", "Java", "C", "JavaScript", "SQL"] },
    { title: "Web", items: ["HTML", "CSS", "React", "Node.js"] },
    {
      title: "Core subjects",
      items: ["Data Structures", "Algorithms", "DBMS", "Operating Systems"],
    },
    { title: "Tools", items: ["Git", "GitHub", "VS Code", "Linux"] },
  ],
  projects: [
    {
      title: "Student Attendance Tracker",
      summary:
        "A web app where teachers mark attendance and students see their percentage for each subject.",
      tags: ["React", "Node.js", "SQL"],
      codeUrl: "https://github.com/",
      liveUrl: "",
    },
    {
      title: "Pathfinding Visualizer",
      summary:
        "An interactive grid that shows how BFS, DFS, Dijkstra and A* search for the shortest path.",
      tags: ["JavaScript", "Algorithms"],
      codeUrl: "https://github.com/",
      liveUrl: "https://example.com/",
    },
    {
      title: "Library Management System",
      summary:
        "A desktop program for issuing, returning and searching books, with fine calculation.",
      tags: ["Java", "MySQL"],
      codeUrl: "https://github.com/",
      liveUrl: "",
    },
  ],
  education: [
    {
      title: "B.Tech in Computer Science and Engineering",
      place: "Your College Name",
      period: "2024 – 2028",
      details:
        "CGPA 8.5. Coursework in data structures, databases, operating systems and networks.",
    },
    {
      title: "Higher Secondary (Computer Science)",
      place: "Your School Name",
      period: "2022 – 2024",
      details: "Scored 92%.",
    },
  ],
  experience: [
    {
      title: "Web Development Intern",
      place: "Company Name",
      period: "Summer 2026",
      details: "Built pages for an internal dashboard and fixed bugs reported by the support team.",
    },
    {
      title: "Member, Coding Club",
      place: "Your College Name",
      period: "2025 – Present",
      details: "Help organise weekly practice contests and beginner workshops.",
    },
  ],
  achievements: [
    { title: "Finalist, College Hackathon", issuer: "Your College Name", year: "2026" },
    { title: "Python for Everybody", issuer: "Coursera", year: "2025" },
    { title: "Solved 300+ problems", issuer: "LeetCode", year: "2026" },
  ],
  contactLinks: [
    { label: "Email", value: "you@example.com", href: "mailto:you@example.com" },
    { label: "GitHub", value: "github.com/your-username", href: "https://github.com/" },
    { label: "LinkedIn", value: "linkedin.com/in/your-name", href: "https://www.linkedin.com/" },
  ],
};
