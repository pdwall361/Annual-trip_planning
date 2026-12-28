# Draft Planner V8

This is the production source for the existing personal Vercel project. The standalone sample demo is a separate download. Do not upload the demo to the production repository.

## Upgrade from V7

1. Keep the same Vercel project and Neon database. Back up the database or create a Neon branch before upgrading. Confirm DATABASE_URL, SESSION_SECRET, ADMIN_KEY and JOIN_CODE are configured in Production. Keep the existing values if they are already private and valid. Never commit credentials. Do not set LOCAL_DEV in production.
2. Extract the archive. Merge its contents into the repository root, replacing matching files. Check that the new app is at public/index.html, and that api/planner.js, lib/model.js and vercel.json are present. Retire any obsolete root index.html after checking it is the old demo. Keep the root directory at the repository root, with the Other preset and no custom build command. The config serves public.
3. Deploy through the personal repository. Validate in a private browser window. Sign up using the invite code, save, sign out, sign in, make an edit and verify that the organizer can see it. Check that a second friend sees only group counts and the disclosed map. Remove the test response from Organizer results. Clearing answers does not delete the account or its vote.
4. The original user and response tables are reused. Two new tables for polls and votes are created automatically. The database role must have CREATE TABLE permission. No manual schema migration is required. Earlier responses remain accessible in review. Only equivalent fields carry over automatically. Ask returning friends to confirm their ranges, trip details and interests. First V8 save preserves the previous response inside the same account. The latest save replaces all current answers. Anyone with an old tab should refresh before editing.
5. The public homepage and trip ideas contain no member data. A friend can complete the survey before creating an account. Leaving with an unsaved draft may discard it. Signed-in friends see aggregate results and members’ names, city coordinates and selected drive ranges. Use only city centers. The group size target is ten. Never use placeholder secrets. Consider rate limiting /api/planner in Vercel. There is no self-service password reset.

## Organizer

Sign in with Organizer and the existing ADMIN_KEY. Group Results includes individual answers and the downloadable group JSON. Check the summary before sharing it manually with ChatGPT. The export excludes names, notes, airports, home cities, user coordinates and individual answers. Small counts may still be recognizable. Separate totals do not establish that the same people are free and able to drive. Nothing is sent to AI automatically.

After research, open Trip Ideas and publish 2–5 options with dates and estimated costs. Only the organizer can publish. A new poll starts a fresh tally. Previous votes remain stored separately. Each friend can change their vote. Refresh Trip Ideas to see new votes. Driving estimates are straight-line approximations at 60 mph. Prices are unverified historical examples.

## Local checks

Use Node 20+ and run npm ci, npm test, then npm run dev. The local dev server uses temporary memory only. Use draft-test for local registration and admin-test for local organizer mode. Those test values are never used by the Vercel API. public/index.html is self-contained, including the survey model shared with lib/model.js. Keep client and server choices synchronized when editing. State outlines from PublicaMundi.
