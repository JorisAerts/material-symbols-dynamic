// Which repo files the playground server may serve (the same set scripts/build-site.ts copies).

// The logo (also the favicon), the icon metadata, the core runtime, and per style the name list and
// one module per icon.
export const SERVED = [
  /^logo\.svg$/,
  /^fonts\/metadata\.json$/,
  /^packages\/core\/dist\/[\w.-]+\.(?:js|js\.map)$/,
  /^packages\/(?:outlined|rounded|sharp)\/(?:names\.js|icons\/[a-z0-9_]+\.js)$/,
];

/** Repo-relative path for a request, or null if it is outside what the playground serves. */
export function resolveRequest(pathname: string): string | null {
  if (pathname === '/') return 'playground/index.html';
  let rel: string;
  try {
    rel = decodeURIComponent(pathname).slice(1);
  } catch {
    return null; // malformed percent-encoding
  }
  // The patterns admit no '..', backslash or empty segment, so a match cannot leave ROOT.
  return SERVED.some((re) => re.test(rel)) ? rel : null;
}
