/**
 * Shared Google Places calls via backend.
 * Base: {NEXT_PUBLIC_API_URL}/api/places
 * Always sends source=frontend
 */

const placesBase = () => `${process.env.NEXT_PUBLIC_API_URL}/api/places`;

/**
 * Place autocomplete
 * @param {string} input
 * @param {{ types?: string, components?: string, language?: string, sessiontoken?: string }} [options]
 */
export async function fetchPlacesAutocomplete(input, options = {}) {
  const params = new URLSearchParams({
    source: 'frontend',
    input: input || '',
  });

  if (options.types) params.set('types', options.types);
  if (options.components) params.set('components', options.components);
  if (options.language) params.set('language', options.language);
  if (options.sessiontoken) params.set('sessiontoken', options.sessiontoken);

  const response = await fetch(`${placesBase()}/autocomplete?${params.toString()}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  return response.json();
}

/**
 * Place details
 * @param {string} placeId
 * @param {{ fields?: string, sessiontoken?: string }} [options]
 */
export async function fetchPlaceDetails(placeId, options = {}) {
  const params = new URLSearchParams({
    source: 'frontend',
    place_id: placeId || '',
  });

  if (options.fields) params.set('fields', options.fields);
  if (options.sessiontoken) params.set('sessiontoken', options.sessiontoken);

  const response = await fetch(`${placesBase()}/details?${params.toString()}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  return response.json();
}
