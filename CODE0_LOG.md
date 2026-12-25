# Code0 Development Log

I used the Code0 (CodeZero) VS Code extension at five points during development. Code0 indexes the repository and works through a plan that I approve before it changes code. For every task I reviewed the suggestion first, then verified the result myself by running the application or the test suite. I started with Code0's free OpenRouter provider; when its daily free limit ran out mid-task, I switched the provider inside Code0 to Codex (signed in with my ChatGPT account) and continued in the same session.

## 1. Architecture review

- **Prompt used:** "Review this MERN project structure. Explain the request flow from the React frontend to MongoDB for creating an application, and point out any structural problems."
- **How Code0 helped:** It traced the full flow — ApplicationModal payload, Axios JWT interceptor, Vite proxy, Helmet/CORS/body-limit middleware, express-validator rules, the `protect` auth middleware, the controller's field whitelist, and Mongoose saving with the owner forced from the token. It also listed seven structural problems, ranked by impact. The most important was that duplicate prevention existed only as a client-side warning, with no server-side guarantee.
- **What I independently verified:** I followed the same path in the code and confirmed each file does what Code0 claimed, and that the client duplicate warning could indeed be bypassed by calling the API directly.
- **Final outcome:** Kept the structure, and took Code0's top-priority fix into Task 2.

## 2. Implementing server-side duplicate prevention

- **Prompt used:** "Implement your top-priority fix: add a server-side unique index on (user, company, role) in the Application model, make it case-insensitive using collation, tailor the duplicate-key error message in errorHandler.js so application duplicates return a clear 409 message (keep the existing email message for user duplicates), and add an API test that creating the same company+role twice returns 409. Show me your plan first and wait for my approval before editing."
- **How Code0 helped:** It submitted a plan naming the three files, the risks (existing duplicate data would block index creation; tests depend on Mongoose autoIndex), and the verification commands. I approved the plan, then approved running it. It added the case-insensitive unique index, the tailored 409 branch, and two regression tests (exact and case-insensitive duplicates). It also caught on its own that its first test draft relied on data an earlier test deletes, and rewrote the tests to create their own records.
- **What I independently verified:** I read the plan and each diff before approving. Code0 could not run the tests itself (provider limit, then sandbox restrictions), so I ran `npm test` in my own terminal — which is how I found the bug in Task 3.
- **Final outcome:** Duplicates are now rejected by MongoDB itself, not just warned about in the UI.

## 3. Debugging the duplicate-message bug

- **What happened:** My first `npm test` run after Task 2 showed 11 passing and the 2 new duplicate tests failing. The 409 fired correctly, but the message contained hex strings instead of the company and role. A corrupted separator character had also crept into the message during editing.
- **How Code0 helped:** I gave Code0 the failing output. It fixed the corrupted separator, and after I identified from the error object that a collation index returns hex collation keys in `err.keyValue` (not the original strings), it changed the handler to build the message from `req.body.company` and `req.body.role`, with a generic fallback, leaving the email-duplicate branch untouched.
- **What I independently verified:** I re-ran `npm test` myself after each fix and checked the exact assertion messages, not just the pass count.
- **Final outcome:** All 19 tests pass (13 API + 6 insights unit tests), and the 409 message reads "You already track Globex - Backend Intern".

## 4. Smart-insights logic review

- **Prompt used:** "Review client/src/utils/insights.js. Explain how the smart priority ranking and stale detection work, check the edge cases (rejected applications, missing deadlines, invalid dates), and tell me if the existing unit tests cover them. Do not edit any files."
- **How Code0 helped:** It explained the scoring (overdue up to 130, due today 90, stage bonuses, stale +40, rejected -100) and confirmed stale means Applied, no deadline, applied more than 14 days ago. It found the gaps honestly: invalid dates produce NaN and can display "Invalid Date", and the exact 14-day boundary is untested.
- **What I independently verified:** I checked the scoring constants in the code against its explanation and confirmed the demo dashboard ordering matches (overdue/due-today interview first, rejected last).
- **Final outcome:** Logic kept as-is; invalid-date handling and boundary tests noted as known limitations / future work rather than hidden.

## 5. Authentication and validation security review

- **Prompt used:** "Review the authentication and validation flow: server/src/middleware/auth.js, server/src/controllers/authController.js, and the express-validator rules in the routes. Check password hashing, JWT handling, rate limiting, and whether any route lets a user access another user's data. Report problems by severity. Do not edit any files."
- **How Code0 helped:** It confirmed no route leaks another user's data (every application query is scoped to `req.user._id`, and ownership is assigned server-side on create). It flagged real weaknesses by severity: the 6-character password minimum, the 100-requests/15-minutes auth rate limit with an in-memory store, account enumeration via the registration 409, and JWT algorithm left to library defaults.
- **What I independently verified:** The cross-user claim is backed by an automated test ("another user cannot read or delete this application") that I ran myself; I also confirmed the password minimum and rate-limit values in the code.
- **Final outcome:** No critical issue; the medium/low findings are documented in the README's Known Limitations instead of being silently ignored.
