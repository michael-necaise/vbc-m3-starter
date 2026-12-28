import { createRequest, readRequests } from "../../../lib/requests";

const LOCATIONS = ["Minneapolis", "Chicago", "Denver", "Austin"];
const PRIORITIES = ["Low", "Medium", "High", "Urgent"];
const MAX_DESCRIPTION = 500;

const FIELD_LABELS = {
  requester_name: "Requester name",
  location: "Location",
  description: "Description",
  priority: "Priority",
};

// Returns { values } with trimmed fields, or { error } naming the first problem.
function validateRequest(body) {
  const values = {};

  for (const [field, label] of Object.entries(FIELD_LABELS)) {
    const value = body?.[field] ?? "";
    if (typeof value !== "string") {
      return { error: `${label} must be text.` };
    }
    values[field] = value.trim();
    if (values[field] === "") {
      return { error: `${label} is required.` };
    }
  }

  if (!LOCATIONS.includes(values.location)) {
    return { error: "Location must be Minneapolis, Chicago, Denver, or Austin." };
  }
  if (!PRIORITIES.includes(values.priority)) {
    return { error: "Priority must be Low, Medium, High, or Urgent." };
  }
  if (values.description.length > MAX_DESCRIPTION) {
    return { error: `Description must be ${MAX_DESCRIPTION} characters or fewer.` };
  }

  return { values };
}

export async function GET() {
  try {
    const requests = await readRequests();
    return Response.json({ requests });
  } catch (error) {
    console.error("GET /api/requests failed:", error);
    return Response.json({ error: "Could not load requests." }, { status: 500 });
  }
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "The request could not be read. It must be valid JSON." },
      { status: 400 }
    );
  }

  try {
    const { values, error } = validateRequest(body);
    if (error) {
      return Response.json({ error }, { status: 400 });
    }

    const saved = await createRequest(values);
    return Response.json({ request: saved }, { status: 201 });
  } catch (error) {
    console.error("POST /api/requests failed:", error);
    return Response.json({ error: "Could not save the request." }, { status: 500 });
  }
}
