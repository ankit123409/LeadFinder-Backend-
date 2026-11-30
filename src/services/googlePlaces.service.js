const axios = require("axios");

async function searchPlaces({ city, category, maxResults }) {
  const url = "https://places.googleapis.com/v1/places:searchText";
  const results = [];
  let pageToken;

  // Places Text Search returns at most 20 results per page. Fetch another page when available.
  while (results.length < maxResults) {
    const body = { textQuery: `${category} in ${city}`, pageSize: Math.min(20, maxResults - results.length) };
    if (pageToken) body.pageToken = pageToken;

    let response;
    try {
      response = await axios.post(url, body, {
        timeout: 15000,
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": process.env.GOOGLE_PLACES_API_KEY,
          "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.websiteUri,places.googleMapsUri,places.primaryType"
        }
      });
    } catch (error) {
      const googleError = error.response?.data?.error;
      if (googleError) {
        const message = googleError.message || "The Places API rejected the request.";
        const placesError = new Error(message);
        placesError.statusCode = 502;
        placesError.publicMessage = `Google Places error: ${message}`;
        throw placesError;
      }
      throw error;
    }

    for (const p of response.data.places || []) {
      results.push({
        name: p.displayName?.text || "Unknown business",
        placeId: p.id || null,
        address: p.formattedAddress || "",
        phone: p.nationalPhoneNumber || null,
        website: p.websiteUri || null,
        googleMapsUrl: p.googleMapsUri || null,
        businessType: p.primaryType || null
      });
    }

    pageToken = response.data.nextPageToken;
    if (!pageToken || results.length >= maxResults) break;
  }

  return results.slice(0, maxResults);
}

module.exports = { searchPlaces };
