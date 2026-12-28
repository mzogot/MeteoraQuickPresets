# Privacy policy

Applies to the Quick Presets for Meteora browser extension. Last updated: 28 December 2026.

**Nothing about you, your wallet or your presets is ever sent to the developer or anyone else.** There are no accounts, analytics, ads or tracking.

## What the extension handles

| Data | Why | Where it goes |
| --- | --- | --- |
| **Your presets** (name, amount, strategy, price range) | To show them in the bar and fill the panel when you click one. | Saved in Chrome's local extension storage on your device. Never sent. |
| **What the Create Position panel shows** (amounts, prices, and the token balances Meteora displays) | To work out amounts, fill the form and check the result. | Read on your device while you use the page. Never saved and never sent. |
| **The address of the pool you have open** | To confirm the pool holds real SOL and, on DLMM Pro, to read its tick spacing. | Sent to Meteora's own pool API when you run a preset. |

The pool request goes to `dlmm.datapi.meteora.ag` or `dlmm-pro.datapi.meteora.ag`. It carries the pool address, no cookies, and nothing about your wallet or presets. As with any web request, Meteora's server can see your IP address.

## What it never does

- It never reads wallet keys or seed phrases, and never signs or submits a transaction.
- It never runs on any site other than `app.meteora.ag`, `www.meteora.ag`, `meteora.ag` and `edge.meteora.ag`.
- It never sells data, shares it with third parties, or uses it for advertising, credit decisions or anything else unrelated to filling in the panel.

The extension's use of information complies with the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), including the Limited Use requirements.

## Deleting your data

Delete a preset from its editor, or remove the extension to delete all of them.

## Changes and questions

Changes to this policy are published on this page, and its history is public in this repository. For questions, [open an issue](https://github.com/mzogot/MeteoraQuickPresets/issues). Report security problems privately as described in the [security policy](SECURITY.md).

Quick Presets for Meteora is an unofficial community tool, not affiliated with or endorsed by Meteora.
