import { useMemo, useState } from 'react'
import { LOCATIONS } from '@/data/locations'
import { haversineMetres, scoreFor, shuffle } from '@/lib/game'
import { StartScreen } from '@/screens/StartScreen'
import { RoundScreen } from '@/screens/RoundScreen'
import { ResultScreen } from '@/screens/ResultScreen'
import { FinalScreen } from '@/screens/FinalScreen'

const PHASE = { START: 'start', ROUND: 'round', RESULT: 'result', FINAL: 'final' }

/** The original offline single-player game, kept at /?solo=1. */
export function SoloGame() {
  const available = LOCATIONS.length
  const defaultRounds = useMemo(
    () => [5, 3, 10].find((n) => n <= available) ?? available,
    [available],
  )

  const [phase, setPhase] = useState(PHASE.START)
  const [rounds, setRounds] = useState(defaultRounds)
  const [deck, setDeck] = useState([])
  const [index, setIndex] = useState(0)
  const [guess, setGuess] = useState(null)
  const [results, setResults] = useState([])

  const score = results.reduce((sum, r) => sum + r.score, 0)

  function startGame() {
    setDeck(shuffle(LOCATIONS).slice(0, rounds))
    setIndex(0)
    setGuess(null)
    setResults([])
    setPhase(PHASE.ROUND)
  }

  function submitGuess() {
    if (!guess) return
    const location = deck[index]
    const truth = { lat: location.lat, lng: location.lng }
    const distance = haversineMetres(guess, truth)

    setResults((prev) => [
      ...prev,
      {
        id: location.id,
        name: location.name,
        guess,
        truth,
        distance,
        score: scoreFor(distance),
      },
    ])
    setPhase(PHASE.RESULT)
  }

  function nextRound() {
    if (index + 1 >= deck.length) {
      setPhase(PHASE.FINAL)
      return
    }
    setIndex((i) => i + 1)
    setGuess(null)
    setPhase(PHASE.ROUND)
  }

  if (phase === PHASE.START) {
    return (
      <StartScreen
        rounds={rounds}
        available={available}
        onRoundsChange={setRounds}
        onPlay={startGame}
      />
    )
  }

  if (phase === PHASE.FINAL) {
    return (
      <FinalScreen results={results} onPlayAgain={() => setPhase(PHASE.START)} />
    )
  }

  if (phase === PHASE.RESULT) {
    return (
      <ResultScreen
        result={results[results.length - 1]}
        isLastRound={index + 1 >= deck.length}
        onNext={nextRound}
      />
    )
  }

  return (
    <RoundScreen
      location={deck[index]}
      roundNumber={index + 1}
      totalRounds={deck.length}
      score={score}
      guess={guess}
      onPick={setGuess}
      onSubmit={submitGuess}
    />
  )
}
