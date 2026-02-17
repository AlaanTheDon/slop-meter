console.log("⚡ AI Slop Meter: Active");

// --- 1. CONFIG & SETTINGS ---
let STRICT_MODE = false;
let BAN_FARMS = true;

// Load settings
chrome.storage.local.get(['strictMode', 'banFarms'], (data) => {
    STRICT_MODE = data.strictMode || false;
    BAN_FARMS = data.banFarms !== false;
});

// --- 2. BLACKLIST ---
const BANNED_DOMAINS = [
    "expert-advice-online.com", "generic-seo-blog.net", "content-farm-central.org",
    "top-10-everything.biz", "answer-box-spam.com", "quora.com", "pinterest.com",
    "wikihow.com", "buzzfeed.com", "medium.com" // Medium is often 50/50, but good to flag in strict mode
];

function isBanned(url) {
    if (!url) return false;
    try {
        const hostname = new URL(url).hostname;
        return BANNED_DOMAINS.some(domain => hostname.includes(domain));
    } catch (e) { return false; }
}

// --- 3. AI ENGINE (Gemini Nano) ---
let aiSession = null;

async function initAI() {
    if (!window.ai || !window.ai.languageModel) return false;
    try {
        const caps = await window.ai.languageModel.capabilities();
        if (caps.available === 'no') return false;
        
        aiSession = await window.ai.languageModel.create({
            systemPrompt: "Analyze text. Rate 0-100 (Human=High, AI=Low). Return JSON {score, reason}."
        });
        return true;
    } catch (e) { return false; }
}

// --- 4. THE NEW "HARSH" MATH ENGINE ---
function analyzeWithHeuristics(text, title = "") {
    if (!text || text.length < 30) return { score: 50, reason: "Too Short" };

    const lowerText = text.toLowerCase();
    
    // BASELINE SCORE:
    let score = 85; 

    // --- A. THE PENALTIES (Pushing down to Slop) ---
    
    // 1. Buzzwords (The "Delve" Tax)
    const AI_BUZZWORDS = [
        "delve", "tapestry", "landscape", "testament", "realm", "unwavering",
        "crucial", "underscore", "dive in", "comprehensive", "bustling",
        "transformative", "paradigm", "leverage", "foster", "nuanced",
        "vibrant", "vital", "orchestrate", "game-changer", "unleash", "elevate",
        "dynamic", "evolving", "realm of"
    ];

    let buzzwordHits = 0;
    let hitWords = [];
    AI_BUZZWORDS.forEach(word => {
        if (lowerText.includes(word)) {
            buzzwordHits++;
            hitWords.push(word);
        }
    });

    // Massive penalty for buzzwords in Strict Mode
    const penaltyPerWord = STRICT_MODE ? 20 : 15;
    score -= (buzzwordHits * penaltyPerWord);

    // 2. The "Listicle" Penalty (Titles starting with numbers)
    if (/^\d+\s+(best|top|ways|tips|reasons|steps)/.test(title.toLowerCase())) {
        score -= 15;
    }

    // --- B. THE BONUSES (Earning Humanity) ---

    // 1. "I" Statements (Personal Experience)
    // AI avoids "I" unless told to write a story.
    const personalPronouns = [" i ", " me ", " my ", " we ", " our "];
    if (personalPronouns.some(p => lowerText.includes(p))) {
        score += 15; // Big bonus for human voice
    }

    // 2. "Messy" Language (Contractions & Conversational markers)
    
    const humanMarkers = ["actually", "honestly", "basically", "literally", "don't", "can't", "won't", "stuff", "thing"];
    let markerCount = 0;
    humanMarkers.forEach(m => { if (lowerText.includes(m)) markerCount++; });
    
    if (markerCount > 0) score += (markerCount * 5);

    // 3. Variance (Standard Deviation)

    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 10);
    if (sentences.length >= 2) {
        const lengths = sentences.map(s => s.trim().split(/\s+/).length);
        const avgLength = lengths.reduce((a, b) => a + b, 0) / lengths.length;
        const variance = lengths.reduce((sum, len) => sum + Math.pow(len - avgLength, 2), 0) / lengths.length;
        const stdDev = Math.sqrt(variance);

        if (stdDev > 10) score += 10; // Chaotic/Human
        if (stdDev < 5) score -= 20;  // Robotic/AI
    }

    // --- C. FINAL CALCULATIONS ---
    score = Math.max(10, Math.min(99, Math.floor(score)));
    
    let reason = "Neutral / Unsure";
    if (buzzwordHits > 0) reason = `Buzzwords: "${hitWords.slice(0, 2).join(', ')}"`;
    else if (score < 50) reason = "Robotic & Generic";
    else if (score > 80) reason = "Personal & Varied";

    return { score, reason, method: STRICT_MODE ? "Strict Heuristics" : "Heuristics" };
}

async function analyzeText(text, title) {
    // Try Gemini Nano
    if (aiSession) {
        try {
            const response = await aiSession.prompt(`Analyze this: "${text}"`);
            const cleanJson = response.replace(/```json|```/g, '').trim();
            const result = JSON.parse(cleanJson);
            return { ...result, method: "Gemini Nano" };
        } catch (e) {}
    } 
    // Fallback to Math
    return analyzeWithHeuristics(text, title);
}

// --- 5. MAIN LOOPS ---
async function processResults() {
    const results = document.querySelectorAll('div.g, div[data-hveid]');

    for (const result of results) {
        if (result.getAttribute('data-slop-checked') === 'true') continue;

        const titleElement = result.querySelector('h3');
        const linkElement = result.querySelector('a');
        const snippetElement = result.querySelector('.VwiC3b, .OneBar, .bw1eUb, span em');

        if (titleElement && snippetElement) {
            // REMOVE OLD BADGES (Fixes double-badge bug)
            titleElement.querySelectorAll('.slop-badge').forEach(b => b.remove());

            result.setAttribute('data-slop-checked', 'true');

            // Domain Check
            if (BAN_FARMS && linkElement && isBanned(linkElement.href)) {
                injectBadge(titleElement, { score: 10, reason: "Banned Domain", method: "Blacklist" });
                continue;
            }

            // Text Analysis
            const text = snippetElement.innerText;
            const title = titleElement.innerText;
            
            // Render "Scanning" badge
            const badge = document.createElement('span');
            badge.className = 'slop-badge';
            badge.innerText = '✨';
            badge.style.opacity = '0.5';
            titleElement.prepend(badge);

            // Run Analysis
            const analysis = await analyzeText(text, title);
            badge.remove();
            injectBadge(titleElement, analysis);
        }
    }
}

function injectBadge(target, analysis) {
    const badge = document.createElement('span');
    badge.className = 'slop-badge';
    
    if (analysis.score > 84) { // Raised bar for "Human" green
        badge.classList.add('human');
        badge.innerText = `👤 ${analysis.score}%`;
    } else if (analysis.score < 60) { // Raised threshold for "Slop"
        badge.classList.add('slop');
        badge.innerText = `🤖 ${analysis.score}%`;
        
        chrome.storage.local.get(['slopBlockedCount'], (data) => {
            chrome.storage.local.set({ slopBlockedCount: (data.slopBlockedCount || 0) + 1 });
        });
    } else {
        badge.classList.add('sus');
        badge.innerText = `⚠️ ${analysis.score}%`;
    }
    
    badge.title = `Method: ${analysis.method}\nReason: ${analysis.reason}`;
    target.prepend(badge);
}

// Start
initAI().then(() => {
    processResults();
    setInterval(processResults, 1000);
});