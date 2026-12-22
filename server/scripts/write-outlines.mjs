// Copies the general outlines from src/playbooks.mjs into the skills, so each
// skill has one to use when the server isn't needed or can't be reached.
//
//   node scripts/write-outlines.mjs           writes the three files
//   node scripts/write-outlines.mjs --check   changes nothing, exits 1 if a file is out of date

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { PLAYBOOKS } from "../src/playbooks.mjs";

const SKILLS = [
  { skill: "action-items", stage: "follow_up" },
  { skill: "prep-next-meeting", stage: "prep" },
  { skill: "recap-to-send", stage: "recap" }
];
const WHEN = { short: "any length", standard: "31 minutes or more", long: "over 60 minutes" };

const checkOnly = process.argv.includes("--check");
let outOfDate = 0;

for (const { skill, stage } of SKILLS) {
  const name = `skills/${skill}/references/general-outline.md`;
  const file = new URL(`../../${name}`, import.meta.url);
  const text = render(PLAYBOOKS.general[stage]);
  if (checkOnly) {
    const current = await readFile(file, "utf8").catch(() => null);
    if (current !== text) {
      outOfDate += 1;
      process.stdout.write(`Out of date: ${name}\n`);
    }
  } else {
    await mkdir(new URL("./", file), { recursive: true });
    await writeFile(file, text);
    process.stdout.write(`Wrote ${name}\n`);
  }
}

if (outOfDate > 0) process.exitCode = 1;

function render({ title, sections }) {
  const lines = [
    `# ${title}`,
    "",
    "<!-- Copied from server/src/playbooks.mjs by server/scripts/write-outlines.mjs. Change it there, not here. -->",
    "",
    'Use every section marked "any length". Add "31 minutes or more" for a meeting over 30 minutes, and "over 60 minutes" for one over an hour. If you can\'t tell the length, count it as 31 to 60 minutes.',
    ""
  ];
  for (const { heading, from, points } of sections) {
    lines.push(`- **${heading}** (${WHEN[from]})`);
    for (const point of points) lines.push(`  - ${point}`);
  }
  return `${lines.join("\n")}\n`;
}
