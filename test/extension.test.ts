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

test('a question with choices, answered "other" in pi\'s dialogs', { skip: !repo && 'RDF_CODEMODE is not set' }, async () => {
  const [{ codemodeTool }, { askWith, inTurn }] = await Promise.all([at('codemode-pi/src/tool.ts'), at('codemode-mcp/src/asking.ts')])
  const tool = piTool(opened, Type, { codemodeTool, askWith, inTurn } as Parts)
  const run = async (hasUI: boolean) => ((await tool.execute('id', { code: 'venue' }, undefined, undefined, { hasUI, ui })) as { content: { text: string }[] }).content[0]!.text
  assert.deepEqual(JSON.parse(await run(true)), { [`${HITL}text`]: 'K-CAP' })
  assert.equal(await run(false), 'null')
})
