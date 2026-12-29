import type { ExtensionContext } from "@earendil-works/pi-coding-agent";

/** A local shell result advances the leaf without starting a new model exchange. */
export function sameExchange(leaf: string | null, ctx: ExtensionContext): boolean {
  const current = ctx.sessionManager.getLeafId();
  if (leaf === current) return true;
  if (leaf === null) return false;
  const branch = ctx.sessionManager.getBranch();
  // Walk back from the leaf to the anchor; anything other than a shell result breaks the exchange.
  for (let i = branch.length - 1; i >= 0; i--) {
    const entry = branch[i];
    if (entry.id === leaf) return branch.at(-1)?.id === current;
    if (entry.type !== "message" || entry.message.role !== "bashExecution") return false;
  }
  return false;
}

/** The submitted command's own result, recorded just after the anchor leaf. */
export function completedShell(ctx: ExtensionContext, paused: { command?: string; leaf: string | null; excluded?: boolean }) {
  if (paused.command === undefined || ctx.sessionManager.getLeafId() === paused.leaf || !sameExchange(paused.leaf, ctx)) return;
  const tail = ctx.sessionManager.getBranch().at(-1);
  if (tail?.type === "message" && tail.message.role === "bashExecution" && tail.message.command === paused.command &&
      !!tail.message.excludeFromContext === !!paused.excluded) return tail.message;
}
