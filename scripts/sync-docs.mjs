import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const projectRoot = path.resolve(import.meta.dirname, "..");
const sourceRoot = path.resolve(process.env.WRENLORE_CORE_DIR ?? path.join(projectRoot, "../wrenlore"));
const contentRoot = path.join(projectRoot, "src/content/docs");
const checkOnly = process.argv.includes("--check");

const documents = [
  {
    source: "README-deploy.md",
    target: "deployment.md",
    slug: "deployment",
    section: "Install",
    order: 10,
    title: "Deployment runbook",
    description: "Deploy WrenLore with Docker Compose, configure its environment, and put it behind a TLS reverse proxy.",
  },
  {
    source: "docs/DEPLOYMENT_CONTRACT.md",
    target: "deployment-contract.md",
    slug: "deployment-contract",
    section: "Install",
    order: 15,
    title: "Public deployment contract",
    description: "The exact support, persistence, ownership, rerun, health and recovery boundary of WrenLore's public installer.",
  },
  {
    source: "docs/AGENT_INSTALL.md",
    target: "installation/agent.md",
    slug: "installation/agent",
    section: "Install",
    order: 20,
    title: "Install WrenLore with an AI agent",
    description: "A bounded agent installation procedure with collision checks, secret handling and machine-checkable health criteria.",
  },
  {
    source: "docs/MCP.md",
    target: "mcp.md",
    slug: "mcp",
    section: "Integrate",
    order: 30,
    title: "Connect AI agents through MCP",
    description: "Enable WrenLore's Streamable HTTP MCP server and connect agents with scoped, expiring, revocable user tokens.",
  },
  {
    source: "docs/SAML_ENTRA_SETUP.md",
    target: "authentication/entra-saml.md",
    slug: "authentication/entra-saml",
    section: "Identity",
    order: 40,
    title: "Configure Entra ID SAML",
    description: "Configure WrenLore service-provider values, Microsoft Entra ID and reverse-proxy routing for SAML SSO.",
  },
  {
    source: "docs/SOCIAL_LOGIN_SETUP.md",
    target: "authentication/social-login.md",
    slug: "authentication/social-login",
    section: "Identity",
    order: 50,
    title: "Configure GitHub and Google login",
    description: "Set up GitHub and Google sign-in, callback URLs, account linking and provider secret handling.",
  },
  {
    source: "docs/OPERATIONS.md",
    target: "operations.md",
    slug: "operations",
    section: "Operate",
    order: 60,
    title: "Upgrade, back up and restore WrenLore",
    description: "Protect a WrenLore installation before upgrades, roll back safely and prove a complete restore.",
  },
  {
    source: "docs/user-guide/collections.md",
    target: "collections.md",
    slug: "collections",
    section: "Use",
    order: 65,
    title: "Use structured Collections",
    description: "Create page-backed records, configure typed properties and Table views, group results, add summaries and import or export safely.",
  },
  {
    source: "docs/user-guide/page-history.md",
    target: "page-history.md",
    slug: "page-history",
    section: "Use",
    order: 70,
    title: "Understand page history",
    description: "Understand snapshot timing, delayed history notices, change navigation and safe version restoration.",
  },
];

const internalLinks = new Map([
  ["docs/AGENT_INSTALL.md", "/docs/installation/agent/"],
  ["docs/DEPLOYMENT_CONTRACT.md", "/docs/deployment-contract/"],
  ["docs/MCP.md", "/docs/mcp/"],
  ["docs/OPERATIONS.md", "/docs/operations/"],
  ["docs/SAML_ENTRA_SETUP.md", "/docs/authentication/entra-saml/"],
  ["docs/SOCIAL_LOGIN_SETUP.md", "/docs/authentication/social-login/"],
  ["docs/user-guide/collections.md", "/docs/collections/"],
  ["docs/user-guide/page-history.md", "/docs/page-history/"],
  ["README-deploy.md", "/docs/deployment/"],
]);

function yaml(value) {
  return JSON.stringify(value);
}

function rewriteLinks(markdown, sourcePath) {
  let output = markdown;
  for (const [source, destination] of internalLinks) {
    const basename = path.posix.basename(source);
    const candidates = [source, `./${basename}`, basename];
    for (const candidate of candidates) {
      output = output.replaceAll(`](${candidate})`, `](${destination})`);
      output = output.replaceAll(`](https://github.com/wrenlore/wrenlore/blob/master/${source})`, `](${destination})`);
    }
  }

  return output.replace(/\]\((\.\.\/)+([^\s)]+\.md)(#[^)]+)?\)/g, (_match, _up, target, hash = "") => {
    const absolute = path.posix.normalize(path.posix.join(path.posix.dirname(sourcePath), target));
    const mapped = internalLinks.get(absolute);
    return mapped ? `](${mapped}${hash})` : `](https://github.com/wrenlore/wrenlore/blob/master/${absolute}${hash})`;
  });
}

const sourceCommit = execFileSync("git", ["-C", sourceRoot, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
let changed = 0;

for (const document of documents) {
  const sourceFile = path.join(sourceRoot, document.source);
  let body = await readFile(sourceFile, "utf8");
  body = body.replace(/^\uFEFF?#\s+[^\n]+\n+/, "");
  body = rewriteLinks(body, document.source).trim();
  const generated = [
    "---",
    `title: ${yaml(document.title)}`,
    `description: ${yaml(document.description)}`,
    `slug: ${yaml(document.slug)}`,
    `section: ${yaml(document.section)}`,
    `order: ${document.order}`,
    `sourcePath: ${yaml(document.source)}`,
    `sourceCommit: ${yaml(sourceCommit)}`,
    "---",
    "",
    body,
    "",
  ].join("\n");

  const targetFile = path.join(contentRoot, document.target);
  let current = null;
  try {
    current = await readFile(targetFile, "utf8");
  } catch {}
  if (current === generated) continue;
  changed += 1;
  if (!checkOnly) {
    await mkdir(path.dirname(targetFile), { recursive: true });
    await writeFile(targetFile, generated);
  }
}

if (checkOnly && changed > 0) {
  console.error(`${changed} published documentation file(s) differ from WrenLore core ${sourceCommit}. Run pnpm docs:sync.`);
  process.exit(1);
}

console.log(checkOnly ? `Documentation is synchronized with ${sourceCommit}.` : `Synchronized ${documents.length} documents from ${sourceCommit}.`);
