export const examples = [
  {
    slug: 'agent-handover',
    label: 'Switch agents',
    name: 'Pick up where you left off',
    title: 'Share project decisions between Codex and OpenCode',
    summary: 'Save a decision with Codex. Start a fresh OpenCode session and see how a single change affects the next recommendation.',
    prompt: 'Read our distribution plan. Which directories should we revisit this week? Cite the decision and check the current star count.',
    setup: 'Connect both clients to the same project space through MCP. Ask the first to save what you tried, the outcome and when to revisit it. Ask the next to read the page and check the latest evidence.',
    link: '/docs/mcp/', guide: 'Connect an MCP client',
  },
  {
    slug: 'shared-outreach',
    label: 'Coordinate outreach',
    name: 'Two people, two independent agents',
    title: 'Coordinate work across independent AI agents',
    summary: 'Take an outreach task in one workspace. Let a second person’s agent check the shared page before anyone contacts the same maintainer twice.',
    prompt: 'Check the shared outreach page. Which invitations still need an owner? Show your source before proposing any action.',
    setup: 'Give each person their own scoped connection. Record decisions from your discussion on one shared page. An agent can read that page without access to the original chat.',
    link: '/agent-wiki-access/', guide: 'See how scoped access works',
  },
  {
    slug: 'question-to-publication',
    label: 'Publish an answer',
    name: 'From a question to a published answer',
    title: 'Turn a form submission into a reviewed answer and script',
    summary: 'Submit a workshop question, correct an agent’s draft and see the same correction appear in the final answer and video script.',
    prompt: 'Read the reviewed workshop answer. Draft a short video script using only the approved facts. Leave publication to the editor.',
    setup: 'Have a server-side form integration create a page via MCP. Give the research and writing agents scoped access. A reviewer approves the answer before an external publishing tool uses it.',
    link: '/agent-wiki-access/#concurrent-edits', guide: 'Inspect the stale edit test',
  },
];

export const examplePath = (index: number) => '/examples/' + examples[index].slug + '/';
