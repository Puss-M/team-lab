import { NextResponse } from "next/server";
import { readAvatar } from "@/lib/members/store";
import { currentMember } from "@/lib/members/session";

/**
 * Serves member avatars from the private data directory.
 *
 * They live here rather than under /public because a member's photo is internal
 * data: only signed-in members get it, and a removed member's file is no longer
 * reachable through the account lookup.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const viewer = await currentMember();
  if (!viewer) return new NextResponse(null, { status: 404 });

  const { id } = await params;
  const avatar = await readAvatar(id);
  if (!avatar) return new NextResponse(null, { status: 404 });

  return new NextResponse(new Uint8Array(avatar.bytes), {
    headers: {
      "Content-Type": avatar.type,
      // Safe to cache long: the URL carries ?v=<filename>, which changes per upload.
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
