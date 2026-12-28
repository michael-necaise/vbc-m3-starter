import {
  appendFile,
  copyFile,
  constants,
  readFile,
  rename,
  writeFile,
} from "node:fs/promises";
import path from "node:path";

// The seed file is never modified. The first save copies it to requests.csv,
// and from then on that copy is what gets read and added to.
const SEED_FILE = path.join(process.cwd(), "data", "seed-requests.csv");
const SAVED_FILE = path.join(process.cwd(), "data", "requests.csv");

// Splits CSV text into rows of fields. Handles quoted fields, which may
// contain commas, line breaks, and doubled quotes ("").
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") {
      field += char;
    }
  }

  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  // Skip blank lines.
  return rows.filter((fields) => fields.length > 1 || fields[0] !== "");
}

// Wraps a value in quotes when it contains characters CSV treats specially.
function toCsvField(value) {
  return /[",\r\n]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value;
}

function toCsvLine(fields) {
  return fields.map((field) => toCsvField(String(field))).join(",") + "\n";
}

async function readCsv() {
  try {
    return await readFile(SAVED_FILE, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return readFile(SEED_FILE, "utf8"); // Nothing saved yet.
  }
}

// Returns every request, newest first.
export async function readRequests() {
  const [header, ...rows] = parseCsv(await readCsv());

  // The CSV has no id column, so a request's id is its row position in the
  // file (first data row = 1). Assigned before sorting so it stays stable.
  const requests = rows.map((fields, index) => ({
    id: index + 1,
    ...Object.fromEntries(header.map((name, i) => [name, fields[i]])),
  }));

  return requests.sort(
    (a, b) => new Date(b.created_at) - new Date(a.created_at) || b.id - a.id
  );
}

async function appendRequest(input) {
  try {
    await copyFile(SEED_FILE, SAVED_FILE, constants.COPYFILE_EXCL);
  } catch (error) {
    if (error.code !== "EEXIST") throw error; // Already copied is fine.
  }

  const [header, ...rows] = parseCsv(await readCsv());
  const request = {
    id: rows.length + 1,
    created_at: new Date().toISOString().replace(/\.\d+Z$/, "Z"),
    requester_name: input.requester_name,
    location: input.location,
    description: input.description,
    priority: input.priority,
    status: "New",
  };

  await appendFile(SAVED_FILE, toCsvLine(header.map((name) => request[name])));
  return request;
}

async function replaceStatus(id, status) {
  const [header, ...rows] = parseCsv(await readCsv());
  const row = rows[id - 1]; // An id is the row's position, starting at 1.
  if (!row) return null;

  row[header.indexOf("status")] = status;

  // Write a full copy, then swap it in, so a reader never sees half a file.
  const tempFile = SAVED_FILE + ".tmp";
  await writeFile(tempFile, [header, ...rows].map(toCsvLine).join(""));
  await rename(tempFile, SAVED_FILE);

  return (await readRequests()).find((request) => request.id === id);
}

// Changes to the file run one at a time so they can't overwrite each other or
// reuse an id. The queue is on globalThis because Next.js may load this module
// separately for each route.
function runInTurn(change) {
  const result = (globalThis.requestQueue ?? Promise.resolve()).then(change);
  globalThis.requestQueue = result.catch(() => {});
  return result;
}

// Expects fields that have already been validated and trimmed.
export function createRequest(input) {
  return runInTurn(() => appendRequest(input));
}

// Returns the updated request, or null if no request has that id.
export function updateStatus(id, status) {
  return runInTurn(() => replaceStatus(id, status));
}

// Returns every request as CSV text, newest first.
export async function exportCsv() {
  const columns = [
    "id",
    "created_at",
    "requester_name",
    "location",
    "description",
    "priority",
    "status",
  ];
  const requests = await readRequests();
  const rows = requests.map((request) => columns.map((name) => request[name]));
  return [columns, ...rows].map(toCsvLine).join("");
}
