// Requests are stored in the Supabase table "requests". This file runs only on
// the server, so the key is never sent to the browser.

const COLUMNS = [
  "id",
  "created_at",
  "requester_name",
  "location",
  "description",
  "priority",
  "status",
];

// Calls Supabase's REST API for the requests table and returns the rows.
async function callSupabase(query, options = {}) {
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error("SUPABASE_URL and SUPABASE_ANON_KEY must both be set.");
  }

  const url = new URL("/rest/v1/requests", SUPABASE_URL);
  url.search = new URLSearchParams({ select: COLUMNS.join(","), ...query });

  const response = await fetch(url, {
    ...options,
    headers: {
      apikey: SUPABASE_ANON_KEY,
      "Content-Type": "application/json",
      Prefer: "return=representation", // Send back the rows that changed.
    },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    throw new Error(
      `Supabase returned ${response.status}: ${await response.text()}`
    );
  }

  const rows = await response.json();
  return rows.map((row) => ({
    ...row,
    // "2026-08-28T17:45:00+00:00" -> "2026-08-28T17:45:00Z"
    created_at: new Date(row.created_at)
      .toISOString()
      .replace(/\.\d+Z$/, "Z"),
  }));
}

// Returns every request, newest first.
export function readRequests() {
  return callSupabase({ order: "created_at.desc,id.desc" });
}

// Expects fields that have already been validated and trimmed. The database
// fills in id, created_at, and status.
export async function createRequest(input) {
  const [created] = await callSupabase(
    {},
    { method: "POST", body: JSON.stringify(input) }
  );
  return created;
}

// Returns the updated request, or null if no request has that id.
export async function updateStatus(id, status) {
  if (!Number.isSafeInteger(id)) return null;

  const [updated] = await callSupabase(
    { id: `eq.${id}` },
    { method: "PATCH", body: JSON.stringify({ status }) }
  );
  return updated ?? null;
}

// Wraps a value in quotes when it contains characters CSV treats specially.
function toCsvField(value) {
  return /[",\r\n]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value;
}

function toCsvLine(fields) {
  return fields.map((field) => toCsvField(String(field))).join(",") + "\n";
}

// Returns every request as CSV text, newest first.
export async function exportCsv() {
  const requests = await readRequests();
  const rows = requests.map((request) => COLUMNS.map((name) => request[name]));
  return [COLUMNS, ...rows].map(toCsvLine).join("");
}
