import { describe, expect, it } from "vitest";
import { parseCsv } from "../src/sheet.js";
import { buildSystemPrompt, HANDOFF_TEXT } from "../src/prompt.js";

describe("parseCsv", () => {
  it("keeps commas inside quoted cells", () => {
    const csv = 'หมวด,ชื่อ,ราคา,รายละเอียด\r\nกาแฟ,ลาเต้,75,"ร้อน, เย็น"\r\n';
    expect(parseCsv(csv)).toEqual([
      ["หมวด", "ชื่อ", "ราคา", "รายละเอียด"],
      ["กาแฟ", "ลาเต้", "75", "ร้อน, เย็น"],
    ]);
  });

  it("reads \"\" as one quote and skips empty rows", () => {
    expect(parseCsv('a,"เมนู ""พิเศษ"""\n,,\n')).toEqual([["a", 'เมนู "พิเศษ"']]);
  });
});

describe("buildSystemPrompt", () => {
  const prompt = buildSystemPrompt("ร้านทดสอบ", [
    ["หมวด", "ชื่อ", "ราคา"],
    ["กาแฟ", "ลาเต้", "75"],
  ]);

  it("includes the shop name and data", () => {
    expect(prompt).toContain("ร้านทดสอบ");
    expect(prompt).toContain("กาแฟ | ลาเต้ | 75");
  });

  it("tells the AI to use the hand-off message when it can't answer", () => {
    expect(prompt).toContain(HANDOFF_TEXT);
  });
});
