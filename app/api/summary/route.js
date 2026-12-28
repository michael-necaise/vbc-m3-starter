import { readRequests } from "../../../lib/requests";

// "2026-08-28T17:45:00Z" -> "2026-08" (UTC)
function monthOf(request) {
  return new Date(request.created_at).toISOString().slice(0, 7);
}

export async function GET() {
  try {
    const requests = await readRequests();
    const open = requests.filter((request) => request.status !== "Complete");
    const complete = requests.filter((request) => request.status === "Complete");

    // Requests are newest first, so the first one sets the month to count.
    const latestMonth = requests.length > 0 ? monthOf(requests[0]) : null;

    return Response.json({
      open_requests: open.length,
      urgent_open: open.filter((request) => request.priority === "Urgent").length,
      completed_this_month: complete.filter(
        (request) => monthOf(request) === latestMonth
      ).length,
    });
  } catch (error) {
    console.error("GET /api/summary failed:", error);
    return Response.json({ error: "Could not load summary." }, { status: 500 });
  }
}
