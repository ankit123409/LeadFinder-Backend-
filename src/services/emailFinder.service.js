const axios = require("axios");
const cheerio = require("cheerio");
const { validatePublicWebsite } = require("./websiteAnalysis.service");

const EMAIL_REGEX = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const SKIP_EXTENSIONS = /\.(png|jpe?g|gif|svg|webp|pdf|css|js|woff2?)$/i;

function normalizeEmail(email) {
  return email.replace(/^mailto:/i, "").split("?")[0].trim().toLowerCase();
}

async function findBusinessEmail(website) {
  try {
    const safeUrl = await validatePublicWebsite(website);
    const base = new URL(safeUrl);
    const paths = [base.pathname, "/contact", "/contact-us", "/about", "/about-us"];
    const visited = new Set();
    const candidates = [];

    for (const path of paths) {
      const pageUrl = new URL(path, base.origin).toString();
      if (visited.has(pageUrl)) continue;
      visited.add(pageUrl);
      try {
        const response = await axios.get(pageUrl, {
          timeout: Number(process.env.WEBSITE_TIMEOUT_MS || 10000),
          maxRedirects: 3,
          maxContentLength: 2 * 1024 * 1024,
          responseType: "text",
          headers: { "User-Agent": "BusinessContactFinder/1.0" },
          validateStatus: (s) => s >= 200 && s < 400
        });
        const html = typeof response.data === "string" ? response.data : "";
        const $ = cheerio.load(html);
        $("a[href^='mailto:']").each((_, el) => candidates.push($(el).attr("href")));
        const text = $.root().text() + " " + html;
        candidates.push(...(text.match(EMAIL_REGEX) || []));
      } catch {
        // A missing or blocked contact page should not fail the whole lead.
      }
      const found = [...new Set(candidates.map(normalizeEmail))]
        .filter((e) => /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(e) && !SKIP_EXTENSIONS.test(e))
        .filter((e) => !/^(example|test|noreply|no-reply|donotreply)@/i.test(e));
      if (found.length) return { email: found[0], status: "found" };
    }
    return { email: null, status: "not_found" };
  } catch {
    return { email: null, status: "lookup_failed" };
  }
}

module.exports = { findBusinessEmail };
