# Changelog

Notable changes to Quick Presets for Meteora. Versions follow [Semantic Versioning](https://semver.org/).

## [0.7.2] - 2026-12-28

### Fixed

- A preset no longer says Ready when its range has more bins than Meteora allows in one position, which is 1,400. On pools with a small bin step, a wide range such as -74% can need thousands. The bar now tells you how many it needs and to use a narrower range.

## [0.7.1] - 2026-12-28

### Changed

- The extension is now called Quick Presets for Meteora, to make it clearer that it's an unofficial tool. Your saved presets stay as they are.

### Added

- A [privacy policy](PRIVACY.md) that lists what the extension reads, saves and sends.

## [0.7.0] - 2026-12-23

### Added

- The bar now warns you when the price moves after a preset is filled. Ready is replaced by "The price has moved since this was filled. Run the preset again." once the price moves about 1%, or sooner if it crosses an edge of your range.

### Fixed

- Running a SOL preset again after the price moved now moves Max back to the price. Before, only Min moved and Max stayed at the old price, except on DLMM Pro with Auto-Fill off. A Max you set yourself is left alone.
- Running the same preset twice in a row keeps showing the real range, such as -74.16%. Before, the second run could show the -74% that was typed in.

## [0.6.1] - 2026-12-23

### Fixed

- Changing a preset's range type now clears the old number. Before, a Token preset with 69 bins became +69% if you switched it to Max % and saved.
- A SOL preset with Auto-Fill on now checks that the token amount is filled in before it says Ready.
- Token and Ratio presets no longer say Ready if the token balance reads zero at the end. Ratio presets also stop if the balance no longer covers the deposit or the pool price reads zero.
- If Meteora doesn't show a preset's strategy, the preset stops before it changes anything in the panel.
- The README and security policy said the extension never reads balances. It reads the ones Meteora shows on the page, to work out and check amounts. They are never saved or sent.

## [0.6.0] - 2026-12-23

### Added

- Presets can now use Wave, DLMM Pro's new strategy. DLMM doesn't have it, so Wave presets need a % range and are dimmed on DLMM pools.

## [0.5.0] - 2026-12-23

### Added

- Quick Presets now works on DLMM Pro pools. SOL, Token and Ratio presets with a % range fill the panel the same way as on DLMM, and all your saved presets carry over.
- DLMM Pro uses ticks instead of bins, so Meteora moves a range to the nearest tick the pool allows. On a pool with a tick spacing of 128, for example, -74% can become -73.9%. The Ready message shows the range you actually get.

### Changed

- Presets that count total bins only run on DLMM, because DLMM Pro pools have no bins. They are dimmed on DLMM Pro, and clicking one tells you to use a % range instead.
- On a DLMM Pro pool, the real-SOL check asks Meteora's DLMM Pro API (`dlmm-pro.datapi.meteora.ag`), and also reads the pool's tick spacing. It still sends only the pool's address.

### Fixed

- The panel no longer scrolls down while a preset fills it, so the Ready message stays in view.

## [0.4.3] - 2026-12-15

### Fixed

- Presets work again. Meteora changed how it displays the price pair, so every preset stopped with "The price is flipped", even when it wasn't.

## [0.4.2] - 2026-11-20

### Fixed

- The preset bar is back. Meteora removed the markers the extension used to find the Create Position panel, so the bar stopped appearing on every pool.

## [0.4.1] - 2026-11-12

### Fixed

- Presets work again. Meteora changed where it loads token logos from, so every pool was refused with "Couldn't confirm this pool uses real SOL".

### Changed

- The real-SOL check now asks Meteora's pool API for the token's mint address instead of reading its logo, which a fake token could copy. This is the extension's first and only network request. It sends the pool's address, and nothing about you, your wallet or your presets.
- If Meteora can't be reached to check the pool, the preset doesn't run and the bar says so.

## [0.4.0] - 2026-11-09

### Added

- Ratio presets. A new Ratio tab in the preset editor opens a position holding both tokens at a split you choose by value, such as 50/50, 60/40 or 80/20. Enter the total position in SOL and the SOL share, and the extension works out the token amount from the current pool price.
- Ratio presets set the range by Min % and Max %, or by total bins shared out using the same ratio.
- A ratio preset stops before changing the panel if your wallet can't cover either amount, and asks you to run it again if the price moves about 1% or more while it fills.

## [0.3.0] - 2026-11-09

### Added

- Token-sided presets. A new SOL / Token switcher in the preset editor lets you deposit a percentage of your token balance instead of a SOL amount, using the 25%, 50% and 100% shortcuts or any value you type.
- Token-sided presets set the range above the current price, by Max % or by total bins.

## [0.2.0] - 2026-11-09

### Added

- Quick Presets now works on every Meteora app address: `www.meteora.ag`, `meteora.ag` and `edge.meteora.ag`, as well as `app.meteora.ag`. Your presets are shared across all of them.

## [0.1.1] - 2026-11-09

### Fixed

- The Ready message now appears only after the panel is checked for the right SOL amount, strategy, Auto-Fill setting and price range.
- Presets now refuse pools where the token is only named SOL.
- If a preset stops partway, the message now warns that the panel may be only partly filled.
- Other scripts on the page can no longer read or click the Quick Presets bar.

## [0.1.0] - 2026-11-09

### Added

- Quick Presets bar above Meteora's DLMM Create Position panel.
- One-click presets that set the SOL amount, strategy (Spot, Curve or Bid Ask) and price range. The extension never submits a transaction.
- Price range by Min % or by total bins.
- Per-preset Auto-Fill option. With it off, the position is single-sided SOL.
- Add, edit and delete presets, with optional names.
- Progress and error messages in the bar. A running preset stops if you use the panel or the page changes.
