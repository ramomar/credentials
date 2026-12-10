// Sample content loaded on first run and by Reset. The person, companies and
// links are made up; all addresses use the reserved example.com domain.
window.DEFAULT_RESUME = {
  fileName: "Software_Engineering",
  version: 4,
  name: "Jordan Avery",
  title: "Software Engineering",
  // Contact/list groups, placed via `place` and shown per `display`.
  sidebar: [
    {
      title: "Details",
      place: "header",
      display: "row",
      items: [
        { text: "Lisbon" },
        { text: "Portugal" },
      ],
    },
    {
      title: "Links",
      place: "after:summary",
      display: "row",
      items: [
        { text: "jordan.avery@example.com", url: "mailto:jordan.avery@example.com" },
        { text: "Portfolio", url: "https://jordan.example.com" },
        { text: "LinkedIn", url: "https://example.com/linkedin" },
        { text: "GitHub", url: "https://example.com/github" },
        { text: "Blog", url: "https://example.com/blog" },
      ],
    },
    {
      title: "Skills",
      place: "after:summary",
      display: "section",
      icon: "bolt",
      items: [
        "TypeScript", "Go", "PostgreSQL", "Redis", "GraphQL", "React",
        "Kubernetes", "Terraform", "Apache Kafka", "Google Cloud", "Observability",
      ].map((text) => ({ text })),
    },
    {
      title: "Languages",
      place: "header",
      display: "row",
      items: ["English", "Portuguese", "French"].map((text) => ({ text })),
    },
  ],
  sections: [
    {
      id: "summary",
      title: "Professional Summary",
      icon: "person",
      kind: "text",
      text:
        "Full-stack engineer with 8 years of experience building logistics, travel and developer-tooling products. Enjoys turning messy, cross-team problems into simple systems, mentoring engineers, and shipping in small, measurable steps.",
      entries: [],
    },
    {
      id: "employment",
      title: "Employment History",
      icon: "briefcase",
      kind: "entries",
      text: "",
      entries: [
        {
          title: "Senior Software Engineer at Harborline Freight, Lisbon",
          dates: "Mar 2023 — Present",
          description: "",
          bullets: [
            "Lead engineer for the shipment-tracking platform: redesigned event ingestion on Kafka, cutting tracking-update latency from minutes to under five seconds for 40k daily shipments.",
            "Drove the migration of 12 services from a shared VM fleet to Kubernetes with zero customer-facing downtime, writing the runbooks the rest of the team now follows.",
            "Introduced service-level objectives and on-call dashboards, reducing paging noise by 60% within two quarters.",
            "Mentor to four engineers; run the monthly architecture review open to the whole engineering group.",
          ],
        },
        {
          title: "Software Engineer at Wayfarer Trips, Porto",
          dates: "Jan 2020 — Feb 2023",
          description: "",
          bullets: [
            "Built the itinerary-sharing feature end to end (GraphQL API, React UI), used by 30% of active travelers within six months of launch.",
            "Rewrote the pricing cache in Go and Redis, lowering search response times by 45% during peak season.",
            "Partnered with design and support to triage the top customer issues each sprint, closing a backlog of 200+ tickets.",
          ],
        },
        {
          title: "Software Engineer at Lumen Devtools, Remote",
          dates: "Jun 2018 — Dec 2019",
          description: "",
          bullets: [
            "Shipped the CLI and VS Code extension for the company's code-review product, growing weekly active installs from 2k to 15k.",
            "Set up end-to-end tests and release automation, taking releases from a manual half-day process to a ten-minute pipeline.",
          ],
        },
        {
          title: "Junior Developer at Northgate Digital, Lisbon",
          dates: "Sep 2016 — May 2018",
          description: "",
          bullets: [
            "Developed client websites and internal dashboards in TypeScript and PostgreSQL for retail and hospitality customers.",
            "Maintained the agency's component library and wrote its first contributor guide.",
          ],
        },
      ],
    },
    {
      id: "volunteering",
      title: "Volunteering",
      icon: "sprout",
      kind: "entries",
      text: "",
      entries: [
        {
          title: "Mentor at Code Bridge Lisbon",
          dates: "2019 — Present",
          description:
            "Coach career changers through a twelve-week web development program, reviewing projects and running mock interviews.",
          bullets: [],
        },
      ],
    },
    {
      id: "education",
      title: "Education",
      icon: "cap",
      kind: "entries",
      text: "",
      entries: [
        {
          title: "BSc in Computer Science, University of Coimbra",
          dates: "2012 — 2016",
          description: "",
          bullets: [],
        },
      ],
    },
  ],
};
