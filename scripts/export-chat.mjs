// Converts a real Claude Code session file (.jsonl) to Markdown. It copies, it never rewrites.
// Use: node scripts/export-chat.mjs <session.jsonl> <output.md>
// Part of a chat: add <first text> <note>. Everything before the user message with exactly that text is left out, and the note says so.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const [source, target, startText, note] = process.argv.slice(2);
if (!source || !target) throw new Error("Use: node scripts/export-chat.mjs <session.jsonl> <output.md>");

// Names that have nothing to do with this project. The list stays on this PC (see .gitignore).
const privateTerms = existsSync(".private-terms") ? readFileSync(".private-terms", "utf8").split(/\r?\n/).filter(Boolean) : [];
const MAX_TOOL_TEXT = 3000;
const textOf = (content) =>
  typeof content === "string" ? content : (content ?? []).map((b) => (b.type === "text" ? b.text : b.type === "image" ? "[screenshot]" : "")).join("\n");
let rows = readFileSync(source, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line));
if (startText) {
  const plain = (row) => textOf(row.message?.content).replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, "").trim();
  const start = rows.findIndex((row) => row.type === "user" && !row.isMeta && plain(row) === startText);
  if (start < 0 || !note) throw new Error("Start text not found, or no note given");
  rows = rows.slice(start);
}
const out = [];
const toolCalls = new Map();
let firstUserMessage = !startText; // the full chat opens with a brief, a part does not

/** The only changes made to text. Each one leaves a visible mark. */
function hidePrivate(text) {
  for (const term of privateTerms) text = text.replaceAll(new RegExp(term, "gi"), "[private name hidden]");
  return text
    .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, "[app note hidden: not written by the user]")
    .replace(/Linked sessions now.*/g, "[app note hidden: names of the user's other sessions]")
    .replace(/[\w.+-]+[@＠](?!anthropic\.com)[\w-]+\.[\w.]+/g, "[email hidden]")
    .replace(/\b(ghp|gho|github_pat|sk|vcp)_?[\w-]{20,}/g, "[key hidden]");
}
const cut = (text) =>
  text.length > MAX_TOOL_TEXT ? `${text.slice(0, MAX_TOOL_TEXT)}\n[… ${text.length - MAX_TOOL_TEXT} more characters of tool text left out]` : text;
function block(text) {
  const longest = Math.max(5, ...(text.match(/~+/g) ?? []).map((run) => run.length));
  const fence = "~".repeat(longest + 1);
  return `\n${fence}text\n${text}\n${fence}\n`;
}
const time = (row) => new Date(row.timestamp).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

function addUserText(row, text) {
  text = text.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, "[app note hidden: not written by the user]").trim();
  const appMessage = row.isMeta || /^(\[app note hidden[^\]]*\]\s*)+(<side-sessions-event>|$)/.test(text) || /^\s*<(task-notification|side-sessions-event|command-|local-command)/.test(text);
  if (appMessage) {
    out.push(`<details><summary>App message (not typed by the user)</summary>\n${block(hidePrivate(cut(text)))}\n</details>`);
    return;
  }
  const who = firstUserMessage
    ? "Opening brief\n\n*Written by Claude in another session, at Tanujeet's request, and passed on to this one.*"
    : `Tanujeet · ${time(row)}`;
  firstUserMessage = false;
  out.push(`## ${who}\n\n${hidePrivate(text)}`);
}

for (const row of rows) {
  if (row.isSidechain) continue;
  if (row.type === "attachment" && row.attachment?.type === "queued_command") {
    addUserText(row, textOf(row.attachment.prompt));
    continue;
  }
  if (row.type !== "user" && row.type !== "assistant") continue;
  const content = row.message?.content;
  if (typeof content === "string") {
    addUserText(row, content);
    continue;
  }
  for (const part of content ?? []) {
    if (part.type === "text" && row.type === "user") addUserText(row, part.text);
    else if (part.type === "text") out.push(`## Claude · ${time(row)}\n\n${hidePrivate(part.text)}`);
    else if (part.type === "tool_use") {
      toolCalls.set(part.id, part);
      const title = part.input?.description ?? "";
      out.push(`<details><summary>Claude used a tool: ${part.name} ${title}</summary>\n${block(hidePrivate(cut(JSON.stringify(part.input, null, 2).replace(/\\n/g, "\n"))))}\n</details>`);
    } else if (part.type === "tool_result") {
      const call = toolCalls.get(part.tool_use_id);
      const text = textOf(part.content);
      if (call?.name === "AskUserQuestion") {
        out.push(`## Tanujeet · ${time(row)}\n\n*Answer to the questions above*\n\n${hidePrivate(text)}`);
        continue;
      }
      const isPrivate = /ls F:\/Harshcode;|# private-look/.test(call?.input?.command ?? "");
      const shown = isPrivate ? "[output hidden: the user's other projects or private chat]" : hidePrivate(cut(text));
      out.push(`<details><summary>Tool result</summary>\n${block(shown)}\n</details>`);
    }
  }
}

writeFileSync(target, `# Claude Code chat

Exported from the original session file by \`scripts/export-chat.mjs\`. Messages are complete and in order.
Left out: Claude's internal thinking, screenshots, and the end of long tool texts. Private details are replaced by a mark in [square brackets].
${note ? `\n**${note}**\n` : ""}
${out.join("\n\n")}
`);
console.log(`${out.length} entries written to ${target}`);
