# Uccaara regional website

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
- `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET` for the site’s hostname. Use a managed widget with the Studio hostname allowed.
- `ELEVENLABS_PHONE_NUMBER_ID` for the Twilio number imported into ElevenLabs and enabled for outbound calls.
- `TWILIO_VERIFY_SERVICE_SID`, `TWILIO_VERIFY_API_KEY_SID` and `TWILIO_VERIFY_API_KEY_SECRET` for the SMS verification service.

The browser mode can be activated before phone mode. Keep the agent private and configure a two-minute provider-side session limit. In the agent prompt, use `{{region}}` and `{{scenario}}` as dynamic variables, with defaults. Have the agent identify itself as Boxster, explain that this is an AI demo, avoid collecting sensitive information, and use example data without access to business systems. Set provider usage limits and set Twilio Verify Fraud Guard, permitted destinations and rate controls to match the supported rollout.

Check `/api/studio/availability` after deployment. Test conversations require visitor microphone permission. Call verification requires an SMS-capable UK or EU mobile number and explicit opt-in, then the six-digit code. Use an authorised test recipient to verify delivery and call connection.
