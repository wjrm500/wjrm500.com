---
name: Planit
line: Finds somewhere to meet that’s about the same journey for everyone, and plans the time there.
order: 5
status: live
years: 2021 – 2022, then 2026
era: now
began: First version by hand, 2021
twice:
  first: The first Planit, 2021 – 2022
  then: Will wrote the backend by hand, an agency built the screens, and there was a company around it. It looked for venues near the middle of the map. The company closed in December 2022.
  now: Claude wrote it and Will directed it. It was begun on 21 December 2026 and live the next day. It starts from real journey times and plans the whole day out, down to who owes whom.
url: https://planit.wjrm500.com
mark: ./mark.webp
wordmark: ./wordmark.png
colours: { ground: '#f4f3fa', ink: '#14111f', accent: '#0063e6', onAccent: '#ffffff' }
shots:
  - { src: ./start.webp, alt: 'Planit’s first screen, asking where you and your friends are coming from' }
  - { src: ./journeys.webp, alt: 'An example in Camden Town: three friends’ journeys of 30, 35 and 35 minutes, and the start of a plan for the evening' }
posts: []
---

Say where everyone is coming from, and Planit offers three places to choose from, with each person’s journey side by side. Each comes with somewhere to go and when, and ends in time for the last sensible way home. Friends can join by a link. It’s free, works anywhere in the UK and doesn’t need an account.

## The first Planit

The app leveraged Google APIs and a proprietary algorithm to return lists of venues to the user. Although I was involved in designing the UI through mock-ups and group discussions, the actual frontend implementation was done using React by a Leicester-based agency called Bulb. My primary role in this project was developing the backend, which involved server hosting, creating an API for the frontend, integrating with external APIs, converting the original single-file script containing the core algorithm into robust and maintainable application code, optimising this code for performance, adding support for new features, and integrating the application with a database.

The company was closed in December 2022, and its website (planitapp.co.uk) is no longer available.

## How it was made

The first Planit was built in 2021 and 2022, before AI coding tools. The one you can use now shares its name and its idea, and was built again from nothing with Claude, Anthropic’s AI. Work began on 21 December 2026 and it was live the next day.
