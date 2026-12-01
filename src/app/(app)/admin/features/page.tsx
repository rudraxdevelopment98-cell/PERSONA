import { PageHeader } from "@/components/ui";
import { featureFlags } from "@/lib/server/admin";
import { FeatureFlags } from "./features-ui";

export const metadata = { title: "Features · Admin" };

export default async function AdminFeatures() {
  const { hidden } = await featureFlags();
  return (
    <>
      <PageHeader eyebrow="Admin" title="Features" description="Show or hide user-facing features for launch. Hidden features 404 and disappear from menus; flip them back on any time." />
      <FeatureFlags hidden={hidden} />
    </>
  );
}
