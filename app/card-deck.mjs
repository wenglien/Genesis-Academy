export const freshDeck = () => Array.from({ length: 64 }, (_, index) => index + 1);

export function shuffleDeck(cards, random = () => crypto.getRandomValues(new Uint32Array(1))[0]) {
  const deck = [...cards];
  for (let index = deck.length - 1; index > 0; index--) {
    const target = random() % (index + 1);
    [deck[index], deck[target]] = [deck[target], deck[index]];
  }
  return deck;
}

export const drawCards = (cards, count) => [cards.slice(0, count), cards.slice(count)];
