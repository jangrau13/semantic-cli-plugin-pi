# semantic-cli-plugin-pi

codemode's tool in the pi coding agent. hitl's questions open pi's own dialogs.

Next step: build rdf-codemode (with `codemode-mcp`), then install this package.

```sh
cd /Users/graj/Documents/projects/rdf-codemode && npm ci && npm run build
pi install git:github.com/jangrau13/semantic-cli-plugin-pi
```

Start pi in the paper's folder with the rdf-codemode checkout named:

```sh
RDF_CODEMODE=/Users/graj/Documents/projects/rdf-codemode CODEMODE_SCRIPTS="$PWD/tmp/codemode-scripts.jsonl" CODEMODE_WEB=8095 pi
```

`CODEMODE_SCRIPTS` logs each script, and `CODEMODE_WEB` shows that log as a page at http://127.0.0.1:8095/. Both are
optional.

## Codemode profile

Start pi with codemode as its only tool and its own prompt, in the paper's folder:

```sh
RDF_CODEMODE=/Users/graj/Documents/projects/rdf-codemode /path/to/semantic-cli-plugin-pi/bin/pi-codemode
```

Plain `pi` stays as it was. `bin/pi-codemode` passes flags to pi and takes more flags after them.

<details>
<summary>What the profile changes</summary>

- Prompt: `--system-prompt codemode-prompt.md` replaces pi's prompt, its tool list, rules and docs.
- Project context: `--no-context-files` skips AGENTS.md and CLAUDE.md. `--no-skills` and `--no-prompt-templates` drop skills and templates.
- Tools: `--no-extensions` drops other extensions and pi's own codemode, tool_search and MCP. `-e` loads this package again, and `--tools codemode` turns off read, bash, edit and write.
- Still there: pi always ends the prompt with the working folder (`<cwd>`). An `APPEND_SYSTEM.md` in `~/.pi/agent` or `.pi` is still added.
</details>

How the author sees a question:

- `ask`: a line to type, or a list to pick from when the question has choices. The list ends with `other`, which opens a line to type.
- `confirm`: a yes or no dialog that shows the action you are asked to agree to.

Esc gives hitl no answer (for `confirm`, a no).

How the author sees a script: each codemode call shows the TypeScript, highlighted, and under it a line with the script's number, the time it started, how long it took, how it ended and the first line of its result. Ctrl+O expands the result to all of it.

<details>
<summary>Details</summary>

- Configuration: the project's `.page/agent.ttl` when it exists (the paper website's page server writes it), else `CODEMODE_CONFIG=<configuration.ttl>`.
- The page server makes a new token at each restart. Restart pi then, so codemode reads the new `.page/agent.ttl`.
- A2UI surfaces of a script appear in the open page; hitl's questions stay in pi.
- pi has no MCP client of its own, so codemode runs inside pi: codemode-pi's tool, with codemode-mcp's dialogs as its way to the user. Both load from `RDF_CODEMODE`, as they are not published.
- In print mode (`-p`) and JSON mode pi has no dialogs: hitl is told that nobody can be asked.
- To try it without installing: `pi -e <this folder>`.
- Test: `RDF_CODEMODE=<rdf-codemode checkout> npm test`.
- Written against `@earendil-works/pi-coding-agent` 1.9.0 (`ctx.ui.select`, `ctx.ui.confirm`, `ctx.ui.input`). The drawing uses the tool's `renderCall` and `renderResult`, pi's `highlightCode` and pi-tui's `Text`; type-checked against 1.4.0. A call from before pi restarted (a resumed session) shows no number or time.
</details>
