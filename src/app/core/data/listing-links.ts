import type { PartnerSite } from '../models';

/** Search dates, guest counts and tracking codes that do not identify the listing. */
const NOISE =
  /^(utm_.+|check_?-?(in|out)(_.+)?|adults|children|infants|pets|guests|rooms|group_.+|no_rooms|req_.+|roomStayQualifier|aid|label|sid|srpvid|ref|source.*|share.*|gclid|fbclid)$/i;

/** Reads a pasted link. Accepts one without "https://" and drops details that do not identify the listing. */
export const parseListingLink = (text: string): URL | null => {
  const trimmed = text.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port) return null;
    if (!url.hostname.includes('.')) return null;
    url.protocol = 'https:';
    url.hash = '';
    for (const key of [...url.searchParams.keys()])
      if (NOISE.test(key)) url.searchParams.delete(key);
    return url;
  } catch {
    return null;
  }
};

/** The site a link belongs to. "airbnb.com.example.net" does not belong to airbnb.com. */
export const siteFor = (url: URL, sites: PartnerSite[]): PartnerSite | undefined =>
  sites.find((s) => s.domains.some((d) => url.hostname === d || url.hostname.endsWith(`.${d}`)));

/** The same listing gives the same key on every domain of its site. */
export const listingKey = (url: URL, site: PartnerSite | undefined): string => {
  const query = [...url.searchParams].map((p) => p.join('=')).sort();
  return [site?.id ?? url.hostname, url.pathname.replace(/\/+$/, '').toLowerCase(), ...query].join(
    '|',
  );
};

/** Turns "https://www.Example.com/hotels" into "example.com". Null when it is not a domain. */
export const cleanDomain = (text: string): string | null => {
  const host = parseListingLink(text)?.hostname.replace(/^www\./, '');
  return host && /^([a-z\d-]+\.)+[a-z][a-z\d-]+$/.test(host) ? host : null;
};
