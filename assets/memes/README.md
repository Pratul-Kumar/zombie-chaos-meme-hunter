# Custom Meme Audio Files

Drop your `.mp3`, `.wav`, or `.ogg` meme sound clips in this folder (`assets/memes/`), then set the file paths inside `js/memes.js` under `MEME_SLOTS`:

1. `zombie-hit.mp3` -> `MEME_SLOTS.zombieHit.src` (plays when you hit/bonk a zombie)
2. `player-hit.mp3` -> `MEME_SLOTS.playerHit.src` (plays when a zombie hits you)
3. `low-health.mp3` -> `MEME_SLOTS.lowHealth.src` (plays when your HP drops below 30%)
4. `too-many-zombies.mp3` -> `MEME_SLOTS.tooManyZombies.src` (plays when 12+ zombies swarm the arena)
5. `win.mp3` -> `MEME_SLOTS.win.src` (plays when you beat Level 10 and win!)
6. `lose.mp3` -> `MEME_SLOTS.lose.src` (plays on Game Over!)

Example in `js/memes.js`:
```js
lowHealth: {
  label: 'LOW HEALTH',
  text: 'CALL AN AMBULANCE... BUT NOT FOR ME!',
  color: '#ff4d5a',
  cooldown: 11.0,
  src: './assets/memes/low-health.mp3'
}
```
