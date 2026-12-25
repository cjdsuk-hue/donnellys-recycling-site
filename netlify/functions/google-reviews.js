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

    async function fetchDetails(placeId) {
      const detailsUrl =
        "https://maps.googleapis.com/maps/api/place/details/json" +
        "?place_id=" + encodeURIComponent(placeId) +
        "&fields=name,rating,user_ratings_total,reviews,url" +
        "&key=" + encodeURIComponent(API_KEY);
      const res = await fetch(detailsUrl);
      return await res.json();
    }

    async function findPlaceIdByName() {
      const query = "Donnelly's Recycling Nottingham";
      const findUrl =
        "https://maps.googleapis.com/maps/api/place/findplacefromtext/json" +
        "?input=" + encodeURIComponent(query) +
        "&inputtype=textquery" +
        "&fields=place_id,name,formatted_address" +
        "&key=" + encodeURIComponent(API_KEY);
      const res = await fetch(findUrl);
      const json = await res.json();
      const cand = (json && json.candidates && json.candidates[0]) || null;
      return { placeId: cand?.place_id || null, debug: json };
    }

    let detailsJson = null;
    let placeId = process.env.GOOGLE_PLACE_ID || null;

    // 1) Try env GOOGLE_PLACE_ID first if set
    if (placeId) {
      detailsJson = await fetchDetails(placeId);
    }

    // 2) If missing or invalid (e.g. NOT_FOUND after SAB switch), auto-search by name
    if (!detailsJson || detailsJson.status !== "OK" || !detailsJson.result) {
      const lookup = await findPlaceIdByName();
      if (!lookup.placeId) {
        return new Response(JSON.stringify({ ok: false, error: "Place not found", debug: lookup.debug }), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      }
      placeId = lookup.placeId;
      detailsJson = await fetchDetails(placeId);
    }

    if (!detailsJson || detailsJson.status !== "OK" || !detailsJson.result) {
      return new Response(JSON.stringify({ ok: false, error: "Place details error", debug: detailsJson }), {
        status: 502,
        headers: { "content-type": "application/json" },
      });
    }

    const r = detailsJson.result;
    const reviews = Array.isArray(r.reviews)
      ? r.reviews.slice(0, 6).map((rv) => ({
          author_name: rv.author_name || "Customer",
          rating: rv.rating || null,
          text: rv.text || "",
          relative_time_description: rv.relative_time_description || "",
        }))
      : [];

    return new Response(
      JSON.stringify({
        ok: true,
        name: r.name || "Donnelly's Recycling",
        rating: r.rating ?? null,
        user_ratings_total: r.user_ratings_total ?? null,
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
