import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const plain = (line) => line.replace(/^>\s?/, "").replace(/\\$/, "").trim();
const notes = ["1-kickoff", "2-budget", "3-production-notes"].map((name) => read(`examples/${name}.txt`));
const log = read("examples/expected-decision-log.md");
const tasks = read("examples/expected-action-items.md");

// The lines of a note between one heading and the next.
const under = (note, heading, next) => {
  const lines = note.split("\n");
  const from = lines.indexOf(heading);
  const to = lines.indexOf(next, from);
  return from < 0 ? [] : lines.slice(from + 1, to < 0 ? undefined : to);
};

test("the log shown in the README is part of the expected log", () => {
  const shown = read("README.md").split("\n").filter((line) => line.startsWith(">")).map(plain).filter(Boolean);
  const expected = log.split("\n").map(plain);
  assert.ok(shown.length >= 10);
  for (const line of shown) assert.ok(expected.includes(line), line);
});

test("every quote in an expected answer is in the notes", () => {
  const all = notes.join("\n");
  for (const text of [log, tasks]) {
    for (const [, quote] of text.matchAll(/"([^"]+)"/g)) assert.ok(all.includes(quote), quote);
  }
});

test("the expected log keeps every reason and every open question", () => {
  const reasons = notes.flatMap((note) => under(note, "Decisions Made", "Decisions Needed"))
    .filter((line) => line.startsWith("Context: ")).map((line) => line.slice(9));
  const questions = notes.flatMap((note) => under(note, "Open Questions & Follow-ups", ""))
    .map((line) => line.replace(/^• /, ""));
  assert.equal(reasons.length, 3);
  assert.equal(questions.length, 1);
  for (const reason of reasons) assert.ok(log.includes(`- Why: "${reason}"`), reason);
  for (const question of questions) assert.ok(log.includes(`- ${question} (meeting`), question);
});

test("the expected log says what would settle each conflict, and ends by naming what it leaves out", () => {
  const conflicts = log.match(/^X\d+\. .*$/gm) ?? [];
  assert.ok(conflicts.length > 0);
  assert.equal((log.match(/^- What would settle it: .+$/gm) ?? []).length, conflicts.length);
  assert.match(log.trimEnd().split("\n").at(-1), /^Action items .*aren't in this log\./);
});

test("every task in the notes is in the expected action items, once", () => {
  const listed = tasks.toLowerCase();
  const all = notes.flatMap((note) => under(note, "Action Items", "")).map((line) => line.replace(/^• (.* — )?/, "").replace(/ \([^)]*\)$/, ""));
  assert.equal(all.length, 7);
  for (const task of all) assert.equal(listed.split(`- ${task.toLowerCase()}.`).length, 2, task);
});

test("the examples page names every file in its folder", () => {
  const page = read("examples/README.md");
  const names = readdirSync(new URL("../examples/", import.meta.url)).filter((name) => !name.startsWith(".") && name !== "README.md");
  assert.equal(names.length, 5);
  for (const name of names) assert.ok(page.includes(`](${name})`), `${name} is not on the page`);
});
