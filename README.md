# learnchess

A chess trainer for beginners that runs in the browser.

- **Learn**: 81 short lessons with 466 exercises (Steps 1 to 5), some of them two to four moves deep. Steps 4 and 5 each have two parts, A and B
- **Review**: spaced repetition, mixed across lessons, sometimes mirrored
- **Play**: games against Stockfish, with hints and warnings about big mistakes
- **Book**: open your own PDF beside the board, tap a diagram to put its position on the board, play it or save it for review
- **Progress**: what sticks, what is due, and how well you judge your own answers

## Run it

```sh
npm start
```

Then open the address it prints. The page has to be served; opening `index.html` directly does not work. There, progress is kept in the browser. When the page runs as a Claude artifact, progress is also saved to your account.

## Host it on Vercel

Import the repository at https://vercel.com/new and deploy. `vercel.json` tells Vercel to serve `app/` as it is, without a build. After that, every push to `main` updates the site. Progress is kept in the browser there.

## Files

| Path | What it is |
| --- | --- |
| `app/` | The whole site: `index.html`, `app.css`, `board.js`, `engine.js`, `store.js`, `reader.js` and `reader.json` (read a diagram on a PDF page), `app.js`, `lessons.json`, `vendor/` |
| `lessons/` | Lesson texts and positions (`lessons.src.js` and `more.src.js` for Step 1, `step2.src.js` to `step5.src.js` for the later steps), and the scripts that work out and check the answers |
| `test/` | Browser tests that solve the exercises (needs Chrome) |

## Change a lesson

1. `npm install`
2. Edit `lessons/lessons.src.js` or `lessons/more.src.js`
3. `npm run build` works out every answer and writes `app/lessons.json`
4. If you added a "best move" exercise, run `npm run best` and then `npm run build` again
5. `npm run audit` lists accepted moves that lose material

For Steps 2 to 5, edit `lessons/step2.src.js` to `lessons/step5.src.js` and run `npm run steps`. It takes a few minutes, because Stockfish checks every tactic, picks the opponent's reply and finds the accepted follow-ups. To run one step in parallel parts, use `node steps.js 3 0 4` to `node steps.js 3 3 4` and then `node steps.js 3 join`. King and pawn endings are solved exactly by `lessons/kpk.js`. `lessons/tools/find.js` searches for new tactics by theme, and `lessons/tools/endgame.js` for endings with only one good move.

Saved progress is tied to lesson and exercise ids, so add new exercises at the end of a lesson.

## Third-party parts

| Part | Licence |
| --- | --- |
| [Stockfish 10, stockfish.js](https://github.com/niklasf/stockfish.js) | GPL 3 (`app/vendor/stockfish-license.txt`) |
| [chess.js](https://github.com/jhlywa/chess.js) 1.4.0 | BSD 2-Clause |
| [PDF.js](https://github.com/mozilla/pdf.js) 3.11.174 | Apache 2.0 (`app/vendor/pdf-license.txt`) |
| [Chess pieces](https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces/Standard) by Cburnett and Rfc1394 | CC BY-SA 3.0 |

The lesson texts and positions were written for this app.
