// Omada Design System v4.0 · Stage gold sample · Zero-Touch Cloud Provisioning
// No-cursor system story: Gateway, Switch, and Wi-Fi 7 AP advance through
// Pending -> Adopting -> Online while VLAN/SSID profile sync rolls to 100%,
// then transitions cleanly to a second branch site so the loop resets without jump.
import { Bar, Check, Count, Meter, Roll, Spinner, Stage, States, Window, type Act } from '../../../../skills/stageshow/kit'
import './ztp.css'

type DeviceStatus = 'pending' | 'adopting' | 'online'
type Device = { name: string; model: string; role: string }
type SiteScene = { site: string; badge: string; template: string; devices: Device[] }

const SITES: SiteScene[] = [
  {
    site: 'Harbor Branch · Bldg A',
    badge: 'HB',
    template: 'Hospitality-VLAN20 + GuestWiFi',
    devices: [
      { name: 'Core SD-WAN Gateway', model: 'ER8411', role: 'WAN / VPN' },
      { name: 'Distribution PoE++ Switch', model: 'SG3428XMP', role: '24-Port 10G' },
      { name: 'Lobby Wi-Fi 7 AP', model: 'EAP773', role: 'Tri-Band 6 GHz' },
    ],
  },
  {
    site: 'Northgate Clinic · Floor 3',
    badge: 'NC',
    template: 'Clinic-ZeroTrust + Staff-802.1X',
    devices: [
      { name: 'Edge Security Gateway', model: 'ER707-M2', role: 'Dual-WAN' },
      { name: 'Access PoE+ Switch', model: 'SG2218P', role: '16-Port PoE+' },
      { name: 'Corridor Ceiling AP', model: 'EAP670', role: 'AX5400 Wi-Fi 6' },
    ],
  },
]

type S = {
  scene: number
  statuses: [DeviceStatus, DeviceStatus, DeviceStatus]
  progress: number
}

const START: S = { scene: 0, statuses: ['pending', 'pending', 'pending'], progress: 0 }
const POSTER: S = { scene: 0, statuses: ['online', 'online', 'online'], progress: 100 }

async function onboardSite(a: Act<S>, sc: number) {
  await a.set({ scene: sc, statuses: ['pending', 'pending', 'pending'], progress: 12 })
  await a.wait(650)
  a.mark(`site-${sc}-gw`)
  await a.set({ statuses: ['adopting', 'pending', 'pending'], progress: 28 })
  await a.wait(600)
  await a.set({ statuses: ['online', 'adopting', 'pending'], progress: 56 })
  await a.wait(650)
  a.mark(`site-${sc}-sw`)
  await a.set({ statuses: ['online', 'online', 'adopting'], progress: 82 })
  await a.wait(650)
  a.mark(`site-${sc}-done`)
  await a.set({ statuses: ['online', 'online', 'online'], progress: 100 })
  await a.wait(1700)
}

async function script(a: Act<S>) {
  await a.wait(500)
  await onboardSite(a, 0)
  await onboardSite(a, 1)
}

export default function OmadaZtpRollout() {
  return (
    <Stage<S>
      width={720}
      height={440}
      compact={{ below: 600, width: 358, height: 320 }}
      initial={START}
      poster={POSTER}
      script={script}
      className="ztp"
    >
      {(s) => {
        const site = SITES[s.scene]
        const onlineCount = s.statuses.filter((st) => st === 'online').length
        return (
          <>
            <div className="ztp-wash" />
            <Window url="omada.tplinkcloud.com/ztp" className="ztp-window">
              <div className="ztp-head">
                <div className="ztp-site">
                  <span className="ztp-badge" data-scene={s.scene}>
                    {site.badge}
                  </span>
                  <div className="ztp-site-meta">
                    <span className="ztp-title">
                      <Roll variant="fade">{site.site}</Roll>
                    </span>
                    <span className="ztp-sub">
                      Profile · <Roll variant="fade">{site.template}</Roll>
                    </span>
                  </div>
                </div>
                <span className="ztp-pill" data-ready={onlineCount === 3 || undefined}>
                  <Count value={onlineCount} duration={360} /> / 3 Online
                </span>
              </div>

              <div className="ztp-progress">
                <div className="ztp-progress-head">
                  <span className="ztp-muted">Template Provisioning (Demo)</span>
                  <span className="ztp-pct">
                    <Count value={s.progress} duration={480} format={(n) => `${Math.round(n)}%`} />
                  </span>
                </div>
                <Meter value={s.progress / 100} tone={s.progress === 100 ? 'success' : 'accent'} />
              </div>

              <div className="ztp-list">
                {site.devices.map((dev, idx) => {
                  const st = s.statuses[idx]
                  return (
                    <div key={`${s.scene}-${dev.model}`} className="ztp-row" data-state={st}>
                      <span className="ztp-dot" data-state={st} />
                      <div className="ztp-dev">
                        <span className="ztp-dev-name">{dev.name}</span>
                        <span className="ztp-dev-meta">
                          {dev.model} · {dev.role}
                        </span>
                      </div>
                      <span className="ztp-status" data-state={st}>
                        <States
                          value={st}
                          states={{
                            pending: 'Queued',
                            adopting: (
                              <span className="ztp-inline">
                                <Spinner size={12} /> Syncing
                              </span>
                            ),
                            online: (
                              <span className="ztp-inline">
                                <Check on size={12} /> Online
                              </span>
                            ),
                          }}
                        />
                      </span>
                    </div>
                  )
                })}
              </div>

              <div className="ztp-foot">
                <span className="omd-stage-mark" aria-hidden="true" />
                <Bar w={92} h={5} tone={2} />
                <span className="ztp-muted" style={{ marginLeft: 'auto' }}>
                  Zero-Touch Cloud
                </span>
              </div>
            </Window>
          </>
        )
      }}
    </Stage>
  )
}
