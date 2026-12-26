import fs from "node:fs";

const input = process.argv[2] ?? "ANSWERS.DAT";
const bytes = fs.readFileSync(input);
const records = [];

for (let offset = 192; offset + 48 <= bytes.length; offset += 48) {
  const blocks = [];
  for (let blockOffset = 0; blockOffset < 48; blockOffset += 12) {
    const candidates = [];
    for (let key = 0x40; key <= 0x7f; key++) {
      let text = "";
      let valid = true;
      for (let i = 0; i < 12; i++) {
        const value = bytes[offset + blockOffset + i] ^ key;
        if (value !== 32 && (value < 65 || value > 90)) {
          valid = false;
          break;
        }
        text += String.fromCharCode(value);
      }
      if (!valid) continue;
      const trimmed = text.trim();
      if (trimmed.length < 3) continue;
      if (/([A-Z])\1{3}/.test(trimmed)) continue;
      candidates.push({ key: `0x${key.toString(16).padStart(2, "0")}`, text: trimmed });
    }
    if (candidates.length) blocks.push(candidates);
  }

  const answer = blocks
    .map((candidates) => candidates[0]?.text ?? "")
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

  if (answer) {
    records.push({
      offset,
      answer,
      blocks: blocks
    });
  }
}

const output = process.argv[3] ?? "answers-candidates.json";
fs.writeFileSync(output, JSON.stringify({ format: "wof-answer-candidates", sourceSize: bytes.length, records }, null, 2));
console.log(`Decoded ${records.length} candidate records to ${output}`);
