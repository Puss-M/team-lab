import { redirect } from "next/navigation";

/** The member area opens on the feed; the globe lives at /internal/map. */
export default function InternalIndex() {
  redirect("/internal/feed");
}
