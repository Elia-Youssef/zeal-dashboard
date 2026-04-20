import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

/**
 * cn — standard shadcn/tailwind classname combiner. clsx handles conditional
 * classes and arrays; twMerge resolves Tailwind class conflicts (e.g. given
 * "px-2 px-4", the later one wins). Used everywhere components take a
 * `className` prop so consumers can override defaults cleanly.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
