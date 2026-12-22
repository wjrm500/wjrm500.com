---
name: Pawnfork
line: An app for memorising chess openings.
order: 8
status: download
years: '2022'
made: Built before AI
url: /wp-content/uploads/2022/08/Pawnfork.zip
urlLabel: Download Pawnfork (zip)
mark: ./mark.webp
colours: { ground: '#c8c8c8', ink: '#000000', accent: '#92d050', onAccent: '#000000' }
playNote: Four openings. Each answer is the move the Stockfish chess engine likes best.
shots:
  - { src: ./pawnfork.png, alt: Pawnfork }
posts:
  - optimise-your-chess-opening-play-with-the-help-of-my-new-app
  - 6-talking-points-from-pawnfork
  - 6-talking-points-from-pawnfork
---

Another Tkinter app, this one rather simpler in conception and execution, but a labour of love nonetheless. The flow is simple:

1.  Generate batches of flashcards – select which opening you want to study, which colour you want to play as, how deep into the position you want to look, and how much variation you want to consider in your opponent’s play
2.  Study those flashcards – you will be presented with relevant chess positions and asked to find the optimal move (according to the Stockfish chess engine) in each of those positions

## How it was made

Pawnfork was written by hand in Python in the summer of 2022, before AI coding tools. Every part of the screen is its own class, which is why there are 79 of them. The code that writes out chess moves is home-made too, because the Stockfish library couldn’t do it. [Six more things about building it](/2022/08/22/6-talking-points-from-pawnfork).
