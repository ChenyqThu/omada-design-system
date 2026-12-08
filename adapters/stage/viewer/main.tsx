// Omada Stage Adapter · viewer
//   /                                   index of Omada and upstream examples
//   /?capture=omada-licenses            direct capture route (native clocks) for film.mjs
//   /?capture=upstream:hero-demo        any upstream Stageshow example
//   /?capture=upstream:hero-demo&look=omada   the same example under the Omada look
//   &still=1                            the poster (reduced-motion) frame
import { Component, StrictMode, type ComponentType, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { StillContext } from '../../../skills/stageshow/kit/reduced-motion'
import '../look-omada.css'
import './viewer.css'

type Mod = { default: ComponentType }
const omada = import.meta.glob<Mod>('../examples/*/index.tsx')
const upstream = import.meta.glob<Mod>('../../../skills/stageshow/examples/*/index.tsx')
const idOf = (p: string) => p.split('/').at(-2)!

class Boundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null }
  static getDerivedStateFromError(error: Error) { return { error: error.message } }
  render() { return this.state.error ? <p role="alert">Example failed to render: {this.state.error}</p> : this.props.children }
}

function resolve(name: string) {
  if (name.startsWith('upstream:')) return upstream[`../../../skills/stageshow/examples/${name.slice(9)}/index.tsx`]
  return omada[`../examples/${name}/index.tsx`]
}

async function boot() {
  const params = new URLSearchParams(location.search)
  const root = createRoot(document.getElementById('root')!)
  const name = params.get('capture')
  if (name) {
    const load = resolve(name)
    if (!load) { root.render(<p role="alert">Unknown example: {name}</p>); return }
    const { default: Demo } = await load()
    const still = params.get('still') === '1'
    const look = params.get('look') ?? (name.startsWith('upstream:') ? '' : 'omada')
    root.render(
      <StrictMode>
        <div id="example" className={look ? `look-${look}` : undefined}>
          <Boundary><StillContext.Provider value={still}><Demo /></StillContext.Provider></Boundary>
        </div>
      </StrictMode>,
    )
    return
  }
  const list = (title: string, ids: string[], prefix: string) => (
    <section>
      <h2>{title} <small>{ids.length}</small></h2>
      <ul>{ids.map((id) => (
        <li key={id}>
          <a href={`?capture=${prefix}${id}`}>{id}</a>
          {prefix && <> · <a href={`?capture=${prefix}${id}&look=omada`}>Omada look</a></>}
        </li>
      ))}</ul>
    </section>
  )
  root.render(
    <main className="omd-stage-index">
      <h1>Omada Stage · Examples</h1>
      <p>Omada gold first; upstream Stageshow examples follow (see adapters/stage/stage-map.json for when to load each).</p>
      {list('Omada gold', Object.keys(omada).map(idOf).sort(), '')}
      {list('Stageshow upstream', Object.keys(upstream).map(idOf).sort(), 'upstream:')}
    </main>,
  )
}
boot()
