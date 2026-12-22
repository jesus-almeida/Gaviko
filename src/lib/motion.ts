/** Verdadero si el dispositivo pide reducir el movimiento. */
export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
