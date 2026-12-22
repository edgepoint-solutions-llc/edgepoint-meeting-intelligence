// The outline text. This file is the only source for it: the server returns
// these records, and scripts/write-outlines.mjs copies the general ones into
// the skills.
//
// "from" is the shortest meeting length that includes a section.

export const VERSION = "1.0.0";

export const MEETING_TYPES = Object.freeze(["general", "one_on_one", "team", "project", "client"]);
export const STAGES = Object.freeze(["prep", "recap", "follow_up"]);
export const LENGTHS = Object.freeze(["short", "standard", "long"]);

export const PLAYBOOKS = deepFreeze({
  general: {
    prep: {
      title: "Prep for a general meeting",
      sections: [
        { heading: "Purpose", from: "short", points: ["Write the one thing this meeting is for, in a sentence."] },
        { heading: "Must settle", from: "short", points: ["List the decisions that can't wait for another meeting.", "Note who has to be there to make each one."] },
        { heading: "Left open last time", from: "standard", points: ["Go through open questions and promised items before new topics."] },
        { heading: "Can wait", from: "long", points: ["Name the topics to drop first if time runs short."] }
      ]
    },
    recap: {
      title: "Recap of a general meeting",
      sections: [
        { heading: "What we decided", from: "short", points: ["Give each decision its own line, in plain words.", "Leave out ideas that were raised but not settled."] },
        { heading: "Who does what", from: "short", points: ["List each task with its owner and due date as stated.", "Mark a task with no owner as still to be confirmed."] },
        { heading: "Still open", from: "standard", points: ["List the questions that ended without an answer."] },
        { heading: "What changed since last time", from: "long", points: ["Note any earlier decision this meeting replaced, with the old and new versions."] }
      ]
    },
    follow_up: {
      title: "Follow-up after a general meeting",
      sections: [
        { heading: "First things to do", from: "short", points: ["Start with the tasks that have the nearest stated dates.", "Put tasks that others are waiting on ahead of the rest."] },
        { heading: "Owners to confirm", from: "short", points: ["List each task with no owner, so the right person can be asked."] },
        { heading: "Questions to close", from: "standard", points: ["List each open question, with who will answer it if that was said."] },
        { heading: "Bring to the next one", from: "long", points: ["Collect the points that need the whole group again."] }
      ]
    }
  },

  one_on_one: {
    prep: {
      title: "Prep for a one-on-one",
      sections: [
        { heading: "Their topics first", from: "short", points: ["Open with what the other person wants to talk about.", "Keep your own list to two or three points."] },
        { heading: "Since last time", from: "short", points: ["Look back at what each of you said you would do."] },
        { heading: "Anything in the way", from: "standard", points: ["Ask what is slowing the work down, and what would help."] },
        { heading: "Longer plans", from: "long", points: ["Leave time for goals that reach past this month."] }
      ]
    },
    recap: {
      title: "Recap of a one-on-one",
      sections: [
        { heading: "What we agreed", from: "short", points: ["Write only what both of you settled, in a line each."] },
        { heading: "What each of us will do", from: "short", points: ["List the promises on both sides, with dates if any were given.", "Keep the wording close to the notes."] },
        { heading: "Worth returning to", from: "standard", points: ["Name the topics that need another conversation."] },
        { heading: "Longer plans", from: "long", points: ["Note any goal you discussed, and when to look at it again."] }
      ]
    },
    follow_up: {
      title: "Follow-up after a one-on-one",
      sections: [
        { heading: "Promises to keep", from: "short", points: ["List what you said you would do, nearest date at the top."] },
        { heading: "Things to check on", from: "short", points: ["List what the other person took on, with any dates given."] },
        { heading: "Keep between us", from: "standard", points: ["Leave personal matters out of any notes that others will read."] },
        { heading: "Plans to revisit", from: "long", points: ["Note which longer goals to bring back, and when."] }
      ]
    }
  },

  team: {
    prep: {
      title: "Prep for a team meeting",
      sections: [
        { heading: "Only what changed", from: "short", points: ["Leave out work that is going as planned.", "Put routine updates in writing before the meeting."] },
        { heading: "What is stuck", from: "short", points: ["List the work that can't move, and what it is waiting for."] },
        { heading: "Decisions for the group", from: "standard", points: ["Bring the choices that need more than one person.", "Write the options down before you meet."] },
        { heading: "One thing to improve", from: "long", points: ["Choose one habit or step the team could do better."] }
      ]
    },
    recap: {
      title: "Recap of a team meeting",
      sections: [
        { heading: "Decisions", from: "short", points: ["State each decision so that someone who was away can follow it."] },
        { heading: "Owners and dates", from: "short", points: ["Group the tasks by owner, with due dates as stated.", "Show the tasks that still need an owner or a date."] },
        { heading: "What is stuck", from: "standard", points: ["Name each blocked item and what would free it."] },
        { heading: "For people who missed it", from: "long", points: ["Add the background a reader needs, in two or three lines."] }
      ]
    },
    follow_up: {
      title: "Follow-up after a team meeting",
      sections: [
        { heading: "Unblock first", from: "short", points: ["Start with the blocked item that holds up the most people."] },
        { heading: "Items with no owner", from: "short", points: ["Ask the group who will take each one.", "Ask whether an item that nobody takes is still needed."] },
        { heading: "Dates at risk", from: "standard", points: ["List the dates that depend on something still open."] },
        { heading: "Topics to park", from: "long", points: ["Keep a short list of topics for a later meeting."] }
      ]
    }
  },

  project: {
    prep: {
      title: "Prep for a project meeting",
      sections: [
        { heading: "Where the plan stands", from: "short", points: ["Compare the plan with what the notes say is done."] },
        { heading: "Decisions needed", from: "short", points: ["List each choice the work is waiting on.", "Note the latest date for each one, if there is one."] },
        { heading: "Risks and dates", from: "standard", points: ["Name what could move a date, and which date."] },
        { heading: "Scope questions", from: "long", points: ["List the requests that would add to or cut the work."] }
      ]
    },
    recap: {
      title: "Recap of a project meeting",
      sections: [
        { heading: "Decisions and reasons", from: "short", points: ["Pair each decision with the reason, if one was given."] },
        { heading: "Changes to dates or scope", from: "short", points: ["Show the old and the new version side by side.", "Leave this out if the notes show no change."] },
        { heading: "Risks", from: "standard", points: ["List the risks raised, and who is watching each one if that was said."] },
        { heading: "Next checkpoint", from: "long", points: ["Say what should be done by the next review, with its date if one was set."] }
      ]
    },
    follow_up: {
      title: "Follow-up after a project meeting",
      sections: [
        { heading: "Update the plan", from: "short", points: ["List each agreed change that the plan does not show yet."] },
        { heading: "Tell the people affected", from: "short", points: ["List who needs to hear about each change, if that was said.", "Say what it means for their work only if the notes do."] },
        { heading: "Risks to watch", from: "standard", points: ["For each risk, note who is watching it and when to look again, if that was said."] },
        { heading: "Records to keep", from: "long", points: ["Note which decisions and reasons belong in the project files."] }
      ]
    }
  },

  client: {
    prep: {
      title: "Prep for a client meeting",
      sections: [
        { heading: "What they asked for", from: "short", points: ["Write down what they asked for, as closely as the notes allow."] },
        { heading: "What we owe them", from: "short", points: ["List anything promised to them that is still open.", "Have an honest answer ready for anything late."] },
        { heading: "Questions to ask", from: "standard", points: ["Pick the questions whose answers would change your plan."] },
        { heading: "Terms to settle", from: "long", points: ["Note any price, date or scope point that needs a yes from both sides."] }
      ]
    },
    recap: {
      title: "Recap of a client meeting",
      sections: [
        { heading: "What we agreed", from: "short", points: ["List only the points the notes show both sides accepted.", "Keep internal costs, doubts and side comments out of anything they will read."] },
        { heading: "What each side will do", from: "short", points: ["Keep your tasks and theirs in separate lists, and a task with no owner on its own.", "Give the due dates as they were stated."] },
        { heading: "Questions still open", from: "standard", points: ["List what is unanswered, and which side will reply if that was said."] },
        { heading: "Next meeting", from: "long", points: ["Give the date if one was set, and what it is for."] }
      ]
    },
    follow_up: {
      title: "Follow-up after a client meeting",
      sections: [
        { heading: "Send what was promised", from: "short", points: ["List each file, quote or answer they are waiting for."] },
        { heading: "Confirm in writing", from: "short", points: ["Put prices, dates and scope in a message they can correct.", "Keep internal costs, doubts and side comments out of that message."] },
        { heading: "Questions to answer", from: "standard", points: ["Take their open questions one at a time.", "Say when a full answer will follow if you need longer."] },
        { heading: "Later work they raised", from: "long", points: ["Note it as something to ask about, not as a promise."] }
      ]
    }
  }
});

function deepFreeze(value) {
  if (value !== null && typeof value === "object") {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}
