# Draft Planner V6

Use the personal annual-trip_planning Vercel project and a fresh, dedicated Neon Postgres database. No database credentials belong in GitHub.

1. Create a Neon project at https://console.neon.tech and copy its connection string from Connect. If you use the Vercel Neon integration instead, check whether DATABASE_URL is already set for Production.
2. In Vercel project Settings → Environment Variables, set DATABASE_URL to that connection string. Generate three different random values in a password manager. Use JOIN_CODE for registration, ADMIN_KEY for organizer access, and SESSION_SECRET for cookie signing. Use at least 32 random characters each. Set Production only. Leave LOCAL_DEV unset.
3. Extract this ZIP. Upload the contents to the top level of your personal repo. Keep api/planner.js, public/index.html and lib/ in their own directories. Remove the old root index.html from the demo when switching over. Do not upload the ZIP. Use the repository root in Vercel with the Other preset, no custom build command and no custom output override. vercel.json selects public. Deploy the new commit after configuring the variables.
4. Visit the production domain in a private window. Create a test account with the invite code, fill in the survey, save, sign out, sign back in and change one answer. Check the change survives a refresh. Sign out, select Organizer results and enter ADMIN_KEY. Confirm the edit and clear the test response. To remove the test account too, run the following in Neon SQL Editor only for the exact disposable username you created, replacing planner_test_2027 if needed.

    DELETE FROM draft_users WHERE username = 'planner_test_2027';

5. Share the production link and JOIN_CODE privately. Each friend creates one account. A saved response replaces that account’s previous answers across all tabs. The last save wins. Reopen US Map to refresh other members. Use city centers only. Signed-in members see names, cities, coordinates and driving limits. The organizer sees all saved answers. Accounts have no self-service password reset. Keep the invite code private and use unique passwords. Consider rate limits on /api/planner before wider distribution.

The first registration creates the tables automatically. An empty map means no other members have saved yet. An API 404 usually indicates a missing api folder or wrong project root. A setup error means the deployment needs environment variables. Check the project logs for database errors. Never send screenshots of secret values.

Local development uses npm ci, npm test and npm run dev. The local server uses temporary in-memory data only. The live Vercel API uses Neon. Old demo answers never reached a server and cannot be imported automatically.
