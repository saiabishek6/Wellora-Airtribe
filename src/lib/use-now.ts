"use client";
import { useSyncExternalStore } from "react";

/**
 * The time the page first ran in the browser; null while prerendering and hydrating.
 * Cache Components forbids Date.now() during prerender, and calling it in render is
 * impure, so screens that need "now" (ages, "yesterday", staleness) read it here.
 */
let first: number | null = null;
const subscribe = () => () => {};
export function useNow(): number | null {
  return useSyncExternalStore(subscribe, () => (first ??= Date.now()), () => null);
}
