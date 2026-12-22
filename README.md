# Edgepoint Meeting Intelligence

From the makers of Meeting Intelligence, a meeting app for iPhone, iPad and Mac. It's on the App Store. [See the app](https://edgepointsolutions.co/plug/)

Paste the notes from your meetings into Grok. Get back a decision log, action items, prep for the next meeting, or a recap to send. Each skill has a set layout, so you don't have to work out what to ask. Empty sections are left out, the wording varies, and a recap's headings can follow the kind of meeting.

Works with text you copy or export from Meeting Intelligence, or with any meeting notes. The plugin can't open the app or read your meetings. You choose what to paste.

The plugin is written instructions, plus one small server of ours that hands out [meeting outlines](#the-outline-server).

## The five skills

| Skill | Try typing |
|---|---|
| `decision-log`: what was decided and why, what changed, what conflicts, what is still open | "Make a decision log from these meetings" |
| `action-items`: tasks by owner and date | "List the action items by owner" |
| `prep-next-meeting`: what is open, and what to ask | "Help me prepare for the next meeting" |
| `recap-to-send`: a short draft to copy | "Write a recap I can send" |
| `bring-in-a-meeting`: how to copy a summary from the app | "How do I bring in a meeting from Meeting Intelligence?" |

Part of a decision log, from made-up meetings:

> **In conflict**\
> X1. Where the show is held
> - Meeting 1: the Corn Hall. Owner: Priya D. Due: Feb 12.
>   - Why: "It seats more people than the library room for a similar price."
> - Meeting 3: the library room. Owner: not stated. Due: not stated.
>   - Why: "cheaper"
> - Nothing in the notes says which one stands.
> - What would settle it: whether the Corn Hall booking form was signed (meeting 1), and whether the library room booking was meant to replace it (meeting 3).
>
> **Open questions**
> - Who will run the box office? (meetings 1 and 3)

## Install

You don't need an account with us. Grok Bot needs a Grok plan that includes it.

- **Grok Bot, once listed:** open **Connect apps**, search for the plugin and add it.
- **Grok Build, once listed:** open **Customize**, find it and select **Install**.
- **Grok Build, from this repository:** copy the folder to `~/.cursor/plugins/local/edgepoint-meeting-intelligence`, then quit and reopen Grok Build.

## Check it in three steps

The meetings are made up. You don't need an account with us, a key or the app. Step 1 needs an MCP tool; skip it if you don't have one. For steps 2 and 3, install the plugin first.

1. **Ask the server for an outline.** Connect your MCP tool to [our server's address](#the-outline-server), which doesn't open in a browser. It lists one tool, `get_playbook`, marked read-only. Call it with `project`, `prep` and `standard`. You get "Prep for a project meeting", with three headings.
2. **Make a decision log.** Paste [meeting 1](examples/1-kickoff.txt), [2](examples/2-budget.txt) and [3](examples/3-production-notes.txt) into one chat, in that order, and type "Make a decision log from these meetings". The log should show that the ticket price changed from $12 to $15, and that the hall is in conflict, without picking one. Compare the facts with [the expected log](examples/expected-decision-log.md).
3. **Use both together.** In the same chat, type "Help me prepare for a 45-minute project meeting". The plugin should ask the server for the same outline as in step 1, sending three choices and no text from the notes. In Grok Build, click the arrow next to the tool name to see them.

## Bring in a meeting

In Meeting Intelligence, open the finished summary, choose **Copy**, and paste it into the chat. For other notes, copy and paste the text.

Paste several meetings one at a time, oldest first. If the date matters, type it above the text. [Steps for each device](skills/bring-in-a-meeting/SKILL.md)

## Where pasted text goes

What you paste goes to Grok, under the terms of your Grok account. It doesn't go to Meeting Intelligence, and the plugin is built not to send it to our server. Share only what you're allowed to share.

People in the meeting may not have agreed to their words going to another service, so keep them in mind when you decide what to paste.

## The outline server

For a one-on-one, team, project or client meeting, the plugin can ask our server for an outline made for that kind of meeting. The server runs no AI; it only sends back a fixed outline. For other meetings, or when it can't be reached, the plugin uses its own general outline.

Other MCP tools can use the server too, with or without these skills. It sends the outlines in [this file](server/src/playbooks.mjs). If we change one, we'll change the file and the version number too.

- **Address:** `https://playbooks.edgepointsolutions.co/mcp`. No sign-in, account or key.
- **One read-only tool:** `get_playbook`. A playbook is one outline.
- **What a request holds:** three choices from fixed lists, which are the kind of meeting, the stage and the length. There is no field for meeting text. Grok may add technical details, such as an ID for the chat, which the server ignores.
- **What we keep:** we don't store requests. Cloudflare hosts the server, and handles network addresses to deliver and protect it. It keeps details of some requests for about a month, and we can see those. [More on privacy](PRIVACY.md)
- **Your say:** Grok Build asks before it uses the tool, unless you change that. Grok Bot may use it without asking. To be asked there, add an **Ask first** rule. If you say no, the plugin uses its general outline.

## What it can't do

- Open the app, or fetch a meeting.
- Send, post or book anything.
- Keep your log. Save it yourself.
- Tell you who was speaking.
- Get everything right. Check the result against your notes.

## Privacy, terms and support

- [Privacy](PRIVACY.md) and [terms](TERMS.md) for this plugin
- [Plugin help](https://edgepointsolutions.co/support/plugin/), or support@edgepointsolutions.co. Please leave meeting text out.
- [Report a security problem](SECURITY.md)

Edgepoint Solutions LLC makes and supports this plugin. SpaceXSI doesn't.

Meeting Intelligence is our app. You don't need it to use the plugin. Free to start: AI summaries for 2 meetings every month.

## License

[MIT](LICENSE). The code in [server](server/README.md) runs on our server, not on your device. The scripts in `tests` only check these files.
