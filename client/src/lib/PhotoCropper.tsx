import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { defaultCrop, squarePhoto } from "./Avatar";

const VIEW = 240; // px size of the square crop frame on screen
const MAX_ZOOM = 4;

/**
 * Lets someone frame their profile photo before it is saved: drag to reposition, slider to zoom.
 * Starts from `defaultCrop` (top-biased on portrait photos). The chosen square is baked into the saved JPEG,
 * so every avatar in the app (org chart, Home, team cards, profile) shows exactly what was framed here.
 */
export function PhotoCropper({ file, note, onDone, onCancel }: { file: File; note?: string; onDone: (p: { blob: Blob; mime: string }) => void; onCancel: () => void }) {
  const [url] = useState(() => URL.createObjectURL(file));
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState({ x: 0, y: 0 }); // crop centre, in source pixels
  const [busy, setBusy] = useState(false);
  const drag = useRef<{ px: number; py: number; cx: number; cy: number } | null>(null);

  const short = size ? Math.min(size.w, size.h) : 1;
  const side = short / zoom; // crop side in source pixels
  const scale = VIEW / side; // screen px per source px
  const clamp = (c: { x: number; y: number }, s = side) => size ? {
    x: Math.min(size.w - s / 2, Math.max(s / 2, c.x)),
    y: Math.min(size.h - s / 2, Math.max(s / 2, c.y)),
  } : c;

  function reset(w: number, h: number) {
    const d = defaultCrop(w, h);
    setZoom(1); setCenter({ x: d.x + d.side / 2, y: d.y + d.side / 2 });
  }
  function setZoomKeep(z: number) {
    const nz = Math.min(MAX_ZOOM, Math.max(1, z));
    setZoom(nz); setCenter((c) => clamp(c, short / nz));
  }
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, cx: center.x, cy: center.y };
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current; if (!d) return;
    setCenter(clamp({ x: d.cx - (e.clientX - d.px) / scale, y: d.cy - (e.clientY - d.py) / scale }));
  };
  const onUp = () => { drag.current = null; };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = side * 0.04;
    const mv: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (mv[e.key]) { e.preventDefault(); setCenter((c) => clamp({ x: c.x + mv[e.key][0], y: c.y + mv[e.key][1] })); }
    else if (e.key === "+" || e.key === "=") { e.preventDefault(); setZoomKeep(zoom + 0.2); }
    else if (e.key === "-") { e.preventDefault(); setZoomKeep(zoom - 0.2); }
  };
  async function use() {
    if (!size) return;
    setBusy(true);
    try { onDone(await squarePhoto(file, 512, { x: center.x - side / 2, y: center.y - side / 2, side })); }
    finally { setBusy(false); }
  }

  return (
    <div style={{ display: "flex", gap: 20, alignItems: "flex-start", flexWrap: "wrap" }}>
      <div
        role="application" tabIndex={0}
        aria-label="Photo framing. Drag or use the arrow keys to move the photo, plus and minus to zoom."
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onKeyDown={onKey}
        style={{ position: "relative", width: VIEW, height: VIEW, flex: `0 0 ${VIEW}px`, overflow: "hidden", borderRadius: 12, background: "#0f172a", cursor: "grab", touchAction: "none", userSelect: "none" }}>
        <img src={url} alt="" draggable={false}
          onLoad={(e) => { const w = e.currentTarget.naturalWidth, h = e.currentTarget.naturalHeight; setSize({ w, h }); reset(w, h); }}
          style={size ? { position: "absolute", maxWidth: "none", width: size.w * scale, height: size.h * scale, left: VIEW / 2 - center.x * scale, top: VIEW / 2 - center.y * scale, pointerEvents: "none" } : { visibility: "hidden" }} />
        {/* The avatar is round everywhere, so show the circle that will actually be visible. */}
        <div aria-hidden style={{ position: "absolute", inset: 0, borderRadius: "50%", boxShadow: "0 0 0 9999px rgba(15,23,42,.55)", outline: "2px solid rgba(255,255,255,.85)", outlineOffset: -2, pointerEvents: "none" }} />
      </div>
      <div style={{ flex: "1 1 200px", minWidth: 0 }}>
        <p style={{ margin: "0 0 10px" }}><b>Position your photo</b></p>
        <p className="k" style={{ margin: "0 0 12px" }}>Drag the photo so your whole face sits inside the circle. Zoom in if it looks small.</p>
        {note && <p className="note info" style={{ margin: "0 0 12px" }}>{note}</p>}
        <label className="fld" style={{ maxWidth: 260 }}><span>Zoom</span>
          <input type="range" min={1} max={MAX_ZOOM} step={0.01} value={zoom} disabled={!size} onChange={(e) => setZoomKeep(Number(e.target.value))} />
        </label>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
          <button type="button" className="btn p" disabled={!size || busy} onClick={use}>{busy ? "Saving…" : "Use this photo"}</button>
          <button type="button" className="btn" disabled={!size} onClick={() => size && reset(size.w, size.h)}>Reset</button>
          <button type="button" className="btn" onClick={onCancel}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
