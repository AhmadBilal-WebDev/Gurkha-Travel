/** Join guest/name/ref fields into one searchable lowercase string. */
export function normalizeSearchValue(...parts) {
  return parts
    .flatMap((part) => (Array.isArray(part) ? part : [part]))
    .filter(
      (part) =>
        part != null &&
        String(part).trim() !== "" &&
        String(part).trim() !== "-",
    )
    .map((part) => String(part).toLowerCase().trim())
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function groupMatchesQuery(haystack, query) {
  if (!haystack) return false;
  // Partial match: "waqas", "med", "mmad" etc.
  if (haystack.includes(query)) return true;

  // Multi-word: each word must appear somewhere (e.g. "muhammad waqas")
  const words = query.split(" ").filter(Boolean);
  if (words.length <= 1) return false;
  return words.every((word) => haystack.includes(word));
}

/**
 * Dashboard booking search: any substring across all provided fields matches.
 * "waqas" or "med" both match names/refs that contain those letters.
 *
 * Pass each logical field group as its own argument (or array):
 * matchesSearchQuery(q, [first, last, title], bookingRef, hotelName)
 */
export function matchesSearchQuery(query, ...fieldGroups) {
  const q = String(query || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  if (!q) return true;

  const haystack = normalizeSearchValue(
    ...fieldGroups.flatMap((group) => (Array.isArray(group) ? group : [group])),
  );
  return groupMatchesQuery(haystack, q);
}
