import { describe, expect, it } from "vitest";
import { parseCsv } from "../src/sheet.js";
import { buildSystemPrompt, HANDOFF_TEXT } from "../src/prompt.js";

describe("parseCsv", () => {
  it("อ่านช่องที่มีลูกน้ำอยู่ในเครื่องหมายคำพูดได้ถูก", () => {
    const csv = 'หมวด,ชื่อ,ราคา,รายละเอียด\r\nกาแฟ,ลาเต้,75,"ร้อน, เย็น"\r\n';
    expect(parseCsv(csv)).toEqual([
      ["หมวด", "ชื่อ", "ราคา", "รายละเอียด"],
      ["กาแฟ", "ลาเต้", "75", "ร้อน, เย็น"],
    ]);
  });

  it("อ่าน \"\" เป็นเครื่องหมายคำพูดหนึ่งตัว และข้ามแถวว่าง", () => {
    expect(parseCsv('a,"เมนู ""พิเศษ"""\n,,\n')).toEqual([["a", 'เมนู "พิเศษ"']]);
  });
});

describe("buildSystemPrompt", () => {
  const prompt = buildSystemPrompt("ร้านทดสอบ", [
    ["หมวด", "ชื่อ", "ราคา"],
    ["กาแฟ", "ลาเต้", "75"],
  ]);

  it("ใส่ชื่อร้านและข้อมูลร้าน", () => {
    expect(prompt).toContain("ร้านทดสอบ");
    expect(prompt).toContain("กาแฟ | ลาเต้ | 75");
  });

  it("บอก AI ว่าตอบไม่ได้ให้ใช้ข้อความส่งต่อแอดมิน", () => {
    expect(prompt).toContain(HANDOFF_TEXT);
  });
});
