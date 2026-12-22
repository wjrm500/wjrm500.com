---
name: Gramlet
line: 'A territory-control word game: claim a letter, spell a word, repeat.'
order: 1
status: live
years: 2022 – now
made: By hand, then with AI
url: https://gramlet.co.uk
more:
  - { label: Gramlet Kids, url: https://kids.gramlet.co.uk }
mark: ./mark.webp
wordmark: ./wordmark.png
colours: { ground: '#0f0f1a', ink: '#ffffff', accent: '#2de2b0', onAccent: '#0f0f1a' }
playNote: A small version, five turns on a 5x5 grid. The real one is 8x8 and has eight.
shots:
  - { src: ./grid.webp, alt: 'Gramlet’s Timeless mode: an 8x8 grid with only the letters around the edge showing' }
  - { src: ./tip.webp, alt: 'Gramlet explaining the start of a game: tap a letter on the edge, and each one you claim unlocks the letters next to it' }
posts:
  - anagramageddon-fight-for-territory-and-find-anagrams-as-you-battle-against-the-clock
---

Modes include Volt, a five-round sprint on an 8x8 grid; Timeless, a daily puzzle with a global leaderboard; and VoltArena, real-time head-to-head matches against a friend or one of five Grambots. Built with React, Node.js and SQLite.

## How it was made

Gramlet began in 2022 as [Anagramageddon](/apps/anagramageddon), a smaller game written by hand. Most of the app you see now was built in 2026 with Claude, Anthropic’s AI, including the live matches and the Grambots. Claude writes most of the code, and Will decides what the game does and how it plays.
