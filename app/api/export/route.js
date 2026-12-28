import { exportCsv } from "../../../lib/requests";

export async function GET() {
  try {
    return new Response(await exportCsv(), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="morrowlane-requests.csv"',
      },
    });
  } catch (error) {
    console.error("GET /api/export failed:", error);
    return Response.json({ error: "Could not export requests." }, { status: 500 });
  }
}
