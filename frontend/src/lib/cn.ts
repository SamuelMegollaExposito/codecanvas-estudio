import { clsx, type ClassValue } from 'clsx';

/** Joins conditional class names: `cn('a', active && 'b')`. */
export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}
