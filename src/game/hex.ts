/** A colour number as CSS text. */
export const hex = (c: number): string => `#${c.toString(16).padStart(6, "0")}`;
