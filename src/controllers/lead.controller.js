const { searchPlaces } = require("../services/googlePlaces.service");
const { analyzeWebsite } = require("../services/websiteAnalysis.service");
const { findBusinessEmail } = require("../services/emailFinder.service");
const { createEmailDraft } = require("../services/emailTemplate.service");
const { isBrevoConfigured, sendBrevoEmail } = require("../services/brevo.service");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[character]));
}

async function sendEmail(req, res) {
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const to = typeof body.to === "string" ? body.to.trim() : "";
  const subject = typeof body.subject === "string" ? body.subject.trim() : "";
  const textContent = typeof body.textContent === "string" ? body.textContent.trim() : "";
  const htmlContent = typeof body.htmlContent === "string" ? body.htmlContent : "";
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailPattern.test(to) || to.length > 254) {
    return res.status(400).json({ success: false, message: "A valid recipient email address is required." });
  }
  if (!subject || subject.length > 200 || /[\r\n]/.test(subject)) {
    return res.status(400).json({ success: false, message: "A subject of 1 to 200 characters is required." });
  }
  if (!textContent || textContent.length > 20000) {
    return res.status(400).json({ success: false, message: "Email text of 1 to 20000 characters is required." });
  }
  if (htmlContent.length > 100000) {
    return res.status(400).json({ success: false, message: "Email HTML must be 100000 characters or fewer." });
  }
  if (!isBrevoConfigured()) {
    return res.status(500).json({ success: false, message: "Brevo SMTP is not configured." });
  }

  try {
    await sendBrevoEmail({
      to,
      subject,
      textContent,
      htmlContent: htmlContent || `<p>${escapeHtml(textContent).replace(/\n/g, "<br>")}</p>`
    });
    return res.json({ success: true, message: "Email sent successfully.", to });
  } catch (error) {
    console.error("Email send error:", error.message);
    return res.status(502).json({
      success: false,
      message: "Could not send the email. Check the Brevo sender configuration and try again."
    });
  }
}

async function findBusinesses(req, res) {
  try {
    const city = String(req.body.city || "").trim();
    const category = String(req.body.category || "").trim();
    const maxResults = Math.min(Math.max(Number(req.body.maxResults) || 20, 1), 50);
    const sendEmails = req.body.sendEmails === true;

    if (!city || !category) {
      return res.status(400).json({
        success: false,
        message: "Both city and category are required."
      });
    }
    if (!process.env.GOOGLE_PLACES_API_KEY) {
      return res.status(500).json({ success: false, message: "Google Places API key is not configured." });
    }
    if (sendEmails && !isBrevoConfigured()) {
      return res.status(500).json({ success: false, message: "Brevo SMTP is not configured." });
    }

    const places = await searchPlaces({ city, category, maxResults });
    const seen = new Set();
    const uniquePlaces = places.filter((place) => {
      const uniqueKey = place.placeId || `${place.name}|${place.address}`;
      if (seen.has(uniqueKey)) return false;
      seen.add(uniqueKey);
      return true;
    });
    const concurrency = Math.min(Math.max(Math.floor(Number(process.env.LEAD_ENRICHMENT_CONCURRENCY) || 5), 1), 10);
    const businesses = [];
    const emailLimit = Math.max(0, Number(process.env.MAX_EMAILS_PER_REQUEST || 10));

    for (let index = 0; index < uniquePlaces.length; index += concurrency) {
      const batch = uniquePlaces.slice(index, index + concurrency);
      const enrichedBusinesses = await Promise.all(batch.map(async (place) => {
        const [websiteAnalysis, emailResult] = await Promise.all([
          place.website
            ? analyzeWebsite(place.website)
            : Promise.resolve({ accessible: false, https: false, title: "", metaDescription: "", responseTimeMs: null, reason: "No website listed on Google Places" }),
          place.website
            ? findBusinessEmail(place.website)
            : Promise.resolve({ email: null, status: "not_available" })
        ]);

        const emailDraft = emailResult.email
          ? createEmailDraft({ businessName: place.name, city, category, hasWebsite: Boolean(place.website), website: place.website, analysis: websiteAnalysis })
          : null;

        return {
          ...place,
          websiteStatus: place.website ? "has_website" : "no_website",
          websiteAnalysis,
          email: emailResult.email,
          emailStatus: emailResult.status,
          emailDraft,
          emailSent: false,
          emailSendStatus: sendEmails && !emailResult.email ? "skipped_no_email" : "not_requested"
        };
      }));
      businesses.push(...enrichedBusinesses);
    }

    let emailsSent = 0;
    for (const business of businesses) {
      const emailDraft = business.emailDraft;
      if (sendEmails && business.email && emailsSent < emailLimit) {
        try {
          await sendBrevoEmail({
            to: business.email,
            businessName: business.name,
            subject: emailDraft.subject,
            htmlContent: emailDraft.html,
            textContent: emailDraft.text
          });
          business.emailSent = true;
          business.emailSendStatus = "sent";
          emailsSent += 1;
          const hasMoreCandidates = businesses.slice(businesses.indexOf(business) + 1).some((candidate) => candidate.email);
          if (hasMoreCandidates && emailsSent < emailLimit) {
            await sleep(Math.max(1000, Number(process.env.EMAIL_DELAY_MS || 3000)));
          }
        } catch (error) {
          business.emailSendStatus = "failed";
          business.emailError = error.message;
        }
      } else if (sendEmails && business.email && emailsSent >= emailLimit) {
        business.emailSendStatus = "skipped_limit_reached";
      }
    }

    const withWebsite = businesses.filter((b) => b.websiteStatus === "has_website").length;
    const withoutWebsite = businesses.length - withWebsite;
    const emailsFound = businesses.filter((b) => b.email).length;

    return res.json({
      success: true,
      city,
      category,
      totalFound: businesses.length,
      withWebsite,
      withoutWebsite,
      emailsFound,
      emailsSent,
      emailSendingEnabled: sendEmails,
      note: sendEmails
        ? "Emails were sent only to publicly listed business addresses found on the businesses' websites. Review local anti-spam and privacy requirements before outreach."
        : "Preview mode: no emails were sent. Set sendEmails=true only after reviewing the results and drafts.",
      businesses
    });
  } catch (error) {
    console.error("Lead search error:", error.message);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.publicMessage || "Could not complete the business search.",
      details: process.env.NODE_ENV === "development" ? error.message : undefined
    });
  }
}

module.exports = { findBusinesses, sendEmail };
