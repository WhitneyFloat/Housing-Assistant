// Thin wrapper around the Airtable REST API.
// Requires AIRTABLE_API_KEY (a Personal Access Token) and AIRTABLE_BASE_ID
// to be set as environment variables. Never expose these to the browser —
// this file is only ever imported from server-side API routes.

const BASE_ID = process.env.AIRTABLE_BASE_ID;
const API_KEY = process.env.AIRTABLE_API_KEY;

const TABLES = {
  facilities: "Facilities",
  offSite: "Off-Site Options",
  onSitePricing: "On-Site Pricing",
  dataGaps: "Data Gaps Log",
};

async function airtableFetch(tableName, params = "") {
  if (!BASE_ID || !API_KEY) {
    throw new Error(
      "Airtable is not configured. Set AIRTABLE_API_KEY and AIRTABLE_BASE_ID."
    );
  }
  const url = `https://api.airtable.com/v0/${BASE_ID}/${encodeURIComponent(
    tableName
  )}${params}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${API_KEY}` },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Airtable request failed (${res.status}): ${text}`);
  }
  return res.json();
}

// Simple case-insensitive partial match across all Facilities records.
// (Airtable's REST API filterByFormula is usable here since our field
// count is small; this stays intentionally simple for a low-volume tool.)
export async function findFacility(query) {
  const data = await airtableFetch(TABLES.facilities);
  const q = query.toLowerCase();
  const records = data.records || [];
  const matches = records.filter((r) =>
    (r.fields["Facility Name"] || "").toLowerCase().includes(q)
  );
  return matches.map(formatFacility);
}

export async function listAllFacilities() {
  const data = await airtableFetch(TABLES.facilities);
  return (data.records || []).map(formatFacility);
}

function formatFacility(record) {
  const f = record.fields;
  return {
    id: record.id,
    name: f["Facility Name"] || null,
    state: f["State"] || null,
    onSiteStatus: f["On-Site Status"] || null,
    roleRestrictionNotes: f["Role Restriction Notes"] || null,
    monthlyCostEstimate: f["Monthly Cost Estimate"] || null,
    bestOffSiteQuickReference: f["Best Off-Site Quick Reference"] || null,
    pocName: f["POC Name"] || null,
    pocEmail: f["POC Email"] || null,
    pocPhone: f["POC Phone"] || null,
    confidence: f["Confidence"] || null,
    keyNotes: f["Key Notes"] || null,
  };
}

// NOTE: filters match on the facility's NAME (not record ID), since Airtable
// formulas resolve a linked-record field to its primary field's display text
// when joined — this is simpler and more robust than passing record IDs around.
export async function getOffSiteOptionsForFacility(facilityName) {
  const formula = encodeURIComponent(
    `FIND("${facilityName}", ARRAYJOIN({Facility}))`
  );
  const data = await airtableFetch(
    TABLES.offSite,
    `?filterByFormula=${formula}`
  );
  return (data.records || []).map((r) => ({
    id: r.id,
    optionName: r.fields["Option Name"] || null,
    distance: r.fields["Distance"] || null,
    pricing: r.fields["Pricing"] || null,
    contact: r.fields["Contact / Booking"] || null,
    notes: r.fields["Notes"] || null,
  }));
}

export async function getOnSitePricingForFacility(facilityName) {
  const formula = encodeURIComponent(
    `FIND("${facilityName}", ARRAYJOIN({Facility}))`
  );
  const data = await airtableFetch(
    TABLES.onSitePricing,
    `?filterByFormula=${formula}`
  );
  return (data.records || []).map((r) => ({
    id: r.id,
    unitType: r.fields["Unit Type"] || null,
    monthlyRate: r.fields["Monthly / Rate"] || null,
    restrictions: r.fields["Restrictions"] || null,
  }));
}
