const axios = require("axios");
const cheerio = require("cheerio");
const dns = require("node:dns").promises;
const ipaddr = require("ipaddr.js");

function isPublicIp(ip) {
  try {
    const parsed = ipaddr.parse(ip);
    return parsed.range() === "unicast";
  } catch {
    return false;
  }
}

async function validatePublicWebsite(rawUrl) {
  let url;
  try { url = new URL(rawUrl); } catch { throw new Error("Invalid website URL"); }
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Only HTTP and HTTPS websites are allowed");
  if (url.username || url.password) throw new Error("URLs containing credentials are not allowed");
  const hostname = url.hostname.toLowerCase();
  if (hostname === "localhost" || hostname.endsWith(".localhost") || hostname.endsWith(".local")) {
    throw new Error("Local addresses are not allowed");
  }
  const addresses = await dns.lookup(hostname, { all: true });
  if (!addresses.length || addresses.some((entry) => !isPublicIp(entry.address))) {
    throw new Error("Private or non-public website address blocked");
  }
  return url.toString();
}

async function analyzeWebsite(rawUrl) {
  const started = Date.now();
  try {
    const safeUrl = await validatePublicWebsite(rawUrl);
    const response = await axios.get(safeUrl, {
      timeout: Number(process.env.WEBSITE_TIMEOUT_MS || 10000),
      maxRedirects: 3,
      maxContentLength: 2 * 1024 * 1024,
      responseType: "text",
      headers: { "User-Agent": "BusinessWebsiteChecker/1.0 (+contact via website owner)" },
      validateStatus: (status) => status >= 200 && status < 500
    });
    const html = typeof response.data === "string" ? response.data : "";
    const $ = cheerio.load(html);
    return {
      accessible: response.status >= 200 && response.status < 400,
      statusCode: response.status,
      https: new URL(response.request?.res?.responseUrl || safeUrl).protocol === "https:",
      title: $("title").first().text().trim().slice(0, 250),
      metaDescription: $('meta[name="description"]').attr("content")?.trim().slice(0, 500) || "",
      hasViewportMeta: $('meta[name="viewport"]').length > 0,
      responseTimeMs: Date.now() - started
    };
  } catch (error) {
    return {
      accessible: false,
      https: String(rawUrl).startsWith("https://"),
      title: "",
      metaDescription: "",
      responseTimeMs: Date.now() - started,
      reason: error.code === "ECONNABORTED" ? "Website request timed out" : error.message
    };
  }
}

module.exports = { analyzeWebsite, validatePublicWebsite };
