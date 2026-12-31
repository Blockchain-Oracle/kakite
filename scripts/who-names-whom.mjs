// Finds every place in our code that names one of our files: imports, types, workers, CSS, HTML, `exports`, and paths in scripts, settings and comments.
// It reads with the parser that comes with Vite, so an import in a comment is a comment. Used by scripts/move.mjs. On its own it says what it found.
import { execFileSync } from 'node:child_process'
import { globSync, readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, matchesGlob, posix } from 'node:path'

const need = createRequire(new URL('../apps/desktop/package.json', import.meta.url)),
  { parseSync } = await import(need.resolve('vite'))

/** The page of the version before is a finished thing, and nobody reads paths out of a lock file. */
const NOT_OURS = /^apps\/web\/app\/old\/|^landing\/public\/|^apps\/web\/public\/|pnpm-lock\.yaml$|\/migrations\//
const CODE = /\.(tsx?|mjs|js|cjs)$/,
  TEXT = /\.(css|json|html|sh|md|ya?ml|swift|c)$|(^|\/)(Dockerfile|\.dockerignore|\.gitignore)$/
/** Something that looks like a file of ours, or a pattern for several. */
const PATH =
  /(?<![\w@/.])(?:\.{1,2}\/|\/)?(?:[\w@.$[\]()*-]+\/)*[\w@.$[\]()*-]*\.(?:tsx?|mjs|cjs|js|css|json|html|jpg|woff2|swift|sh)\b/g
const GLOB = /(?:^|[\s"'`])((?:packages|apps|landing|scripts)\/[\w./[\]-]*\*[\w./*-]*)/g

export const relativeTo = (from, to) => {
  const path = posix.relative(posix.dirname(from), to)
  return path.startsWith('.') ? path : `./${path}`
}

/** Every file of ours, and every place that names one. */
export function whoNamesWhom(root) {
  const list = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    }),
    files = new Set([...list.split('\n'), ...leftOut(root)].filter((file) => file && isFile(join(root, file)))),
    packages = packagesIn(root, files),
    all = [...files],
    names = []

  const packageOf = (file) => packages.find(({ folder }) => file.startsWith(`${folder}/`))

  /** An import: from beside it, from a package of ours, or somebody else's (then it's nothing to us). */
  const imported = (from, says) => {
    if (says.startsWith('.')) return { ours: true, to: posix.join(posix.dirname(from), says) }
    if (says.startsWith('@/')) return { ours: true, to: posix.join(packageOf(from).folder, says.slice(2)) }
    const its = packages.find(({ name }) => says.startsWith(`${name}/`))
    if (!its) return { ours: false }
    return { ours: true, to: targetOf(its, `.${says.slice(its.name.length)}`) }
  }

  /** A path in words. Tried from where it stands, from the top, from each package, and at last by its end. */
  const written = (from, says) => {
    if (says.startsWith('.')) {
      const to = posix.join(posix.dirname(from), says)
      return files.has(to) ? { to, base: posix.dirname(from), way: 'beside' } : undefined
    }
    if (says.startsWith('/')) return undefined
    if (files.has(says)) return { to: says, base: '', way: 'top' }
    if (!says.includes('/')) {
      const beside = posix.join(posix.dirname(from), says)
      if (files.has(beside)) return { to: beside, way: 'only its name' }
      const same = all.filter((file) => file.endsWith(`/${says}`))
      return same.length === 1 ? { to: same[0], way: 'only its name' } : same.length ? { several: same } : undefined
    }
    const mine = packageOf(from)
    if (mine && files.has(`${mine.folder}/${says}`))
      return { to: `${mine.folder}/${says}`, base: mine.folder, way: 'package' }
    const inPackages = packages.filter(({ folder }) => files.has(`${folder}/${says}`))
    if (inPackages.length === 1)
      return { to: `${inPackages[0].folder}/${says}`, base: inPackages[0].folder, way: 'package' }
    const ends = all.filter((file) => file.endsWith(`/${says}`))
    return ends.length === 1 ? { to: ends[0], way: 'end' } : ends.length ? { several: ends } : undefined
  }

  for (const from of all) {
    if (NOT_OURS.test(from) || !(CODE.test(from) || TEXT.test(from))) continue
    const text = readFileSync(join(root, from), 'utf8')
    const add = (kind, start, end, found) => {
      const says = text.slice(start, end)
      names.push({ from, kind, start, end, says, ...found })
    }
    if (CODE.test(from)) readCode(from, text, { add, imported, written })
    else if (from.endsWith('.css')) readStyle(from, text, { add, imported, written })
    else if (from.endsWith('package.json') && packageOf(from)?.manifest === from)
      readManifest(text, { add, folder: packageOf(from).folder })
    else readWords(text, 0, 'words', { add, written: (says) => written(from, says) })
    for (const { 1: glob, index } of text.matchAll(GLOB)) {
      const start = index + text.slice(index).indexOf(glob)
      add('pattern', start, start + glob.length, { means: all.filter((file) => matchesGlob(file, glob)) })
    }
  }
  return { root, files, packages, packageOf, names }
}

const isFile = (path) => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false

/** What git leaves out on purpose, and names our files all the same: the notes for agents, and our own tools. */
const leftOut = (root) =>
  globSync(['{packages,apps,scripts}/**/AGENTS.md', 'context/tools/**/*.{ts,tsx,mjs,sh,md}'], {
    cwd: root,
    exclude: (path) => /(^|\/)(node_modules|out|dist|\.next)$/.test(path),
  })

function packagesIn(root, files) {
  return [...files]
    .filter((file) => /^(packages|apps)\/[\w-]+\/package\.json$|^landing\/package\.json$/.test(file))
    .map((manifest) => {
      const its = JSON.parse(readFileSync(join(root, manifest), 'utf8'))
      return {
        folder: posix.dirname(manifest),
        manifest,
        name: its.name ?? '',
        exports: its.exports ?? {},
        needs: new Set([...Object.keys(its.dependencies ?? {}), ...Object.keys(its.devDependencies ?? {})]),
      }
    })
}

/** `./talk/kept` in `exports` is `./src/talk/kept.ts`. The exact name goes before a pattern, like in Node. */
export function targetOf({ folder, exports }, key) {
  if (exports[key]) return posix.join(folder, exports[key])
  for (const [name, target] of Object.entries(exports)) {
    const [before, after] = name.split('*')
    if (after === undefined || !key.startsWith(before) || !key.endsWith(after)) continue
    return posix.join(folder, target.replace('*', key.slice(before.length, key.length - after.length)))
  }
  return undefined
}

/** `import.meta.url` */
const beside = (one) =>
  one?.type === 'MemberExpression' && one.object.type === 'MetaProperty' && one.property.name === 'url'

function readCode(from, text, { add, imported, written }) {
  const { program, module, comments, errors } = parseSync(from, text)
  if (errors.length) throw new Error(`${from} can't be read: ${errors[0].message}`)
  const taken = new Set()
  const link = (kind, start, end) => {
    taken.add(start)
    const found = imported(from, text.slice(start, end))
    if (found.ours) add(kind, start, end, { to: found.to, link: true })
    else add(kind, start, end, { package: text.slice(start, end), link: true })
  }
  for (const { start, moduleRequest: at } of module.staticImports)
    link(text.startsWith('import type', start) ? 'type' : 'import', at.start + 1, at.end - 1)
  for (const { start, entries } of module.staticExports) {
    const at = entries.find((entry) => entry.moduleRequest)?.moduleRequest
    if (at) link(text.startsWith('export type', start) ? 'type' : 'import', at.start + 1, at.end - 1)
  }
  for (const { moduleRequest: at } of module.dynamicImports) {
    const says = text.slice(at.start, at.end)
    if (/^(['"])[^'"]*\1$/.test(says)) link('later', at.start + 1, at.end - 1)
    else add('worked out', at.start, at.end, {})
  }
  walk(program, (node) => {
    if (node.type === 'TSImportType' && node.source) link('type', node.source.start + 1, node.source.end - 1)
    if (node.type === 'NewExpression' && node.callee.name === 'URL' && beside(node.arguments[1])) {
      const [what] = node.arguments
      if (what.type === 'Literal') {
        const to = posix.join(posix.dirname(from), what.value)
        taken.add(what.start + 1)
        add('address', what.start + 1, what.end - 1, { to, link: true })
      }
    }
    if (node.type === 'Literal' && typeof node.value === 'string' && !taken.has(node.start + 1))
      readWords(text.slice(node.start + 1, node.end - 1), node.start + 1, 'words', {
        add,
        written: (says) => written(from, says),
      })
    if (node.type === 'TemplateElement')
      readWords(text.slice(node.start, node.end), node.start, 'words', { add, written: (says) => written(from, says) })
  })
  for (const { start, end } of comments)
    readWords(text.slice(start, end), start, 'comment', { add, written: (says) => written(from, says) })
}

function walk(node, see) {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) for (const one of node) walk(one, see)
  else {
    if (node.type) see(node)
    for (const key in node) if (key !== 'type' && typeof node[key] === 'object') walk(node[key], see)
  }
}

function readStyle(from, text, { add, imported, written }) {
  const bare = text.replace(/\/\*[^]*?\*\//g, (note) => ' '.repeat(note.length))
  for (const hit of bare.matchAll(/@import\s+(?:url\()?['"]([^'"]+)['"]|url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
    const says = hit[1] ?? hit[2],
      start = hit.index + hit[0].indexOf(says)
    // `data:` holds the picture itself, and `/first/room.jpg` is an address on the web page.
    if (/^(data|https?):|^\//.test(says)) continue
    const found = imported(from, says)
    if (found.ours) add(hit[1] ? 'style' : 'picture', start, start + says.length, { to: found.to, link: true })
  }
  for (const note of text.matchAll(/\/\*[^]*?\*\//g))
    readWords(note[0], note.index, 'comment', { add, written: (says) => written(from, says) })
}

function readManifest(text, { add, folder }) {
  const { exports = {} } = JSON.parse(text)
  for (const [key, target] of Object.entries(exports)) {
    if (key.includes('*')) continue
    const start = text.indexOf(`"${target}"`, text.indexOf(`"${key}"`)) + 1
    add('exports', start, start + target.length, { to: posix.join(folder, target), key })
  }
}

function readWords(text, offset, kind, { add, written }) {
  for (const { 0: says, index } of text.matchAll(PATH)) {
    if (says.includes('*')) continue
    const found = written(says)
    if (found) add(kind, offset + index, offset + index + says.length, found)
  }
}

if (import.meta.main) {
  const { names, files } = whoNamesWhom(process.cwd()),
    kinds = Object.groupBy(names, ({ kind }) => kind)
  console.log(`${files.size} files`)
  for (const [kind, its] of Object.entries(kinds)) console.log(`${String(its.length).padStart(6)}  ${kind}`)
  const lost = names.filter(({ link, to }) => link && to !== undefined && !files.has(to) && !to.endsWith('/'))
  for (const { from, says, kind } of lost) console.log(`not there: ${from} names ${says} (${kind})`)
  for (const { from, says } of kinds['worked out'] ?? [])
    console.log(`only known when it runs: ${from}  import(${says.slice(0, 80)})`)
}
