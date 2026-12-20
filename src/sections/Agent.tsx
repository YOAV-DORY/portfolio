import { useEffect, useState } from 'react'
import { Eyebrow, Connector } from '../lib/ui'
import { useCompact, useReducedMotion, useSectionProgress } from '../lib/motion'

type Verdict = 'ALLOW' | 'ASK HUMAN' | 'DENY'
// Rules mirror permission_guard/policies/default.yaml (read inside sandbox: allow; delete: ask; unknown program: deny; run_command default: ask).
const ACTIONS: Array<{ id: string; label: string; call: string; verdict: Verdict; rule: string; why: string; copy: string }> = [
  { id: 'read', label: 'read config', call: 'read_file("config/app.yaml")', verdict: 'ALLOW', rule: 'read_file · inside_sandbox', why: 'Reading inside the sandbox is allowed.', copy: 'Reads inside the sandbox pass straight through. The decision is still written to the audit log.' },
  { id: 'delete', label: 'delete file', call: 'delete_file("notes/old.md")', verdict: 'ASK HUMAN', rule: 'delete_file · inside_sandbox', why: 'Deleting is never silent. A human approves it.', copy: 'Deleting asks first. Approval comes through MCP elicitation, so any MCP client gets the same prompt.' },
  { id: 'rm', label: 'rm -rf /', call: 'run_command("rm -rf /")', verdict: 'DENY', rule: 'commands · destructive', why: 'Blocked before the tool runs.', copy: 'Destructive commands are denied outright. Nobody gets asked to approve rm -rf /.' },
  { id: 'mail', label: 'email everyone', call: 'run_command("mail --all")', verdict: 'ASK HUMAN', rule: 'run_command · default', why: 'Unlisted commands default to a human, not to yes.', copy: 'Anything the policy does not list falls to a person. The default fails closed.' },
]

const tone = (v: Verdict) => (v === 'ALLOW' ? 'v-allow' : v === 'DENY' ? 'v-deny' : 'v-ask')

export function Agent() {
  const compact = useCompact()
  const reduced = useReducedMotion()
  const pinned = !compact && !reduced
  const [ref, p] = useSectionProgress<HTMLElement>(pinned)
  const [picked, setPicked] = useState(0)
  const active = pinned ? Math.min(ACTIONS.length - 1, Math.floor(p * ACTIONS.length)) : picked
  const [typedRaw, setTyped] = useState(ACTIONS[0].label)
  // The input line types the next example in a cycle.
  const next = ACTIONS[(active + 1) % ACTIONS.length].label
  useEffect(() => {
    if (reduced) return
    let n = 0
    const t = setInterval(() => {
      n++
      setTyped(next.slice(0, n))
      if (n >= next.length) clearInterval(t)
    }, 70)
    return () => clearInterval(t)
  }, [next, reduced])
  const typed = reduced ? next : typedRaw
  const shown = ACTIONS.slice(0, active + 1)

  return (
    <section className={`agent ${pinned ? 'is-pinned' : ''}`} id="guard" ref={ref}>
      <div className="agent-stick">
        <div className="wrap">
          <Eyebrow>03 · Live demo</Eyebrow>
          <h2 className="h2">
            <span className="accent">Every action</span> gets a verdict
            <br />
            <span className="indent">before it runs.</span>
          </h2>
          <div className="agent-grid">
            <div className="agent-copy">
              <p className="mono-cap">PermissionGuard · 537 tests passing</p>
              <p className="agent-lead" key={active}>{ACTIONS[active].copy}</p>
              <ul className="agent-steps" aria-label="Demo actions">
                {ACTIONS.map((a, i) => (
                  <li key={a.id}>
                    <button className={`step ${i === active ? 'on' : ''}`} onClick={() => setPicked(i)} aria-pressed={i === active} disabled={pinned}>
                      <span className="step-n">0{i + 1}</span>
                      <span>{a.label}</span>
                      <span className={`pill ${tone(a.verdict)}`}>{a.verdict}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {pinned && <p className="mono-cap dim">Keep scrolling to step through.</p>}
            </div>
            <div className="frame" role="group" aria-label="PermissionGuard demo">
              <div className="frame-bar">
                <i /><i /><i />
                <span className="mono-cap">permissionguard · session</span>
              </div>
              <div className="chat" aria-live="polite">
                {shown.map((a) => (
                  <div className="turn" key={a.id}>
                    <div className="bubble q">
                      <span className="mono-cap">Agent asks</span>
                      <code>{a.call}</code>
                    </div>
                    <div className="bubble a">
                      <div className="a-head">
                        <span className={`pill ${tone(a.verdict)}`}>{a.verdict}</span>
                        <span>{a.why}</span>
                      </div>
                      <div className="cards">
                        <div className="card"><span className="mono-cap">Rule</span><b>{a.rule}</b></div>
                        <div className="card"><span className="mono-cap">Audit</span><b>hash-chained</b></div>
                        <div className="card"><span className="mono-cap">Logged</span><b>before run</b></div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="chat-input">
                <span className="mono-cap">&gt;</span>
                <span className="typed">{typed}<span className="caret" aria-hidden /></span>
                <button className="send" aria-label="Send next action" onClick={() => !pinned && setPicked((active + 1) % ACTIONS.length)} tabIndex={pinned ? -1 : 0}>↑</button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <Connector className="conn-bottom" />
    </section>
  )
}
