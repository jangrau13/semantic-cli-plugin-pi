# semantic-cli-plugin-pi

codemode's tool in the pi coding agent. hitl's questions open pi's own dialogs.

Next step: build rdf-codemode (with `codemode-mcp`), then install this package.

```sh
cd /Users/graj/Documents/projects/rdf-codemode && npm ci && npm run build
pi install git:github.com/jangrau13/semantic-cli-plugin-pi
```

Start pi in the paper's folder with the rdf-codemode checkout named:

```sh
RDF_CODEMODE=/Users/graj/Documents/projects/rdf-codemode pi
```

How the author sees a question:

- `ask`: a line to type, or a list to pick from when the question has choices. The list ends with `other`, which opens a line to type.
- `confirm`: a yes or no dialog that shows the action you are asked to agree to.

Esc gives hitl no answer (for `confirm`, a no).

<details>
<summary>Details</summary>

- Configuration: the project's `.page/agent.ttl` when it exists (the paper website's page server writes it), else `CODEMODE_CONFIG=<configuration.ttl>`.
- The page server makes a new token at each restart. Restart pi then, so codemode reads the new `.page/agent.ttl`.
- A2UI surfaces of a script appear in the open page; hitl's questions stay in pi.
- pi has no MCP client of its own, so codemode runs inside pi: codemode-pi's tool, with codemode-mcp's dialogs as its way to the user. Both load from `RDF_CODEMODE`, as they are not published.
- In print mode (`-p`) and JSON mode pi has no dialogs: hitl is told that nobody can be asked.
- To try it without installing: `pi -e <this folder>`.
- Test: `RDF_CODEMODE=<rdf-codemode checkout> npm test`.
- Written against `@earendil-works/pi-coding-agent` 1.9.0 (`ctx.ui.select`, `ctx.ui.confirm`, `ctx.ui.input`).
</details>
