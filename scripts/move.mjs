// Moves files, and corrects every place that names them. Nothing else: a move is its own commit.
//   node scripts/move.mjs --part packages/ui/src/parts    every file of this part that "moves" in files.map
//   node scripts/move.mjs --part core/kept                every file that goes into this new folder
//   node scripts/move.mjs --all                           all of them
//   node scripts/move.mjs --list moves.txt                lines like "packages/core/src/a.ts -> packages/core/src/b/a.ts"
// --dry only says what it would do. --map says where files.map is. --leave <old path> leaves one out.
// It refuses a file that would point backwards in its new place (core using React, a package using an app): that one has to be cut, not moved.
// At the end it compares who names whom before and after. If that isn't the same, it says so and stops with an error. `git checkout . && git clean -fd <folder>` undoes it.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmdirSync, writeFileSync } from 'node:fs'
import { dirname, join, posix, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { relativeTo, targetOf, whoNamesWhom } from './who-names-whom.mjs'

const ROOT = join(import.meta.dirname, '..'),
  /** How the plan shortens a folder. */
  SHORT = {
    core: 'packages/core/src',
    server: 'packages/server/src',
    ui: 'packages/ui/src',
    emails: 'packages/emails/src',
    desktop: 'apps/desktop/src',
  }
/** Who may never use whom. The same as in who-may-use-whom.json, for whole packages. */
const NEVER = {
  '@kakite/core': /^@kakite\/|^react|^@tanstack\/react|^@base-ui\/|^electron$|^next(\/|$)/,
  '@kakite/server': /^@kakite\/(ui|emails|web|desktop|live)|^react|^electron$/,
  '@kakite/ui': /^@kakite\/(server|emails|web|desktop|live)|^electron$|^next(\/|$)/,
}
const { values: asked } = parseArgs({
  options: {
    part: { type: 'string', multiple: true },
    all: { type: 'boolean' },
    list: { type: 'string' },
    map: { type: 'string', default: 'context/plan/architecture/check/files.map' },
    leave: { type: 'string', multiple: true, default: [] },
    dry: { type: 'boolean' },
  },
})

const before = whoNamesWhom(ROOT),
  moves = asked.list
    ? fromList(readFileSync(asked.list, 'utf8'))
    : fromMap(readFileSync(resolve(ROOT, asked.map), 'utf8'))
for (const file of asked.leave) moves.delete(file)
const place = (file) => moves.get(file) ?? file,
  look = new Map(),
  /** Something no script can know. A person or an agent reads each of them. */
  say = (why, what) =>
    look.set(
      why,
      [...(look.get(why) ?? new Set()), what].filter((one, at, all) => all.indexOf(one) === at),
    )
check()

const packages = before.packages.map((its) => ({ ...its, exports: movedExports(its) })),
  packageOf = (file) => packages.find(({ folder }) => file.startsWith(`${folder}/`)),
  /** The files as they'll be. */
  later = new Set([...before.files].map(place)),
  edits = new Map(),
  added = new Map()
const edit = ({ from, start, end }, says) => edits.set(from, [...(edits.get(from) ?? []), { start, end, says }])
for (const name of before.names) correct(name)
sayWhatNoScriptKnows()

if (!asked.dry) {
  write()
  carry()
  tidy()
}
report()

// ---- which files move

function fromList(text) {
  return new Map(
    text
      .split('\n')
      .filter((line) => line.includes('->'))
      .map((line) => line.split('->').map((side) => side.trim())),
  )
}

function fromMap(text) {
  const found = new Map()
  let folder
  for (const line of text.split('\n')) {
    if (line.startsWith('@ ')) folder = line.slice(2)
    const [name, verb, to] = line.split('|')
    if (verb !== 'moves') continue
    const files =
      name === '*' ? [...before.files].filter((file) => posix.dirname(file) === folder) : [`${folder}/${name}`]
    for (const file of files) {
      const there = longName(to, posix.basename(file)),
        // Some of a part may have gone already.
        isDone = !before.files.has(file) && before.files.has(there)
      if (
        !isDone &&
        (asked.all || asked.part?.some((part) => part === folder || longName(part, '') === posix.dirname(there)))
      )
        found.set(file, there)
    }
  }
  return found
}

function longName(to, name) {
  const [first, ...rest] = to.split('/'),
    path = [SHORT[first] ?? first, ...rest].join('/')
  return path.endsWith('/') ? path + name : path
}

function check() {
  const wrong = []
  const taken = new Set()
  for (const [from, to] of moves) {
    if (!before.files.has(from)) wrong.push(`${from} isn't there`)
    if (before.files.has(to) && !moves.has(to)) wrong.push(`${to} is there already, and ${from} would go over it`)
    if (taken.has(to)) wrong.push(`two files would go to ${to}`)
    taken.add(to)
  }
  if (!moves.size) wrong.push('Nothing to move. Is the part written like in files.map?')
  wrong.push(...backwards())
  if (!wrong.length) return
  console.error(wrong.join('\n'))
  process.exit(1)
}

/** Both ends: a file that moves, and a file that uses one that moves. */
function backwards() {
  const found = new Map()
  for (const { from, to, package: theirs, link, kind } of before.names) {
    if (!link || kind === 'picture' || !(moves.has(from) || moves.has(to)) || !place(from).includes('/src/')) continue
    const mine = before.packageOf(place(from))?.name,
      its = theirs ?? before.packageOf(place(to ?? ''))?.name
    if (!its || its === mine || !NEVER[mine]?.test(its)) continue
    if (NEVER[before.packageOf(from)?.name]?.test(theirs ?? before.packageOf(to)?.name)) continue
    const which = moves.has(from) ? from : to
    found.set(which, [...(found.get(which) ?? []), `${place(from)} would use ${theirs ?? place(to)}`])
  }
  return [...found].map(([file, why]) => `${file} can't just move:\n${why.map((one) => `    ${one}`).join('\n')}`)
}

// ---- what each place says afterwards

function movedExports({ folder, exports }) {
  return Object.fromEntries(
    Object.entries(exports).flatMap(([key, target]) => {
      const to = place(posix.join(folder, target))
      return to.startsWith(`${folder}/`) ? [[key, `./${posix.relative(folder, to)}`]] : []
    }),
  )
}

function correct(name) {
  const { from, kind, says, to, way, several } = name
  if (several?.some((file) => moves.has(file)))
    return say('Which file is meant? Several have this name', `${from}: ${says}`)
  if (!to || (!moves.has(to) && !moves.has(from))) return
  if (!before.files.has(to)) return
  const its = place(from),
    there = place(to)
  if (kind === 'exports') {
    const { folder } = before.packageOf(from)
    if (there.startsWith(`${folder}/`)) edit(name, `./${posix.relative(folder, there)}`)
    else say('A door in `exports` is gone, because its file is in another package now', `${from}: ${name.key}`)
    return
  }
  if (kind === 'address') return edit(name, relativeTo(its, there))
  if (name.link) return edit(name, linkTo(its, there, name))
  if (!moves.has(to) && way !== 'beside') return
  if (way === 'top') edit(name, there)
  else if (way === 'beside') edit(name, relativeTo(its, there))
  else if (way === 'package' && there.startsWith(`${name.base}/`)) edit(name, posix.relative(name.base, there))
  else if (way === 'end') edit(name, there.split('/').slice(-says.split('/').length).join('/'))
  else if (way === 'only its name' && kind === 'comment') edit(name, posix.basename(there))
  else say('Names a file that moves, in a way that isn’t sure', `${from}: ${says}`)
}

/** The shortest honest way from one file to the other. What still works stays as it is, so the change stays small. */
function linkTo(from, to, { says, kind }) {
  const mine = packageOf(from),
    its = packageOf(to)
  if (kind === 'picture' || kind === 'style') {
    if (its !== mine && to.includes('/public/')) {
      say('A picture is on the web page now, so its address begins at the top', `${from}: ${to}`)
      return `/${to.split('/public/')[1]}`
    }
    return relativeTo(from, to)
  }
  if (mine === its) return says.startsWith('@/') ? `@/${posix.relative(mine.folder, to)}` : relativeTo(from, to)
  if (!its?.name.startsWith('@kakite/')) {
    say('Outside of the packages: named by its path', `${from} -> ${to}`)
    return relativeTo(from, to)
  }
  if (!mine) return relativeTo(from, to)
  if (says.startsWith(`${its.name}/`) && targetOf(its, `.${says.slice(its.name.length)}`) === to) return says
  if (!mine.needs.has(its.name))
    say('Has no such package in its package.json', `${mine.name} now needs ${its.name}: ${from}`)
  return `${its.name}${doorTo(its, to).slice(1)}`
}

function doorTo(its, to) {
  const target = `./${posix.relative(its.folder, to)}`,
    exact = Object.entries(its.exports).find(([key, one]) => one === target && !key.includes('*'))
  if (exact) return exact[0]
  for (const [key, one] of Object.entries(its.exports)) {
    const [before_, after] = one.split('*')
    if (after === undefined || !target.startsWith(before_) || !target.endsWith(after)) continue
    const door = key.replace('*', target.slice(before_.length, target.length - after.length))
    if (targetOf(its, door) === to) return door
  }
  const door = target.replace('./src/', './').replace(/\.tsx?$/, '')
  if (later.has(targetOf(its, door))) throw new Error(`${its.name} has a door ${door} for another file already`)
  its.exports[door] = target
  added.set(its.manifest, [...(added.get(its.manifest) ?? []), [door, target]])
  say('A new door in `exports`, because another package needs it', `${its.manifest}: ${door}`)
  return door
}

function sayWhatNoScriptKnows() {
  for (const { from, kind, says, to } of before.names) {
    if (kind === 'worked out' && moves.has(from))
      say('The name of what it loads is only known when it runs', `${from}: ${says}`)
    if (kind === 'address' && to.endsWith('/') && [...moves.keys()].some((file) => file.startsWith(to)))
      say('Puts a path together out of a folder and names', `${from}: ${says}`)
    if (kind === 'import' && !to && moves.has(from) && !says.startsWith('node:')) needed(from, says)
  }
  for (const from of moves.keys())
    if (
      /\.(tsx?|mjs)$/.test(from) &&
      /import\.meta\.(dirname|filename|env)|process\.cwd/.test(readFileSync(join(ROOT, from), 'utf8'))
    )
      say('Counts folders from where it lies, maybe only after it’s built', from)
}

/** pnpm gives a package only what its own package.json names. */
function needed(from, says) {
  const its = packageOf(place(from)),
    name = says
      .split('/')
      .slice(0, says.startsWith('@') ? 2 : 1)
      .join('/')
  if (its && its !== before.packageOf(from) && !its.needs.has(name) && its.name !== name)
    say('Has no such package in its package.json', `${its.name} now needs ${name}: ${place(from)}`)
}

// ---- doing it

function write() {
  for (const [file, its] of edits) {
    let text = readFileSync(join(ROOT, file), 'utf8')
    for (const { start, end, says } of its.toSorted((one, other) => other.start - one.start))
      text = text.slice(0, start) + says + text.slice(end)
    writeFileSync(join(ROOT, file), text)
  }
  for (const { manifest, exports } of before.packages) {
    const now = packages.find((one) => one.manifest === manifest).exports,
      gone = Object.keys(exports).filter((key) => !(key in now)),
      doors = added.get(manifest) ?? []
    if (!gone.length && !doors.length) continue
    let text = readFileSync(join(ROOT, manifest), 'utf8')
    for (const key of gone) text = text.replace(new RegExp(`\\n?[ \\t]*${JSON.stringify(key)}: "[^"]*",?(?=\\s)`), '')
    for (const [door, target] of doors) text = text.replace(/("exports": \{)(\s*)/, `$1$2"${door}": "${target}",$2`)
    writeFileSync(join(ROOT, manifest), text)
  }
}

/** First aside and then to their place, because two files may swap their names. */
function carry() {
  const aside = [...moves].map(([from, to], at) => {
    const wait = join(ROOT, `${from}.moving-${at}`)
    renameSync(join(ROOT, from), wait)
    return [wait, join(ROOT, to)]
  })
  for (const [wait, to] of aside) {
    mkdirSync(dirname(to), { recursive: true })
    renameSync(wait, to)
  }
  for (const from of moves.keys())
    for (
      let folder = dirname(join(ROOT, from));
      existsSync(folder) && !readdirSync(folder).length;
      folder = dirname(folder)
    )
      rmdirSync(folder)
}

/** A longer path can make a line too long, and an import in two lines is one line more. */
function tidy() {
  const touched = [...new Set([...edits.keys(), ...moves.keys()])]
    .map(place)
    .filter((file) => /\.(tsx?|mjs|css)$/.test(file) && !file.startsWith('context/'))
  if (touched.length) execFileSync(join(ROOT, 'node_modules/.bin/oxfmt'), touched, { cwd: ROOT, stdio: 'ignore' })
  const limits = () => JSON.parse(readFileSync(join(ROOT, 'scripts/long-files.json'), 'utf8')),
    were = limits()
  execFileSync('node', ['scripts/long-files.mjs', '--begin'], { cwd: ROOT, stdio: 'ignore' })
  for (const [file, lines] of Object.entries(limits()))
    if (lines > (were[file] ?? 500))
      say('Longer only because an import takes more lines now', `${file}: ${were[file] ?? 500} -> ${lines}`)
}

// ---- the same as before?

/** Who names whom, in the order it stands in the file: the order of the CSS and of what runs first is in it. */
function graph({ names, files }, where) {
  const rows = new Map()
  for (const { from, kind, to, says, package: theirs, link, way } of names) {
    if (way === 'only its name' || kind === 'exports' || (!link && !to)) continue
    const what = theirs ?? (to && (files.has(to) || !link) ? where(to) : `? ${says}`)
    rows.set(where(from), [...(rows.get(where(from)) ?? []), `${kind} ${what}`])
  }
  return rows
}

/** `packages/ui/src/**` means other files when one leaves the folder. Nobody can know if that's meant. */
function sayPatterns(after) {
  const now = after.names.filter(({ kind }) => kind === 'pattern')
  for (const { from, says, means } of before.names.filter(({ kind }) => kind === 'pattern')) {
    const its = now.find((one) => one.from === place(from) && one.says === says)?.means ?? [],
      gone = means.map(place).filter((file) => !its.includes(file)),
      come = its.filter((file) => !means.map(place).includes(file))
    if (gone.length || come.length)
      say(
        'This pattern means other files now',
        `${from}: ${says}\n${[...gone.map((file) => `    no longer ${file}`), ...come.map((file) => `    now also ${file}`)].join('\n')}`,
      )
  }
}

function count(rows) {
  return [...rows.values()].flat().length
}

function report() {
  for (const [from, to] of moves) {
    const by = before.names.filter((name) => name.link && name.to === from).length,
      its = before.names.filter((name) => name.link && name.from === from && name.to).length
    console.log(`${from}\n  -> ${to}   named by ${by}, names ${its}`)
  }
  console.log(
    `\n${moves.size} files move. ${[...edits.values()].flat().length} places in ${edits.size} files are corrected.`,
  )
  const after = asked.dry ? undefined : whoNamesWhom(ROOT)
  if (after) sayPatterns(after)
  for (const [why, what] of look) console.log(`\n${why} (${what.length}):\n${what.map((one) => `  ${one}`).join('\n')}`)
  if (after)
    compare(
      graph(before, place),
      graph(after, (file) => file),
    )
}

function compare(was, is) {
  const other = []
  for (const file of new Set([...was.keys(), ...is.keys()])) {
    const [one, two] = [was.get(file) ?? [], is.get(file) ?? []]
    if (one.join('\n') === two.join('\n')) continue
    const rows = [
      ...one.filter((row) => !two.includes(row)).map((row) => `    was: ${row}`),
      ...two.filter((row) => !one.includes(row)).map((row) => `    is:  ${row}`),
    ]
    other.push(`  ${file}\n${rows.join('\n') || '    another order'}`)
  }
  console.log(`\nWho names whom: ${count(was)} before, ${count(is)} after.`)
  if (!other.length) return console.log('The same, in the same order.')
  console.error(`NOT the same in ${other.length} files:\n${other.join('\n')}`)
  process.exitCode = 1
}
