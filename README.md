# Uccaara regional website

[Abdullah IyandaOlohun Musa](https://github.com/AiM-analyst) contributed to the UK and EU website frontend, localisation and SEO. Uccaara’s brand and original materials belong to their respective owners.

Static frontends for the UK and EU. Boxster is the product name. The root links to both editions.

```sh
python3 build.py --zip uccaara-pages.zip
python3 -m http.server 8240 --directory dist
```

The review build includes `noindex, follow`. Upload the ZIP to the Uccaara Regional Cloudflare Pages project. With production approval and final domain access, run `python3 build.py --production --zip uccaara-pages.zip` to generate indexable URLs for uccaara.com. Review the source-domain redirect map, regional SEO annotations and policy content before publishing to the custom domain.

The Studio contains six prerecorded synthetic sample responses, with British and Irish English versions. It uses standard browser audio controls. Contact requests open an email draft for the visitor to send to the published Uccaara inbox.

The regional prices use the ECB reference rates from 11 December 2026 and Uccaara’s INR FAQ prices. Review plan entitlements, currency, taxes and final rates before launch. Confirm the production privacy and terms copy, and connect the live Studio and scheduling services if those functions are part of the launch.

## Live Boxster Studio

Run `npm ci` followed by `python3 build.py --live-studio --zip uccaara-studio.zip`. The ZIP contains a Cloudflare Pages advanced-mode Worker and a locally bundled ElevenLabs browser client. The static-only build remains available for recorded samples.

Configure these values for the Pages deployment through Cloudflare rather than in GitHub or the client bundle:

- `ELEVENLABS_API_KEY` and `ELEVENLABS_AGENT_ID` for the authenticated Boxster demo agent.
- `ELEVENLABS_EU_AGENT_ID` for a separate EU browser voice. The EU edition uses `ELEVENLABS_AGENT_ID` if this value is omitted.
- `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET` for the site’s hostname. Use a managed widget with the Studio hostname allowed.
- `ELEVENLABS_PHONE_NUMBER_ID` for the Twilio number imported into ElevenLabs and enabled for outbound calls.
- `TWILIO_VERIFY_SERVICE_SID`, `TWILIO_VERIFY_API_KEY_SID` and `TWILIO_VERIFY_API_KEY_SECRET` for the SMS verification service.

The phone panel stays hidden until its provider settings are connected. Keep the browser agents private and limited to the Studio hostname. The Boxster agents use a two-minute provider-side session limit, no voice recording, zero-retention mode and provider usage limits. In the agent prompt, use `{{region}}` and `{{scenario}}` as dynamic variables, with defaults. Have the agent identify itself as Boxster, explain that this is an AI demo, avoid collecting sensitive information, and use example data without access to business systems. Configure Twilio Verify Fraud Guard, permitted destinations and rate controls before enabling calls.

Check `/api/studio/availability` after deployment. Test conversations require visitor microphone permission. Call verification requires an SMS-capable UK or EU mobile number and explicit opt-in, then the six-digit code. Use an authorised test recipient to verify delivery and call connection.

## Regional routing and editor

The homepage uses Cloudflare's country lookup, with a UK fallback. Direct `/uk/` and `/eu/` links keep their region. The footer links can save a preferred region for future homepage visits.

Editors use `/admin/` to edit existing page copy and search metadata, create both regional versions of a blog post, and save drafts or publish. Published content is rendered on the site without a Git push. New articles appear in the regional blog indexes and XML sitemap. The database retains edits when a new frontend build is deployed.

1. Create a dedicated D1 database, apply `cms/schema.sql`, and bind it to the Pages project as `CMS_DB`.
2. In Cloudflare Zero Trust, create a path-scoped Access application that protects `/admin`, `/admin/` and its subpaths. Use the email one-time PIN provider and an Allow policy for the named editors. Keep site content outside the editor path publicly accessible.
3. Set the Pages production variables `CMS_ACCESS_ISSUER` to the Access team URL, `CMS_ACCESS_AUD` to the application audience, and `CMS_EDITORS` to the comma-separated editor email list. Apply the Access application to the final hostname as well during a domain migration. Keep the editor list and deployment credentials in Cloudflare settings.
4. Redeploy the Pages build. Verify an allowed editor can sign in and save a draft, and that visitors without an approved identity cannot use the editor or API.

The frontend still serves its built-in content when the editorial database is unavailable. Browser microphone support for Boxster requires the Uccaara build with `--live-studio`.
