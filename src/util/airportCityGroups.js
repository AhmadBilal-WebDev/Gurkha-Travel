/** City meta row — GDS "All Airports" entry (e.g. DXB). */
export function isCityMetaAirport(airport) {
  return /^all airports$/i.test(String(airport?.airportName || '').trim());
}

/** Visual kind for icons / badges. */
export function getAirportPlaceKind(airport) {
  if (isCityMetaAirport(airport)) return 'city';
  const name = String(airport?.airportName || '').toLowerCase();
  if (name.includes('bus')) return 'bus';
  return 'airport';
}

function sortAirportsByQuery(a, b, lowerQuery) {
  if (lowerQuery) {
    const aCode = String(a.airportCode || '').toLowerCase();
    const bCode = String(b.airportCode || '').toLowerCase();

    const aExact = aCode === lowerQuery ? 0 : 1;
    const bExact = bCode === lowerQuery ? 0 : 1;
    if (aExact !== bExact) return aExact - bExact;

    const aStarts = aCode.startsWith(lowerQuery) ? 0 : 1;
    const bStarts = bCode.startsWith(lowerQuery) ? 0 : 1;
    if (aStarts !== bStarts) return aStarts - bStarts;
  }

  return String(a.airportName || '').localeCompare(String(b.airportName || ''));
}

/**
 * Nest airports under their city meta row when searching.
 * Exact airport-code matches (e.g. "lhr" → LHR) stay on top.
 * Returns: { kind: 'city', airport, children } | { kind: 'flat', airport }
 */
export function nestAirportsByCity(airports, { enabled = true, query = '' } = {}) {
  const lowerQuery = String(query || '').toLowerCase().trim();

  if (!enabled || !airports?.length) {
    return (airports || [])
      .slice()
      .sort((a, b) => sortAirportsByQuery(a, b, lowerQuery))
      .map((airport) => ({ kind: 'flat', airport }));
  }

  const groups = new Map();
  for (const airport of airports) {
    const key =
      String(airport.cityCode || airport.airportCode || '')
        .toUpperCase()
        .trim() || String(airport.airportCode || '');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(airport);
  }

  const exactMatch = lowerQuery
    ? airports.find(
        (a) =>
          String(a.airportCode || '').toLowerCase() === lowerQuery &&
          !isCityMetaAirport(a)
      )
    : null;

  const rows = [];

  // Exact code match always first (e.g. LHR when typing "lhr")
  if (exactMatch) {
    rows.push({ kind: 'flat', airport: exactMatch });
  }

  const groupEntries = Array.from(groups.entries()).sort(([, listA], [, listB]) => {
    if (!lowerQuery) return 0;
    const aHasExact = listA.some(
      (a) => String(a.airportCode || '').toLowerCase() === lowerQuery
    );
    const bHasExact = listB.some(
      (a) => String(a.airportCode || '').toLowerCase() === lowerQuery
    );
    if (aHasExact !== bHasExact) return aHasExact ? -1 : 1;
    return 0;
  });

  for (const [, list] of groupEntries) {
    const cityMeta = list.find(isCityMetaAirport);
    const children = list
      .filter((a) => !isCityMetaAirport(a))
      .filter((a) => !exactMatch || a.airportCode !== exactMatch.airportCode)
      .sort((a, b) => sortAirportsByQuery(a, b, lowerQuery));

    if (cityMeta && children.length > 0) {
      rows.push({ kind: 'city', airport: cityMeta, children });
      continue;
    }

    if (cityMeta && children.length === 0) {
      rows.push({ kind: 'city', airport: cityMeta, children: [] });
      continue;
    }

    list
      .filter((a) => !exactMatch || a.airportCode !== exactMatch.airportCode)
      .sort((a, b) => sortAirportsByQuery(a, b, lowerQuery))
      .forEach((airport) => rows.push({ kind: 'flat', airport }));
  }

  return rows;
}
