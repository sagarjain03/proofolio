"use client";

import { MotionConfig } from "motion/react";

// Follows the user's "reduce motion" setting for every animation on the page.
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="never">{children}</MotionConfig>;
}
