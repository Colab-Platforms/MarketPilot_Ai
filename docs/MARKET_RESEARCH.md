# Market research

Competitor research and trend analysis under `/research`. Reference design: `docs/design/`.

## Decisions (2027-01-02)

- **Official sources only.** No scraping vendors: it breaks Instagram's terms and risks the app review.
- **Nothing is invented.** A number we cannot get from a source is not shown.
- **No sharing between workspaces.** Meta's Platform Terms keep each client's data separate.
- **Not available:** competitors' shares and reach, their ordinary ads in India (the Ad Library API covers only
  political and issue ads outside the EU), platform-wide trend totals, audience details of other accounts.

## Built: Instagram competitor tracking

Code: `modules/research`, with the Meta call in `modules/publishing` (`InstagramDiscoveryService`).

- Reads followers, post count and the latest 50 posts through Meta's Business Discovery, using the brand's own
  connected Instagram account. The brand's own account is read the same way, so the comparison is like for like.
- One follower reading a day. Meta has no history, so growth starts from the first reading.
- The daily job runs only when `PUBLISHING_ENABLED=true`. Adding an account, or its refresh button, reads at once.
- Up to 10 accounts per brand. Not charged as credits.
- Removing the last Instagram connection, or asking to delete Meta data, deletes everything read here.
- Facebook Pages are not tracked.

## Meta setup, while the app is in development mode

Development mode works only for people with a role on the Meta app (admin, developer or tester).

1. App roles: add the Facebook user that manages the test Page as a tester, and have them accept.
2. The test Instagram account is a business or creator account, linked to that Page.
3. The Facebook Login for Business configuration (`META_LOGIN_CONFIG_ID`) includes `instagram_basic`,
   `instagram_manage_insights`, `pages_show_list` and `pages_read_engagement`, beside the publishing permissions.
4. Reconnect the account in Settings after changing the configuration.
5. Apply the migration and restart the API.

Check the permission list against Meta's Business Discovery reference; it has not been confirmed with a live call.

## App review

Request advanced access for the permissions above, with a screen recording of: connect, add a competitor, the
comparison table, and removing the connection. Trend analysis will also need the
**Instagram Public Content Access** feature (hashtag search).

## Next

- AI summary of competitors' themes and gaps, and "Create a post from this".
- Follower growth and engagement charts, once there is history.
- "Ads running now" as a link to the public Ad Library.
- "Trends for your brand": web search with sources, search interest (Google Trends alpha or DataForSEO, needs an
  ADR), hashtag top posts (30 hashtags per account per 7 days), each trend with a post idea.
