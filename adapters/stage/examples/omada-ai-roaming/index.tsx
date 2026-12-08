// Omada Design System v4.0 · Stage gold sample · AI RF & Smart Roaming Optimization
// Telemetry choreography: Ch 36 interference triggers automatic 6 GHz channel
// replanning; client handoff latency drops 138 ms -> 16 ms and RF Health rolls 76 -> 98.
import { Bar, Chart, Check, Count, Meter, Roll, Spinner, Stage, States, Window, type Act } from '../../../../skills/stageshow/kit'
import './roaming.css'

type Phase = 'congested' | 'tuning' | 'optimized'
type S = {
  phase: Phase
  channel: string
  width: string
  latency: number
  health: number
  series: number[]
}

const START: S = {
  phase: 'congested',
  channel: '5 GHz · Ch 36',
  width: '80 MHz · 68% util',
  latency: 138,
  health: 76,
  series: [78, 75, 74, 72, 76, 74, 76],
}

const POSTER: S = {
  phase: 'optimized',
  channel: '6 GHz · Ch 69',
  width: '320 MHz · 14% util',
  latency: 16,
  health: 98,
  series: [76, 78, 84, 91, 95, 97, 98],
}

async function script(a: Act<S>) {
  await a.set(START)
  await a.wait(1200)
  a.mark('detect')
  await a.set({
    phase: 'tuning',
    channel: 'AI Scanning 6 GHz…',
    width: 'Evaluating 320 MHz',
    latency: 84,
    health: 86,
    series: [76, 75, 76, 79, 82, 85, 86],
  })
  await a.wait(1100)
  a.mark('optimized')
  await a.set(POSTER)
  await a.wait(2400)
}

export default function OmadaAiRoaming() {
  return (
    <Stage<S>
      width={720}
      height={440}
      compact={{ below: 600, width: 358, height: 320 }}
      initial={START}
      poster={POSTER}
      script={script}
      className="airf"
    >
      {(s, _rect, layout) => (
        <>
          <div className="airf-wash" />
          <Window url="omada.tplinkcloud.com/ai-rf" className="airf-window">
            <div className="airf-top">
              <div className="airf-title-wrap">
                <span className="omd-stage-mark" aria-hidden="true" />
                <span className="airf-title">AI RF Optimization · Ballroom APs</span>
              </div>
              <span className="airf-badge" data-phase={s.phase}>
                <States
                  value={s.phase}
                  states={{
                    congested: 'Interference',
                    tuning: (
                      <span className="airf-inline">
                        <Spinner size={12} /> Replanning
                      </span>
                    ),
                    optimized: (
                      <span className="airf-inline">
                        <Check on size={12} /> Optimal
                      </span>
                    ),
                  }}
                />
              </span>
            </div>

            <div className="airf-grid">
              <div className="airf-card" data-accent={s.phase === 'optimized' || undefined}>
                <span className="airf-label">RF Health Score (Demo)</span>
                <div className="airf-big">
                  <Count value={s.health} duration={750} />
                  <small>/100</small>
                </div>
                <Chart data={s.series} width={layout === 'compact' ? 120 : 210} height={44} className="airf-chart" />
              </div>

              <div className="airf-card">
                <span className="airf-label">802.11k/v/r Roaming</span>
                <div className="airf-big" data-warn={s.phase === 'congested' || undefined}>
                  <Count value={s.latency} duration={750} format={(n) => `${Math.round(n)} ms`} />
                </div>
                <div className="airf-chan">
                  <span className="airf-chan-name">
                    <Roll variant="fade">{s.channel}</Roll>
                  </span>
                  <span className="airf-chan-sub">
                    <Roll variant="fade">{s.width}</Roll>
                  </span>
                </div>
              </div>
            </div>

            <div className="airf-meter-bar">
              <div className="airf-meter-head">
                <span className="airf-label">Channel Utilization Headroom</span>
                <Bar w={64} h={5} tone={2} />
              </div>
              <Meter value={s.health / 100} tone={s.phase === 'optimized' ? 'success' : 'accent'} />
            </div>
          </Window>
        </>
      )}
    </Stage>
  )
}
