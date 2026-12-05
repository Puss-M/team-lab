import { NextResponse } from "next/server";
import { readAvatar } from "@/lib/members/store";
import { currentMember } from "@/lib/members/session";

/**
 * Serves member avatars from the private data directory.
 *
 * They live here rather than under /public because a member's photo is internal
 * data: only signed-in members get it, and a removed member's file is no longer
 * reachable through the account lookup.
 *
 * Caching is conditional on the version token. `?v=<filename>` is what makes a
 * year-long `immutable` cache safe; a bare URL must not be cached hard, or a
 * member who changes their photo keeps seeing the old one.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const viewer = await currentMember();
  if (!viewer) return new NextResponse(null, { status: 404 });

  const { id } = await params;
  const avatar = await readAvatar(id);
  if (!avatar) return new NextResponse(null, { status: 404 });

  // Only treat the response as immutable when the caller proved it knows which
  // file it is asking for. Anything else is revalidated on every request.
  const requested = new URL(request.url).searchParams.get("v");
  const versioned = Boolean(requested) && requested === avatar.name;

  return new NextResponse(new Uint8Array(avatar.bytes), {
    headers: {
      "Content-Type": avatar.type,
      "Cache-Control": versioned
        ? "private, max-age=31536000, immutable"
        : "private, no-cache",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
