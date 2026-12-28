<div align="center">

<img src="assets/logo/icon128.png" width="128" alt="Quick Presets for Meteora icon">

# Quick Presets for Meteora

**One-click presets for Meteora's DLMM and DLMM Pro Create Position panels.** Pick a preset and the amount, strategy and price range are filled in for you, on the SOL side, the token side or both at a ratio you choose. You still review and confirm every position yourself.

[![Latest release](https://img.shields.io/github/v/release/mzogot/MeteoraQuickPresets?label=release&color=f5a24b)](https://github.com/mzogot/MeteoraQuickPresets/releases/latest)
![Chrome MV3](https://img.shields.io/badge/Chrome-Manifest%20V3-black?logo=googlechrome&logoColor=white)
![No data collected](https://img.shields.io/badge/data%20collected-none-black)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

[**⬇ Download**](https://github.com/mzogot/MeteoraQuickPresets/releases/latest) · [DLMM Pro](#dlmm-pro) · [Install](#install) · [How to use it](#how-to-use-it) · [Privacy](#privacy-and-permissions) · [Security](#security) · [Changelog](CHANGELOG.md)

<br>

<a href="#dlmm-pro"><img src="docs/images/dlmm-pro-banner.jpg" width="860" alt="Quick Presets now supports DLMM Pro: Wave strategy, your presets carry over, you stay in control. An orange cartoon app icon presses a button beside Meteora's filled-in Create Position panel."></a>

</div>

> [!IMPORTANT]
> This is an unofficial community tool. It is not affiliated with or endorsed by Meteora. Only install it from [this repository](https://github.com/mzogot/MeteoraQuickPresets). See [Security](#security) for how to check a download.

## Why

Opening a position on DLMM or DLMM Pro means setting the same few fields every time: amount, Auto-Fill, strategy, Min price. If you use the same setups across many pools, that is a lot of repeated typing, and each pool's bin step or tick spacing changes where a given percentage lands.

- **One click per setup.** Save the positions you open most and apply them from a bar above the panel.
- **DLMM and DLMM Pro.** One bar for both, and your saved % range presets carry over. See [what differs](#dlmm-pro).
- **SOL, token or both.** Deposit a fixed SOL amount, a percentage of your token balance, or both tokens at a ratio such as 50/50 or 80/20.
- **Range by percent or by bins.** Set a Min % (Max % on the token side, both on a ratio), or, on DLMM, ask for a total bin count and the extension works out the price from the pool's bin step.
- **It never submits.** The extension only fills in the form. Creating the position is still your click, and your wallet still asks you to sign.
- **No wallet access and no data collection.** It has no code that talks to a wallet. Its one network request asks Meteora about the pool, and sends nothing about you.
- **Free and open source** under the MIT license.

## Features

<img src="docs/images/bar.png" width="620" alt="The Quick Presets bar on a DLMM pool with four preset buttons and a green message reading: Ready, -74.02% to 0%, 205 bins. Review, then create.">

<img src="docs/images/editor.png" width="620" alt="The preset editor with the Ratio side selected, showing fields for name, total position in SOL, SOL share with 50/50, 60/40, 70/30 and 80/20 shortcuts, strategy, range type, Min %, Max %, and Save, Cancel and Delete buttons">

Each preset stores:

| Setting | Options |
| --- | --- |
| **Name** | Optional, up to 40 characters. Without one, the button shows the preset's settings. |
| **Side** | SOL, Token for a single-sided token position, or Ratio for both tokens at a split you choose. |
| **Amount** | SOL side: any amount above 0. Token side: a percentage of your token balance, from the 25%, 50% and 100% shortcuts or any value you type. Ratio: the total position in SOL, plus the SOL share from the 50/50, 60/40, 70/30 and 80/20 shortcuts or any whole number from 1 to 99. |
| **Strategy** | Spot, Curve, Bid Ask or Wave. Wave is only on DLMM Pro, so it needs a % range. |
| **Range** | SOL side: Min % (between -99.99 and 0) or total bins (2 or more). Token side: Max % (above 0) or total bins, starting at the current price. Ratio: Min % and Max %, or total bins (3 or more) shared out by the ratio. |
| **Auto-Fill** | SOL side only. Off for a single-sided SOL position, on to let Meteora balance both tokens. Always off on the Token and Ratio sides. |

A Ratio preset splits by value at the current pool price, so 1 SOL at 80/20 deposits 0.8 SOL plus 0.2 SOL worth of the token. Your wallet needs both. Meteora's position rent is on top of the total.

The bar shows each step as it runs and tells you what stopped it if something goes wrong. If you click or type in the panel, or the page changes, a running preset stops straight away. Presets stay in sync across open Meteora tabs.

## DLMM Pro

Quick Presets works on Meteora's DLMM Pro pools from version 0.5.0, and with the Wave strategy from 0.6.0. Open a DLMM Pro pool and the bar is there, with the presets you already saved.

<div align="center">

<img src="docs/images/dlmm-pro-panel.png" width="340" alt="The Create Position panel on a DLMM Pro pool after running the preset 2 SOL, Bid Ask, -74%. The bar reads: Ready, -74.15% to -0.89%. Review, then create. The amount, the Bid-Ask strategy and the price range below it are filled in.">

<sub>A preset run on a DLMM Pro pool with a tick spacing of 128. The presets and wallet balance shown are examples.</sub>

</div>

| | DLMM | DLMM Pro |
| --- | --- | --- |
| **SOL, Token and Ratio presets** | Yes | Yes |
| **Range by percent** | Yes | Yes, moved to the nearest tick the pool allows |
| **Range by total bins** | Yes | No, these pools have no bins |
| **Spot, Curve and Bid Ask** | Yes | Yes |
| **Wave** | No, DLMM doesn't have it | Yes, with a % range |

- **Check the Ready message for your exact range.** DLMM Pro uses ticks instead of bins, so on a pool with a tick spacing of 128, -74% can become -73.9% or -74.15%.
- **Presets that can't run on a pool are dimmed.** Click one and the bar tells you why and what to change.
- **DLMM Pro is still in beta at Meteora.** Your wallet may need access before its pools open.

## Install

The extension isn't on the Chrome Web Store, so you load it yourself. It works in Chrome and other Chromium browsers.

1. Download the `.zip` from the [latest release](https://github.com/mzogot/MeteoraQuickPresets/releases/latest) and unzip it somewhere you'll keep it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the unzipped folder.
4. Open a pool on [app.meteora.ag](https://app.meteora.ag/ref/MICHAELZOGOT). The bar appears above the Create Position panel.

To update, replace the folder with the new version and click the reload icon on the extension's card.

## How to use it

1. Open a TOKEN/SOL pool on DLMM or DLMM Pro and go to the Create Position panel.
2. Click **+ Add** to make a preset, or use the example it starts with (2 SOL, Bid Ask, -74%).
3. Click a preset and wait for the green **Ready** message.
4. **Check the panel**, then create the position in Meteora as usual.

A preset only runs when:

- The pool is paired with real SOL as the second token. The extension checks the token's mint address with Meteora, so tokens that are only named SOL are refused.
- The panel shows the price as SOL/TOKEN. If it's flipped, click the price to switch it back.
- For a token-side preset, your connected wallet holds some of that token.

Before showing **Ready**, the extension reads the panel back and checks the amount, strategy, Auto-Fill and price range. If the price then moves about 1%, or crosses an edge of your range, the bar tells you to run the preset again. If a preset stops early, the bar tells you the panel may be only partly filled.

The bar reads Meteora's page directly, so a Meteora redesign can break it. When it can't find what it needs, it stops and says so. Always look over the panel and your wallet's confirmation before you create the position.

## Privacy and permissions

| | |
| --- | --- |
| **Permissions** | `storage`, to save your presets in your browser. |
| **Runs on** | Meteora's app only: `app.meteora.ag`, `www.meteora.ag`, `meteora.ag` and `edge.meteora.ag`. |
| **Sends data** | One request to Meteora's own pool API (`dlmm.datapi.meteora.ag`, or `dlmm-pro.datapi.meteora.ag` on DLMM Pro) when you run a preset, to confirm the pool holds real SOL and, on DLMM Pro, to read its tick spacing. It sends the pool's address and nothing about you, your wallet or your presets. There are no analytics or accounts. |
| **Wallet access** | None. It never reads your keys and never signs anything. It reads the balances Meteora shows on the page, to work out and check amounts, and never saves or sends them. |
| **Stored data** | Your presets, in Chrome's local extension storage. Removing the extension deletes them. |

The full [privacy policy](PRIVACY.md) covers the same points in more detail.

## Security

The extension's job is to change numbers in a form that controls real funds, so its limits are deliberately narrow. It has no background script, no remote code and no extra site access. The preset bar sits outside Meteora's form, and no code in the extension submits it.

Fake copies of crypto tools are a common way to steal funds. A modified version of this extension could do things this one doesn't, so only install it from this repository, or build it yourself from the source. Each release includes a checksum, and the [security policy](SECURITY.md) explains how to verify it and how to report a problem privately.

Liquidity positions carry risk, including loss of funds. This software is provided as is, without warranty, and nothing here is financial advice.

## Build from source

You need Node.js 22.18 or later.

```bash
npm ci
npm run build        # outputs the extension to dist/
```

Then load the `dist` folder as described in [Install](#install). `npm run watch` rebuilds as you edit, `npm test` runs the tests and `npm run typecheck` checks the types.

## Contributing

Bug reports and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
