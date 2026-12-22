import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { MEETING_TYPES, PLAYBOOKS } from "../server/src/playbooks.mjs";

const skills = new URL("../skills/", import.meta.url);
const NAMES = ["decision-log", "action-items", "prep-next-meeting", "recap-to-send", "bring-in-a-meeting"];
const READ_NOTES = NAMES.slice(0, 4);
// The skills that use an outline, and the stage each one asks for.
const STAGES = { "action-items": "follow_up", "prep-next-meeting": "prep", "recap-to-send": "recap" };
const OUTLINE = "references/general-outline.md";
const LENGTHS = { "any length": "short", "31 minutes or more": "standard", "over 60 minutes": "long" };
const SECTIONS = ["Ground rules", "Steps", "Output", "When something is off", "Check before you answer"];

const text = (path) => readFileSync(new URL(path, skills), "utf8");
const lines = (value) => value.replace(/\n$/, "").split("\n").length;

function parse(name) {
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text(`${name}/SKILL.md`));
  assert.ok(match, `${name} has no frontmatter`);
  const fields = match[1].split("\n").map((line) => {
    const at = line.indexOf(": ");
    assert.ok(at > 0, `${name} has a frontmatter line that is not "key: value"`);
    return [line.slice(0, at), line.slice(at + 2)];
  });
  return { keys: fields.map(([key]) => key), fields: Object.fromEntries(fields), body: match[2] };
}

const rules = (name) =>
  /<!-- ground-rules:start -->\n[\s\S]*?<!-- ground-rules:end -->/.exec(text(`${name}/SKILL.md`))?.[0];

test("there are exactly five skills", () => {
  const found = readdirSync(skills).filter((name) => !name.startsWith("."));
  assert.deepEqual(found.sort(), [...NAMES].sort());
});

for (const name of NAMES) {
  test(`${name}: frontmatter`, () => {
    const { keys, fields } = parse(name);
    assert.deepEqual(keys, ["name", "description", "license"]);
    assert.equal(fields.name, name);
    assert.equal(fields.license, "MIT");
    assert.ok(fields.description.length > 0 && fields.description.length < 1024);
    assert.ok(!fields.description.includes(": "), "a colon and space would break the frontmatter");
  });

  test(`${name}: length and section order`, () => {
    const { body } = parse(name);
    assert.ok(lines(body) < 150);
    assert.match(body.trimStart(), /^# .+\n\n\*\*The user gives:\*\* .+\n\n\*\*The user gets:\*\* /);
    const headings = body.replace(/```[\s\S]*?```/g, "").match(/^## .+$/gm).map((line) => line.slice(3));
    assert.deepEqual(headings, SECTIONS);
  });
}

test("the ground rules are the same in all five", () => {
  const first = rules(NAMES[0]);
  assert.ok(first);
  for (const name of NAMES) assert.equal(rules(name), first, `${name} differs`);
});

test("the reading notes are the same in the four skills that read notes", () => {
  const first = text(`${READ_NOTES[0]}/references/reading-notes.md`);
  assert.ok(lines(first) < 90);
  for (const name of READ_NOTES) {
    assert.equal(text(`${name}/references/reading-notes.md`), first, `${name} differs`);
    assert.ok(text(`${name}/SKILL.md`).includes("(references/reading-notes.md)"), `${name} has no link to them`);
  }
  assert.ok(!existsSync(new URL("bring-in-a-meeting/references", skills)));
});

test("three skills ask for an outline the same way, each with its own stage", () => {
  for (const [name, stage] of Object.entries(STAGES)) {
    const kinds = MEETING_TYPES.slice(1).map((kind) => `\`${kind}\``).join(", ").replace(/, (?=[^,]*$)/, " or ");
    // Prep picks the kind and the length in the step before. The other two go by the notes.
    const when = name === "prep-next-meeting"
      ? [`For a ${kinds} meeting, `, "the meeting type", "the length"]
      : [`If the user or the notes say it was a ${kinds} meeting, `, "that type", "the length from the Duration line (several meetings, or no such line: 31 to 60 minutes)"];
    const asks = text(`${name}/SKILL.md`).match(/(For a|If the user or the notes say it was a) `one_on_one`.* only if asked\./g) ?? [];
    assert.deepEqual(asks, [
      `${when[0]}call the \`get_playbook\` tool once with ${when[1]}, the stage \`${stage}\` and ${when[2]}. ` +
      "Send only those three choices, never text from the notes. " +
      `For any other meeting, or if the tool is missing or fails, or the user says no, use [${OUTLINE}](${OUTLINE}). ` +
      "Mention a failed call only if asked."
    ], name);
  }
});

test("an outline never costs the user a task or an open question", () => {
  assert.match(text("recap-to-send/SKILL.md"), /Use the tool's headings if it gave you an outline, and the ones below for the rest\. Don't drop a decision, task or open question\./);
  assert.match(text("action-items/SKILL.md"), /keep every open question and every task with a date or no owner, even if no heading fits\./);
  assert.match(text("prep-next-meeting/SKILL.md"), /Keep an open point even if no heading fits it\./);
});

// Anything written like a tool name or one of its fields. Nothing else may be
// called, and the other two skills call nothing.
test("the skills name one tool, once, and give it only values it takes", () => {
  for (const name of NAMES) {
    const all = [text(`${name}/SKILL.md`), ...(existsSync(new URL(`${name}/${OUTLINE}`, skills)) ? [text(`${name}/${OUTLINE}`)] : [])].join("\n");
    const named = all.match(/\b[a-z]+(_[a-z]+)+\b/g) ?? [];
    const allowed = { "action-items": ["one_on_one", "get_playbook", "follow_up"], "prep-next-meeting": ["one_on_one", "get_playbook"], "recap-to-send": ["one_on_one", "get_playbook"] };
    assert.deepEqual(named, allowed[name] ?? [], name);
    assert.doesNotMatch(all, /https?:/, `${name} has a web address`);
  }
});

test("each general outline is the same text the server gives", () => {
  for (const [name, stage] of Object.entries(STAGES)) {
    const lines = text(`${name}/${OUTLINE}`).trimEnd().split("\n");
    const sections = [];
    for (const line of lines.slice(lines.findIndex((each) => each.startsWith("- ")))) {
      const heading = /^- \*\*(.+)\*\* \((.+)\)$/.exec(line);
      if (heading) sections.push({ heading: heading[1], from: LENGTHS[heading[2]], points: [] });
      else sections.at(-1).points.push(/^ {2}- (.+)$/.exec(line)[1]);
    }
    assert.deepEqual({ title: lines[0].replace(/^# /, ""), sections }, PLAYBOOKS.general[stage], name);
  }
});

test("a message to a client leaves internal costs out, with or without the server", () => {
  assert.match(text("recap-to-send/SKILL.md"), /internal costs, doubts and side comments, when the message goes to a client .* Leave those out too/);
  for (const stage of ["recap", "follow_up"]) {
    const always = PLAYBOOKS.client[stage].sections.filter(({ from }) => from === "short").flatMap(({ points }) => points);
    assert.ok(always.some((point) => /^Keep internal costs, doubts and side comments out of /.test(point)), stage);
  }
});

test("every file in a skill's references folder is used by that skill", () => {
  for (const name of READ_NOTES) {
    const found = readdirSync(new URL(`${name}/references/`, skills)).filter((entry) => !entry.startsWith(".")).sort();
    assert.deepEqual(found, name in STAGES ? ["general-outline.md", "reading-notes.md"] : ["reading-notes.md"], name);
    for (const file of found) assert.ok(text(`${name}/SKILL.md`).includes(`(references/${file})`), `${name}/references/${file} is not used`);
  }
});
