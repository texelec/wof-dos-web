export const DOS_FILES = Object.freeze([
  "WOF.EXE",
  "ANSWERS.DAT",
  "CHAMPS.DAT",
  "CLIST.DAT",
  "GIRL.DAT",
  "VALUES.DAT",
  "WHEELS.DAT",
]);

export function dosFileEntries(files) {
  const byName = new Map();
  for (const { name, contents } of files) {
    const canonicalName = name.toUpperCase();
    if (!DOS_FILES.includes(canonicalName)) continue;
    if (byName.has(canonicalName)) throw new Error(`Selected more than one ${canonicalName}.`);
    byName.set(canonicalName, contents);
  }

  const missing = DOS_FILES.filter((name) => !byName.get(name)?.length);
  if (missing.length) throw new Error(`Missing or empty files: ${missing.join(", ")}.`);
  const exe = byName.get("WOF.EXE");
  if (exe[0] !== 0x4d || exe[1] !== 0x5a) {
    throw new Error("WOF.EXE is not a DOS MZ executable.");
  }

  return DOS_FILES.map((name) => ({ path: `game/${name}`, contents: byName.get(name) }));
}
