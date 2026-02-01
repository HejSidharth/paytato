import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";

export default defineConfig({
  integrations: [
    starlight({
      title: "Paytato Docs",
      description: "Payment orchestration for AI agents with human approval.",
      sidebar: [
        {
          label: "Introduction",
          items: [
            { label: "Overview", link: "/" },
            { label: "Quickstart", link: "/quickstart" },
            { label: "Project Structure", link: "/project-structure" },
            { label: "Roadmap", link: "/roadmap" },
          ],
        },
        {
          label: "Architecture",
          items: [
            { label: "System Architecture", link: "/architecture" },
            { label: "Data Model", link: "/data-model" },
            { label: "Intent Lifecycle", link: "/intent-lifecycle" },
            { label: "Budgets and Holds", link: "/budgets" },
          ],
        },
        {
          label: "Product",
          items: [
            { label: "Dashboard", link: "/dashboard" },
            { label: "Agents and Runs", link: "/agents" },
            { label: "Approvals", link: "/approvals" },
          ],
        },
        {
          label: "API",
          items: [
            { label: "Agent API", link: "/agent-api" },
            { label: "Webhooks", link: "/webhooks" },
          ],
        },
        {
          label: "SDK",
          items: [{ label: "Agent SDK", link: "/sdk" }],
        },
        {
          label: "Security",
          items: [{ label: "Encryption", link: "/security" }],
        },
        {
          label: "Operations",
          items: [
            { label: "Environment and Setup", link: "/operations" },
            { label: "Testing", link: "/testing" },
          ],
        },
        {
          label: "Updates",
          items: [
            { label: "Overview", link: "/updates" },
            { label: "2026-01-31", link: "/updates/2026-01-31" },
          ],
        },
      ],
    }),
  ],
});
