## What's new

**The round you asked for after v1.57.0 — the icons, the pins and the folders:**

- **A much bigger picture box.** The icon box at the top of an entry's page is now **98×98** with an **80px** picture inside it — and the same box on the login editor, the group editor and the full editor. Click the box to pick an icon or emoji. The list rows are a little roomier too (50px rows, 40px icons).
- **Icons are as big as emoji** in the picker — the icon pictures used to be a fifth smaller than the emoji beside them.
- **Iranian logos fill their boxes.** The white margins around the designed app icons are trimmed off («همراه اول» is the demo), and **the white paper behind a logo is now transparent** — mci, Sepah and Keshavarzi no longer show a white patch in dark mode. These pictures are byte-for-byte the same on Clavis Desktop and Clavis Mobile.
- **The Tapsi icon is the real wordmark.** A wrong picture had been shown under its name; it is fixed, and the icon generator now refuses stray pictures.
- **A starred entry stays on top of its list — in every sort order.** Up to **five stars per folder**; a sixth is refused with "Up to 5 favorites in one folder — unpin one first." Nothing is ever un-starred for you: a folder that already had more than five keeps them all, and every star stays in Favorites. The same rule as on your phone.
- **Folders can carry an icon or emoji** like items and groups: the New folder and Rename folder dialogs have the picture box, and the folder's row shows it.

**The honest limits:** a picture picked from the Iran Icons list keeps its designed colors — MobinNet's dark wordmark is hard to read in dark mode; the drag's feel on your own screen is yours to judge (nothing in it changed, but a drop aimed above a starred row now lands just below the starred ones).

## How it was verified

All six frontend gates (build · 1023 tests · the four lints · contrast 87/87 AA), the full Go suite on Windows CI (including the new folder-icon round-trip), and the real Windows build compiled from the final tree. The screens were walked in the dev harness through the real UI (light + dark, English + Farsi/RTL) with every size measured — the 98px box, the 80px picture, the 56px picker cells, the sixth-star refusal in both languages — and reviewed by a vision model; one finding (the folder dialog's picture box sat too close to its title) was fixed before this release. After updating, a ~3-minute walk: open an entry and click its picture box; star six entries in one folder and watch the sixth refuse; open the Iran Icons tab and pick «همراه اول»; create a folder with a picture; drag an entry above a starred one; switch to Farsi and dark mode and look at the logos.

## Updating

In-app "Check for updates", or download **Clavis-Setup-1.59.0.exe** (installer) / **Clavis-Portable-1.59.0.exe** (portable) below. Installed and portable builds share the same vault at `%APPDATA%\Clavis`; nothing about your data changes. Folder icons are new fields in the vault — older Clavis versions simply ignore them, and a vault edited here opens on your phone with every icon intact (Clavis Mobile v0.51.0 or later).
