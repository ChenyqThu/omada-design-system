// Omada Design System v4.0 · Stage gold sample · Port Loop Auto-Isolation
// Stacked cards choreography: SG3428XMP edge port loop alert triggers automatic
// sub-second port isolation while core 10G uplink forwarding remains uninterrupted.
import { Bar, Check, Count, Roll, Spinner, Stage, States, Window, type Act } from '../../../../skills/stageshow/kit'
import './guard.css'

type GuardState = 'healthy' | 'alert' | 'isolating' | 'protected'
type Incident = { sw: string; port: string; detail: string; ports: number }

const INCIDENTS: Incident[] = [
  { sw: 'SG3428XMP · Floor 2', port: 'Port 14', detail: 'Loopback frame burst detected', ports: 24 },
  { sw: 'SG3210X-M2 · Lobby', port: 'Port 06', detail: 'Rogue PoE short isolated', ports: 8 },
]

type S = {
  inc: number
  state: GuardState
  isolatedPorts: number
  uplinkSla: number
}

const START: S = { inc: 0, state: 'healthy', isolatedPorts: 0, uplinkSla: 99.98 }
const POSTER: S = { inc: 0, state: 'protected', isolatedPorts: 1, uplinkSla: 99.98 }

async function runIncident(a: Act<S>, inc: number) {
  await a.set({ inc, state: 'healthy', isolatedPorts: 0, uplinkSla: 99.98 })
  await a.wait(700)
  a.mark(`inc-${inc}-alert`)
  await a.set({ state: 'alert' })
  await a.wait(850)
  await a.set({ state: 'isolating' })
  await a.wait(650)
  a.mark(`inc-${inc}-protected`)
  await a.set({ state: 'protected', isolatedPorts: 1 })
  await a.wait(1900)
}

async function script(a: Act<S>) {
  await runIncident(a, 0)
  await runIncident(a, 1)
}

const formatSla = (n: number) => `${n.toFixed(2)}%`

export default function OmadaGuardAlert() {
  return (
    <Stage<S>
      width={720}
      height={440}
      compact={{ below: 600, width: 358, height: 320 }}
      initial={START}
      poster={POSTER}
      script={script}
      className="grd"
      theme="dark"
    >
      {(s) => {
        const inc = INCIDENTS[s.inc]
        const activePorts = [1, 2, 3, 4, 5, 6, 7, 8]
        const faultSlot = s.inc === 0 ? 5 : 2
        return (
          <>
            <div className="grd-wash" />
            <div className="grd-stack">
              <div className="grd-banner" data-state={s.state}>
                <div className="grd-banner-left">
                  <span className="grd-beacon" data-state={s.state} />
                  <div className="grd-banner-copy">
                    <span className="grd-banner-title">
                      <Roll variant="fade">{`${inc.sw} · ${inc.port}`}</Roll>
                    </span>
                    <span className="grd-banner-sub">
                      <States
                        value={s.state}
                        states={{
                          healthy: 'All edge ports forwarding cleanly',
                          alert: inc.detail,
                          isolating: 'Applying loopback guard isolation…',
                          protected: `${inc.port} auto-isolated · core traffic unaffected`,
                        }}
                      />
                    </span>
                  </div>
                </div>
                <span className="grd-chip" data-state={s.state}>
                  <States
                    value={s.state}
                    states={{
                      healthy: 'Normal',
                      alert: 'Loop Alert',
                      isolating: (
                        <span className="grd-inline">
                          <Spinner size={12} /> Isolating
                        </span>
                      ),
                      protected: (
                        <span className="grd-inline">
                          <Check on size={12} /> Isolated
                        </span>
                      ),
                    }}
                  />
                </span>
              </div>

              <Window url="omada.tplinkcloud.com/switch-guard" className="grd-window">
                <div className="grd-win-head">
                  <span className="omd-stage-mark" aria-hidden="true" />
                  <span className="grd-win-title">Port Telemetry (Demo)</span>
                  <span className="grd-sla">
                    Uplink SLA <Count value={s.uplinkSla} duration={400} format={formatSla} />
                  </span>
                </div>

                <div className="grd-ports">
                  {activePorts.map((p, idx) => {
                    const isFault = idx === faultSlot && s.state !== 'healthy'
                    const portState = isFault ? s.state : 'ok'
                    return (
                      <div key={p} className="grd-port" data-port-state={portState}>
                        <span className="grd-port-num">{String(p + (s.inc === 0 ? 8 : 3)).padStart(2, '0')}</span>
                        <span className="grd-port-led" />
                      </div>
                    )
                  })}
                </div>

                <div className="grd-win-foot">
                  <Bar w={84} h={5} tone={2} />
                  <span className="grd-foot-stat">
                    Isolated Ports: <strong>{s.isolatedPorts}</strong> · 10G SFP+ Up
                  </span>
                </div>
              </Window>
            </div>
          </>
        )
      }}
    </Stage>
  )
}
