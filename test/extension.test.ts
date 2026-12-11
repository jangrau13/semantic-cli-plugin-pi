// The extension's tool with a stub ctx.ui and a stub codemode (a stub hitl behind it), over codemode-pi's tool and
// codemode-mcp's dialogs from the sources of the rdf-codemode checkout RDF_CODEMODE (skipped without it).
//
//   RDF_CODEMODE=<rdf-codemode checkout> node --test test/*.test.ts
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { piTool, type Parts } from '../src/extension.ts'

const HITL = 'https://w3id.org/semantic-mcp/hitl#'
const repo = process.env.RDF_CODEMODE
const at = (p: string) => import(pathToFileURL(join(repo!, p)).href)

/** typebox's Type as far as the tool uses it. */
const Type = { Object: (properties: object) => ({ type: 'object', properties }), String: (o: object = {}) => ({ type: 'string', ...o }) }

/** A stub codemode whose script "venue" asks hitl's question with choices and reports the answer. */
const opened = {
  prompt: 'Write TypeScript.',
  tool: 'codemode',
  session: () => ({
    async run(script: string, signal: AbortSignal | undefined, o?: { asks?: (q: unknown, s: AbortSignal) => Promise<unknown> }) {
      const q = {
        message: 'Which venue?', fields: { [`${HITL}text`]: 'string' }, optional: { [`${HITL}choice`]: 'string' },
        data: { 'https://schema.org/question': { [`${HITL}choices`]: ['ESWC', 'ISWC'] } },
      }
      const answer = script === 'venue' && o?.asks ? await o.asks(q, signal ?? new AbortController().signal) : undefined
      return { text: JSON.stringify(answer ?? null), outcome: {} }
    },
  }),
}

/** A ctx.ui that answers "other" and types its words. */
const ui = {
  confirm: async () => false,
  select: async (_title: string, options: string[]) => options.at(-1),
  input: async () => 'K-CAP',
}

/** pi's drawing as plain text: Text keeps its text, highlightCode marks each line, the theme leaves colours out. */
const draw = { Text: class { text: string; constructor(text: string) { this.text = text } }, highlightCode: (code: string) => code.split('\n').map((l) => `~${l}`) }
const theme = { fg: (_c: string, t: string) => t, bold: (t: string) => t }

/** The extension's tool over the parts of the rdf-codemode checkout. */
async function tool() {
  const [{ codemodeTool }, { askWith, inTurn }, { firstLine }] = await Promise.all([at('codemode-pi/src/tool.ts'), at('codemode-mcp/src/asking.ts'), at('codemode-mcp/src/scripts.ts')])
  return piTool(opened, Type, { codemodeTool, askWith, inTurn, firstLine } as Parts, draw)
}

test('a question with choices, answered "other" in pi\'s dialogs', { skip: !repo && 'RDF_CODEMODE is not set' }, async () => {
  const t = await tool()
  const run = async (hasUI: boolean) => ((await t.execute('id', { code: 'venue' }, undefined, undefined, { hasUI, ui })) as { content: { text: string }[] }).content[0]!.text
  assert.deepEqual(JSON.parse(await run(true)), { [`${HITL}text`]: 'K-CAP' })
  assert.equal(await run(false), 'null')
})

test('the call drawn as the script, the result as its number, time, duration, ending and first line', { skip: !repo && 'RDF_CODEMODE is not set' }, async () => {
  const t = await tool()
  await t.execute('a', { code: 'x' }, undefined, undefined, { hasUI: false, ui })
  const result = { content: [{ type: 'text', text: '\nfirst\nsecond' }], details: { ending: 'done' } }
  const shown = (o: { expanded: boolean }, id = 'a') => (t.renderResult(result, { ...o, isPartial: false }, theme, { toolCallId: id, durationMs: 1234, isError: false }) as { text: string }).text
  assert.equal((t.renderCall({ code: 'const a = 1\nreturn a' }, theme) as { text: string }).text, 'codemode\n~const a = 1\n~return a')
  assert.match(shown({ expanded: false }), /^#1 {2}\d\d:\d\d:\d\d {2}1\.2 s {2}done {2}first$/)
  assert.match(shown({ expanded: true }), /done {2}\n\nfirst\nsecond$/)
  assert.equal(shown({ expanded: false }, 'from an earlier process'), '1.2 s  done  first')
})
