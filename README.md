# Uccaara regional website

Static frontends for the UK and EU. Boxster is the product name. The root links to both editions.

```sh
python3 build.py --zip uccaara-pages.zip
python3 -m http.server 8240 --directory dist
```

The review build includes `noindex, follow`. Upload the ZIP to the Uccaara Regional Cloudflare Pages project. With production approval and final domain access, run `python3 build.py --production --zip uccaara-pages.zip` to generate indexable URLs for uccaara.com. Review the source-domain redirect map, regional SEO annotations and policy content before publishing to the custom domain.

The Studio contains six prerecorded synthetic sample responses, with British and Irish English versions. It uses standard browser audio controls. Contact requests open an email draft for the visitor to send to the published Uccaara inbox.

The regional prices use the ECB reference rates from 11 December 2026 and Uccaara’s INR FAQ prices. Review plan entitlements, currency, taxes and final rates before launch. Confirm the production privacy and terms copy, and connect the live Studio and scheduling services if those functions are part of the launch.
