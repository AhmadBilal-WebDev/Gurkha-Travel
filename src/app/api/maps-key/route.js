import { getGoogleMapsApiKey } from "@/lib/googleMapsKey";

const responseHeaders = {
  "Cache-Control": "no-store, private",
};

export async function GET() {
  try {
    const key = await getGoogleMapsApiKey();
    return Response.json({ key }, { headers: responseHeaders });
  } catch (error) {
    console.error("maps-key:", error?.message || error);
    return Response.json(
      { error: "Unable to retrieve the Maps key" },
      { status: 502, headers: responseHeaders },
    );
  }
}
