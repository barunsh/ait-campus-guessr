/** Rotating lines for the lobby and the waiting screens. Kept short. */
export const QUOTES = [
  'Every building looks the same until you need to name one.',
  'That tree is a landmark. Somehow.',
  'You have walked past this a hundred times.',
  'Confidence is not the same as accuracy.',
  'Somewhere between the canal and the car park.',
  'The dorms all look alike from the outside. Good luck.',
  'If in doubt, guess near the library.',
  'Twelve hundred metres of campus. How hard can it be?',
  'You know this one. You just cannot prove it.',
  'The pin does not lie. Your memory might.',
  'Second-guessing is still guessing.',
  'Everyone is confident until the map appears.',
]

export function quoteFor(seed = 0) {
  return QUOTES[Math.abs(Math.trunc(seed)) % QUOTES.length]
}
