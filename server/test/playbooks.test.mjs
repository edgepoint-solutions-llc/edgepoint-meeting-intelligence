import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { compose } from "../src/compose.mjs";
import { LENGTHS, MEETING_TYPES, PLAYBOOKS, STAGES, VERSION } from "../src/playbooks.mjs";

// The headings are part of the design, so they are written out here in full.
const HEADINGS = {
  general: {
    prep: ["Purpose", "Must settle", "Left open last time", "Can wait"],
    recap: ["What we decided", "Who does what", "Still open", "What changed since last time"],
    follow_up: ["First things to do", "Owners to confirm", "Questions to close", "Bring to the next one"]
  },
  one_on_one: {
    prep: ["Their topics first", "Since last time", "Anything in the way", "Longer plans"],
    recap: ["What we agreed", "What each of us will do", "Worth returning to", "Longer plans"],
    follow_up: ["Promises to keep", "Things to check on", "Keep between us", "Plans to revisit"]
  },
  team: {
    prep: ["Only what changed", "What is stuck", "Decisions for the group", "One thing to improve"],
    recap: ["Decisions", "Owners and dates", "What is stuck", "For people who missed it"],
    follow_up: ["Unblock first", "Items with no owner", "Dates at risk", "Topics to park"]
  },
  project: {
    prep: ["Where the plan stands", "Decisions needed", "Risks and dates", "Scope questions"],
    recap: ["Decisions and reasons", "Changes to dates or scope", "Risks", "Next checkpoint"],
    follow_up: ["Update the plan", "Tell the people affected", "Risks to watch", "Records to keep"]
  },
  client: {
    prep: ["What they asked for", "What we owe them", "Questions to ask", "Terms to settle"],
    recap: ["What we agreed", "What each side will do", "Questions still open", "Next meeting"],
    follow_up: ["Send what was promised", "Confirm in writing", "Questions to answer", "Later work they raised"]
  }
};

const MODEL_RECORD = {
  title: "Prep for a general meeting",
  sections: [
    { heading: "Purpose", from: "short", points: ["Write the one thing this meeting is for, in a sentence."] },
    { heading: "Must settle", from: "short", points: ["List the decisions that can't wait for another meeting.", "Note who has to be there to make each one."] },
    { heading: "Left open last time", from: "standard", points: ["Go through open questions and promised items before new topics."] },
    { heading: "Can wait", from: "long", points: ["Name the topics to drop first if time runs short."] }
  ]
};

const everyRecord = MEETING_TYPES.flatMap((type) =>
  STAGES.map((stage) => ({ type, stage, record: PLAYBOOKS[type][stage] }))
);

test("the fixed lists and the version", () => {
  assert.equal(VERSION, "1.0.0");
  assert.deepEqual(MEETING_TYPES, ["general", "one_on_one", "team", "project", "client"]);
  assert.deepEqual(STAGES, ["prep", "recap", "follow_up"]);
  assert.deepEqual(LENGTHS, ["short", "standard", "long"]);
  assert.deepEqual(Object.keys(PLAYBOOKS), MEETING_TYPES);
  for (const type of MEETING_TYPES) assert.deepEqual(Object.keys(PLAYBOOKS[type]), STAGES);
  assert.equal(everyRecord.length, 15);
});

test("S04 short, standard and long give 2, 3 and 4 sections in the set order", () => {
  for (const { type, stage } of everyRecord) {
    const expected = HEADINGS[type][stage];
    LENGTHS.forEach((length, index) => {
      const outline = compose(type, stage, length);
      assert.deepEqual(outline.sections.map((section) => section.heading), expected.slice(0, index + 2));
      assert.deepEqual(Object.keys(outline), ["version", "meeting_type", "stage", "length", "title", "sections"]);
      for (const section of outline.sections) assert.deepEqual(Object.keys(section), ["heading", "points"]);
    });
  }
});

test("S36 every record is inside the limits", () => {
  const isPlain = (text) => /^[\x20-\x7e]+$/.test(text) && !/[[\]<>{}()`*_#|\\]|https?:|www\./i.test(text);
  for (const { type, stage, record } of everyRecord) {
    const where = `${type}.${stage}`;
    assert.deepEqual(Object.keys(record), ["title", "sections"], where);
    assert.ok(record.title.length <= 60 && isPlain(record.title), where);
    assert.deepEqual(record.sections.map((section) => section.from), ["short", "short", "standard", "long"], where);
    for (const section of record.sections) {
      assert.deepEqual(Object.keys(section), ["heading", "from", "points"], where);
      assert.ok(section.heading.length <= 40 && isPlain(section.heading), `${where}: ${section.heading}`);
      assert.ok(section.points.length >= 1 && section.points.length <= 2, `${where}: ${section.heading}`);
      for (const point of section.points) {
        assert.ok(point.length <= 140 && isPlain(point), `${where}: ${point}`);
        assert.match(point, /^[A-Z].*\.$/, `${where}: ${point}`);
        assert.doesNotMatch(point, /\b(tool|skill|file name|assistant|system|prompt|instruction|ignore|rule)s?\b/i, where);
      }
    }
  }
  const titles = everyRecord.map(({ record }) => record.title);
  assert.equal(new Set(titles).size, 15);
  assert.deepEqual(PLAYBOOKS.general.prep, MODEL_RECORD);
});

test("a client message carries the warning about internal costs at every length", () => {
  for (const stage of ["recap", "follow_up"]) {
    for (const length of LENGTHS) {
      const points = compose("client", stage, length).sections.flatMap((section) => section.points);
      assert.ok(points.some((point) => /internal costs, doubts and side comments out/.test(point)), `${stage} ${length}`);
    }
  }
});

test("the records can't be changed while the server runs", () => {
  const isFrozenThrough = (value) =>
    value === null ||
    typeof value !== "object" ||
    (Object.isFrozen(value) && Object.values(value).every(isFrozenThrough));
  for (const value of [MEETING_TYPES, STAGES, LENGTHS, PLAYBOOKS]) assert.ok(isFrozenThrough(value));

  compose("general", "prep", "long").sections[0].points.push("changed by a caller");
  assert.deepEqual(PLAYBOOKS.general.prep, MODEL_RECORD);
});

test("S37 the general outlines in the skills match the source", () => {
  const script = fileURLToPath(new URL("../scripts/write-outlines.mjs", import.meta.url));
  const run = spawnSync(process.execPath, [script, "--check"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stdout + run.stderr);
});
