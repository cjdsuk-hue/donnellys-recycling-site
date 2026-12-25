// netlify/functions/google-reviews.js
export default async (req, context) => {
  try {
    const API_KEY = process.env.GOOGLE_PLACES_API_KEY;
    if (!API_KEY) {
      return new Response(JSON.stringify({ ok: false, error: "Missing GOOGLE_PLACES_API_KEY" }), {
        status: 400,
        headers: { "content-type": "application/json" },
      });
    }

    const CID_READ_URL = "https://www.google.com/maps?cid=14989160805684334058";
    const WRITE_URL = "https://g.page/r/CerNBThWMgTQEBM/review";

    // Use Places API (New) Text Search with includePureServiceAreaBusinesses: true
    // Legacy findplacefromtext cannot see hidden-address Service Area Businesses.
    const searchRes = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": API_KEY,
        "X-Goog-FieldMask":
          "places.id,places.displayName,places.rating,places.userRatingCount,places.reviews",
      },
      body: JSON.stringify({
        textQuery: "Donnelly's Recycling Nottingham",
        includePureServiceAreaBusinesses: true,
        maxResultCount: 1,
      }),
    });

    const data = await searchRes.json();

    if (!searchRes.ok || !data.places || data.places.length === 0) {
      return new Response(
        JSON.stringify({ ok: false, error: "Place not found", debug: data }),
        {
          status: 404,
          headers: { "content-type": "application/json" },
        }
      );
    }

    const place = data.places[0];
    const reviews = Array.isArray(place.reviews)
      ? place.reviews.slice(0, 6).map((rv) => ({
          author_name: rv.authorAttribution?.displayName || "Customer",
          rating: rv.rating ?? null,
          text: rv.text?.text || rv.originalText?.text || "",
          relative_time_description: rv.relativePublishTimeDescription || "",
        }))
      : [];

    return new Response(
      JSON.stringify({
        ok: true,
        name: place.displayName?.text || "Donnelly's Recycling",
        rating: place.rating ?? null,
        user_ratings_total: place.userRatingCount ?? null,
        url: CID_READ_URL,
        reviews,
        links: {
          read: CID_READ_URL,
          write: WRITE_URL,
        },
      }),
      {
        status: 200,
        headers: {
          "content-type": "application/json",
          "cache-control": "public, max-age=300",
        },
      }
    );
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: String(e) }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
  }
};
