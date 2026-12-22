import { useState } from 'react'
import Intro from './intro/Intro'
import MainPage from './main/MainPage'

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const skipParam = new URLSearchParams(window.location.search).has('skip')
// a link straight to a shoot or a section goes straight there
const deepLink = window.location.hash.length > 1

export default function App() {
  const [intro, setIntro] = useState(!(reduced || skipParam || deepLink))
  const [run, setRun] = useState(0)
  const [entered, setEntered] = useState(!intro)

  return (
    <>
      {/* mounted from the start, under the intro, so nothing heavy loads at the hand-off */}
      <MainPage entered={entered} onReplay={() => { setRun((r) => r + 1); setIntro(true); setEntered(false) }} />
      {intro && <Intro key={run} onHandoff={() => setEntered(true)} onDone={() => setIntro(false)} />}
    </>
  )
}
