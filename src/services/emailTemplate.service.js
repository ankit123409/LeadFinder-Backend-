function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function createEmailDraft({ businessName, city, category, hasWebsite, website, analysis }) {
  const name = escapeHtml(businessName);
  const safeCity = escapeHtml(city);
  const safeCategory = escapeHtml(category);
  const sender = escapeHtml(process.env.MAIL_FROM_NAME || "Ankit");
  const portfolio = "https://www.ankitdeveloper.in/";

  const subject = hasWebsite
    ? `A website improvement idea for ${businessName}`
    : `Website idea for ${businessName}`;

  const body = hasWebsite
    ? `I found your business while looking for ${safeCategory} businesses in ${safeCity}. I noticed your website (${escapeHtml(website)}). I build modern, mobile-friendly websites and help businesses improve their online presence, website usability and customer enquiries. If you are open to it, I would be happy to share a few practical suggestions.`
    : `I found your business while looking for ${safeCategory} businesses in ${safeCity}. I couldn't find a website listed for your business in the directory I checked. I build modern, mobile-friendly websites that help customers learn about services and contact businesses. If you are interested, I would be happy to share a few ideas.`;

  const text = `Hi ${businessName},\n\n${body}\n\nPortfolio: ${portfolio}\n\nRegards,\n${process.env.MAIL_FROM_NAME || "Ankit"}\n\nIf you do not want further business-related emails from me, reply with "unsubscribe".`;
  const html = `<p>Hi ${name},</p><p>${body}</p><p><a href="${portfolio}">View my portfolio</a></p><p>Regards,<br>${sender}</p><p style="font-size:12px;color:#666">If you do not want further business-related emails from me, reply with "unsubscribe".</p>`;
  return { subject, text, html };
}

module.exports = { createEmailDraft };
