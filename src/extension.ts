// A pi extension: codemode's tool in the pi coding agent, with its questions (hitl's ask and confirm) asked in pi's own
// terminal by ctx.ui (a list to pick from that ends with "other", a yes or no, a line to type). pi has no MCP client of
// its own, so codemode runs in pi's process: codemode-pi's tool, given codemode-mcp's dialogs as its way to the user.
// Both come from a built rdf-codemode checkout (RDF_CODEMODE), as they are not published. The configuration is the
// project's .page/agent.ttl where it exists, else CODEMODE_CONFIG (codemode-mcp's configurationPath); it is read when
// pi starts.
//
//   RDF_CODEMODE=<rdf-codemode checkout> [CODEMODE_CONFIG=<configuration.ttl>] pi -e <this package>
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent'

/** What the extension takes from rdf-codemode: codemode-pi's codemodeTool, codemode-mcp's askWith and inTurn. */
export type Parts = {
  codemodeTool(name: string, session: unknown, o: { asks?: (q: never, signal: AbortSignal) => Promise<unknown> }): { execute(id: string, params: unknown, signal?: AbortSignal): Promise<unknown> }
  askWith(ui: unknown, q: never, signal?: AbortSignal): Promise<unknown>
  inTurn(): <T>(work: () => Promise<T>) => Promise<T>
}
/** typebox's Type, as far as the tool uses it. */
type TypeBox = { Object(p: object): object; String(o?: object): object }

/** The tool over an opened codemode: its scripts run in a single session, in turn; a question is asked with ctx.ui where pi
 *  has dialogs (not in print or JSON mode: there the service is told that nobody can be asked). */
export function piTool(opened: { prompt: string; tool: string; session(): unknown }, Type: TypeBox, parts: Parts) {
  const session = opened.session()
  const turn = parts.inTurn()
  return {
    name: opened.tool,
    label: opened.tool,
    description: opened.prompt,
    parameters: Type.Object({ code: Type.String({ description: 'The TypeScript to run.' }) }),
    async execute(id: string, params: { code: string }, signal: AbortSignal | undefined, _onUpdate: unknown, ctx: { hasUI: boolean; ui: unknown }) {
      const asks = ctx.hasUI ? (q: never, s: AbortSignal) => parts.askWith(ctx.ui, q, s) : undefined
      return turn(() => parts.codemodeTool(opened.tool, session, { asks }).execute(id, params, signal))
    },
  }
}

export default async function (pi: ExtensionAPI) {
  const repo = process.env.RDF_CODEMODE
  if (!repo) throw new Error('set RDF_CODEMODE: a built rdf-codemode checkout')
  const at = (p: string) => import(pathToFileURL(join(repo, p)).href)
  const [{ Type }, { codemodeTool }, { askWith, inTurn }, { configurationPath, openCodemode }] = await Promise.all([
    import('typebox'), at('codemode-pi/dist/tool.js'), at('codemode-mcp/dist/asking.js'), at('codemode-mcp/dist/codemode.js')])
  const opened = await openCodemode(configurationPath(process.env.CODEMODE_CONFIG))
  pi.registerTool(piTool(opened, Type, { codemodeTool, askWith, inTurn }) as Parameters<ExtensionAPI['registerTool']>[0])
}
