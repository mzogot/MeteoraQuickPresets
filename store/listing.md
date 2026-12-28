# Chrome Web Store listing

The name and summary come from `manifest.json`. Everything else is pasted into the developer dashboard.

## Store listing

- **Category:** Tools
- **Language:** English
- **Homepage URL:** https://github.com/mzogot/MeteoraQuickPresets
- **Support URL:** https://github.com/mzogot/MeteoraQuickPresets/issues
- **Mature content:** No
- **Images:** `screenshot-1.png` to `screenshot-3.png`, `promo-small.png`, and `assets/logo/icon128.png` as the store icon

### Description

Quick Presets for Meteora fills in the Create Position panel on Meteora's DLMM and DLMM Pro pools with one click. Save the setups you use most, then apply them from a bar above the panel. You review and confirm every position yourself.

WHAT A PRESET SETS
• Amount: a fixed SOL amount, a percentage of your token balance, or both tokens at a ratio such as 50/50 or 80/20
• Strategy: Spot, Curve or Bid Ask, plus Wave on DLMM Pro
• Price range: by percent, or by total bins on DLMM

CHECKS BEFORE IT SAYS READY
• Confirms with Meteora that the pool is paired with real SOL, not a token that is only named SOL
• Reads the panel back and checks the amount, strategy, Auto-Fill and price range
• Warns you if the price moves after the panel is filled

YOU STAY IN CONTROL
• It never submits a transaction and never asks your wallet to sign
• It has no access to your wallet keys
• No accounts, analytics or ads
• Your presets are saved on your own device
• Free and open source under the MIT license

HOW TO USE IT
1. Open a TOKEN/SOL pool on app.meteora.ag and go to the Create Position panel.
2. Click + Add to make a preset, or use the example.
3. Click the preset and wait for the green Ready message.
4. Check the panel, then create the position in Meteora as usual.

This is an unofficial community tool. It is not affiliated with or endorsed by Meteora. A change to Meteora's site can stop it from working, so always check the panel and your wallet's confirmation. Providing liquidity carries risk, including loss of funds. Nothing here is financial advice.

## Privacy

### Single purpose

Fills in the Create Position form on Meteora's DLMM and DLMM Pro pool pages from presets the user has saved. It adds a small bar of preset buttons above the form. Clicking one sets the amount, strategy and price range. The user reviews and submits the form themselves.

### Justification for `storage`

Saves the user's presets (name, amount, strategy and price range) on their device so they are there the next time they open a pool. Nothing else is stored.

### Justification for host access

The content script runs only on Meteora's own sites (app.meteora.ag, www.meteora.ag, meteora.ag and edge.meteora.ag). It needs the page to show the preset bar and to read and fill the Create Position form, which is the extension's only function.

### Remote code

No. All code is in the package. The only network request fetches JSON data about the open pool from Meteora's API. It is never run as code.

### Data usage

Google's rules cover data that is only read on the device, so disclose:

- **Financial and payment information:** the token balances Meteora shows on the page
- **Website content:** the amounts, prices and settings in the Create Position panel

Neither is saved or sent. Tick the three certifications (not sold, not used for unrelated purposes, not used for creditworthiness). All three are true.

- **Privacy policy URL:** https://github.com/mzogot/MeteoraQuickPresets/blob/main/PRIVACY.md

## Distribution

Free, public, all regions.
