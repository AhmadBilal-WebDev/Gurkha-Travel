import { getGoogleMapsApiKey } from '@/lib/googleMapsKey';

const responseHeaders = {
  'Cache-Control': 'no-store, private',
};

function isEmbedRejected(html) {
  return /rejected your request|not authorized to use this service|ApiNotActivatedMapError|API key not valid|InvalidKeyMapError/i.test(
    html || '',
  );
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const fromLat = searchParams.get('fromLat');
    const fromLng = searchParams.get('fromLng');
    const toLat = searchParams.get('toLat');
    const toLng = searchParams.get('toLng');

    if (!fromLat || !fromLng) {
      return Response.json({ ok: false }, { headers: responseHeaders });
    }

    const apiKey = await getGoogleMapsApiKey();
    const hasDropoff = Boolean(toLat && toLng);
    const embedUrl = hasDropoff
      ? `https://www.google.com/maps/embed/v1/directions?key=${apiKey}&origin=${fromLat},${fromLng}&destination=${toLat},${toLng}`
      : `https://www.google.com/maps/embed/v1/view?key=${apiKey}&center=${fromLat},${fromLng}&zoom=14`;

    const response = await fetch(embedUrl, {
      cache: 'no-store',
      headers: { Accept: 'text/html' },
    });
    const html = await response.text();

    if (!response.ok || isEmbedRejected(html)) {
      return Response.json({ ok: false }, { headers: responseHeaders });
    }

    return Response.json({ ok: true }, { headers: responseHeaders });
  } catch (error) {
    console.error('maps-embed-check:', error?.message || error);
    return Response.json({ ok: false }, { status: 200, headers: responseHeaders });
  }
}
