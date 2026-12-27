# RBC verification report

## Local verification on 2026-12-26

| Check | Result |
| --- | --- |
| `npm.cmd run review` | Started successfully. After Ctrl+C, ports 5178, 5005 and 57505 had no listeners. |
| `npm.cmd run test:review` | 12 passed in 1.4 minutes, 0 failed. All six core scenarios passed on each viewport. The two provider cases skipped as expected. |
| Offline Telegram scheduling checks | 2 passed. A saved schedule can be paused without credentials. Each timer check uses one schedule snapshot for both time and recipient. |
| `git diff --check` | Passed with no whitespace errors. |

The prior baseline passed `npm.cmd test` (8/8), `npm.cmd run build --prefix frontend` and `npm.cmd run test:providers` (2/2). These were not rerun during this review.

## Local setup

The project runs as Sentinel Proctor. The isolated review launcher starts Express, Vite and a separate MongoDB on loopback. It provides a supervisor and two named candidates. All browser checks use local sample records and generated files.

Compose waits for the MongoDB `mongosh` ping healthcheck before starting the app. This configuration was inspected only.

## Changes verified

- The server stores settings, progress, notifications, review decisions and archives against the selected candidate. A supervisor selects a candidate explicitly. Ordinary candidates use their authenticated account.
- The typing terminal keeps a candidate-specific tab draft and checks the word target. A rejected exercise can be revised. The mobile toolbar wraps so Finish remains reachable.
- English answers stay on the server until the candidate answers. Grading saves one result. A score of zero remains zero, passing awards 30 XP and practice awards zero XP. The schedule supports overnight hours.
- Video sharing starts on request. It uses WebRTC without audio, and the supervisor can send feedback over the peer connection. A lower-resolution snapshot fallback is available after connection delays. Live frames have no permanent archive.
- Handwriting accepts up to five validated pages. The app records file size, dimensions, optional EXIF fields and a digest of the uploaded bytes, then stores a separate normalized preview. The supervisor can read OCR text and check repeat submissions for the same candidate.
- The developer workstation has five six-day tracks. Shortcuts work with physical keys and touch controls. The exercise choices use the curriculum data. The server computes the submitted report from recorded days.
- Approved records remain in the daily archive. Only fully approved work starts a new day automatically. The review flow supports archive filters and JSON export.

## How to reproduce

Run `npm.cmd test` in the project folder for the controller, settings, image and curriculum tests. Run `npm.cmd run build --prefix frontend` to build the UI.

Start `npm.cmd run review` in one terminal and use `npm.cmd run test:review` in another terminal. The browser suite resets the sample assessments. It uses separate Chrome contexts for desktop at 1440 × 900 and mobile emulation at 390 × 844 with touch.

Run `npm.cmd run test:providers` separately to exercise the supervisor **Integrations** page (`/admin/integrations`) on both viewports. Local simulations cover Gemini questions, topics and scenarios, Telegram verification, schedule ownership, preview confirmation and duplicate delivery prevention.

| Browser flow | Coverage |
| --- | --- |
| Navigation and writing | Supervisor menu, four modules, candidate isolation, typing, return for revision, approval, search, JSON download, task reset and sign-out |
| Quiz and video | Camera on and off, generated stream, peer video, feedback, reconnection, questions, grading, Continue, supervisor approval |
| Handwriting | Multi-page upload, generated printed text and one-pixel image, metadata handling, OCR, authenticated previews, duplicate detection and resubmission |
| Workstation | Keyboard, terminal, reload, file review, process selection, Git sequence, partial progress, supervisor actions |
| Schedule and supervision | Window changes, closed assessment, practice, role checks, alert, disarm and history reset |
| Account management | Supervisor search, new candidate, selection, password login and reload |

## Verification boundaries

The browser suite covers representative inputs. Curriculum tests check data for every day. They do not interactively play every possible sequence. Video checks use generated media and the mobile profile runs in Chrome on this computer. The image text fixture uses printed letters. Real handwriting quality, physical cameras, native mobile browsers, WebRTC through restrictive networks and delivery through live Gemini and Telegram accounts still need environment-specific validation. The Docker CLI was unavailable, so the revised Docker image and Compose settings were not run. No production release or external delivery was performed. The temporary review database is separate from standard application records.

Before using the app with real candidates, agree on how to inform participants, who can see the records, how long to retain uploaded pages and which flags require manual investigation. Browser focus and activity metrics are signals for a reviewer and cannot prove intent. Active quiz sessions and signaling rooms are temporary in-memory state. Multi-instance deployments would need coordinated session storage or sticky routing.
