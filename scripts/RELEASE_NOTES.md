## What's new

**«نمادهای ایرانی» — the Iran Icons division.** The icon picker (an entry's editor → the icon tile) now carries a twelfth tab at the end, holding **70 marks made for Iranian users**:

- **41 banks** — every Iranian bank: ملی، ملت، سپه، صادرات، تجارت، رفاه کارگران، مسکن، پارسیان، پاسارگاد، کارآفرین، سامان، سینا، خاورمیانه، اقتصاد نوین، توسعه صادرات، توسعه تعاون، تعاون اسلامی، کشاورزی، صنعت و معدن، قرض‌الحسنه مهر ایران، رسالت، سرمایه، شهر، پست بانک، دی، ایران زمین، انصار، قوامین، حکمت، کوثر، مهر اقتصاد، نور، کاسپین، گردشگری، ایران اروپه، ایران و ونزوئلا، آینده، بانک مرکزی — plus the digital banks **بلوبانک، بانکینو، فیوچربانک** and the five banks merged into سپه in 2025 (their marks remain recognizable picks).
- **11 payment services** — شپرک، آسان‌پرداخت، سداد، پرداخت الکترونیک پاسارگاد، زرین‌پال، پی‌پینگ، آی‌دی‌پی، زیبال، نکست‌پی، وندر، حسابیت.
- **18 organizations** — مخابرات ایران، ایرانسل، همراه اول، پست ایران، تیپاکس، دیجی‌کالا، دیجی‌پی، اسنپ، اسنپ‌پی، تپسی، کافه‌بازار، مایکت، آپارات، آب و فاضلاب، برق، گاز، مبین‌نت، دولت‌من.

**Search works in both scripts at once** — «ملت» and "mellat" both find بانک ملت; a stray Arabic ي or a spaced half-space still finds its mark. Picked marks ride the entry's tile everywhere (rows, the editor, groups), store as `iran:<bank>` in the vault, and survive every update. The dark theme keeps the near-black marks readable, and the near-white marks (کافه‌بازار) read correctly on light.

**The one honest miss:** سامانه ثنا — every reachable source was geo-blocked or a third-party app's own art; its slot returns the day a source lands.

## How it was verified

All six frontend gates (build · 944/944 tests · the four lints · contrast 87/87 AA), plus a live walk in the dev harness: the twelfth tab, the grid of 70 (light + dark + فارسی/RTL), the «ملت» search, and a pick landing on the entry's tile — both grids judged render-OK by a vision model. The same pack flew on Clavis Mobile as v0.50.0. The one thing this build cannot do for you: the final look on your own screen — update and open the picker; if anything is off, the report is welcome.

## Updating

In-app "Check for updates", or download **Clavis-Setup-1.57.0.exe** (installer) / **Clavis-Portable-1.57.0.exe** (portable) below. Installed and portable builds share the same vault at `%APPDATA%\Clavis`; nothing about your data changes.
