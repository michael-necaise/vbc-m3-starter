import { updateStatus } from "../../../../lib/requests";

const STATUSES = ["New", "In Progress", "Complete"];

export async function PATCH(request, { params }) {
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
    if (!STATUSES.includes(body?.status)) {
      return Response.json(
        { error: "Status must be New, In Progress, or Complete." },
        { status: 400 }
      );
    }

    const { id } = await params;
    const updated = /^[1-9]\d*$/.test(id)
      ? await updateStatus(Number(id), body.status)
      : null;
    if (!updated) {
      return Response.json(
        { error: "No request was found with that id." },
        { status: 404 }
      );
    }

    return Response.json({ request: updated });
  } catch (error) {
    console.error("PATCH /api/requests/[id] failed:", error);
    return Response.json({ error: "Could not update that status." }, { status: 500 });
  }
}
