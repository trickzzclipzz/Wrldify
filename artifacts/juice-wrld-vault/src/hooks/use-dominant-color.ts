import { useEffect, useState } from "react";
import { rawCoverUrl } from "@/lib/api";
import { colorFromString } from "@/lib/catalog";

const colorCache = new Map<string, string>();

function toHsl(r: number, g: number, b: number) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return { h, s, l };
}

/** Samples a small copy of the public cover in a canvas. */
function extract(src: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => {
      try {
        const size = 24;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return reject(new Error("no canvas"));
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        let r = 0;
        let g = 0;
        let b = 0;
        let weight = 0;
        for (let i = 0; i < data.length; i += 4) {
          const { s, l } = toHsl(data[i], data[i + 1], data[i + 2]);
          // favour saturated mid-tones, like Spotify's header tint
          const w = 0.15 + s * (1 - Math.abs(l - 0.5) * 2);
          r += data[i] * w;
          g += data[i + 1] * w;
          b += data[i + 2] * w;
          weight += w;
        }
        const { h, s, l } = toHsl(r / weight, g / weight, b / weight);
        const sat = Math.min(0.75, s * 1.15);
        const light = Math.min(0.42, Math.max(0.22, l));
        resolve(
          `hsl(${Math.round(h)} ${Math.round(sat * 100)}% ${Math.round(light * 100)}%)`,
        );
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error("image failed"));
    img.src = src;
  });
}

/**
 * Returns a header tint colour sampled from the cover art, falling back to a
 * deterministic palette colour (or the given fallback) while loading / on error.
 */
export function useDominantColor(
  image: string | null | undefined,
  fallback?: string,
) {
  const key = image ?? "";
  const base = fallback ?? colorFromString(key || "vault");
  const [sampled, setSampled] = useState<{
    image: string;
    color: string;
  } | null>(null);

  useEffect(() => {
    if (!image || colorCache.has(image)) return;
    let alive = true;
    const src = rawCoverUrl(image);
    if (!src) return;
    // External covers lack CORS headers, so canvas sampling would fail noisily.
    if (new URL(src, window.location.href).origin !== window.location.origin) {
      return;
    }
    extract(src)
      .then((color) => {
        colorCache.set(image, color);
        if (alive) setSampled({ image, color });
      })
      .catch(() => {
        /* keep fallback */
      });
    return () => {
      alive = false;
    };
  }, [image]);

  if (!image) return base;
  return (
    colorCache.get(image) ?? (sampled?.image === image ? sampled.color : base)
  );
}
