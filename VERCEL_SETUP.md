# Étoile deployment and OAuth setup

The integrations are implemented as read-only OAuth connections. They are not active until the corresponding provider credentials are configured in the Vercel project and the deployment is rebuilt.

## 1. Add Vercel environment variables

In Vercel → Project → Settings → Environment Variables, add:

| Variable | Required for |
|---|---|
| `ETOILE_SESSION_SECRET` | All OAuth providers |
| `APP_URL` | Optional; set it if Étoile moves to a custom domain. Without it, the callback uses the domain the visitor is on. |
| `SALESFORCE_CLIENT_ID` | Salesforce |
| `SALESFORCE_CLIENT_SECRET` | Salesforce |
| `SALESFORCE_LOGIN_URL` | Optional; defaults to `https://login.salesforce.com` (use `https://test.salesforce.com` for a sandbox) |
| `GOOGLE_CLIENT_ID` | Google Drive |
| `GOOGLE_CLIENT_SECRET` | Google Drive |
| `NOTION_CLIENT_ID` | Notion |
| `NOTION_CLIENT_SECRET` | Notion |
| `ANTHROPIC_API_KEY` | Optional owner-managed generation key; otherwise users enter their own key in Studio |
| `TAVILY_API_KEY` | Optional public web research in the intro search and connected-source search |

Generate a strong session secret locally; do not send it in chat or commit it:

```bash
openssl rand -base64 48
```

Set `APP_URL` to the exact production origin, for example:

```
https://etoile-transcribe.vercel.app
```

## 2. Use this OAuth callback URL

Register this exact URL as the authorized callback/redirect URI in each provider:

```
https://etoile-transcribe.vercel.app/api/integrations?action=callback
```

If Étoile moves to a custom domain, update `APP_URL` and register that domain's callback URL with all three providers.

## 3. Salesforce

1. In Salesforce Setup, create a Connected App or External Client App.
2. Enable OAuth and add the callback URL above.
3. Add the OAuth scopes **Manage user data via APIs (api)** and **Perform requests at any time (refresh_token, offline_access)**.
4. Enable PKCE if the app configuration offers it.
5. Restrict the connected app's permitted users and profile/permission-set access. Grant only the minimum read access needed for Account records.
6. Copy the consumer key and consumer secret into `SALESFORCE_CLIENT_ID` and `SALESFORCE_CLIENT_SECRET`.

The current search reads Account records. It does not create, edit, or delete Salesforce records.

## 4. Google Drive

1. In Google Cloud Console, create or select a project.
2. Enable the Google Drive API.
3. Configure the OAuth consent screen for the intended test/pilot users.
4. Create an OAuth Client ID with application type **Web application**.
5. Add the callback URL above under Authorized redirect URIs.
6. Add the client ID and secret to `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

Étoile requests only `drive.readonly`. It can retrieve Google Docs text and plain-text files; other file types may appear as searchable results without extracted contents. Google may require OAuth verification before broad external use.

## 5. Notion

1. Create a Notion public integration in the Notion developer portal.
2. Add the callback URL above as its redirect URI.
3. Copy the OAuth client ID and secret into `NOTION_CLIENT_ID` and `NOTION_CLIENT_SECRET`.
4. Complete the Notion OAuth flow and make sure the pages/databases you want searchable are shared with the integration.

The current implementation searches pages accessible to the authorized integration and reads their first-level text blocks. It does not write to Notion.

## 6. Redeploy and test

After saving environment variables, trigger a new Vercel deployment. Then:

1. Open Étoile → Integrations.
2. Confirm the configured provider shows an enabled Connect button.
3. Connect one provider at a time and approve the requested permissions.
4. Search for a known account, document title, or Notion page.
5. Open each original source and verify the returned context before generating a customer-facing Overture.

## Security and product limitations

- OAuth tokens are encrypted with AES-256-GCM and stored in secure, HttpOnly, browser-scoped cookies. The encryption key is `ETOILE_SESSION_SECRET`.
- This is a pilot-grade, single-browser session model. It is not a substitute for user authentication, a managed token database, organization-level tenancy, audit logging, or enterprise access controls.
- Disconnect clears the provider token cookie in that browser.
- Search is read-only. No CRM, Drive, or Notion writes are implemented.
- Public-web research is separate from the OAuth connectors and is optional; it requires a configured Tavily API key.
- Anthropic generation requests pass through `/api/generate`. A user-provided API key is forwarded for the request and not stored by the server. If `ANTHROPIC_API_KEY` is configured, it takes precedence.
- Do not use production confidential, regulated, or customer-sensitive data until your security and legal review is complete.


## 7. Public web research (optional)

Étoile can use Tavily for public-web discovery of executive interviews, earnings calls, announcements and market context.

1. Create a Tavily API key in your Tavily account.
2. Add it to Vercel as `TAVILY_API_KEY`.
3. Redeploy Étoile.
4. Confirm the Public web card shows **Configured** in the Integrations section.

Public-web results are search excerpts with links to their original pages. They are not a substitute for a full transcript or source verification. Étoile labels them as Public web results so they can be distinguished from Salesforce, Drive and Notion material.
