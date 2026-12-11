"use client";

import { usePathname } from "next/navigation";

/**
 * Replays a subtle fade+rise each time the route changes, so navigation feels
 * fluid instead of snapping in. Keyed on pathname → React remounts the inner
 * node on every nav, restarting the `page` keyframe. Respects reduced motion.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="animate-page motion-reduce:animate-none">
      {children}
    </div>
  );
}
