import { useQuery } from "@tanstack/react-query";
import { getAuthToken } from "./api";

export const initials = (n: string) => n.split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toUpperCase();

/** Photos are served from an authenticated endpoint, so fetch them with the bearer token and show a blob URL. */
export function usePhotoUrl(fileId: string | null | undefined) {
  return useQuery({
    queryKey: ["photo", fileId], enabled: !!fileId, staleTime: Infinity, gcTime: 30 * 60_000,
    queryFn: async () => {
      const token = await getAuthToken();
      const res = await fetch(`/api/files/${fileId}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!res.ok) throw new Error("Photo unavailable");
      return URL.createObjectURL(await res.blob());
    },
  });
}

/** Download a stored file (with the bearer token) as a File, e.g. to re-open a photo in the cropper. */
export async function fetchFile(fileId: string, name = "photo"): Promise<File> {
  const token = await getAuthToken();
  const res = await fetch(`/api/files/${fileId}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) throw new Error("Photo unavailable");
  const blob = await res.blob();
  return new File([blob], name, { type: blob.type, lastModified: Date.now() });
}

/** Round profile photo with an initials fallback. `src` overrides the stored photo (used for a local preview). */
export function Avatar({ name, fileId, src, size = 40 }: { name: string; fileId?: string | null; src?: string | null; size?: number }) {
  const q = usePhotoUrl(src ? null : fileId);
  const url = src ?? q.data;
  const base = { width: size, height: size, borderRadius: "50%", flex: `0 0 ${size}px` } as const;
  if (url) return <img src={url} alt={name} style={{ ...base, objectFit: "cover", background: "#e6eeff" }} />;
  return (
    <span role="img" aria-label={name} style={{ ...base, background: "#e6eeff", color: "#0039b8", display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 600, fontSize: Math.max(11, Math.round(size * 0.36)) }}>
      {initials(name)}
    </span>
  );
}

/** A square crop of the source image, in source pixels. */
export type Crop = { x: number; y: number; side: number };

/**
 * Default square crop: full width (or height) of the photo, centred left-to-right but biased towards the top
 * of portrait photos, so heads aren't cut off the way a plain centre crop does.
 */
export function defaultCrop(w: number, h: number): Crop {
  const side = Math.min(w, h);
  return { x: (w - side) / 2, y: h > w ? (h - side) * TOP_BIAS : (h - side) / 2, side };
}
/** Share of the spare height kept below the crop on portrait photos (0 = flush to the top, 0.5 = centre). */
export const TOP_BIAS = 0.15;

/** Crop an image to a square JPEG (max `max` px) so photos stay small. Uses `crop` if given, else `defaultCrop`. Falls back to the original file. */
export async function squarePhoto(file: File, max = 512, crop?: Crop): Promise<{ blob: Blob; mime: string }> {
  try {
    const bmp = await createImageBitmap(file);
    const c0 = crop ?? defaultCrop(bmp.width, bmp.height);
    const out = Math.max(1, Math.round(Math.min(max, c0.side)));
    const c = document.createElement("canvas"); c.width = out; c.height = out;
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff"; g.fillRect(0, 0, out, out); // transparent PNG areas would otherwise turn black in JPEG
    g.imageSmoothingQuality = "high";
    g.drawImage(bmp, c0.x, c0.y, c0.side, c0.side, 0, 0, out, out);
    bmp.close();
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.88));
    if (blob) return { blob, mime: "image/jpeg" };
  } catch { /* fall through */ }
  return { blob: file, mime: file.type };
}
