import { clsx, type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}

export const BUSINESS_MAPS_DIRECTIONS_URL = "https://maps.app.goo.gl/uMpNqUezoNW6jrnH6?g_st=ac";

export const BUSINESS_MAPS_EMBED_URL =
  "https://maps.google.com/maps?q=11.1999033,76.1787855+(Thripura%20Offset%20Printers)&z=16&output=embed";
