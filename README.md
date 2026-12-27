# RBC · Sentinel Proctor

RBC is a learning and assessment workspace for a supervisor and individual candidates. React and Vite serve the browser interface. Express provides the API. MongoDB stores accounts, candidate records, review history and page previews.

## Review locally

Use Node.js 22.13 or newer, npm, MongoDB and Chrome. From the RBC folder run the following commands.

```powershell
npm.cmd run install:all
npm.cmd run review
```

Open [the local review](http://127.0.0.1:5178) and choose **Supervisor**. In a separate private window open [the candidate workspace](http://127.0.0.1:5178/test) and choose **Anu** or **Bala**. Separate browser profiles keep the login cookies independent. The supervisor must select the same candidate to see that person's work.

The launcher starts a temporary, loopback-only MongoDB on port 57505, Express on 5005 and Vite on 5178. Set `MONGOD_PATH` to the executable if MongoDB is outside its default installation location. On Windows the launcher defaults to MongoDB Server 8.3. Stop the launcher with Ctrl+C. Each restart creates fresh sample accounts and a new database in the system temporary folder. Use synthetic data only. Files from previous sessions can remain in the temporary folder.

Review mode skips the project environment file, uses a fresh session secret, opens assessment hours and uses the offline question and writing-topic sources. The sample login buttons and sign-in middleware belong only to the local launcher.

## Workflows

| Area | Candidate | Supervisor |
| --- | --- | --- |
| Typing | Write a draft and meet the configured word count. | Set the quota, inspect the submitted text and review typing statistics. |
| English | Start an unlocked day or practise a lesson. Graded attempts award 30 XP at 70% or higher. | Configure the question count, unlocked day, schedule, and bypass. Review results or join an optional video session. |
| Handwriting | Upload one to five JPEG, PNG or WebP pages, each at most 5 MB and 25 megapixels. | Check each image, OCR text, duplicate indication and available capture metadata. |
| Developer skills | Practise shortcuts, terminal commands, file handling, process diagnosis and Git. Each track has six daily exercises. | Check progress by track, allow practice outside normal hours and approve or return a submitted progress report. |
| Review | Read feedback and submit revised work. | Approve, return, review alerts, reset a task, search the archive and export JSON. |

The quiz is graded on the server. Practice sessions do not update assessment scores or earn XP. Typing activity, focus changes, OCR and file metadata provide context for human review. They cannot establish who completed an exercise or whether a person cheated. The OCR engine uses bundled English data and may struggle with handwriting. A duplicate flag means the same file bytes appeared in the candidate's previous uploads.

Camera sharing starts only when the candidate selects **Share camera** in a quiz. The supervisor can then choose **Watch live** in Module 2. Audio is disabled. Video uses WebRTC with temporary signaling and lower-resolution JPEG snapshots if an answered peer connection fails to establish. Stop sharing or exit the quiz to release the camera. On other devices, use HTTPS. Different networks and restrictive firewalls require separate connectivity checks.

## Standard setup

Use a separate MongoDB database. Configure `backend/.env` with `MONGO_URI`, a randomly generated `JWT_SECRET` of at least 32 characters, `PORT` (default 5001) and `CLIENT_URL` (default http://localhost:5173). Keep secrets out of source control.

For a new installation provide `SUPERVISOR_EMAIL` and `SUPERVISOR_PASSWORD` temporarily to the backend bootstrap command. The password must be at least 12 characters and at most 72 bytes. Bootstrap refuses to add a second initial supervisor.

```powershell
Set-Location backend
npm.cmd run bootstrap
npm.cmd run dev
```

In another terminal from the RBC folder run `npm.cmd run dev:frontend`. If the API address changes, set `PROCTOR_API_ORIGIN` for Vite. Use the supervisor account menu to create candidate accounts.

## Supervisor integrations

Select a candidate and open **Integrations** (`/admin/integrations`). Standard mode reads these optional settings from `backend/.env` or the server environment. On Render, use the service dashboard. Local review ignores provider credentials.

- **Gemini** uses `GEMINI_API_KEY` and optionally `GEMINI_MODEL` (default `gemini-flash-lite-latest`). Check generation, prepare six questions, view the writing topic or try a troubleshooting scenario.
- **Telegram** uses `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`. **Check Telegram** verifies the bot and chat without sending. Review the four-module preview before confirming a send or enabling daily delivery. A manual send uses that candidate’s delivery for the day in that chat.
- **Scheduling** supports one candidate at a time. `DIGEST_CANDIDATE_ID` and `DIGEST_TIME` (24-hour server time, default `21:00`) set the initial schedule. A saved schedule takes precedence. Pause it before switching candidates. Temporary credentials and their schedule expire on restart.

## Container setup

Compose waits for MongoDB to pass a `mongosh` ping healthcheck before starting the app.

Docker Compose reads `JWT_SECRET` from the environment and requires a value. Supply the same secret when restarting the application. Set `CLIENT_URL` to the public HTTPS origin behind a reverse proxy. For local testing with Docker, the default is http://localhost:5001. The Compose MongoDB volume persists between restarts. The bootstrap command runs inside the application container using the temporary supervisor credentials.

```powershell
docker compose up --build -d
docker compose exec -e SUPERVISOR_EMAIL -e SUPERVISOR_PASSWORD app node backend/src/bootstrap.js
```

## Checks

Run `npm.cmd test` and `npm.cmd run build --prefix frontend` from the RBC folder. Start `npm.cmd run review` in one terminal and run `npm.cmd run test:review` in another. Chrome uses desktop and touch-enabled mobile viewports, generated media and disposable sample records. Stop review with Ctrl+C.

Run `npm.cmd run test:providers` separately. It starts and stops its own isolated environment and simulates Gemini and Telegram. The regular review suite skips this workflow once per viewport.

On 2026-12-26, the review suite passed all 12 core scenarios in 1.4 minutes with 2 expected provider skips and 0 failures. The previous baseline passed 8 unit tests, the frontend build and both simulated provider scenarios. See the [verification report](audit_report.md).

Active quiz sessions and live rooms are held in the API process. Start with a single API instance. Restarting it ends active sessions. Saved submissions, progress, approvals and archives remain in MongoDB in standard mode.

## Acknowledgments

* Built with [React](https://react.dev/), [Vite](https://vitejs.dev/), [Tailwind CSS](https://tailwindcss.com/), [Express](https://expressjs.com/), [MongoDB](https://www.mongodb.com/), and [Google Gemini AI](https://aistudio.google.com/).
