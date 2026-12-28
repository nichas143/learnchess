# learnchess

A chess trainer for beginners that runs in the browser.

- **Learn**: 81 short lessons with 466 exercises (Steps 1 to 5), some of them two to four moves deep. Steps 4 and 5 each have two parts, A and B
- **Openings**: 4 openings with 13 lines. Learn the idea of each move, play the line from memory, and play on against the engine
- **Review**: spaced repetition, mixed across lessons, sometimes mirrored
- **Play**: games against Stockfish, with hints and warnings about big mistakes
- **Book**: open your own PDFs beside the board (they stay in the browser), tap a diagram to put its position on the board, play it, save it for review, or reopen it from your list of studied positions
- **Progress**: what sticks, what is due, and how well you judge your own answers

## Run it

```sh
npm start
```

Then open the address it prints. The page has to be served; opening `index.html` directly does not work. There, progress is kept in the browser. When the page runs as a Claude artifact, progress is also saved to your account.

## Host it on Vercel

Import the repository at https://vercel.com/new and deploy. `vercel.json` tells Vercel to serve `app/` as it is, without a build. After that, every push to `main` updates the site. Progress is kept in the browser there, unless you turn on the login.

## Login

The app can ask for a login, so that only people you add can use it. Their progress then follows them to every device. It uses the free plan of [Firebase](https://console.firebase.google.com).

1. Create a Firebase project. Under Authentication, switch on Email/Password. Under Authentication > Settings > User actions, switch off account creation, so that nobody can sign up without you.
2. Create a Firestore database in production mode, and replace its rules with the text of `firestore.rules`.
3. In the project settings, add a web app and copy its `firebaseConfig` values into `app/config.js`. They are not secret.
4. Under Authentication > Users, add each person with an email and a first password. They can choose their own with "Set a new password".

The login is on in this repository. To turn it off, set `LOGIN` in `app/config.js` to `null`. The copy that runs as a Claude artifact must have `null` there. The login protects the app's screens and everyone's progress. The lesson files themselves are public in this repository.

`node test/t.js login` tests it against the Firebase emulators (`firebase emulators:start --only auth,firestore`, with `firestore.rules`, ports 9099 and 8080).

## Google Drive

"Open from Drive" in the Book view lets each person pick a PDF from their own Drive. The app asks only for the `drive.file` permission, so it can read the files that are picked and nothing else. A file goes straight from Google to the browser.

In the [Google Cloud console](https://console.cloud.google.com), in the same project as Firebase:

1. Enable the Google Picker API and the Google Drive API.
2. Under Google Auth Platform, fill in the branding, choose External, and publish the app. `drive.file` is a non-sensitive permission.
3. Under Clients, create a Web application and add the address of the site as an authorised JavaScript origin.
4. Under Credentials, create an API key. Restrict it to the Google Picker API, and to the site and `https://docs.google.com/*`.
5. Put the client ID, the key and the project number in `DRIVE` in `app/config.js`. They are not secret.

While `DRIVE` is `null`, the button is hidden.

## Files

| Path | What it is |
| --- | --- |
| `app/` | The whole site: `index.html`, `app.css`, `board.js`, `engine.js`, `store.js`, `reader.js` and `reader.json` (read a diagram on a PDF page), `config.js` and `login.js` (optional login), `drive.js` (PDFs from Google Drive), `app.js`, `lessons.json`, `openings.json`, `vendor/` |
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

## Change an opening

Edit `lessons/openings.src.js`, then run `npm run openings`. It checks every move and writes `app/openings.json`. `cd lessons && node openings.js check` also lets Stockfish look at the lines. Add new lines at the end of an opening, and keep the ids.

## Third-party parts

| Part | Licence |
| --- | --- |
| [Stockfish 10, stockfish.js](https://github.com/niklasf/stockfish.js) | GPL 3 (`app/vendor/stockfish-license.txt`) |
| [chess.js](https://github.com/jhlywa/chess.js) 1.4.0 | BSD 2-Clause |
| [PDF.js](https://github.com/mozilla/pdf.js) 3.11.174 | Apache 2.0 (`app/vendor/pdf-license.txt`) |
| [Firebase JavaScript SDK](https://github.com/firebase/firebase-js-sdk) 13.5.1 | Apache 2.0 (`app/vendor/firebase-license.txt`) |
| [Chess pieces](https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces/Standard) by Cburnett and Rfc1394 | CC BY-SA 3.0 |

The lesson texts and positions were written for this app.
