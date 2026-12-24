const HAS_SCHEME_REGEX = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//;
const DANGEROUS_SCHEME_REGEX = /^(javascript|data|vbscript|file):/i;
const IPV4_REGEX = /^(\d{1,3}\.){3}\d{1,3}$/;

export function isValidScanUrl(input) {
  if (typeof input !== 'string') return false;
  const trimmed = input.trim();
  if (trimmed.length < 3 || trimmed.length > 2048) return false;
  if (/\s/.test(trimmed)) return false;

  // Allow users to submit dangerous URI schemes so the analyzer can flag them
  if (DANGEROUS_SCHEME_REGEX.test(trimmed)) return true;

  try {
    const candidate = HAS_SCHEME_REGEX.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(candidate);
    const hostname = parsed.hostname;
    if (!hostname) return false;

    const isIpv4 =
      IPV4_REGEX.test(hostname) &&
      hostname.split('.').every((octet) => Number(octet) >= 0 && Number(octet) <= 255);
    const isIpv6 = hostname.startsWith('[') && hostname.endsWith(']');

    return isIpv4 || isIpv6 || hostname === 'localhost' || (hostname.includes('.') && !hostname.includes('..'));
  } catch {
    return false;
  }
}

export function getSafeExternalHref(url) {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed || DANGEROUS_SCHEME_REGEX.test(trimmed)) return null;

  try {
    const candidate = HAS_SCHEME_REGEX.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function getAnalyzeEndpoint() {
  const configured = import.meta.env.VITE_API_URL?.trim();
  if (configured) {
    return `${configured.replace(/\/+$/, '')}/api/analyze`;
  }
  return import.meta.env.DEV ? '/api/analyze' : 'https://hexaphish.onrender.com/api/analyze';
}
