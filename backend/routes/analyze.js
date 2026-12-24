const express = require('express');
const router = express.Router();

// Constants for heuristics
const SUSPICIOUS_TLDS = [
    '.xyz', '.tk', '.ru', '.ml', '.ga', '.cf', '.gq', '.top', '.pw',
    '.biz', '.info', '.click', '.date', '.loan', '.men', '.online', '.site', '.win'
];
const SHORTENER_DOMAINS = [
    'bit.ly', 't.co', 'tinyurl.com', 'is.gd', 'buff.ly', 'ow.ly',
    'rebrand.ly', 'goo.gl', 't.ly', 'bit.do'
];
const KNOWN_BRANDS = [
    'paypal', 'microsoft', 'apple', 'amazon', 'google', 'facebook',
    'instagram', 'twitter', 'netflix', 'spotify', 'bankofamerica',
    'chase', 'wellsfargo', 'hsbc', 'binance', 'coinbase'
];
const OFFICIAL_BRAND_DOMAINS = {
    paypal: ['paypal.com', 'paypal.me'],
    microsoft: ['microsoft.com', 'live.com', 'office.com', 'outlook.com', 'microsoftonline.com'],
    apple: ['apple.com', 'icloud.com'],
    amazon: ['amazon.com', 'amazon.co.uk', 'amazon.in', 'amazonaws.com', 'amzn.to'],
    google: ['google.com', 'google.co.uk', 'google.co.in', 'gmail.com', 'youtube.com', 'googleapis.com'],
    facebook: ['facebook.com', 'fb.com', 'fb.me'],
    instagram: ['instagram.com'],
    twitter: ['twitter.com', 'x.com', 'twimg.com'],
    netflix: ['netflix.com'],
    spotify: ['spotify.com'],
    bankofamerica: ['bankofamerica.com'],
    chase: ['chase.com'],
    wellsfargo: ['wellsfargo.com'],
    hsbc: ['hsbc.com', 'hsbc.co.uk'],
    binance: ['binance.com', 'binance.us'],
    coinbase: ['coinbase.com']
};
const SUSPICIOUS_KEYWORDS = [
    'login', 'secure', 'account', 'verify', 'update', 'auth', 'confirm',
    'wallet', 'signin', 'password', 'billing', 'support', 'recovery', 'validate'
];
const REDIRECT_PARAMS = ['url', 'redirect', 'next', 'dest', 'destination', 'continue', 'return'];
const TRUSTED_PLATFORMS = [
    'youtube.com', 'instagram.com', 'tiktok.com', 'x.com', 'twitter.com',
    'telegram.org', 't.me', 'discord.com', 'reddit.com', 'github.com',
    'linkedin.com', 'facebook.com', 'google.com', 'microsoft.com', 'apple.com',
    'netflix.com', 'spotify.com', 'amazon.com', 'paypal.com'
];
const TRUSTED_HOSTING_PROVIDERS = [
    'github.io', 'vercel.app', 'netlify.app', 'pages.dev', 'azurewebsites.net', 'amazonaws.com'
];
const TWO_PART_TLDS = new Set([
    'co.uk', 'org.uk', 'gov.uk', 'ac.uk', 'co.in', 'net.in', 'org.in',
    'com.au', 'net.au', 'org.au', 'co.jp', 'com.br', 'co.nz'
]);
const SUSPICIOUS_FILE_EXTENSIONS = ['.exe', '.scr', '.bat', '.cmd', '.msi', '.vbs', '.js', '.jar', '.apk', '.ps1'];
const STANDARD_PORTS = new Set(['', '80', '443']);

const HAS_SCHEME_REGEX = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//;
const DANGEROUS_SCHEME_REGEX = /^(javascript|data|vbscript|file):/i;
const IPV4_REGEX = /^(\d{1,3}\.){3}\d{1,3}$/;

// Exact domain or true subdomain match (prevents evil-google.com spoofing google.com)
function isHostMatch(hostname, domain) {
    return hostname === domain || hostname.endsWith(`.${domain}`);
}

function isValidIPv4(hostname) {
    if (!IPV4_REGEX.test(hostname)) return false;
    return hostname.split('.').every((octet) => {
        const num = Number(octet);
        return num >= 0 && num <= 255;
    });
}

function isIPv6(hostname) {
    return hostname.startsWith('[') && hostname.endsWith(']');
}

function getMainDomainLabel(hostname) {
    const labels = hostname.split('.').filter(Boolean);
    if (labels.length === 0) return '';
    if (labels.length === 1) return labels[0];

    const lastTwo = labels.slice(-2).join('.');
    if (labels.length >= 3 && TWO_PART_TLDS.has(lastTwo)) {
        return labels[labels.length - 3];
    }
    return labels[labels.length - 2];
}

// Normalize common visual lookalike substitutions (e.g., paypa1 -> paypal, rn -> m)
function normalizeConfusables(str) {
    return str
        .toLowerCase()
        .replace(/rn/g, 'm')
        .replace(/vv/g, 'w')
        .replace(/0/g, 'o')
        .replace(/[1l|]/g, 'i')
        .replace(/3/g, 'e')
        .replace(/4/g, 'a')
        .replace(/5/g, 's')
        .replace(/8/g, 'b');
}

function levenshtein(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;

    const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    const curr = new Array(b.length + 1);

    for (let i = 1; i <= a.length; i++) {
        curr[0] = i;
        for (let j = 1; j <= b.length; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
        }
        for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
    }
    return prev[b.length];
}

// Helper to calculate Shannon entropy of a string
function getEntropy(str) {
    if (!str) return 0;
    const frequencies = {};
    for (const char of str) {
        frequencies[char] = (frequencies[char] || 0) + 1;
    }
    let entropy = 0;
    for (const char in frequencies) {
        const p = frequencies[char] / str.length;
        entropy -= p * Math.log2(p);
    }
    return entropy;
}

function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

router.post('/', (req, res) => {
    const rawInput = req.body?.url;

    if (typeof rawInput !== 'string' || !rawInput.trim()) {
        return res.status(400).json({ error: 'A valid URL string is required' });
    }

    const url = rawInput.trim();
    const lowerUrl = url.toLowerCase();

    if (url.length > 2048) {
        return res.status(400).json({ error: 'URL exceeds maximum allowed length (2048 characters)' });
    }

    let riskScore = 0;
    const threats = [];

    // --- 1. Protocol Checks ---
    const isDangerousScheme = DANGEROUS_SCHEME_REGEX.test(url);
    const hasHttpScheme = lowerUrl.startsWith('http://');
    const hasHttpsScheme = lowerUrl.startsWith('https://');
    const hasOtherScheme = !isDangerousScheme && !hasHttpScheme && !hasHttpsScheme && HAS_SCHEME_REGEX.test(url);

    if (isDangerousScheme) {
        riskScore += 90;
        threats.push({
            type: 'Dangerous URI Scheme',
            severity: 'critical',
            description: 'This link uses an executable or embedded scheme (such as javascript: or data:).',
            whyItMatters: 'These schemes can run malicious code or render fake login pages directly inside your browser.'
        });
    } else if (hasOtherScheme) {
        riskScore += 30;
        threats.push({
            type: 'Unusual Protocol',
            severity: 'high',
            description: 'The URL uses a non-standard web protocol instead of HTTPS.',
            whyItMatters: 'Unexpected protocols may trigger unsafe downloads or redirect you to unverified services.'
        });
    } else if (hasHttpScheme) {
        riskScore += 25;
        threats.push({
            type: 'Unsecured Connection',
            severity: 'high',
            description: 'This site uses unencrypted HTTP instead of HTTPS.',
            whyItMatters: 'Anything you type (passwords, credit cards) can be intercepted by anyone on the same network.'
        });
    } else if (!hasHttpsScheme) {
        riskScore += 10;
        threats.push({
            type: 'Missing Security Protocol',
            severity: 'low',
            description: 'The URL did not explicitly specify https://. Analysis assumed HTTPS.',
            whyItMatters: 'Always confirm the address bar shows a secure HTTPS connection before entering sensitive data.'
        });
    }

    // --- 2. Structural Checks ---
    if (url.length > 100) {
        riskScore += 10;
        threats.push({
            type: 'Excessive Length',
            severity: 'low',
            description: 'The URL is unusually long.',
            whyItMatters: 'Very long links are often used to hide suspicious parts of the address from view.'
        });
    }

    const repeatedSpecialChars = /([^a-zA-Z0-9])\1{2,}/; // 3+ repeated non-alphanumeric chars (e.g., ---, ...)
    if (repeatedSpecialChars.test(url)) {
        riskScore += 15;
        threats.push({
            type: 'Suspicious Formatting',
            severity: 'medium',
            description: 'The URL contains repeated special characters (e.g., "---" or "...").',
            whyItMatters: 'Unusual character patterns are often used to bypass security filters or mimic legitimate sites.'
        });
    }

    // --- 3. Domain Analysis ---
    let hostname = '';
    let isTrustedPlatform = false;
    let parsedUrl = null;

    if (!isDangerousScheme) {
        try {
            const candidate = HAS_SCHEME_REGEX.test(url) ? url : `https://${url}`;
            if (/\s/.test(candidate)) {
                throw new Error('URL contains whitespace');
            }
            parsedUrl = new URL(candidate);
            hostname = parsedUrl.hostname.toLowerCase();

            if (!hostname) {
                throw new Error('Missing hostname');
            }

            const isIp = isValidIPv4(hostname) || isIPv6(hostname);
            if (!isIp && !hostname.includes('.') && hostname !== 'localhost') {
                throw new Error('Hostname lacks a valid domain extension');
            }

            // Platform Awareness (strict domain/subdomain match)
            isTrustedPlatform = TRUSTED_PLATFORMS.some((d) => isHostMatch(hostname, d));

            // --- Deceptive @ Symbol Check ---
            const hasUserInfo = Boolean(parsedUrl.username || parsedUrl.password);
            const isTelegramRouting = isHostMatch(hostname, 'telegram.org') || isHostMatch(hostname, 't.me');
            const hasLegitSocialAt = (isTrustedPlatform && url.includes('/@')) || (isTelegramRouting && url.includes('#@'));

            if (hasUserInfo) {
                riskScore += 50;
                threats.push({
                    type: 'Credential Obfuscation (@)',
                    severity: 'critical',
                    description: 'The URL uses the @ symbol to hide the real destination domain.',
                    whyItMatters: 'Attackers use this to make a link look like "paypal.com@scam-site.com". Your browser ignores everything before the @ and goes directly to the scam site.'
                });
            } else if (url.includes('@') && !hasLegitSocialAt) {
                riskScore += 20;
                threats.push({
                    type: 'Suspicious Character (@)',
                    severity: 'high',
                    description: 'Found an @ symbol in a potentially deceptive context.',
                    whyItMatters: 'Unless you are visiting a social media profile, the @ symbol is rarely used and often indicates an attempt to confuse security scanners.'
                });
            }

            // Query param open-redirect check
            const params = parsedUrl.searchParams;
            const foundRedirects = [];
            REDIRECT_PARAMS.forEach((p) => {
                if (params.has(p)) {
                    const value = params.get(p) || '';
                    const looksExternal = HAS_SCHEME_REGEX.test(value) || value.startsWith('//');
                    const penalty = isTrustedPlatform ? (looksExternal ? 6 : 2) : (looksExternal ? 15 : 8);
                    riskScore += penalty;
                    if (!isTrustedPlatform || looksExternal) {
                        foundRedirects.push(p);
                    }
                }
            });

            if (foundRedirects.length > 0) {
                threats.push({
                    type: 'Redirection Parameter',
                    severity: 'medium',
                    description: `Found potential redirect parameter${foundRedirects.length > 1 ? 's' : ''}: ${foundRedirects.map((p) => `"${p}"`).join(', ')}.`,
                    whyItMatters: 'Phishers often use "open redirects" to send you from a familiar site to a fake one.'
                });
            }
        } catch {
            riskScore += 50;
            threats.push({
                type: 'Malformed URL',
                severity: 'high',
                description: 'The URL structure is invalid or corrupt.',
                whyItMatters: 'Legitimate websites always use standard, valid URL structures.'
            });
        }
    }

    if (hostname) {
        const isIp = isValidIPv4(hostname) || isIPv6(hostname);

        // IP Check
        if (isIp) {
            riskScore += 45;
            threats.push({
                type: 'Raw IP Address',
                severity: 'critical',
                description: 'The URL uses a numerical IP address instead of a domain name.',
                whyItMatters: 'Legitimate websites almost always use domain names (like google.com). Raw IP addresses are a major red flag used to hide identity.'
            });
        }

        // Homograph / Punycode check
        if (hostname.includes('xn--')) {
            riskScore += 45;
            threats.push({
                type: 'Visual Spoofing (Homograph)',
                severity: 'critical',
                description: 'The domain uses punycode characters that can imitate normal letters.',
                whyItMatters: 'Attackers register look-alike domains using international characters to appear identical to trusted sites.'
            });
        }

        // TLD Check
        const tldMatch = SUSPICIOUS_TLDS.find((tld) => hostname.endsWith(tld));
        if (tldMatch) {
            riskScore += 20;
            threats.push({
                type: 'High-Risk Domain Extension',
                severity: 'high',
                description: `The site uses a "${tldMatch}" extension, which is frequently used for scams.`,
                whyItMatters: 'Cheap or free domain extensions are preferred by attackers because they can be registered anonymously and in bulk.'
            });
        }

        // Shortener Check (strict domain/subdomain match to avoid matching "microsoft.com" on "t.co")
        if (SHORTENER_DOMAINS.some((d) => isHostMatch(hostname, d))) {
            riskScore += 20;
            threats.push({
                type: 'URL Shortener Detected',
                severity: 'medium',
                description: 'The link uses a shortening service to hide its final destination.',
                whyItMatters: 'While common, phishers use shorteners to prevent you from seeing where the link actually goes before you click.'
            });
        }

        // Subdomain Check
        if (!isIp) {
            const labels = hostname.split('.').filter(Boolean);
            const isTrustedProvider = TRUSTED_HOSTING_PROVIDERS.some((p) => isHostMatch(hostname, p));

            if (labels.length > 4 && !isTrustedProvider) {
                riskScore += 25;
                threats.push({
                    type: 'Excessive Subdomains',
                    severity: 'high',
                    description: 'The URL has an unusually high number of subdomains.',
                    whyItMatters: 'Attackers create long subdomains like "paypal.secure-login.com.verify.xyz" to push the real domain off the screen.'
                });
            }

            // Randomness/Entropy Check on actual registrable domain label (not "www")
            const mainPart = getMainDomainLabel(hostname);
            if (mainPart.length > 10 && getEntropy(mainPart) > 3.8) {
                riskScore += 20;
                threats.push({
                    type: 'Randomized Domain',
                    severity: 'medium',
                    description: 'The domain name appears to be randomly generated.',
                    whyItMatters: 'Legitimate brands use readable names. Random strings are often used by automated systems to create thousands of temporary scam sites.'
                });
            }
        }

        // Brand Impersonation & Typosquatting (official domain match + label & confusable check)
        const hostLabels = hostname.split('.').filter(Boolean);
        const mainLabel = getMainDomainLabel(hostname);
        const normalizedMain = normalizeConfusables(mainLabel);

        KNOWN_BRANDS.forEach((brand) => {
            const officialDomains = OFFICIAL_BRAND_DOMAINS[brand] || [`${brand}.com`, `${brand}.net`, `${brand}.org`];
            const isOfficial = officialDomains.some((d) => isHostMatch(hostname, d));
            if (isOfficial) return;

            const mentionsBrand = hostLabels.some(
                (label) =>
                    label === brand ||
                    label.startsWith(`${brand}-`) ||
                    label.endsWith(`-${brand}`) ||
                    label.includes(`-${brand}-`) ||
                    (brand.length >= 6 && label.includes(brand))
            );

            if (mentionsBrand) {
                riskScore += 35;
                threats.push({
                    type: 'Brand Impersonation',
                    severity: 'critical',
                    description: `The domain references "${brand}" but does not match an official ${brand} domain.`,
                    whyItMatters: 'This is a common phishing tactic—tricking you into trusting a link by embedding a familiar brand name in the address.'
                });
                return;
            }

            // Typosquatting / lookalike check on the main domain label
            if (brand.length >= 5 && mainLabel.length >= 4 && Math.abs(mainLabel.length - brand.length) <= 1) {
                const normalizedBrand = normalizeConfusables(brand);
                const isLookalike =
                    (normalizedMain === normalizedBrand && mainLabel !== brand) ||
                    (brand.length >= 6 && levenshtein(mainLabel, brand) === 1);

                if (isLookalike) {
                    riskScore += 40;
                    threats.push({
                        type: 'Typosquatting / Lookalike Domain',
                        severity: 'critical',
                        description: `The domain "${mainLabel}" closely mimics the brand "${brand}".`,
                        whyItMatters: 'Attackers swap similar-looking letters or numbers (like "1" for "l", "0" for "o", or "rn" for "m") to fool quick glances.'
                    });
                }
            }
        });

        // Excessive hyphens in main domain label (e.g. secure-login-update-now.com)
        const hyphenCount = (mainLabel.match(/-/g) || []).length;
        if (hyphenCount >= 3 && !isTrustedPlatform) {
            riskScore += 15;
            threats.push({
                type: 'Excessive Domain Hyphens',
                severity: 'medium',
                description: `The domain contains ${hyphenCount} hyphens, which is uncommon for legitimate brands.`,
                whyItMatters: 'Phishing sites often chain multiple words with hyphens to mimic official security portals.'
            });
        }

        // Non-standard port check
        if (parsedUrl?.port && !STANDARD_PORTS.has(parsedUrl.port)) {
            riskScore += 15;
            threats.push({
                type: 'Non-Standard Port',
                severity: 'medium',
                description: `The URL connects to an unusual port (:${parsedUrl.port}).`,
                whyItMatters: 'Public websites normally use standard ports (80/443). Unusual ports can point to temporary phishing kits or exposed panels.'
            });
        }

        // Suspicious executable/archive download path on untrusted sites
        if (parsedUrl?.pathname && !isTrustedPlatform) {
            const lowerPath = parsedUrl.pathname.toLowerCase();
            const matchedExt = SUSPICIOUS_FILE_EXTENSIONS.find((ext) => lowerPath.endsWith(ext));
            if (matchedExt) {
                const hasDoubleExt = /\.(pdf|doc|docx|xls|xlsx|jpg|png|txt)\.[a-z0-9]{2,4}$/i.test(lowerPath);
                riskScore += hasDoubleExt ? 35 : 20;
                threats.push({
                    type: hasDoubleExt ? 'Disguised File Download' : 'Executable File Link',
                    severity: hasDoubleExt ? 'critical' : 'high',
                    description: hasDoubleExt
                        ? `The link disguises a "${matchedExt}" file behind a document extension.`
                        : `The link points directly to a potentially unsafe "${matchedExt}" file.`,
                    whyItMatters: 'Opening executable or script files from unknown links is a common way malware is installed.'
                });
            }
        }
    }

    // Excessive percent-encoding obfuscation
    const encodedMatches = url.match(/%[0-9a-fA-F]{2}/g) || [];
    if (encodedMatches.length >= 6 && !isTrustedPlatform) {
        riskScore += 15;
        threats.push({
            type: 'Heavy URL Encoding',
            severity: 'medium',
            description: `The URL contains ${encodedMatches.length} encoded character sequences (%XX).`,
            whyItMatters: 'Heavy percent-encoding can be used to obscure suspicious keywords or evade automated filters.'
        });
    }

    // --- 4. Content/Keyword Analysis ---
    const foundKeywords = [];
    SUSPICIOUS_KEYWORDS.forEach((kw) => {
        const kwRegex = new RegExp(`(^|[^a-z0-9])${escapeRegex(kw)}([^a-z0-9]|$)`, 'i');
        if (kwRegex.test(lowerUrl)) {
            const penalty = isTrustedPlatform ? 1 : 8;
            foundKeywords.push(kw);
            riskScore += penalty;
        }
    });

    if (foundKeywords.length > 0 && !(isTrustedPlatform && foundKeywords.length === 1)) {
        const preview = foundKeywords.slice(0, 4).join(', ');
        threats.push({
            type: 'Urgency/Action Keywords',
            severity: isTrustedPlatform ? 'low' : 'medium',
            description: `The URL contains sensitive terms: ${preview}${foundKeywords.length > 4 ? '...' : ''}.`,
            whyItMatters: 'Scammers use words like "verify", "login", or "wallet" to create urgency and trick users into entering credentials.'
        });
    }

    // Final Scoring Logic
    riskScore = Math.max(0, Math.min(Math.round(riskScore), 100));

    let status = 'Safe';
    if (riskScore >= 75) {
        status = 'Dangerous';
    } else if (riskScore >= 35) {
        status = 'Suspicious';
    }

    // Determine meaningful confidence score
    const substantiveThreats = threats.filter((t) => t.severity !== 'low');
    let confidence;

    if (threats.length === 0) {
        status = 'Safe';
        riskScore = 0;
        confidence = 98;
        threats.push({
            type: 'No Threats Detected',
            severity: 'low',
            description: 'The URL passed all heuristic security checks.',
            whyItMatters: 'We analyzed the structure, domain, and behavior of this link and found no common phishing patterns.'
        });
    } else if (status === 'Safe' && substantiveThreats.length === 0) {
        confidence = Math.max(85, 96 - threats.length * 3);
    } else {
        confidence = 55 + threats.length * 8;
        if (threats.some((t) => t.severity === 'critical')) confidence += 20;
        else if (threats.some((t) => t.severity === 'high')) confidence += 10;
        confidence = Math.min(confidence, 99);
    }

    res.json({
        url,
        hostname: hostname || null,
        protocol: isDangerousScheme
            ? url.split(':')[0].toLowerCase()
            : parsedUrl
              ? parsedUrl.protocol.replace(':', '')
              : null,
        riskScore,
        confidence,
        status,
        threats,
        timestamp: new Date().toISOString()
    });
});

module.exports = router;

