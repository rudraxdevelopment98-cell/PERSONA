import { redirect } from "next/navigation";

// The Play tab now opens the dashboard directly; keep the old route working.
export default function PlayPage() {
  redirect("/dashboard");
}
