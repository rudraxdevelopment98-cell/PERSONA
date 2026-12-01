import { redirect } from "next/navigation";
import { gateFeature } from "@/lib/server/features";

// Races are created and shown inside Friends; a bare /races has no page of its own,
// so send people there instead of a 404. (404s if the Races feature is turned off.)
export default async function RacesIndex() {
  await gateFeature("races");
  redirect("/friends");
}
