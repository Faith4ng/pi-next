# pi-next

A small [Pi](https://pi.dev/) extension that suggests your next prompt as dim text in the editor. I made it mainly for my own use.

## Install

```bash
pi install npm:pi-next
```

Requires Node.js 22.19 or newer and Pi 1.3.0 or newer (tested with 1.12.0).

Start a new Pi process, then run:

```text
/next
```

Choose a model for suggestions from the picker. Your choice is saved for later sessions, separately from your main Pi model.

## Use

After Pi finishes a reply, a suggestion may appear when the editor is empty.

- **Tab / Right Arrow:** insert it for editing, without sending.
- **Escape:** dismiss it.
- **Enter:** behaves normally and doesn't accept the suggestion.

Typing also hides the suggestion. Backspacing the draft back to an empty editor brings it back automatically before starting a new conversation turn. After dismissing it with Escape, use `/next recall` to bring it back. When pi-sigma is also loaded, the current suggestion and recall candidate survive `/reload` in the same Pi process by reusing its process-lifetime state registry. Without pi-sigma, pi-next works normally; only the reload handoff is skipped.

Use `/next suggest` for a fresh suggestion, even when automatic suggestions are off. It can use the latest exchange immediately after resuming a conversation. If the model has nothing useful to suggest, Pi tells you.

Local `!`/`!!` commands hide the suggestion while they run. The same suggestion can reappear afterward when the editor is empty.

| Command | What it does |
| --- | --- |
| `/next` or `/next on` | Turn automatic suggestions on, choosing a model if needed. |
| `/next suggest` | Ask for a new suggestion. |
| `/next-model` or `/next model` | Choose the suggestion model. Both accept an optional `provider/model` argument. |
| `/next recall` | Bring back the last suggestion for the current exchange (normally automatic after clearing the draft). |
| `/next status` | Show the selected model and reported token usage. |
| `/next off` | Turn automatic suggestions off for this session. |

To override the saved model at startup, use `pi --next-model provider/model`.

Each prediction makes an extra model request using a few recent messages and the latest reply. The extension can conflict with others that replace Pi's editor.

## Prefix history (optional)

Start Pi with:

```bash
pi --prefix-history
```

Type a prefix such as `!git`, then use **Up/Down** to browse matching prompts or shell commands from the current session. Down past the newest match restores your draft. Edit the recalled text or press Enter to submit it.

Browsing history makes no model requests and works even when suggestions are off.

The package also ships `history-only.ts`, an alternative entry point that provides only prefix history, with no predictor, model settings or `/next` commands. Load it as an extension instead of `index.ts`, for example:

```bash
pi -e /path/to/pi-next/history-only.ts
```

Do not load it together with `index.ts`; with pi-next installed, use `--prefix-history` instead.

## Development

```bash
npm ci --ignore-scripts --legacy-peer-deps
npm run check
```

The tests are offline and run against the local Pi SDK (`node_modules`, or the managed Pi install; set `PI_PACKAGE_DIR` to override). CI covers Pi 1.3.0, 1.5.2 and 1.12.0 on Linux and Windows.

## Remove

```bash
pi remove npm:pi-next
```

## Licence

[MIT](LICENSE). See [third-party notices](THIRD_PARTY_NOTICES.md) for the Pi and SuPi editor references.
