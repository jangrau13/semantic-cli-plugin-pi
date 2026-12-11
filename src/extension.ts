// A pi extension: codemode's tool in the pi coding agent, with its questions (hitl's ask and confirm) asked in pi's own
// terminal by ctx.ui (a list to pick from that ends with "other", a yes or no, a line to type). pi has no MCP client of
// its own, so codemode runs in pi's process: codemode-pi's tool, given codemode-mcp's dialogs as its way to the user.
// Both come from a built rdf-codemode checkout (RDF_CODEMODE), as they are not published. The configuration is the
// project's .page/agent.ttl where it exists, else CODEMODE_CONFIG (codemode-mcp's configurationPath); it is read when
// pi starts. With CODEMODE_SCRIPTS=<file> each script is logged there, and with CODEMODE_WEB=<port> as well the log is
// a page at http://127.0.0.1:<port>/.
//
//   RDF_CODEMODE=<rdf-codemode checkout> [CODEMODE_CONFIG=<configuration.ttl>] [CODEMODE_SCRIPTS=<file> [CODEMODE_WEB=<port>]] pi -e <this package>
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent'

/** What the extension takes from rdf-codemode: codemode-pi's codemodeTool, codemode-mcp's askWith, inTurn and
 *  firstLine. */
export type Parts = {
  codemodeTool(name: string, session: unknown, o: { asks?: (q: never, signal: AbortSignal) => Promise<unknown> }): { execute(id: string, params: unknown, signal?: AbortSignal): Promise<unknown> }
  askWith(ui: unknown, q: never, signal?: AbortSignal): Promise<unknown>
  inTurn(): <T>(work: () => Promise<T>) => Promise<T>
  firstLine(text: string): string
  logScript?(path: string | undefined, s: { n: number; at: string; ms: number; ending?: string; code: string; result: string; output?: string }): void
}
/** typebox's Type, as far as the tool uses it. */
type TypeBox = { Object(p: object): object; String(o?: object): object }
/** How pi draws, as far as the tool uses it: pi-tui's Text and pi's highlightCode. */
export type Draw = { Text: new (text: string, x: number, y: number) => object; highlightCode(code: string, lang?: string): string[] }
type Theme = { fg(colour: string, text: string): string; bold(text: string): string }
type Result = { content: { type: string; text?: string }[]; details?: { ending?: string } }

/** The tool over an opened codemode: its scripts run in a single session, in turn; a question is asked with ctx.ui where pi
 *  has dialogs (not in print or JSON mode: there the service is told that nobody can be asked). pi draws each call as
 *  the script, highlighted, and its result as a line: the script's number, the time it started, how long it took, how
 *  it ended and the result's first line (all of it when expanded). */
export function piTool(opened: { prompt: string; tool: string; session(): unknown }, Type: TypeBox, parts: Parts, draw: Draw) {
  const session = opened.session()
  const turn = parts.inTurn()
  const runs = new Map<string, { n: number; at: Date }>()
  return {
    name: opened.tool,
    label: opened.tool,
    description: opened.prompt,
    parameters: Type.Object({ code: Type.String({ description: 'The TypeScript to run.' }) }),
    async execute(id: string, params: { code: string }, signal: AbortSignal | undefined, _onUpdate: unknown, ctx: { hasUI: boolean; ui: unknown }) {
      const asks = ctx.hasUI ? (q: never, s: AbortSignal) => parts.askWith(ctx.ui, q, s) : undefined
      return turn(async () => {
        const run = { n: runs.size + 1, at: new Date() }
        runs.set(id, run)
        const r = await parts.codemodeTool(opened.tool, session, { asks }).execute(id, params, signal) as Result
        const text = r.content?.find((c) => c.type === 'text')?.text ?? ''
        parts.logScript?.(process.env.CODEMODE_SCRIPTS, { n: run.n, at: run.at.toISOString(), ms: Date.now() - run.at.getTime(), ending: r.details?.ending, code: params.code, result: parts.firstLine(text), output: text })
        return r
      })
    },
    renderCall(args: { code?: string }, theme: Theme) {
      return new draw.Text(`${theme.fg('toolTitle', theme.bold(opened.tool))}\n${draw.highlightCode(args.code ?? '', 'typescript').join('\n')}`, 0, 0)
    },
    renderResult(result: Result, o: { expanded: boolean; isPartial: boolean }, theme: Theme, context: { toolCallId: string; durationMs?: number; isError: boolean }) {
      if (o.isPartial) return new draw.Text(theme.fg('warning', 'running...'), 0, 0)
      const run = runs.get(context.toolCallId) // absent for a call of an earlier pi process (a resumed session)
      const ending = result.details?.ending
      const head = [run ? `#${run.n}` : '', run ? run.at.toTimeString().slice(0, 8) : '',
        context.durationMs === undefined ? '' : `${(context.durationMs / 1000).toFixed(1)} s`, ending ?? ''].filter(Boolean).join('  ')
      const text = result.content.find((c) => c.type === 'text')?.text ?? ''
      const failed = context.isError || (ending !== undefined && ending !== 'done')
      return new draw.Text(`${theme.fg(failed ? 'error' : 'success', head)}  ${o.expanded ? `\n${text}` : theme.fg('dim', parts.firstLine(text))}`, 0, 0)
    },
  }
}

export default async function (pi: ExtensionAPI) {
  const repo = process.env.RDF_CODEMODE
  if (!repo) throw new Error('set RDF_CODEMODE: a built rdf-codemode checkout')
  const at = (p: string) => import(pathToFileURL(join(repo, p)).href)
  const [{ Type }, { Text }, { highlightCode }, { codemodeTool }, { askWith, inTurn }, { firstLine, logScript, ensurePage }, { configurationPath, openCodemode }] = await Promise.all([
    import('typebox'), import('@earendil-works/pi-tui'), import('@earendil-works/pi-coding-agent'), at('codemode-pi/dist/tool.js'),
    at('codemode-mcp/dist/asking.js'), at('codemode-mcp/dist/scripts.js'), at('codemode-mcp/dist/codemode.js')])
  const opened = await openCodemode(configurationPath(process.env.CODEMODE_CONFIG))
  // The scripts' page (codemode-mcp's scripts.ts), as the MCP server serves it for the other CLIs.
  if (process.env.CODEMODE_WEB) void ensurePage(Number(process.env.CODEMODE_WEB), process.env.CODEMODE_SCRIPTS)
  pi.registerTool(piTool(opened, Type, { codemodeTool, askWith, inTurn, firstLine, logScript }, { Text, highlightCode }) as Parameters<ExtensionAPI['registerTool']>[0])
}
