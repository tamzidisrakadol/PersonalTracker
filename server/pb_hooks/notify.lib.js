/// <reference path="../pb_data/types.d.ts" />

// All notify logic lives here as a required lib: PocketBase runs each hook handler
// in an isolated runtime that cannot see file-scope functions, so the .pb.js file
// only require()s this and calls in. Uses the UI's planner (planner.lib.js).

const SIG_PATH = `${__hooks}/../pb_data/.risk_sig`

const hrs = (h) => (Math.round(h * 4) / 4).toString().replace(/\.0+$/, '') + 'h'
const planner = () => require(`${__hooks}/planner.lib.js`)

function asArray(v) {
  if (Array.isArray(v)) return v
  try {
    return JSON.parse(String.fromCharCode.apply(null, v))
  } catch (e) {
    return [0, 1, 2, 3, 4]
  }
}
function day(v) {
  const s = v ? String(v) : ''
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : ''
}
function bytesToStr(b) {
  if (typeof b === 'string') return b
  try {
    return String.fromCharCode.apply(null, b)
  } catch (e) {
    return ''
  }
}

function loadState() {
  const tickets = []
  for (const r of $app.findAllRecords('tickets')) {
    tickets.push({
      id: r.id,
      key: r.get('key'),
      title: r.get('title'),
      team: r.get('team_id'),
      project: r.get('project_id'),
      pri: r.get('priority'),
      status: r.get('status'),
      est: r.get('estimate_h'),
      spent: r.get('spent_h'),
      due: day(r.get('deadline')),
    })
  }
  const s = $app.findAllRecords('settings')[0]
  const settings = {
    hpd: s ? s.get('focus_hours_per_day') : 7,
    workdays: s ? asArray(s.get('workdays')) : [0, 1, 2, 3, 4],
  }
  return { tickets, settings }
}

function push(title, body) {
  const topic = $os.getenv('NTFY_TOPIC')
  if (!topic) {
    $app.logger().warn('ntfy: NTFY_TOPIC not set — skipping push', 'title', title)
    return
  }
  const base = ($os.getenv('NTFY_URL') || 'https://ntfy.sh').replace(/\/+$/, '')
  try {
    $http.send({ url: base + '/' + topic, method: 'POST', body: body, headers: { Title: title } })
  } catch (err) {
    $app.logger().error('ntfy push failed: ' + err)
  }
}

function morning() {
  const pl = planner()
  const { tickets, settings } = loadState()
  const today = pl.isoToday()
  const p = pl.plan(tickets, settings, today)
  const r = pl.risks(tickets, settings, today)
  if (!p.rows.length) {
    push('Today: nothing scheduled', 'No open work with time left.')
    return
  }
  const total = p.rows.reduce((s, x) => s + x.alloc, 0)
  const lines = p.rows.map((x) => `${x.t.key || '—'}  ${hrs(x.alloc)} — ${x.t.title}`)
  if (p.short.length) lines.push('', `⚠ deadlines need more than ${hrs(p.cap)} today`)
  if (r.length) lines.push(`⚠ ${r.length} at risk`)
  // ntfy Title is an HTTP header → keep it ASCII (unicode em-dash breaks it; body is UTF-8).
  push(`Today's plan - ${hrs(total)} of ${hrs(p.cap)}`, lines.join('\n'))
}

// Alert only when the at-risk set changes. Signature persisted to a file so it
// survives across the isolated per-run runtimes (and restarts).
function atRisk() {
  const pl = planner()
  const { tickets, settings } = loadState()
  const r = pl.risks(tickets, settings, pl.isoToday())
  const sig = r
    .map((x) => x.t.id)
    .sort()
    .join(',')

  let last = ''
  try {
    last = bytesToStr($os.readFile(SIG_PATH))
  } catch (e) {
    last = ''
  }
  if (sig === last) return
  try {
    $os.writeFile(SIG_PATH, sig, 0o644)
  } catch (e) {
    $app.logger().error('risk sig write failed: ' + e)
  }
  if (!sig) return // became clear — update state, no push
  const lines = r.map((x) => `${x.t.key || '—'} ${x.t.title} — ${hrs(x.gap)} short`)
  push(`${r.length} ticket${r.length > 1 ? 's' : ''} at risk`, lines.join('\n'))
}

module.exports = { morning, atRisk }
