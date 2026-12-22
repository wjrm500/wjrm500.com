---
name: Streetscape
line: A web app that draws colour-coded images of the road network and terrain around any point in Great Britain.
order: 4
status: live
years: '2025'
made: Built with some AI help
url: https://streetscape.wjrm500.com
mark: ./mark.webp
wordmark: ./wordmark.webp
colours: { ground: '#f8f9fa', ink: '#212529', accent: '#0b5ed7', onAccent: '#ffffff' }
playNote: Six pictures drawn by Streetscape itself.
shots:
  - { src: ./streetscape.png, alt: Streetscape }
posts:
  - behold-its-the-road-network-visualisation-tool-youve-been-waiting-for
  - streetscape-now-does-more-things-than-it-did-previously
---

It exposes the image generator I built for my MSc research project, and can also run the crash risk model that project trained on its images.

## How it was made

The part that draws the pictures comes from an MSc research project from 2023 and 2024. The web app around it followed in April 2025, with AI writing some of the code. One setting, “probably spat out by a large language model” and not checked, let a crypto miner on to the server. [That story is here](/2025/04/21/how-vibe-coding-led-to-a-crypto-mining-attack-on-my-web-server).
