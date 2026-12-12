import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { load } from "cheerio";

const distDir = path.resolve(process.argv[2] ?? "dist");
const canonicalOrigin = "https://wrenlore.com";
const errors = [];
const warnings = [];

const readUtf8 = (file) => readFile(file, "utf8");
const normalisePathname = (pathname) => {
  const clean = pathname.replace(/\/+/g, "/");
  if (clean === "/") return "/";
  return clean.endsWith("/") ? clean : `${clean}/`;
};

async function exists(file) {
  try {
    await stat(file);
    return true;
  } catch {
    return false;
  }
}

function extractXmlLocations(xml) {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1].trim());
}

function routeFile(pathname) {
  const decoded = decodeURIComponent(pathname);
  if (path.extname(decoded)) return path.join(distDir, decoded.replace(/^\//, ""));
  return path.join(distDir, decoded.replace(/^\//, ""), "index.html");
}

async function collectHtmlFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collectHtmlFiles(full));
    else if (entry.name.endsWith(".html")) files.push(full);
  }
  return files;
}

const sitemapIndexPath = path.join(distDir, "sitemap-index.xml");
if (!await exists(sitemapIndexPath)) {
  errors.push("Missing dist/sitemap-index.xml");
} else {
  const sitemapIndex = await readUtf8(sitemapIndexPath);
  const childSitemaps = extractXmlLocations(sitemapIndex);
  if (childSitemaps.length === 0) errors.push("Sitemap index contains no child sitemaps");

  const sitemapUrls = [];
  for (const childUrl of childSitemaps) {
    const child = new URL(childUrl);
    if (child.origin !== canonicalOrigin) {
      errors.push(`Sitemap child uses unexpected origin: ${childUrl}`);
      continue;
    }
    const childPath = path.join(distDir, child.pathname.replace(/^\//, ""));
    if (!await exists(childPath)) {
      errors.push(`Missing generated child sitemap: ${child.pathname}`);
      continue;
    }
    sitemapUrls.push(...extractXmlLocations(await readUtf8(childPath)));
  }

  if (sitemapUrls.length === 0) errors.push("No page URLs found in generated sitemaps");

  const seenUrls = new Set();
  const titles = new Map();
  const descriptions = new Map();
  const linkedRoutes = new Set();
  const sitemapRoutes = new Set();

  for (const pageUrl of sitemapUrls) {
    if (seenUrls.has(pageUrl)) {
      errors.push(`Duplicate sitemap URL: ${pageUrl}`);
      continue;
    }
    seenUrls.add(pageUrl);

    const url = new URL(pageUrl);
    if (url.origin !== canonicalOrigin) {
      errors.push(`Page sitemap URL uses unexpected origin: ${pageUrl}`);
      continue;
    }

    const pathname = normalisePathname(url.pathname);
    sitemapRoutes.add(pathname);
    const file = routeFile(pathname);
    if (!await exists(file)) {
      errors.push(`Sitemap route has no generated HTML: ${pathname}`);
      continue;
    }

    const html = await readUtf8(file);
    const $ = load(html);
    const title = $("head > title").first().text().trim();
    const description = $("meta[name=description]").attr("content")?.trim() ?? "";
    const canonicals = $("link[rel=canonical]");
    const canonical = canonicals.first().attr("href")?.trim() ?? "";
    const h1Count = $("h1").length;
    const robots = $("meta[name=robots]").attr("content")?.toLowerCase() ?? "";

    if (pathname === "/" || pathname.startsWith("/examples/")) {
      const current = $(".story-nav [aria-current]");
      if ($(".story-nav a").length !== 3 || current.length !== 1) {
        errors.push(`${pathname}: expected three examples and one selected workflow`);
      }
      if (pathname !== "/" && current.attr("href") !== pathname) {
        errors.push(`${pathname}: share URL opens a different example`);
      }
      if (!$(".story-page").text().includes("Revision 1") || !$(".story-controls").text().includes("Simulation")) {
        errors.push(`${pathname}: missing initial example page or simulation disclosure`);
      }
      const preview = $("meta[property='og:image']").attr("content");
      if (!preview || !await exists(path.join(distDir, new URL(preview, canonicalOrigin).pathname))) {
        errors.push(`${pathname}: missing social image`);
      }
    }

    if (pathname === "/security/") {
      const report = "https://github.com/wrenlore/wrenlore/security/advisories/new";
      if (!$(`main a[href="${report}"]`).length) errors.push("Missing private security reporting link");
      if ($('input[name="token-mode"]').length !== 3 || $('[data-result]').length !== 3) {
        errors.push("Missing example permissions or pages");
      }
      if (!await exists(path.join(distDir, "og/security.png"))) errors.push("Missing security preview");
    }

    const github = $("header a.github-star");
    if (github.length !== 1 || github.attr("href") !== "https://github.com/wrenlore/wrenlore" || !github.text().includes("Star on GitHub")) {
      errors.push(`${pathname}: expected one link to star the main WrenLore repository`);
    }

    if (!title) errors.push(`${pathname}: missing title`);
    if (!description) errors.push(`${pathname}: missing meta description`);
    if (canonicals.length !== 1) errors.push(`${pathname}: expected one canonical, found ${canonicals.length}`);
    if (canonical !== pageUrl) errors.push(`${pathname}: canonical ${canonical || "<missing>"} does not match sitemap URL ${pageUrl}`);
    if (h1Count !== 1) errors.push(`${pathname}: expected one H1, found ${h1Count}`);
    if (robots.includes("noindex")) errors.push(`${pathname}: sitemap page is marked noindex`);
    if ($("html").attr("lang") !== "en") errors.push(`${pathname}: html lang must be en`);

    for (const script of $("script[type=application/ld+json]").toArray()) {
      const value = $(script).text().trim();
      try {
        JSON.parse(value);
      } catch (error) {
        errors.push(`${pathname}: invalid JSON-LD (${error.message})`);
      }
    }

    if (title) {
      const previous = titles.get(title);
      if (previous) errors.push(`${pathname}: duplicate title also used by ${previous}: ${title}`);
      else titles.set(title, pathname);
    }
    if (description) {
      const previous = descriptions.get(description);
      if (previous) errors.push(`${pathname}: duplicate description also used by ${previous}`);
      else descriptions.set(description, pathname);
    }

    for (const element of $("a[href]").toArray()) {
      const href = $(element).attr("href")?.trim();
      if (!href || href.startsWith("#") || /^(mailto:|tel:|javascript:)/i.test(href)) continue;
      let target;
      try {
        target = new URL(href, pageUrl);
      } catch {
        errors.push(`${pathname}: invalid link: ${href}`);
        continue;
      }
      if (target.origin !== canonicalOrigin) continue;
      const targetPath = normalisePathname(target.pathname);
      linkedRoutes.add(targetPath);
      const targetFile = routeFile(target.pathname);
      if (!await exists(targetFile)) errors.push(`${pathname}: broken internal link ${href}`);
    }

    for (const element of $("img[src]").toArray()) {
      const src = $(element).attr("src")?.trim();
      if (!src) continue;
      const image = new URL(src, pageUrl);
      if (image.origin !== canonicalOrigin) continue;
      const imageFile = path.join(distDir, decodeURIComponent(image.pathname).replace(/^\//, ""));
      if (!await exists(imageFile)) errors.push(`${pathname}: missing image ${src}`);
      const alt = $(element).attr("alt");
      if (alt === undefined) errors.push(`${pathname}: image ${src} is missing alt text`);
    }
  }

  const directory = await readUtf8(path.join(distDir, "llms.txt"));
  const references = new Set(
    [...directory.matchAll(/^- \[[^\]\n]+\]\((https:\/\/[^)\s]+)\)/gm)].map((match) => match[1]),
  );
  for (const url of references) {
    const target = new URL(url);
    if (target.origin === canonicalOrigin && !sitemapRoutes.has(target.pathname)) {
      errors.push(`llms.txt points to an unknown page: ${url}`);
    }
  }
  for (const route of sitemapRoutes) {
    if ((route === "/" || route.startsWith("/examples/")) && !references.has(canonicalOrigin + route)) {
      errors.push(`llms.txt needs a Markdown link to ${route}`);
    }
  }

  for (const route of sitemapRoutes) {
    if (route !== "/" && !linkedRoutes.has(route)) errors.push(`${route}: sitemap page has no internal link from another page`);
  }

  const generatedHtml = await collectHtmlFiles(distDir);
  for (const file of generatedHtml) {
    const relative = path.relative(distDir, file).replaceAll(path.sep, "/");
    const route = relative === "index.html" ? "/" : `/${relative.replace(/\/index\.html$/, "/")}`;
    if (!sitemapRoutes.has(route)) warnings.push(`${route}: generated HTML is not included in the sitemap`);
  }

  const robotsPath = path.join(distDir, "robots.txt");
  if (!await exists(robotsPath)) errors.push("Missing dist/robots.txt");
  else {
    const robots = await readUtf8(robotsPath);
    if (!robots.includes(`${canonicalOrigin}/sitemap-index.xml`)) errors.push("robots.txt does not reference the canonical sitemap index");
  }

  console.log(`Verified ${sitemapRoutes.size} sitemap routes, ${titles.size} unique titles, and ${linkedRoutes.size} internal destinations.`);
}

for (const warning of warnings) console.warn(`WARNING: ${warning}`);
if (errors.length > 0) {
  for (const error of errors) console.error(`ERROR: ${error}`);
  console.error(`Static site verification failed with ${errors.length} error(s).`);
  process.exit(1);
}

console.log("Static site verification passed.");
