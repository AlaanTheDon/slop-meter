

const BANNED_DOMAINS = [
    "expert-advice-online.com",
    "generic-seo-blog.net",
    "content-farm-central.org",
    "ai-generated-news.io",
    "top-10-everything.biz",
    "answer-box-spam.com",
    "quora.com", // Controversial, but often flagged for quality
    "pinterest.com" // Often clutters search results
];

// Helper to check if a URL belongs to a banned domain
function isBanned(url) {
    if (!url) return false;
    try {
        const hostname = new URL(url).hostname;
        return BANNED_DOMAINS.some(domain => hostname.includes(domain));
    } catch (e) {
        return false;
    }
}