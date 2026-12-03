import { readFileSync } from "node:fs";

/**
 * The Complynz logo (client/public/logo.png, the same file the app's sidebar uses), inlined as a data URI
 * so every generated document (letters, payslips, bank advice, compliance templates) carries it when
 * printed or saved as PDF. Falls back to the brand name in brand blue if the file cannot be read.
 */
let LOGO_URI = "";
try { LOGO_URI = "data:image/png;base64," + readFileSync(new URL("../../client/public/logo.png", import.meta.url)).toString("base64"); } catch { /* text fallback */ }

export const BRAND_BLUE = "#0048e4";
export const hasLogo = () => LOGO_URI !== "";
export function logoImg(heightPx: number): string {
  return LOGO_URI ? `<img src="${LOGO_URI}" alt="Complynz" style="height:${heightPx}px">` : `<b style="font-size:${heightPx * 0.7}px;color:${BRAND_BLUE}">Complynz</b>`;
}
