// ดึงข้อมูลร้านจาก Google Sheets
// ชีตแชร์แบบ "ทุกคนที่มีลิงก์ดูได้" จึงดาวน์โหลดเป็น CSV ได้เลย ไม่ต้องมีรหัสผ่าน

/**
 * แปลงข้อความ CSV เป็นตาราง (แถว x คอลัมน์)
 * Google ใส่เครื่องหมาย " ครอบช่องที่มีลูกน้ำหรือขึ้นบรรทัดใหม่ เลยต้องอ่านทีละตัวอักษร
 * ไม่ใช้แค่ split(",") เพราะจะตัดคำว่า "ร้อน, เย็น" ผิดเป็นสองช่อง
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } // "" คือ " หนึ่งตัว
      else if (ch === '"') inQuotes = false;
      else cell += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (ch !== "\r") cell += ch;
  }
  if (cell !== "" || row.length > 0) { row.push(cell); rows.push(row); }
  // ตัดแถวว่างทิ้ง
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

// เก็บข้อมูลไว้ในหน่วยความจำชั่วคราว ไม่ต้องโหลดชีตใหม่ทุกข้อความ
// แก้ชีตแล้ว บอทจะเห็นข้อมูลใหม่ภายในไม่เกิน 1 นาที
const CACHE_MS = 60 * 1000;
let cache: { rows: string[][]; at: number } | null = null;

export async function loadShopRows(sheetId: string): Promise<string[][]> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.rows;

  const url = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv`;
  const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
  if (!res.ok) throw new Error(`อ่านชีตไม่ได้ (HTTP ${res.status}) เช็กว่าแชร์แบบทุกคนที่มีลิงก์ดูได้`);

  const rows = parseCsv(await res.text());
  cache = { rows, at: Date.now() };
  return rows;
}
