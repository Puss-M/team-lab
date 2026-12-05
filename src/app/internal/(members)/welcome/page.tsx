import { redirect } from "next/navigation";

/** The welcome checklist is now the guided setup wizard. */
export default function WelcomePage() {
  redirect("/internal/setup");
}
