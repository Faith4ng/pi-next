/** Command names and subcommands shared by registration and input classification. */
export const NEXT = "next";
export const NEXT_MODEL = "next-model";
export const NEXT_RECALL = "next-recall";
export const NEXT_SUBCOMMANDS = ["suggest", "model", "on", "off", "status", "recall"] as const;

export type EditorEdit = "edit" | "shell" | "cleared" | "recall-command" | "suggest-command";

const SUGGEST_COMMAND = `/${NEXT} suggest`;
// Typing these must not cancel a held or explicitly requested suggestion before it is submitted.
const RECALL_COMMANDS = [`/${NEXT} recall`, `/${NEXT} status`, `/${NEXT_RECALL}`];

/** Classify editor text, including partially typed commands and shell commands. */
export function editKind(text: string): EditorEdit {
  const value = text.trimStart();
  if (value.startsWith("!")) return "shell";
  if (value && (SUGGEST_COMMAND.startsWith(value) || value.trimEnd() === SUGGEST_COMMAND)) return "suggest-command";
  if (value && RECALL_COMMANDS.some(command => command.startsWith(value) || command === value.trimEnd())) return "recall-command";
  return "edit";
}
