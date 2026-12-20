import { useEffect } from 'react'
import { Decor } from './components/Decor'
import { useBooth } from './lib/booth'
import { Home } from './screens/Home'
import { Lobby } from './screens/Lobby'
import { Result } from './screens/Result'
import { Session } from './screens/Session'
import { Setup } from './screens/Setup'

const WORDS = { home: 'Foto', lobby: 'Ruang', setup: 'Atur', session: 'Foto', result: 'Hasil' }

export function App() {
  const { screen, link, shared } = useBooth()
  const view = screen === 'home' ? 'home' : link === 'full' || link === 'unsupported' ? 'lobby' : shared.phase

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [view])

  return (
    <>
      <Decor word={WORDS[view]} sky={view === 'home'} />
      {view === 'home' && <Home />}
      {view === 'lobby' && <Lobby />}
      {view === 'setup' && <Setup />}
      {view === 'session' && <Session />}
      {view === 'result' && <Result />}
    </>
  )
}
