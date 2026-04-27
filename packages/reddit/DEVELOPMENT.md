# Development

There are two ways to develop and test on the app. You can either run a local development server or
deploy to our test subreddit and test from there.

## Local Development

- Run database seeds to create test subreddit mappings: `pnpm seed` (from packages/db)
- If you want to configure/overwrite the local API, you can use the EXTERNAL_API_BASE_URL env variable
- For analytics, add `POSTHOG_API_KEY` to your `.env` file
- Run `npm run dev:local`
- Go to `http://localhost:7474`
- Make sure to adjust your screen size to something reasonable that reflects what it might look like
  on reddit

The local dev server uses a hardcoded test API key (`fd_dev_test_key_do_not_use_in_production`) that
matches the seeded subreddit mappings for `fifthdoor_dev_dev` and other dev subreddits.

- For testing the splash screen locally, you can go to http://localhost:7474

## Development on Reddit

- You will first have to login to reddit in the devvit cli. Use `npx devvit login`.
  Credentials are in 1password, you must log in with these creds as only a single user can deploy to
  the playtest subreddit
- Run `npm run dev:reddit`
- This will build and push the package up to the playtest subreddit, and
  give you a link to playtest in /r/fifthdoor_dev_dev
- The reddit playtest points to a backend at https://locapi.fifthdoor.com, which we control via
  ngrok. Install ngrok and run `ngrok http --url=locapi.fifthdoor.com 4444` to point that api to
  port 4444 on your local machine to hit your local conduit API

### Subreddit Naming for API Routing

The Reddit app determines which backend to call based on the subreddit name:

- Subreddits ending in `_dev` (e.g., `my_game_dev`) → `https://locapi.fifthdoor.com` (local/ngrok)
- All other subreddits → `https://api.beta.fifthdoor.com` (production)

When testing new features locally, create test subreddits with names ending in `_dev` to ensure
requests route to your local API via ngrok.

## Leveraging your coding agent

There is a useful MCP server that has access to Devvit documentation:

"devvit-mcp": {
"command": "npx",
"args": ["-y", "@devvit/mcp"]
}

# Deploying latest against our prod DB for production testing

- We have a subreddit at /r/fifthdoor_dev for testing against production.
- To deploy here, first run `npm run deploy`
- Then go to the app at https://developers.reddit.com/apps/fifthdoor-dev. You can see installed
  subreddits and click update to get the latest build in any subreddit where the app is installed
- You can also view logs on reddit via npx devvit logs SUBREDDIT

# Deploying an app version for a live app

Let's say you want to launch an app that is live in a subreddit (e.g. /r/survey_says). An app here refers to a devvit app, which can be deployed in one or more subreddits on reddt. The steps to deploy an existing app are as follows:

- Update devvit.json to the settings for that app. The devvit.json is effectively a manifest for the reddit app contains all of reddit's settings for the app, so we need to set the manifest configuration for the specific app that we are deploying. Most fields will remain the same because we have the same structure for all games, but name fields will differ by app and need to be changed to deploy the right app with the right info. For example, in the case of Survey Says:
  - set name to fd-survey-says. This is the name of the app on reddit
  - set menu->items[0]->description to fd-survey-says. This is how it shows up in the menu when creating a post
  - set dev->subreddit to fd_survey_says_dev. This is where the development version deploys when testing
- Run `pnpm run launch` from the reddit package. Note: this will trigger a review process with reddit. We can also just run `pnpm run deploy` if we are testing out the deployment without triggering review. App review is required for promotion of the app on reddit. If we only need to update the version and are just developing but want to push to prod. Using `pnpm run deploy` is sufficient and preferred since it does not trigger external review.
- Go to the app url in reddit that shows up when the app builds. Look for the installation in the subreddit that the app lives in and click the update button to update that subreddit to the latest version
- Discard or stash your changes to devvit.json. They are app specific, so we don't commit them.
