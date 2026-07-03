import { isZipInOrangeCountyList } from './ocZipCodes';

// Fixed catering origin — Fiesta Catering Co.' business address.
const ORIGIN_ADDRESS = '123 Example St, Anaheim, CA 92805';
const OC_FLAT_FEE_DOLLARS   = 25;
const PER_MILE_ROUND_TRIP   = 1.50; // applied to round-trip miles (one-way x 2)
const METERS_PER_MILE       = 1609.344;

function getApiKey() {
  return process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || null;
}

// Geocodes the zip and reads administrative_area_level_2 (the "county" component in
// Google's address hierarchy) to independently verify Orange County membership, separate
// from the hardcoded zip list. Never throws — callers get { available: false } on any
// failure (missing key, network error, zero results, API error status) so a Google outage
// degrades to the zip-list-only path instead of breaking the quote.
async function geocodeCounty(zip) {
  const apiKey = getApiKey();
  if (!apiKey) return { available: false, isOC: null, county: null };
  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(zip)}&key=${apiKey}`;
    const res = await fetch(url);
    const data = await res.json();
    if (data.status !== 'OK' || !data.results?.length) {
      return { available: false, isOC: null, county: null };
    }
    const components = data.results[0].address_components || [];
    const countyComponent = components.find(c => c.types?.includes('administrative_area_level_2'));
    const county = countyComponent?.long_name || null;
    if (!county) return { available: false, isOC: null, county: null };
    return { available: true, isOC: county === 'Orange County', county };
  } catch (err) {
    console.error('[travelFee] geocodeCounty failed:', err.message);
    return { available: false, isOC: null, county: null };
  }
}

// One-way driving miles from the business origin to the event zip via the Distance Matrix
// API. Only called when the event is determined to be outside Orange County (an OC event
// never needs mileage — it's always the $25 flat fee). Never throws — same
// degrade-gracefully contract as geocodeCounty.
async function getDrivingMilesOneWay(destinationZip) {
  const apiKey = getApiKey();
  if (!apiKey) return { available: false, miles: null };
  try {
    const url = `https://maps.googleapis.com/maps/api/distancematrix/json?units=imperial`
      + `&origins=${encodeURIComponent(ORIGIN_ADDRESS)}`
      + `&destinations=${encodeURIComponent(destinationZip + ', CA')}`
      + `&key=${apiKey}`;
    const res = await fetch(url);
    const data = await res.json();
    const element = data?.rows?.[0]?.elements?.[0];
    if (data.status !== 'OK' || element?.status !== 'OK' || !element?.distance) {
      return { available: false, miles: null };
    }
    const miles = element.distance.value / METERS_PER_MILE;
    return { available: true, miles };
  } catch (err) {
    console.error('[travelFee] getDrivingMilesOneWay failed:', err.message);
    return { available: false, miles: null };
  }
}

// Reusable server-side travel fee estimate, shared by the live quote-form preview and (later)
// final invoice generation, so both always agree. Cross-verifies Orange County membership
// with two independent methods (a verified static zip list + Google's geocoded county) and
// uses the safer (more expensive) assumption whenever they disagree, never silently
// undercharging a fee that should have included mileage. Returns a fully-populated result
// even when Google's APIs are unavailable — degrade gracefully, never throw.
export async function calculateTravelFee(zip) {
  const cleanZip = String(zip || '').trim();
  if (!/^\d{5}$/.test(cleanZip)) {
    return {
      fee: null, basis: 'unavailable', isOC: null, milesOneWay: null,
      zipListOc: null, geocodeOc: null, geocodeAvailable: false, disagreement: false,
      message: 'Travel fee calculated on final invoice.',
    };
  }

  const zipListOc = isZipInOrangeCountyList(cleanZip);
  const geocode    = await geocodeCounty(cleanZip);

  let isOC;
  let disagreement = false;
  if (!geocode.available) {
    // Google geocode unavailable — fall back to the hardcoded zip list alone.
    isOC = zipListOc;
  } else if (geocode.isOC === zipListOc) {
    isOC = zipListOc;
  } else {
    // Disagreement — default to the safer choice (outside OC -> mileage calc) so a far
    // event is never accidentally undercharged as a flat $25. Surfaced via a notification
    // (see /api/quotes route) so the zip list can be refined over time.
    isOC = false;
    disagreement = true;
    console.warn(`[travelFee] OC determination disagreement for zip ${cleanZip}: zip list says ${zipListOc}, Google geocode says ${geocode.isOC} (county: ${geocode.county}). Defaulting to outside-OC (mileage).`);
  }

  if (isOC) {
    return {
      fee: OC_FLAT_FEE_DOLLARS, basis: 'flat_oc', isOC: true, milesOneWay: null,
      zipListOc, geocodeOc: geocode.isOC, geocodeAvailable: geocode.available, disagreement,
      message: null,
    };
  }

  const distance = await getDrivingMilesOneWay(cleanZip);
  if (!distance.available) {
    return {
      fee: null, basis: 'unavailable', isOC: false, milesOneWay: null,
      zipListOc, geocodeOc: geocode.isOC, geocodeAvailable: geocode.available, disagreement,
      message: 'Travel fee calculated on final invoice.',
    };
  }

  const roundTripMiles = distance.miles * 2;
  const fee = Math.round(roundTripMiles * PER_MILE_ROUND_TRIP * 100) / 100;
  return {
    fee, basis: 'mileage', isOC: false, milesOneWay: Math.round(distance.miles * 100) / 100,
    zipListOc, geocodeOc: geocode.isOC, geocodeAvailable: geocode.available, disagreement,
    message: null,
  };
}
