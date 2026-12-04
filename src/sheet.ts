// Loads the shop's data from Google Sheets.
// The sheet is shared as "Anyone with the link: Viewer", so it can be downloaded as CSV
// without credentials.

/**
 * Parses CSV text into rows and columns.
 * Google wraps cells that contain commas or line breaks in double quotes, so a plain
 * split(",") would break a cell like "hot, iced" into two.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } // "" is an escaped quote
      else if (ch === '"') inQuotes = false;
      else cell += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (ch !== "\r") cell += ch;
  }
  if (cell !== "" || row.length > 0) { row.push(cell); rows.push(row); }
  // Drop empty rows.
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

// Cache the sheet in memory so it isn't downloaded for every message.
// Edits to the sheet reach the bot within a minute.
const CACHE_MS = 60 * 1000;
let cache: { rows: string[][]; at: number } | null = null;

export async function loadShopRows(sheetId: string): Promise<string[][]> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.rows;

  const url = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv`;
  const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
  if (!res.ok) {
    throw new Error(`Could not read the sheet (HTTP ${res.status}). Is it shared as "Anyone with the link"?`);
  }

  const rows = parseCsv(await res.text());
  cache = { rows, at: Date.now() };
  return rows;
}
