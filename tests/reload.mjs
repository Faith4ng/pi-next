import assert from "node:assert/strict";

const BRIDGE = Symbol.for("pi-sigma:host");
const SLOT = Symbol.for("pi-sigma:handoff:pi-next:reload-candidate");

/** Mirrors pi-sigma's shared framework contract so pi-next's reuse can be tested without the pi-sigma repo. */
function installBridge() {
  const previous = globalThis[BRIDGE];
  if (!previous || typeof previous !== "object") {
    const hostState = (key, create, isCompatible) => {
      const symbol = Symbol.for(`pi-sigma:${key}`);
      const existing = globalThis[symbol];
      if (existing != null && (!isCompatible || isCompatible(existing))) return existing;
      return (globalThis[symbol] = create());
    };
    const reloadHandoff = (key, isCompatible) => {
      const slot = hostState(`handoff:${key}`, () => ({ hasValue: false }),
        value => !!value && typeof value === "object" && typeof value.hasValue === "boolean");
      return {
        save(value) { slot.value = value; slot.hasValue = value !== undefined; },
        take() {
          const value = slot.hasValue ? slot.value : undefined;
          slot.value = undefined; slot.hasValue = false;
          if (value !== undefined && isCompatible && !isCompatible(value)) return undefined;
          return value;
        },
        clear() { slot.value = undefined; slot.hasValue = false; },
      };
    };
    globalThis[BRIDGE] = { hostState, reloadHandoff };
  }
  return () => {
    delete globalThis[SLOT];
    if (previous === undefined) delete globalThis[BRIDGE];
    else globalThis[BRIDGE] = previous;
  };
}

/** The current suggestion and recall cache survive Pi's in-process /reload via pi-sigma's shared registry. */
export async function checkReload(args) {
  const restoreBridge = installBridge();
  delete globalThis[SLOT];
  try {
    return await run(args);
  } finally {
    restoreBridge();
  }
}

async function run({ harness, assistant, rendered }) {
  let checks = 0;
  const eq = (a, b, label) => { assert.deepEqual(a, b, label); checks++; };
  const ok = (value, label) => { assert.ok(value, label); checks++; };
  const candidate = "RELOAD_CANDIDATE";
  async function offered(options = {}) {
    const h = harness(options); await h.start(); await h.begin(); await h.finish();
    await h.settleResponse(0, assistant(candidate));
    ok(rendered(h.editor).includes(candidate));
    return h;
  }
  async function reloaded(before, options = {}) {
    const branch = [...before.entries()];
    await before.emit("session_shutdown", { reason: "reload" });
    const after = harness(options); after.replaceEntries(branch);
    await after.emit("session_start", { reason: "reload" });
    return after;
  }

  // A visible suggestion is restored in the new extension instance, without a model call.
  {
    const before = await offered();
    const after = await reloaded(before);
    eq(after.requests.length, 0, "reload restore makes no model call");
    ok(after.editor);
    ok(rendered(after.editor).includes(candidate), "ghost returns after reload");
    eq(after.editor.getText(), "");
    await after.command("status");
    ok(after.notices.at(-1).text.includes("attempts: 0; offered: 0; last outcome: restored-after-reload"));
    const submits = []; after.editor.onSubmit = value => submits.push(value);
    after.editor.handleInput("\r"); ok(!submits.includes(candidate), "Enter never accepts the restored ghost");
    await after.command("recall"); ok(rendered(after.editor).includes(candidate), "the restored candidate stays recallable");
    after.editor.handleInput("\t"); eq(after.editor.getText(), candidate);
    eq(submits.includes(candidate), false); eq(after.requests.length, 0);
    await after.shutdown();
  }
  // A restored draft hides the ghost; clearing it recalls the candidate retained across reload.
  {
    const before = await offered();
    const after = await reloaded(before);
    after.editor.setText("draft");
    ok(!rendered(after.editor).includes(candidate), "the restored draft prevents the ghost from showing");
    for (const character of "draft") after.editor.handleInput("\x7f");
    ok(rendered(after.editor).includes(candidate), "backspacing the restored draft recalls the candidate");
    eq(after.editor.getText(), ""); eq(after.requests.length, 0);
    await after.shutdown();
  }
  // A ghost dismissed with Escape still belongs to the current exchange and is restored on reload.
  {
    const before = await offered();
    before.editor.handleInput("\x1b");
    ok(!rendered(before.editor).includes(candidate));
    const after = await reloaded(before);
    ok(rendered(after.editor).includes(candidate), "reload restores the exchange's candidate");
    await after.shutdown();
  }
  // Reload in another session, a stale handoff, or a non-reload shutdown never restores.
  {
    const before = await offered();
    const branch = [...before.entries()];
    await before.emit("session_shutdown", { reason: "reload" });
    const after = harness(); after.replaceEntries(branch); after.session("other-session");
    await after.emit("session_start", { reason: "reload" });
    ok(!rendered(after.editor).includes(candidate), "a handoff from another session is ignored");
    await after.shutdown();
  }
  {
    const before = await offered();
    await before.emit("session_shutdown", { reason: "quit" });
    const after = harness(); after.replaceEntries([...before.entries()]);
    await after.emit("session_start", { reason: "reload" });
    ok(!rendered(after.editor).includes(candidate), "only /reload saves a handoff");
    await after.shutdown();
  }
  {
    const before = await offered(); const branch = [...before.entries()];
    await before.emit("session_shutdown", { reason: "reload" });
    const after = harness(); after.replaceEntries(branch);
    await after.emit("session_start", { reason: "startup" });
    ok(!rendered(after.editor).includes(candidate), "a non-reload start consumes and discards a stale handoff");
    await after.shutdown();
  }
  // Backspacing a restored draft still recalls the retained candidate after reload.
  {
    const before = await offered();
    const after = await reloaded(before);
    ok(rendered(after.editor).includes(candidate));
    after.editor.handleInput("!"); ok(!rendered(after.editor).includes(candidate));
    after.editor.handleInput("\x7f");
    ok(rendered(after.editor).includes(candidate), "typed-and-cleared draft recalls after reload");
    await after.shutdown();
  }
  // Without pi-sigma, pi-next still works normally; only the reload handoff is skipped.
  {
    const bridge = globalThis[BRIDGE];
    delete globalThis[BRIDGE]; delete globalThis[SLOT];
    try {
      const before = await offered(); const branch = [...before.entries()];
      before.editor.handleInput("x"); before.editor.handleInput("\x7f");
      ok(rendered(before.editor).includes(candidate), "normal suggestions and automatic recall work without pi-sigma");
      await before.emit("session_shutdown", { reason: "reload" });
      const after = harness(); after.replaceEntries(branch);
      await after.emit("session_start", { reason: "reload" });
      ok(!rendered(after.editor).includes(candidate), "reload handoff is a no-op without pi-sigma's bridge");
      await after.begin(); await after.finish();
      await after.settleResponse(0, assistant("AFTER_RELOAD"));
      ok(rendered(after.editor).includes("AFTER_RELOAD"), "new suggestions still work after reload without pi-sigma");
      await after.shutdown();
    } finally { globalThis[BRIDGE] = bridge; }
  }
  return checks;
}
