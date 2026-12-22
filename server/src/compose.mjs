import { LENGTHS, PLAYBOOKS, VERSION } from "./playbooks.mjs";

// Builds one outline. All three values must already be from the fixed lists.
export function compose(meetingType, stage, length) {
  const record = PLAYBOOKS[meetingType][stage];
  const limit = LENGTHS.indexOf(length);
  return {
    version: VERSION,
    meeting_type: meetingType,
    stage,
    length,
    title: record.title,
    sections: record.sections
      .filter((section) => LENGTHS.indexOf(section.from) <= limit)
      .map((section) => ({ heading: section.heading, points: [...section.points] }))
  };
}
