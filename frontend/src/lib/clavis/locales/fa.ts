/**
 * CLAVIS — the Farsi dictionary (فارسی), the fa half of the bilingual
 * round (§120). Type-checked against `typeof en` — a missing or extra key
 * is a compile error (the key-tree walk in locales.test.ts is the
 * runtime mirror of this gate).
 *
 * THE VOICE: the same voice as the English — short, plain, sentence-case
 * toasts that end with «.». The app name Clavis never translates. Terms
 * of art stay Latin where Farsi convention does (KEY=value, Enter, Ctrl,
 %APPDATA%). Quoted names use «guillemets». Numbers in UI chrome format
 * with toLocaleString("fa-IR") — Farsi digits (۰۱۲۳۴۵۶۷۸۹); user data is
 * never re-digitized (that happens only inside these functions, never on
 * user content). Farsi has no plural branching after a numeral — the
 * pluralizer functions collapse («۳ خط کپی شد.» for every n) while
 * keeping the English signatures.
 *
 * THE SHARE (§120): this file is the shared dictionary's fa half — the
 * mobile repo vendors/consumes it (packages/strings/src/locales/, byte-
 * verified both ways), because the desktop's strings were the mobile's
 * own harvest source. Key trees are identical; see en.ts for the map.
 */
import type { Strings } from "./en";

export const fa: Strings = {
  /* ---- برچسب‌های کوتاه مشترک ---- */
  common: {
    save: "ذخیره",
    saving: "در حال ذخیره…",
    saved: "ذخیره شد",
    /* UX Round 5 (U57): نسخهٔ زمان‌دارِ خطِ «ذخیره شد» — مهر زمان از
       formatSavedStamp می‌آید و همین ترتیبِ مثالِ خودِ صاحب اپ است. */
    savedAt: (time: string) => `ذخیره شد ${time}`,
    cancel: "لغو",
    delete: "حذف",
    done: "انجام شد",
    close: "بستن",
    copy: "کپی",
    open: "باز کردن",
    edit: "ویرایش",
    add: "افزودن",
    rename: "تغییر نام",
    restore: "بازگردانی",
    retry: "دوباره تلاش کنید",
    more: "بیشتر",
    loading: "در حال بارگذاری…",
    back: "بازگشت",
    applyToAll: "اعمال روی همه",
    selectAll: "انتخاب همه",
    /* برچسب‌های شمارش ردیف (سرصفحهٔ پاپ‌آپ و ردیف‌های فهرست یکسان‌اند). */
    /* UX Round 6 (A2): docCount بازنشسته — «سند · N نویسه» همه‌جا می‌میرد. */
    itemsCount: (n) => `${n.toLocaleString("fa-IR")} آیتم`,
    entriesCount: (n) => `${n.toLocaleString("fa-IR")} ورودی`,
  },

  /* ---- حالت‌های خالی و نخستین اجرا ---- */
  welcome: {
    title: "به Clavis خوش آمدید",
    detailLead: "کلیدها، دستورها و یادداشت‌های شما اینجا زندگی می‌کنند. نخستین آیتم‌تان را در فهرست اضافه کنید، سپس",
    detailTail: "را هر وقت خواستید فشار دهید.",
    listTitle: "کلیدها، دستورها و یادداشت‌های شما — یک میان‌بر فاصله دارند.",
    listBody: "نخستین آیتم‌تان را اضافه کنید، یا آنچه را از قبل دارید درون‌ریزی کنید.",
    addItem: "افزودن نخستین آیتم",
    import: "درون‌ریزی",
  },
  nothing: {
    selected: "چیزی انتخاب نشده",
    selectedBody: "یک ورودی از فهرست انتخاب کنید تا اینجا ببینید.",
    /* §126 W1: ردیفِ خالیِ جستجو می‌گوید قدمِ بعدی چیست (هم‌قفل با موبایل). */
    found: "چیزی پیدا نشد — واژهٔ دیگری را امتحان کنید.",
    foundCreate: (query) => `چیزی پیدا نشد. Enter را فشار دهید تا «${query}» ساخته شود.`,
    nothingYet: "هنوز چیزی اینجا نیست.",
    emptyPopup: "هنوز چیزی اینجا نیست. برای افزودن نخستین آیتم Ctrl+N را فشار دهید.",
    /* UX Round 4 S2 (U44): واژه‌های خالیِ نمای «علاقه‌مندی‌ها» — نبض خالیِ این نما ستاره‌دادن است، نه جستجو (هم‌قفل با en). */
    favorites: "هنوز هیچ علاقه‌مندی ندارید.",
    favoritesHint: "به یک ورودی از ردیفش ستاره بدهید تا اینجا جمع شود.",
  },
  search: {
    placeholder: "جستجوی Clavis…",
    ariaLabel: "جستجوی Clavis",
    entries: "جستجوی ورودی‌ها",
    managerPlaceholder: "جستجو",
    trash: "جستجوی سطل زباله…",
    /* §71 W2 (v1.26.0): راهنمای دامنهٔ زندهٔ جستجو زیر جعبهٔ جستجو — واژه‌ها
     * با چرخاندن کلید تنظیمات جابه‌جا می‌شوند. */
    scopeFull: "نام‌ها، یادداشت‌ها و محتوا را جستجو می‌کند",
    scopeMetadata: "فقط نام‌ها، یادداشت‌ها و برچسب‌ها",
    /* S3 (۲۰۲۶-۱۲-۱۷): حالتِ اختصاصیِ نتیجه‌های جستجوی مدیر — سرصفحهٔ
     * نتیجه‌ها (برچسب + شمار زنده)، پیامِ بی‌نتیجهٔ صریح، و برچسب‌های
     * نوع تطبیق در هر ردیف. matchedIn.content برچسبِ خنثیِ الزامِ
     * مشخصات است — هرگز متنِ تطبیق‌یافته، هرگز قطعه‌ای از مقدار. */
    resultsFor: (query) => `نتیجه‌های «${query}»`,
    resultCount: (n) => `${n.toLocaleString("fa-IR")} ${n === 1 ? "نتیجه" : "نتیجه"}`,
    noResultsFor: (query) => `نتیجه‌ای برای «${query}» پیدا نشد — واژهٔ دیگری را امتحان کنید.`,
    matchedIn: {
      name: "تطبیق نام",
      key: "تطبیق کلید",
      note: "تطبیق یادداشت",
      category: "تطبیق پوشه",
      tag: "تطبیق برچسب",
      fieldName: "تطبیق فیلد سفارشی",
      /* خط قرمز: تطبیقِ فقط در محتوا این برچسبِ خنثی را می‌گیرد — هرگز
       * متنِ تطبیق‌یافته (مشخصات «مدیریت راز»). */
      content: "در مقدار راز تطبیق شد",
    },
  },

  /* ---- صدای کپی ---- */
  copy: {
    copied: "کپی شد.",
    copiedLines: (n) => `${n.toLocaleString("fa-IR")} خط کپی شد.`,
    copiedEntry: (name) => `${name} کپی شد.`,
    copiedEntryLines: (name, n) => `${n.toLocaleString("fa-IR")} خط کپی شد — ${name}.`,
    /* §126 W1: این رشته میراثِ messages.ts است که هر دو اپ می‌خوانند (موبایل آن را
     * از واژه‌نامهٔ فروشورده می‌گیرد — صدای §119). تغییر یک‌سویه‌اش صدای دو اپ را
     * از هم دور می‌کند؛ بازنویسیِ میان‌ریپو به دورِ فروشوردهٔ بعدی می‌رود. */
    failed: "آن مقدار کپی نشد. دوباره تلاش کنید.",
    copiedSecretNote: "کپی شد — از تاریخچهٔ کلیپ‌بورد بیرون ماند.",
    label: "کپی شد",
    labelLines: (n) => `${n.toLocaleString("fa-IR")} خط کپی شد`,
    /* ردیفِ کپی‌شدهٔ پاپ‌آپ می‌گوید «چه چیزی» کپی شد (خواستهٔ مالک):
     * سرتیترِ خودِ مدخل — هم برای مدخل‌ها و هم برای گروه‌های کامل. */
    labelEntry: (name) => `${name} کپی شد!`,
    formatted: "کپی قالب‌بندی‌شده آماده است — چسباندن، قالب‌بندی را نگه می‌دارد.",
    formattedFallback: "کپی قالب‌بندی‌شده اینجا در دسترس نیست — به‌جایش متن ساده کپی شد.",
  },

  /* ---- بازخورد خروجی ---- */
  export: {
    saved: (path) => `ذخیره شد: ${path}`,
    failed: "دوباره تلاش کنید — خروجی ذخیره نشد.",
    markdownCount: (n) => `${n.toLocaleString("fa-IR")} پروندهٔ Markdown خارج‌بری شد.`,
    plaintextWarning:
      "پرونده‌های خارج‌بری‌شده رازهای واقعی شما را به‌صورت متن ساده دارند. آن‌ها را از پوشه‌های پروژه‌ای که در Git ثبت می‌کنید دور نگه دارید.",
  },

  /* ---- گروه‌های سندِ کامل و متن غنی ---- */
  doc: {
    /* دور یازدهم (درخواست مالک): آمار فقط یک عدد را نگه می‌دارد — شمارش
       نویسه‌ها؛ شمارش خط‌ها از همهٔ نشسته‌ها حذف شد. */
    stats: (chars) => `${chars.toLocaleString("fa-IR")} نویسه`,
    created: (name) => `گروه «${name}» با کل سند افزوده شد.`,
    saved: (name) => `سند به‌روزرسانی شد — «${name}».`,
    emptyWarning: "سند خالی است — نخست کل پرونده را بچسبانید.",
    /* UX Round 6 (A5): جملهٔ راهنما بازنشسته — همین جمله در هر دو نقطهٔ نمایش می‌میرد. */
    stripTitle: "قالب‌بندی برداشته شود؟",
    stripBody: (name) => `تبدیل «${name}» به متن ساده، پررنگ، مورب، فهرست‌ها و تراز را برمی‌دارد. کلمات می‌مانند.`,
    stripKeep: "نگه‌داشتن متن غنی",
    stripConfirm: "برداشتن قالب‌بندی",
  },

  /* ---- کپیِ دستی ---- */
  manualCopy: {
    title: "کپی دستی",
    hint: "کپی خودکار مسدود شد. محتوای زیر از قبل انتخاب شده — برای کپی Ctrl+C را بفشارید، سپس هر جا لازم بود بچسبانید.",
    selectAll: "انتخاب کل محتوا",
    dialog: (title) => `محتوایی که دستی کپی می‌شود: ${title}`,
    withName: (name) => `کپی دستی «${name}»`,
  },

  /* ---- ویرایشگر آیتم ---- */
  editorFields: {
    newItem: "آیتم جدید",
    editItem: (name) => `ویرایش آیتم ${name}`,
    name: "نام",
    /* §126 W1: شکلِ مثال — مقدارِ جانگهدار مثال است، نه پیشنهادِ نام. */
    namePlaceholder: "مثلاً توکن GitHub",
    /* §128 W5 (§88): جملات موبایل، verbatim (strings-fa.ts 182-184). */
    icon: "آیکون",
    iconNone: "بدون آیکون",
    iconChangeHint: "برای انتخاب ایموجی بزنید",
    /* UX Round 5 (U53): نامِ گروهِ رادیوییِ انتخابِ سبک نشان. */
    iconKindAria: "سبک نشان — ایموجی یا آیکن",
    /* UX Round 5 (U53): راهنمایِ همان یک دکمه. */
    iconPickHint: "انتخاب ایموجی یا آیکن",
    /* UX Round 3 S1 (U22): کلیدهای `key` و `advanced` حذف شدند — دکمهٔ
     * «پیشرفته» و فیلد کلید از ویرایشگر آیتم برداشته شده‌اند (گاوصندوق
     * فیلد کلید را نگه می‌دارد؛ کپی و خروجی گروه‌ها کلید خالی را از نام
     * آیتم می‌سازند — store.go:2068/2223). */
    value: "محتوا",
    /* UX Round 4 S3 (U41): دو فیلدِ اختیاری همین را می‌گویند (هم‌قفل با en). */
    category: "پوشه (اختیاری)",
    tags: "برچسب‌ها (اختیاری)",
    note: "یادداشت",
    notePlaceholder: "یادداشت دلخواه…",
    /* U31 (دور سوم رابط کاربری): ردیف افشای فرو‌شدهٔ یادداشت در ویرایشگر کامل. */
    noteOptional: "یادداشت · دلخواه",
    /* دور چهاردهم (A5): نشانگر یادداشت در خط فرادهان — نشانه + واژه،
       دریچهٔ زنده‌ای که ویرایشگر یادداشت را همان‌جا باز می‌کند. */
    noteIndicator: "یادداشت",
    noteIndicatorTitle: "باز کردن یادداشت این مورد",
    secret: "محرمانه",
    secretNote: "همه‌جا نقاب‌دار",
    shared: "مشترک",
    sharedNote: "یک‌بار تعریف کنید، به هر پروژه بیفزایید",
    pinned: "افزودن به علاقه‌مندی‌ها",
    /* §126 W1: مفهوم ستاره همه‌جا «علاقه‌مندی» می‌گوید — §122. */
    pinnedNote: "در فهرست‌ها اول دیده می‌شود",
    customFields: "فیلدهای سفارشی",
    /* S7: خط فشردهٔ حالت خالی — راهنمای بلند و بند «جفت‌هایی مانند…» بازنشسته شده‌اند. */
    customFieldsNone: "بدون فیلد سفارشی",
    fieldNamePlaceholder: "نام — مثلاً City",
    fieldValuePlaceholder: "محتوا",
    addField: "افزودن فیلد",
    removeField: (name) => `برداشتن فیلد سفارشی ${name}`,
    removeThisField: "برداشتن این فیلد",
    fieldAriaName: (i) => `نام فیلد سفارشی ${i.toLocaleString("fa-IR")}`,
    fieldAriaValue: (name) => `مقدار فیلد سفارشی ${name}`,
    /* دور فیلدهای سفارشی: رشته‌های انتخاب رمنگانی فیلد. */
    fieldIconAria: (name: string) => `انتخاب رمنگانی برای ${name}`,
    fieldIconTitle: "رمنگانی فیلد",
    /* UX Round 4 S4 (U46): دکمهٔ کپیِ هر فیلد سفارشی — ضربهٔ ✓ ردیف‌ها. */
    copyFieldValueAria: (name) => `کپی مقدار ${name}`,
    copiedFieldValueAria: (name) => `مقدار ${name} کپی شد`,
    visibility: "دید مقدار در برنامه",
    visibilityMasked: "پوشانده",
    visibilityMaskedNote: "قوانین امروز (نقطه‌ها)",
    visibilityPartial: "نیمه‌پوشانده",
    visibilityPartialNote: "نقطه‌ها + ۴ نویسهٔ آخر",
    visibilityFull: "کامل",
    visibilityFullNote: "همان‌گونه که هست نشان می‌دهد",
    visibilityHintPartial: "راهنمای ۴ نویسهٔ آخر در فهرست‌ها و پاپ‌آپ دیده می‌شود (وقتی «نمایش ۴ نویسهٔ آخر» در تنظیمات روشن است).",
    visibilityHintFull: "مقدار در فهرست‌ها، پاپ‌آپ و ردیف‌های عضو همان‌گونه که هست دیده می‌شود — انتخاب صریح شما.",
    nameRequired: "نخست به آیتم یک نام بدهید.",
    loadFailed: "دوباره بازش کنید — این آیتم بارگذاری نشد.",
    /* دور پانزدهم: سربرگ با قلمِ (Pen) بدون برچسب باز می‌شود؛ کلیدهای
     * برچسب‌دار مردود شدند و واژه‌های عنوان روی fullEditorTitle ماند. */
    fullEditorTitle: "باز کردن ویرایشگر کامل — همهٔ فیلدها، جای بیشتر",
    copyTitle: "کپی مقدار",
    duplicate: "تکثیر",
    duplicateTitle: "تکثیر آیتم",
    moreActions: "کنش‌های بیشتر",
    exportJson: "خروجی JSON (ایمن برای پشتیبان)",
    exportMarkdown: "خروجی Markdown",
    exportText: "خروجی Text",
    deleteItem: "حذف آیتم",
    editingWithin: (name) => `ویرایش در «${name}»`,
    willBeAdded: "به گروه افزوده خواهد شد",
    /* دور یازدهم رابط کاربری (درخواست مالک): خط فقط مُهر «به‌روزرسانی» را
       نگه می‌دارد — همان هرسِ «فقط این بخش». */
    metaLine: (updated) => `به‌روزرسانی ${updated}`,
    usedIn: (n) => `در ${n.toLocaleString("fa-IR")} گروه`,
    memberItems: (n) => `${n.toLocaleString("fa-IR")} آیتم`,
    duplicatedAs: (name) => `به‌صورت «${name} (رونوشت)» تکثیر شد.`,
    separateCopySaved: (name) => `رونوشتی جدا برای «${name}» ذخیره شد.`,
    separateCopyFallback: "این گروه",
    openFullEditorAria: "باز کردن ویرایشگر کامل",
  },

  /* ---- ویرایشگر گروه ---- */
  groupEditor: {
    newGroup: "گروه جدید",
    editGroup: (name) => `ویرایش گروه ${name}`,
    namePlaceholder: "اعتبارنامه‌های Acme API",
    members: "اعضا",
    membersAria: "اعضا",
    addItem: "افزودن آیتم",
    addItemNote: "افزودن و مدیریت آیتم‌ها در این گروه",
    copyOrderHint: "به‌صورت خط‌های NAME=value و به همین ترتیب کپی می‌شود. هر ردیف مقدار خودش را کپی می‌کند.",
    copyOrderHintShort: "· به همین ترتیب به‌صورت خط‌های NAME=value کپی می‌شود",
    noItems: "هنوز آیتمی نیست. نخستین را در بالا بیفزایید، یا با «افزودن آیتم» آیتم‌های موجود را مدیریت کنید.",
    storageTitle: "چه چیزی در این گروه برود؟",
    storageAria: "حالت نگهداری گروه",
    modeItems: "افزودن آیتم‌ها یکی‌یکی",
    modeItemsNote: "اعتبارنامه‌های نامدار (توکن، کلید، لینک) — هرکدام با دکمهٔ کپی خودش.",
    modeDocument: "چسباندن کل سند",
    modeDocumentNote: "یک پروندهٔ markdown/متنی، بایت‌به‌بایت ذخیره — یک دکمهٔ کپی برای همهٔ آن.",
    envPasteLabel: "اعتبارنامه‌های کل پروژه — اینجا بچسبانید (دلخواه)",
    envPastePlaceholder: "DATABASE_URL=postgres://…\nGitHub token: ghp_…\n- STRIPE_KEY = sk-live-…",
    envPasteAria: "اعتبارنامه‌هایتان را بچسبانید — یکی در هر خط (KEY=value، Name: value، خط تیره — همه خوب است)",
    envHintLead: "هر خط یک اعتبارنامه —",
    envHintMono1: "KEY=value",
    envHintMid: "، با فاصله",
    envHintMono2: "KEY = value",
    envHintOr: "،",
    envHintMono3: "Name: value",
    envHintTail: "یا خط‌های markdown همه کار می‌کنند؛",
    envHintComments: "commentها نادیده گرفته می‌شوند. ذخیره، گروه و برای هر خط یک آیتم می‌سازد — هرکدام نقاب‌دار به‌عنوان محرمانه، آمادهٔ کپی با هم یا تک‌تک.",
    envNoCreds: "هنوز اعتبارنامه‌ای شناخته نشد — هر خط به جداساز «=» یا «:» نیاز دارد (مثل DATABASE_URL=… یا GitHub token: …). تا درست شدن یا خالی شدن جعبه، ذخیره مسدود است.",
    envNoCredsBlocked: "در متن چسبانده‌شده اعتبارنامه‌ای شناخته نشد — هر خط به جداساز «=» یا «:» نیاز دارد، مثل DATABASE_URL=… یا GitHub token: ghp_…. برای ذخیرهٔ گروه خالی، جعبه را خالی کنید.",
    envCredsCount: (n) => `${n.toLocaleString("fa-IR")} اعتبارنامه:`,
    envBadLines: (n) => `${n.toLocaleString("fa-IR")} خط بدون جداساز نادیده گرفته می‌شود`,
    envLaterHint: "ترجیح می‌دهید بعداً تایپ کنید؟ گروه را خالی ذخیره کنید — فرم همیشگیِ «نام + مقدار + افزودن» بالای گروه می‌نشیند.",
    docPasteLabel: "کل سند را بچسبانید — دقیقاً همان‌گونه که چسبانده می‌شود ذخیره می‌شود",
    docPastePlaceholder: "# یادداشت‌ها / اعتبارنامه‌های پروژه\n\nToken: …\nLogin: …\n\n(هر چیزی — markdown، ‎.env، متن ساده.)",
    docPasteAria: "کل سند را بچسبانید — markdown یا هر متنی، دست‌نخورده ذخیره می‌شود",
    docPasteHint: "دست‌نخورده ذخیره می‌شود — هر نویسه، شکست خط و خط خالی نگه داشته می‌شود. یک دکمهٔ کپیِ برجسته همان بایت‌ها را برمی‌گرداند؛ بعداً می‌توانید دوباره بچسبانید و رویش ذخیره کنید.",
    /* دور یازدهم: docSecretNote جارو شد (کلید «محرمانه» و استثنای تاریخچهٔ
       کلیپ‌بورد با آن مُرد — کلید از هر دو زبان حذف شد). */
    createGroup: "ساختن گروه",
    createGroupWithDoc: "ساختن گروه با سند",
    createGroupWithCreds: (n) => `ساختن گروه + ${n.toLocaleString("fa-IR")} اعتبارنامه`,
    nameRequired: "نخست به گروه یک نام بدهید.",
    copyGroup: "کپی گروه",
    copyDocument: "کپی سند",
    copyGroupTitle: "کپی بلوک NAME=value",
    copyDocumentTitle: "کپی کل سند، بایت‌به‌بایت",
    groupAdded: (name) => `گروه «${name}» افزوده شد.`,
    groupAddedWithCreds: (name, n) => `گروه «${name}» با ${n.toLocaleString("fa-IR")} اعتبارنامه افزوده شد.`,
    /* دور یازدهم: همان هرسِ خط متای آیتم — فقط مُهر «به‌روزرسانی». */
    metaLine: (updated) => `به‌روزرسانی ${updated}`,
    deleteGroup: "حذف گروه",
  },

  /* ---- «جدید ← افزودن ورود» (طرح مالک، ۲۰۲۶-۱۲-۲۳) ---- */
  loginEditor: {
    detailsAria: "جزئیات آیتم",
    name: "نام آیتم",
    namePlaceholder: "مثلاً GitHub",
    folder: "پوشه",
    credentialsAria: "اعتبارنامه‌های ورود",
    credentials: "اعتبارنامه‌های ورود",
    username: "نام کاربری",
    usernamePlaceholder: "you@example.com",
    password: "گذرواژه",
    passwordPlaceholder: "گذرواژه",
    authKey: "کلید احراز هویت (اختیاری)",
    authKeyPlaceholder: "رمز TOTP",
    authKeyNote: "برای کدهای ورود دومرحله‌ای سایت.",
    website: "وب‌سایت (نشانی ورود)",
    websitePlaceholder: "https://example.com",
    websiteAria: "وب‌سایت‌ها (نشانی‌های ورود)",
    websiteAriaRow: (n: number) => `وب‌سایت ${n}`,
    addWebsite: "افزودن وب‌سایت",
    removeWebsiteAria: (n: number) => `حذف وب‌سایت ${n}`,
    options: "گزینه‌های بیشتر",
    optionsAria: "گزینه‌های بیشتر",
    noteToggle: "یادداشت",
    notePlaceholder: "یادداشت اختیاری…",
    noteAria: "یادداشت",
    save: "افزودن ورود",
    savesNote: "به‌عنوان یک آیتم ذخیره می‌شود — مثل هر رمز دیگری پوشانده.",
  },

  /* ---- افزودن سریع ---- */
  quickAdd: {
    aria: "افزودن آیتم به این گروه",
    title: "افزودن آیتم",
    note: "نام + مقدار — به همین گروه می‌پیوندد، چیز دیگری تغییر نمی‌کند.",
    namePlaceholder: "نام — مثلاً توکن GitHub",
    nameAria: "نام آیتم",
    valuePlaceholder: "مقدار — توکن، کلید، گذرواژه یا نشانی",
    valueAria: "مقدار آیتم",
    submit: "افزودن این آیتم به گروه",
    linkNote: "به‌صورت لینک کلیک‌پذیر خواهد بود",
    adding: "در حال افزودن…",
  },

  /* ---- ردیف عضو ---- */
  memberRow: {
    fullEditorTitle: "باز کردن ویرایشگر کامل — همهٔ فیلدها، جای بیشتر",
    openLink: "باز کردن این لینک در مرورگر",
    copyValue: "کپی این مقدار",
    hideValue: "پنهان کردن مقدار",
    revealValue: "نمایش مقدار",
    deleteMember: "حذف آیتم (واگردانی از اعلان)",
    usedIn: (n) => `در ${n.toLocaleString("fa-IR")} گروه`,
    editAria: (name, secret) => `ویرایش ${name}${secret ? " (محرمانه)" : ""}`,
    openLinkAria: (url) => `باز کردن ${url} در مرورگر`,
    revealAria: (name) => `نمایش ${name}`,
    hideAria: (name) => `پنهان کردن ${name}`,
    deleteAria: (name) => `حذف ${name}`,
  },

  /* ---- پنل سند و ویرایشگر کامل آن ---- */
  docPanel: {
    storedAria: "سند ذخیره‌شده",
    copyDocument: "کپی سند",
    copyPlainTitle: "کپی سند به‌صورت متن ساده (قالب‌بندی شامل نمی‌شود)",
    copyEntire: "کپی کل سند",
    storedVerbatim: "کل پروندهٔ چسبانده‌شده دست‌نخورده ذخیره می‌شود — هر نویسه، شکست خط و خط خالی. کپی همان بایت‌ها را برمی‌گرداند.",
    /* دور سند: جفت «ادامهٔ مطلب / نمایش کمتر» پیش‌نمایش. */
    readMore: "ادامهٔ مطلب",
    showLess: "نمایش کمتر",
    fullEditor: "ویرایشگر کامل",
    openFullEditor: "باز کردن ویرایشگر کامل سند",
    contentAria: "محتوای سند — کل پرونده را اینجا بچسبانید",
    pastePlaceholder: "کل پرونده را بچسبانید — دقیقاً همان‌گونه ذخیره می‌شود…",
    contentLabel: "محتوای سند",
    richPlaceholder: "سند را بنویسید — قالب‌بندی نگه داشته می‌شود…",
    overwriteNote: "ذخیره، سند ذخیره‌شده را با همین متن جایگزین می‌کند (بایت‌به‌بایت).",
    saveDocument: "ذخیره سند",
    copyFormatted: "کپی قالب‌بندی‌شده",
    copyFormattedTitle: "کپی با قالب‌بندی (کلیپ‌بورد استاندارد)",
    dirtyTitle: (name) => `ویرایش سند ${name}`,
    discardBody: (name) => `«${name}» تغییرهای ذخیره‌نشده دارد. بستن ویرایشگر آن‌ها را دور می‌ریزد.`,
    fullEditorTitle: "باز کردن ویرایشگر کامل — کل سند، جادارتر",
  },

  /* ---- نوار ابزار متن غنی ---- */
  richText: {
    alignLeft: "تراز به چپ",
    alignCenter: "تراز به وسط",
    alignRight: "تراز به راست",
    clearFormatting: "پاک‌کردن قالب‌بندی",
    toolbarAria: "قالب‌بندی متن",
    bold: "درشت",
    italic: "مورب",
    underline: "زیرخط",
    strikethrough: "خط‌خورده",
    bulletedList: "فهرست نقطه‌ای",
    numberedList: "فهرست شماره‌دار",
    undo: "واگرد",
    redo: "ازنو",
    /* دور یازدهم (درخواست مالک): خانوادهٔ هایلایت — یک کلید پنل رنگ‌ها را
       باز می‌کند؛ شش پرکننده، نام توکن‌های خودشان. */
    highlight: "هایلایت متن",
    highlightPanelAria: "رنگ‌های هایلایت",
    highlightNone: "بدون هایلایت",
    hlYellow: "زرد",
    hlGreen: "سبز",
    hlBlue: "آبی",
    hlPink: "صورتی",
    hlOrange: "نارنجی",
    hlPurple: "بنفش",
  },

  /* ---- کلید حالت ویرایشگر ---- */
  docMode: {
    aria: "حالت ویرایشگر",
    plain: "متن ساده",
    rich: "متن غنی",
  },

  /* ---- نمای مارک‌داون (spec §5/§6) ---- */
  markdown: {
    panelViewAria: "نمای سند",
    preview: "پیش‌نمایش",
    source: "منبع",
    editorViewAria: "نمای ویرایشگر",
    edit: "ویرایش",
    showPreview: "نمایش پیش‌نمایش",
    properties: "ویژگی‌ها",
    copyCode: "کپی کد",
    copiedCode: "کد کپی شد",
    image: "تصویر",
  },

  /* ---- پنجرهٔ بازبینی درون‌ریزی پوشه (سند markdown-import-and-preview.md، §5، مرحلهٔ S3) ---- */
  folderImport: {
    title: (folder) => `درون‌ریزی در «${folder}»`,
    statusNew: "جدید",
    statusDuplicate: "تکراری",
    statusCantImport: "درون‌ریزی نمی‌شود",
    reasonEmpty: "پرونده خالی است.",
    reasonNotText: "پرونده متن معتبری نیست.",
    reasonTooManyFiles: "بیش از سقف ۱۰۰ پرونده.",
    reasonOverSizeLimit: "کل دسته را از سقف ۱۰ مگابایت می‌گذراند.",
    reasonUnsupported: "پرونده‌ای با پسوند md. یا txt. نیست.",
    reasonBrokenHeader: "سربرگ type: آن چیزی نیست که Clavis بفهمد.",
    dupIdentical: "هم‌متن با سند موجود",
    dupDifferent: "متفاوت از متن سند موجود",
    dupNotDocument: "دو سند در کار نیست — «جایگزینی» ارائه نمی‌شود",
    duplicateOf: (name) => `«${name}»ِ موجود`,
    duplicatePicked: (name) => `پروندهٔ «${name}»ِ زودتر انتخاب‌شده`,
    choiceSkip: "نادیده‌گرفتن",
    choiceReplace: "جایگزینی",
    choiceKeepBoth: "نگه‌داشتن هر دو",
    keepBothHint: "«نگه‌داشتن هر دو» نام تازه را «نام (۲)»، «نام (۳)»… می‌گذارد.",
    replaceHint: "«جایگزینی» فقط متن سند و زمان به‌روزرسانی‌اش را عوض می‌کند.",
    forEvery: "برای هر تکراری:",
    limitsNote: "تا ۱۰۰ پرونده، در مجموع ۱۰ مگابایت.",
    importN: (n) => `درون‌ریزی ${n.toLocaleString("fa-IR")} پرونده`,
    nothingImportable: "هیچ‌چیزِ این‌جا را نمی‌توان درون‌ریزی کرد.",
    buttonTitle: "درون‌ریزی پرونده‌های md. یا txt. در این پوشه",
    contextImportFiles: "درون‌ریزی پرونده‌ها…",
    importedToast: (added, replaced, skipped) =>
      `درون‌ریزی شد — ${added.toLocaleString("fa-IR")} افزوده، ${replaced.toLocaleString("fa-IR")} جایگزین، ${skipped.toLocaleString("fa-IR")} نادیده گرفته شد.`,
    entryAs: (name) => `به‌نامِ «${name}»`,
  },

  /* ---- انتخاب ایموجی ---- */
  emojiPicker: {
    insertAria: "افزودن یک ایموجی",
    pickerAria: "انتخابگر ایموجی",
    title: "ایموجی",
    searchAria: "جستجوی ایموجی با نام",
    searchPlaceholder: "جستجوی ایموجی…",
    /* دور پانزدهم — دکمهٔ بستن. */
    close: "بستن",
    loading: "بارگذاری ایموجی‌ها…",
    categoriesAria: "دسته‌های ایموجی",
    recent: "اخیر",
    recentAria: "ایموجی‌های اخیر",
    resultsAria: "نتیجه‌های جستجوی ایموجی",
    noRecent: "هنوز چیزی اینجا نیست — نخست چند ایموجی بردارید.",
    noMatch: (query) => `ایموجی‌ای با «${query}» مطابق نیست.`,
    none: "بدون نماد",
    noneHint: "نماد نوع بماند",
    pickTitle: "انتخاب نماد",
  },

  /* ---- انتخابگر نمادهای گزینش‌شده (U21، دور دوم رابط کاربری) ---- */
  iconPicker: {
    pickerAria: "انتخابگر نماد",
    title: "نماد",
    pickTitle: "انتخاب نماد",
    searchAria: "جستجوی نمادها با نام",
    searchPlaceholder: "جستجوی نمادها…",
    categoriesAria: "دسته‌های نماد",
    resultsAria: "نتیجه‌های جستجوی نماد",
    noMatch: (query: string) => `نمادی با «${query}» مطابق نیست.`,
    clear: "برداشتن نماد",
    catFood: "خوراک و نوشیدنی",
    catTech: "فناوری",
    catWork: "کار",
    catHome: "خانه",
    catTravel: "سفر",
    catMoney: "پول",
    catPeople: "مردم",
    catNature: "طبیعت",
    catHealth: "سلامت",
    catSymbols: "نشانه‌ها",
    catBrands: "برندها",
    /* دستهٔ «نمادهای ایرانی» (فرمان مالک، دورۀ ۲۰۲۷-۰۱-۰۱ — همتای موبایل). */
    catIran: "نمادهای ایرانی",
  },

  /* ---- فیلد مقدار ---- */
  valueField: {
    reveal: "نمایش",
    revealAria: "نمایش مقدار",
    hide: "پنهان",
    hideAria: "پنهان کردن مقدار",
    /* دور چهاردهم (A3): دکمهٔ صریح ویرایش کنار چشم — مداد، سطح ویرایش امروز را
       فعال می‌کند؛ خودِ نمایش فقط‌خواندنی می‌ماند. */
    editAria: "ویرایش مقدار",
    editReadOnlyTitle: "در خزانهٔ فقط‌خواندنی ویرایش غیرفعال است",
    ariaLabel: "مقدار",
    placeholder: "توکن، دستور یا یادداشت…",
    hint: "Enter ذخیره می‌کند · Ctrl+Enter خط می‌افزاید",
    /* دور یازدهم: جملهٔ راهنمای حالت غنی جارو شد (درخواست مالک — جمله مُرد؛
       حالت ساده سرنخ Enter را نگه می‌دارد؛ کلید از هر دو زبان حذف شد). */
    stripTitle: "قالب‌بندی برداشته شود؟",
    stripBody: (name: string) => `تبدیل مقدار «${name}» به متن ساده، پررنگ، مورب، فهرست‌ها و تراز را برمی‌دارد. کلمات می‌مانند.`,
    stripKeep: "نگه‌داشتن متن غنی",
    stripConfirm: "برداشتن قالب‌بندی",
  },

  /* ---- ستون کنار ---- */
  sidebar: {
    navAria: "ناوبری Clavis",
    /* hh.png (خواستهٔ مالک): سرتیترِ «پوشه‌ها» درختِ کامل پوشه‌ها را در
     * نمای اصلی باز می‌کند. */
    showAllFolders: "نمایش درخت پوشه‌ها",
    all: "همه",
    recent: "اخیر",
    favorites: "علاقه‌مندی‌ها",
    shared: "مشترک",
    categories: "پوشه‌ها",
    tags: "برچسب‌ها",
    trash: "سطل زباله",
    settings: "تنظیمات",
    addCategory: "افزودن پوشه",
    newSubcategory: "زیرپوشهٔ جدید",
    rename: "تغییر نام",
    subcategoriesMoveUp: "زیرپوشه‌ها یک سطح بالا می‌روند؛ ورودی‌ها می‌مانند، بدون پوشه.",
    deletedCategoryWithSubs: (name) => `پوشهٔ «${name}» حذف شد — زیرپوشه‌هایش یک سطح بالا رفتند؛ ورودی‌هایش حالا بدون پوشه‌اند.`,
    deletedCategory: (name) => `پوشهٔ «${name}» حذف شد — ورودی‌هایش حالا بدون پوشه‌اند.`,
    renamedToast: (name) => `نام پوشه به «${name}» تغییر کرد.`,
    /* UX Round 4 S5 (U39): پیام نام‌گذاری خالی برای تغییر نام درجا. */
    folderNameRequired: "نخست به پوشه یک نام بدهید.",
    subcategoryAdded: (name, parent) => `زیرپوشهٔ «${name}» درون «${parent}» افزوده شد.`,
    categoryAdded: (name) => `پوشهٔ «${name}» افزوده شد.`,
    optionsAria: (name) => `گزینه‌های پوشه برای ${name}`,
    expand: (name) => `بازکردن ${name}`,
    collapse: (name) => `بستن ${name}`,
    unpin: (name) => `برداشتن سنجاق ${name}`,
    pin: (name) => `سنجاق‌کردن ${name}`,
    unpinTitle: "برداشتن سنجاق — از پالت کوچک بیرون می‌آید",
    pinTitle: "سنجاق — این پوشه در پالت کوچک نشان داده شود",
    renameCategory: "تغییر نام پوشه",
    newSubcategoryTitle: "زیرپوشهٔ جدید",
    newCategoryTitle: "پوشهٔ جدید",
    inside: (name) => `درون «${name}»`,
    subcategoryNamePlaceholder: "نام زیرپوشه",
    categoryNamePlaceholder: "نام پوشه",
    categoryNameAria: "نام پوشه",
  },

  /* ---- ستون فهرست ورودی‌ها ---- */
  entryList: {
    searchAria: "جستجوی ورودی‌ها",
    new: "جدید",
    newTitle: "آیتم یا گروه جدید",
    newItem: "آیتم جدید",
    newItemNote: "یک کلید، دستور یا یادداشت",
    /* دور چهاردهم (A6): چهارمین گزینهٔ منوی New. */
    newFolder: "پوشهٔ جدید",
    newFolderNote: "پوشه‌ای برای دسته‌بندی موارد",
    /* دور چهاردهم (A7): فعل‌های منوی راست‌کلیک. */
    contextMenuAria: "کنش‌های سطر",
    contextOpen: "باز کردن",
    contextRename: "تغییر نام",
    contextRemove: "حذف",
    /* دور پانزدهم — تغییر نام در خودِ ردیف. */
    renamedToast: (name) => `به «${name}» تغییر نام یافت.`,
    renameEmpty: "نخست نامی بنویسید.",
    /* حالت جدید مالک (۲۰۲۶-۱۲-۲۳): افزودن ورود. */
    newLogin: "افزودن ورود",
    newLoginNote: "نام کاربری، گذرواژه، وب‌سایت…",
    newGroup: "گروه جدید",
    newGroupNote: "همهٔ اعتبارنامه‌های یک پروژه (‎.env)",
    /* دورهٔ ۱۳ (گزارش e34 مالک): جفتِ پاک‌کردن اخیرها — دکمهٔ کنار «جدید»،
       راهنمای آن و پیام انجام‌شدن. */
    clearRecents: "پاک کردن",
    clearRecentsTitle: "پاک‌کردن فهرست اخیرها",
    recentsCleared: "اخیرها پاک شد.",
    /* U3 (UX Round 2, S2): the Collapse-all trigger's two labels. */
    collapseAll: "جمع‌کردن همه",
    expandAll: "بازکردن همه",
    trashAria: "فهرست سطل زباله",
    entriesAria: "فهرست ورودی‌ها",
    flatListAria: "ورودی‌ها",
    deletedAria: "ورودی‌های حذف‌شده",
    deletedOn: (date) => `حذف‌شده ${date}`,
    trashEmpty: "سطل زباله خالی است.",
    nothingUsed: "هنوز چیزی استفاده نشده — یک ورودی را کپی کنید تا اینجا پدیدار شود.",
    /* دور ۸ (درخواست مالک): خلاصه شد. */
    noShared: "هنوز اعتبارنامهٔ مشترکی نیست — نمای کلی می‌تواند آن‌ها را پیدا کند.",
  },

  /* ---- ردیف ورودی ---- */
  listRow: {
    sharedTitle: "اعتبارنامهٔ مشترک — یک‌بار تعریف، افزودن به هر پروژه",
    shared: "مشترک",
    usedInGroups: (n) => `در ${n.toLocaleString("fa-IR")} گروه`,
    fullEditorTitle: "باز کردن ویرایشگر کامل — همهٔ فیلدها، جای بیشتر",
    openFullAria: (name) => `باز کردن ${name} در ویرایشگر کامل`,
    copyTitle: "کپی فوری در کلیپ‌بورد",
    copyBlockTitle: "کپی کل بلوک KEY=value",
    copiedAria: (name) => `${name} کپی شد`,
    copyAriaItem: (name) => `کپی ${name}`,
    copyAriaGroup: (name) => `کپی ${name} (کل بلوک)`,
    favoriteOn: (name) => `افزودن ${name} به علاقه‌مندی‌ها`,
    favoriteOff: (name) => `برداشتن ${name} از علاقه‌مندی‌ها`,
    unfavoriteTitle: "برداشتن از علاقه‌مندی‌ها",
    favoriteTitle: "نمایش در علاقه‌مندی‌ها",
    /* UX Round 17 D4: جملهٔ مشترک موبایل، بایت‌به‌بایت */
    pinCapToast: "در هر پوشه حداکثر ۵ علاقه‌مندی — ابتدا یکی را حذف کنید.",
  },

  /* ---- درخت ---- */
  tree: {
    rootDrop: "برای بردن به سطح بالا اینجا رها کنید",
    entriesAria: "درخت ورودی‌ها",
    /* §126 W1: ردیفِ خالیِ درخت می‌گوید قدمِ بعدی چیست (هم‌قفل با موبایل). */
    nothingYet: "هنوز چیزی اینجا نیست — یک آیتم بیفزایید.",
    dragToMove: "برای جابه‌جایی بکشید",
    expand: (name) => `بازکردن ${name}`,
    collapse: (name) => `بستن ${name}`,
    dragGrip: (name) => `کشیدن ${name}`,
    folderCount: (n) => `${n.toLocaleString("fa-IR")} ورودی`,
    goneItem: "آن آیتم دیگر در دسترس نیست.",
    goneGroup: "آن گروه دیگر در دسترس نیست.",
    goneFolder: "آن پوشه دیگر در دسترس نیست.",
    itemsAmongItems: "آیتم‌ها در میان آیتم‌ها مرتب می‌شوند — بین ردیف‌های آیتم رها کنید.",
    groupsAmongGroups: "گروه‌ها در میان گروه‌ها مرتب می‌شوند — بین ردیف‌های گروه رها کنید.",
    itemsInGroup: "آیتم‌ها درون گروه ترتیب می‌گیرند — گروه‌ها نه.",
    documentNoJoin: "سندها یک پرونده را نگه می‌دارند — آیتم‌ها به آن‌ها نمی‌پیوندند.",
    groupsNoNest: "گروه در گروه نمی‌رود — هر دو را در یک پوشه بگذارید.",
    foldersHoldGroups: "پوشه‌ها گروه را نگه می‌دارند — به آن‌ها نمی‌پیوندند.",
  },

  /* ---- مرتب‌سازی ---- */
  sortMenu: {
    title: "مرتب‌سازی",
    trigger: (mode) => `مرتب‌سازی — ${mode}`,
    manual: "دستی",
    nameAsc: "الف → ی",
    nameDesc: "ی → الف",
    recentUsed: "به‌تازگی استفاده‌شده",
    recentAdded: "به‌تازگی افزوده‌شده",
  },

  /* ---- پاپ‌آپ ---- */
  quick: {
    dialogAria: "جستجوی سریع Clavis",
    backAria: "بازگشت",
    backTitle: "یک سطح بالا (Esc در بالا می‌بندد)",
    searchLabel: "جستجوی Clavis",
    searchPlaceholder: "جستجوی Clavis…",
    recent: "اخیر",
    /* §126 W1: مفهوم ستاره اینجا هم «علاقه‌مندی» می‌گوید — آخرین جای‌ماندهٔ
     * «سنجاق‌شده» در سطوحِ ستارهٔ دسکتاپ. */
    pinnedFrequent: "علاقه‌مندی‌ها و پرکاربرد",
    /* UX Round 4 S5 (U42): پانوشتِ نتیجه‌های بیشتر پس از سقف ۱۰ ردیف. */
    moreMatches: (n: number) =>
      `${n.toLocaleString("fa-IR")} نتیجهٔ دیگر — برای محدود کردن، تایپ را ادامه دهید`,
    footerCopy: "کپی",
    footerOpen: "باز کردن",
    footerClose: "بستن",
    /* UX Round 5 (U51): دکمهٔ رفتن به صفحهٔ همان سند در پنجرهٔ مدیر. */
    openEntryTitle: "بازکردن در Clavis برای ویرایش",
    openEntryAria: (name: string) => `بازکردن ${name} در Clavis برای ویرایش`,
    /* برچسب کوتاه دکمهٔ پانوشت. */
    /* برچسب کوتاه دکمهٔ پانویس (هم‌خانوادهٔ «تاریخچهٔ کلیپ‌بورد» و «باز کردن Clavis» — سفارش مالک، دور وصلهٔ v1.59.1). */
    openEntry: "ویرایش",
    openClavis: "باز کردن Clavis",
    openClavisTitle: "باز کردن پنجرهٔ کامل Clavis (Esc پاپ‌آپ را می‌بندد)",
    resultsAria: "نتیجه‌ها",
  },

  /* ---- تاریخچهٔ کلیپ‌بورد (docs/specs/clipboard-history.md، S2): کارتِ
   * تنظیمات و دکمه، سرصفحه و ردیف‌های پنجرهٔ کوچک یک نام دارند. ---- */
  clipHistory: {
    title: "تاریخچهٔ کلیپ‌بورد",
    /* برچسب دکمهٔ پانویس پنجرهٔ کوچک (هم‌شکل دکمه‌های هم‌جوار). */
    openLabel: "تاریخچهٔ کلیپ‌بورد",
    helper: "۲۰ متن آخرین کپی‌هایتان، از جمله گذرواژه‌ها، تا زمانی که Clavis را ببندید به یاد می‌آورد.",
    howTo: "در پنجرهٔ کوچک Ctrl+H را بفشارید تا فهرست را ببینید.",
    clearAll: "پاک‌کردن همه",
    clearAllTitle: "خالی‌کردن فهرست — کلیپ‌بورد Windows دست‌نخورده می‌ماند",
    empty: "هنوز چیزی کپی نشده است.",
    count: (n: number) => `${n.toLocaleString("fa-IR")} از ۲۰`,
    /* سنِ کپی — سفارش مالک: دقیقهٔ نخست «ثانیه» حرف می‌زند تا ۲۰ ثانیه از ۵۰ ثانیه جدا شود. */
    agoSeconds: (n: number) => (n === 1 ? "۱ ثانیه پیش" : `${n.toLocaleString("fa-IR")} ثانیه پیش`),
    agoMinutes: (n: number) => (n === 1 ? "۱ دقیقه پیش" : `${n.toLocaleString("fa-IR")} دقیقه پیش`),
    agoHours: (n: number) => (n === 1 ? "۱ ساعت پیش" : `${n.toLocaleString("fa-IR")} ساعت پیش`),
    agoDays: (n: number) => (n === 1 ? "۱ روز پیش" : `${n.toLocaleString("fa-IR")} روز پیش`),
  },

  /* ---- پوستهٔ مدیر ---- */
  shell: {
    appName: "Clavis",
    loading: "در حال بارگذاری کلیدهای شما…",
    minimize: "کمینه",
    minimizeAria: "کمینه‌کردن Clavis",
    maximize: "بیشینه",
    restore: "بازگردانی",
    restoreAria: "بازگردانی اندازهٔ پنجره",
    close: "بستن",
    closeAria: "بستن Clavis (در پس‌زمینه روشن می‌ماند)",
    readOnly: "فقط‌خواندنی",
    readOnlyNote: "ویرایش خاموش است.",
    recovered: "بازیابی شد",
    dismiss: "بستن اعلان",
    shortcut: "میان‌بر",
    detailsAria: "جزئیات",
    /* UX Round 3 S3 (U25): دستگیره‌های تغییر اندازهٔ ستون‌ها — راهنمای
       بومی §۱۲۹ (مشترک میان هر دو دستگیره) + نام دسترس‌پذیر هر دستگیره. */
    resizeHint: "برای تغییر اندازه بکشید · دوبار کلیک برای بازنشانی",
    resizeSidebarAria: "عرض ستون کناری",
    resizeListAria: "عرض فهرست ورودی‌ها",
    deleteToast: (name) => `«${name}» حذف شد`,
    readOnlyToast: "Clavis الان فقط‌خواندنی است.",
    genericError: "دوباره تلاش کنید — مشکلی پیش آمد.",
  },

  /* ---- شکست بارگذاری ---- */
  load: {
    failed: "Clavis نتوانست داده‌هایتان را بارگذاری کند",
    failedShort: "داده‌های Clavis شما بارگذاری نشد",
    body: "پوشهٔ داده خوانده نشد. بررسی کنید هنوز باشد و Clavis بتواند بازش کند — سپس دوباره تلاش کنید.",
    retryAria: "تلاش دوباره برای بارگذاری داده‌ها",
  },

  /* ---- گروه‌ها، سطل زباله، واگردانی ---- */
  item: {
    addedToGroup: (name) => `«${name}» به این گروه افزوده شد.`,
  },
  group: {
    copyAllMarkdown: "کپی همه به‌صورت markdown",
  },
  trash: {
    restored: (name) => `«${name}» بازگردانی شد.`,
    purged: (name) => `«${name}» برای همیشه حذف شد.`,
    emptied: "سطل زباله خالی شد.",
  },
  undo: {
    action: "واگردانی",
  },

  /* ---- آیتم‌های مشترک ---- */
  shared: {
    editTitle: (n) => `این آیتم در ${n.toLocaleString("fa-IR")} گروه به‌کار رفته است`,
    editBody: "ویرایش اینجا مقدار را در هر گروهی که استفاده‌اش می‌کند تغییر می‌دهد:",
    everywhere: (n) => `به‌روزرسانی همه‌جا (${n.toLocaleString("fa-IR")} گروه)`,
    onlyThisGroup: (name) => `فقط برای «${name}» (یک رونوشت جدا نگه‌دار)`,
    deleteBody: (name) => `حذف «${name}» آن را از همهٔ این گروه‌ها برمی‌دارد:`,
    deleteEverywhere: "حذف همه‌جا",
  },

  /* ---- خانهٔ بخش مشترک ---- */
  sharedHome: {
    title: "اعتبارنامه‌های مشترک",
    lead: "یک اعتبارنامه را یک‌بار تعریف کنید — مثلاً توکنی که برای هر پروژه کار می‌کند — و به هر تعداد گروه بیفزایید. یک‌بار تغییرش دهید و همهٔ گروه‌ها به‌روز می‌شوند.",
    youHave: (n) => `تاکنون ${n.toLocaleString("fa-IR")} اعتبارنامهٔ مشترک دارید.`,
    /* خواستهٔ 66.png مالک، مستقیم: مرور کلی هر اعتبارنامهٔ مشترک را با یک
     * «لغو اشتراک» فهرست می‌کند — بدون رفت‌وبرگشت به ویرایشگر و زنجیرهٔ پنجره‌ها. */
    yourShared: "اعتبارنامه‌های مشترک شما",
    noneYet: "هنوز چیزی مشترک نشده — یک مدخل را در ویرایشگرش «مشترک» کنید تا همین‌جا بیاید.",
    unshare: "لغو اشتراک",
    unshareTitle: (name) => `«${name}» از فهرست مشترک‌ها بیرون می‌آید — در همهٔ گروه‌ها می‌ماند`,
    unsharedToast: (name) => `«${name}» دیگر مشترک نیست — در همهٔ گروه‌ها می‌ماند.`,
    duplicates: "تکراری‌های پیدا شده",
    duplicatesAria: "تکراری‌های پیدا شده",
    scanAgain: "پویش دوباره",
    scanAgainTitle: "پویش دوبارهٔ گاوصندوق برای مقدارهای یکسان میان گروه‌ها",
    scanning: "در حال پویش گاوصندوق شما برای مقدارهای یکسان میان گروه‌ها…",
    noDuplicates: "تکراری‌ای پیدا نشد — هر مقداری که در چند گروه است از قبل یک اعتبارنامهٔ مشترک است. تطبیق، فاصله‌های ابتدا و انتها را نادیده می‌گیرد؛ گیومه و بزرگ/کوچکی حروف باید یکی باشد.",
    foundLead: (n) => `Clavis ${n.toLocaleString("fa-IR")} ${n === 1 ? "اعتبارنامه" : "اعتبارنامه"} یافت`,
    foundMid: (n) => `با مقدار یکسان در چند گروه. ${n === 1 ? "آن را" : "آن‌ها را"}`,
    foundTail: "در یک اعتبارنامهٔ مشترک ادغام کنید تا تغییرهای آینده یک‌باره انجام شوند.",
    notInGroup: "بیرون از گروه",
    duplicateAria: (name) => `اعتبارنامهٔ تکراری ${name}`,
    copies: (n) => `${n.toLocaleString("fa-IR")} ${n === 1 ? "رونوشت" : "رونوشت"}`,
    sameValueIn: (n) => `مقدار یکسان در ${n.toLocaleString("fa-IR")} گروه — به‌جای`,
    times: (n) => `${n.toLocaleString("fa-IR")} بار، یک‌بارش را تغییر دهید.`,
    mergeInto: "ادغام در یک اعتبارنامهٔ مشترک",
    mergedToast: (n, name) => `${n.toLocaleString("fa-IR")} ${n === 1 ? "رونوشت" : "رونوشت"} در یک اعتبارنامهٔ مشترک ادغام شد — «${name}».`,
    mergeDialogTitle: (n) => `ادغام ${n.toLocaleString("fa-IR")} رونوشت در یک اعتبارنامهٔ مشترک`,
    merging: "در حال ادغام…",
    mergeIntoOne: "ادغام در یک",
    theseHold: (n) => `این ${n.toLocaleString("fa-IR")} آیتم همین مقدار را دارند. Clavis`,
    keepAs: "را به‌عنوان یک اعتبارنامهٔ مشترک نگه می‌دارد و همهٔ گروه‌ها را به آن اشاره می‌دهد:",
    extraCopies: (n) => `${n.toLocaleString("fa-IR")} رونوشت اضافی به سطل زباله می‌${n === 1 ? "رود" : "روند"} —`,
    trashTail: "تا ۳۰ روز بازیافتنی. از آن پس، تغییر یک‌بار مقدار همهٔ گروه‌ها را یک‌جا به‌روز می‌کند.",
    matchingNote: "تطبیق، فاصله‌های ابتدا و انتها را نادیده می‌گیرد — رونوشتِ بازمانده مقدار ذخیره‌شده‌اش را دقیقاً همان‌گونه نگه می‌دارد.",
  },

  /* ---- مدیریت آیتم‌ها ---- */
  manageItems: {
    title: "مدیریت آیتم‌ها",
    done: "انجام شد",
    groupOrder: "· به همین ترتیب به‌صورت خط‌های NAME=value کپی می‌شود",
    group: (name) => `گروه «${name}»`,
    currentItems: "آیتم‌های کنونی",
    dragHint: "دسته را بکشید و مرتب کنید — همین ترتیبِ دقیقِ کپی گروه است.",
    noItems: "هنوز آیتمی نیست — چیزهایی را که با هم کپی می‌کنید زیر بیفزایید.",
    sharedHeader: "اعتبارنامه‌های مشترک — با یک کلیک افزوده می‌شوند",
    addSharedAria: (name) => `افزودن اعتبارنامهٔ مشترک «${name}» به این گروه`,
    addSharedTitle: (name) => `افزودن اعتبارنامهٔ مشترک ${name} به این گروه`,
    addItems: "افزودن آیتم‌ها",
    searchPlaceholder: "جستجوی آیتم‌ها برای افزودن…",
    searchAria: "جستجوی آیتم‌ها برای افزودن",
    everythingHere: "همهٔ آیتم‌های گاوصندوق شما از قبل در این گروه‌اند.",
    createNewHere: "ساختن آیتم جدید اینجا",
    dragToReorder: "برای مرتب‌سازی بکشید",
    moveUp: "بردن به بالا",
    moveDown: "بردن به پایین",
    removeFromGroup: "برداشتن از گروه",
    memberCount: (n) => `${n.toLocaleString("fa-IR")} آیتم`,
    addN: (n) => `افزودن ${n.toLocaleString("fa-IR")} آیتم`,
    addedNTo: (n, name) => `${n.toLocaleString("fa-IR")} آیتم به «${name}» افزوده شد.`,
    addedOneTo: (name, group) => `«${name}» به «${group}» افزوده شد.`,
    rowAria: (name, key) => `${name}، کلید ${key}`,
    rowAriaShared: (name, n, key) => `${name}، استفاده‌شده در ${n.toLocaleString("fa-IR")} گروه، کلید ${key}`,
    reorderAria: (name) => `مرتب‌سازی ${name}`,
    moveUpAria: (name) => `بردن ${name} به بالا`,
    moveDownAria: (name) => `بردن ${name} به پایین`,
    removeAria: (name) => `برداشتن ${name} از گروه`,
  },

  /* ---- درون‌ریزی ---- */
  dataTools: {
    importBackup: "درون‌ریزی پشتیبان",
    importBackupTitle: "درون‌ریزی یک پروندهٔ clavis-backup با پسوند json.",
    importMarkdown: "درون‌ریزی Markdown / TXT",
    importMarkdownTitle: "درون‌ریزی پرونده‌های ‎.md یا ‎.txt",
    importFolder: "درون‌ریزی پوشه",
    importFolderTitle: "درون‌ریزی همهٔ پرونده‌های ‎.md و ‎.txt یک پوشه به انتخاب شما",
    dialogTitle: "درون‌ریزی پشتیبان",
    merge: "ادغام",
    mergeTitle: "افزودن مدخل‌های نداشته؛ نگه‌داشتن تازه‌ترین نسخه از هرکدام",
    replace: "جایگزینی همه‌چیز",
    fragmentLead: "این یک خروجی بخشی از",
    fragmentMid: ") است. ادغام هرچه را ندارید می‌افزاید.",
    fragmentKindGroup: "گروه",
    fragmentKindItem: "آیتم",
    fragmentItems: (n) => `${n.toLocaleString("fa-IR")} آیتم`,
    fragmentGroups: (n) => `${n.toLocaleString("fa-IR")} گروه`,
    contains: (items, groups, cats) => `این پشتیبان ${items.toLocaleString("fa-IR")} آیتم، ${groups.toLocaleString("fa-IR")} گروه و ${cats.toLocaleString("fa-IR")} پوشه دارد.`,
    replaceDiscards: (items, groups) => `جایگزینی، ${items.toLocaleString("fa-IR")} آیتم و ${groups.toLocaleString("fa-IR")} گروه کنونی‌تان را دور می‌ریزد. ادغام هر دو سویه را نگه می‌دارد.`,
    preImportNote: "هر چه بشود، نخست از داده‌های کنونی‌تان پشتیبان گرفته می‌شود.",
    restored: (name) => `پشتیبان «${name}» بازگردانی شد.`,
    notABackup: "پروندهٔ دیگری را امتحان کنید — این یک پشتیبان معتبر Clavis نیست.",
    importedToast: (added, updated, skipped) =>
      `درون‌ریزی شد — ${added.toLocaleString("fa-IR")} افزوده، ${updated.toLocaleString("fa-IR")} به‌روزرسانی، ${skipped.toLocaleString("fa-IR")} نادیده گرفته شد.`,
    noImportable: "هیچ پروندهٔ markdown یا متنیِ Clavis قابل درون‌ریزی پیدا نشد.",
    conflictsTitle: "چرخش تداخل‌های درون‌ریزی",
    conflictsAria: "چرخش تداخل",
    importNFiles: (n) => `درون‌ریزی ${n.toLocaleString("fa-IR")} پرونده`,
    forEveryConflict: "برای هر تداخل زیر:",
    reasonKey: "هم‌کلید با",
    reasonName: "هم‌نام با",
    reuse: "استفاده از موجود",
    keepBoth: "نگه‌داشتن هر دو",
    fileLabel: (n) => `پروندهٔ ${n.toLocaleString("fa-IR")}`,
  },

  /* ---- تنظیمات ---- */
  settings: {
    ariaLabel: "تنظیمات",
    shortcut: "میان‌بر",
    captureAria: "فیلد ثبت میان‌بر",
    captureHint: "حالا کلیدها را فشار دهید…",
    stop: "توقف",
    change: "تغییر",
    changeAria: "تغییر میان‌بر",
    modifierError: "دست‌کم یک کلید تغییردهنده لازم است — Ctrl، Alt یا Shift.",
    reservedError: "این میان‌بر با برنامهٔ دیگری در اشتراک است. یکی دیگر برگزینید.",
    savedToast: (shortcut) => `میان‌بر ذخیره شد: ${shortcut}.`,
    save: "ذخیره میان‌بر",
    shortcutNote: "همه‌جا کار می‌کند — حتی وقتی Clavis برنامهٔ فعال نیست.",
    /* UX Round 2 S3 (U9): میان‌برهای پیشنهادی — هر تراشه از همان مسیر
     * اعتبارسنجیِ میان‌برِ دستی عبور می‌کند (ترکیبِ اشغال‌شده خطا می‌دهد،
     * هرگز بی‌صدا رد نمی‌شود). */
    shortcutPresets: "میان‌برهای پیشنهادی",
    presetsAria: "میان‌برهای پیشنهادی",
    presetApplyAria: (combo: string) => `تنظیم میان‌بر روی ${combo}`,
    /* UX Round 2 S3 (U20): میان‌بر چه چیزی را باز کند — پنجرهٔ کوچک
     * (پیش‌فرض) یا پنجرهٔ کاملِ Clavis. */
    shortcutOpens: "میان‌بر چه چیزی را باز کند",
    shortcutOpensPopup: "پنجرهٔ کوچک",
    shortcutOpensManager: "پنجرهٔ کامل",
    appearance: "ظاهر",
    language: "زبان",
    darkMode: "حالت تاریک",
    darkModeNote: "پوستهٔ تیره به سبک Bitwarden",
    /* ui-scale (S1): ردیف «اندازهٔ رابط کاربری» — همان الگوی ردیف زبان: یک
     * ترجیح نمایشیِ مخصوص همین دستگاه (clavis.uiScale در localStorage)، نه
     * بخشی از Settingsِ خزانه. «معمولی» = ظاهر امروز (۱۰۰٪). */
    uiScale: "اندازهٔ رابط کاربری",
    uiScaleNote: "همه‌چیز را کوچک‌تر یا بزرگ‌تر می‌کند.",
    uiScaleSmall: "کوچک",
    uiScaleNormal: "معمولی",
    uiScaleLarge: "بزرگ",
    showLast4: "نمایش ۴ نویسهٔ آخر",
    showLast4Note: "در پیش‌نمایش‌های نقاب‌دار، برای مقدارهای ۱۲+ نویسه",
    /* §71 W2 (v1.26.0): کلید دامنهٔ جستجو — همسایهٔ ردیف نمایش ۴ نویسهٔ آخر.
     * پیش‌فرض خاموش = هیچ چیزی از جستجو پاک نمی‌شود = جستجوی همهٔ محتوا؛
     * روشن = رفتار امروز (فقط فراداده‌ها). بایت‌به‌بایت همان واژه‌های موبایل (§۱۲۶ W2). */
    searchRedact: "پاک‌کردن محتوا از جستجو",
    searchRedactNote: "روشن باشد، مقدارهای سری هنگام جستجو نادیده گرفته می‌شوند.",
    startWithWindows: "آغاز با Windows",
    startWithWindowsNote: "(نسخهٔ رومیزی Windows)",
    data: "داده",
    exportEverything: "خروجی گرفتن از همه‌چیز",
    exportEverythingTitle: "ذخیرهٔ یک پشتیبان کامل",
    exportMarkdown: "خروجی همه به‌صورت Markdown",
    exportMarkdownTitle: "ذخیرهٔ یک پروندهٔ ‎.md برای هر آیتم و گروه در پوشه‌ای که برمی‌گزینید",
    dataFolder: "پوشهٔ داده",
    openDataFolder: "باز کردن پوشهٔ داده",
    openDataFolderTitle: "باز کردن پوشه در Windows Explorer",
    backupsCount: (n) => `پشتیبان‌ها (${n.toLocaleString("fa-IR")})`,
    noBackups: "هنوز پشتیبانی نیست — هر روزی چیزی را تغییر دهید یکی خودکار ساخته می‌شود.",
    restoreTitle: (name) => `بازگردانی پشتیبان از ${name}`,
    restoreName: (name) => `بازگردانی ${name}`,
    /* §71 W4 (v1.28.0 — دور پشتیبان‌ها؛ سه جملهٔ جدید، آینهٔ انگلیسی). */
    backupNow: "همین حالا پشتیبان بگیر",
    backupNowTitle: "همین حالا یک پشتیبان تازه از خزانه بگیر",
    backupNowToast: "پشتیبان ساخته شد.",
    showAllBackups: (n) => `نمایش همهٔ پشتیبان‌ها (${n.toLocaleString("fa-IR")})`,
    hideAllBackups: "فقط نمایش تازه‌ها",
    about: "درباره",
    aboutLine: "Clavis — اعتبارنامه‌ها، دستورها و یادداشت‌های شما، یک میان‌بر فاصله دارند.",
    versionLine: (version, dataDir) => `نسخهٔ ${version} · پوشهٔ داده ${dataDir}`,
    /* UX Round 2 S4 (U17): تنظیمات تب‌دار — عمومی / داده‌ها / درباره.
     * آخرین تب به‌ازای هر دستگاه به‌خاطر سپرده می‌شود (localStorage، قاعدهٔ
     * clavis.locale — هرگز در خزانه). */
    tabGeneral: "عمومی",
    tabData: "داده‌ها",
    tabAbout: "درباره",
    /* پروتکل امنیتی (docs/specs/security-protocol.md): تب چهارم — کارت قفل
     * برنامه (فعال/تغییر/حذف رمز، قفل مجدد پس از بی‌کاری) و کارت پشتیبان
     * رمنگاری‌شده. */
    tabSecurity: "امنیت",
    tabsAria: "بخش‌های تنظیمات",
    /* U11 (S4): پیوند GitHub در تب «درباره» — از درز بازکردن بیرونیِ §40. */
    githubRepo: "مخزن GitHub",
    githubRepoTitle: "باز کردن مخزن Clavis در GitHub",
    bytes: (n) =>
      n < 1024
        ? `${n.toLocaleString("fa-IR")} بایت`
        : n < 1024 * 1024
          ? `${(n / 1024).toFixed(1).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[+d])} کیلوبایت`
          : `${(n / (1024 * 1024)).toFixed(1).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[+d])} مگابایت`,
    /* رشته‌های تب امنیت (مشخصات پروتکل امنیت): کارت قفل + کارت پشتیبان
     * رمنگاری‌شده. خطاهای فعل‌های قفل از Go بی‌واسطه می‌آیند؛ این‌ها
     * پوسته و پیام‌های خودِ رابط‌اند. */
    securityTitle: "قفل برنامه",
    securityNote: "پیش از باز شدن Clavis، یک رمز یا گذرواژه بپرسد. تا باز نشود، هم پنجرهٔ جست‌وجوی سریع و هم پنجرهٔ اصلی صفحهٔ قفل را نشان می‌دهند و چیزی رونوشت یا آشکار نمی‌شود.",
    securityEnabled: "قفل روشن است",
    securityPinLabel: "رمز یا گذرواژه",
    securityPinPlaceholder: "حداقل ۴ نویسه",
    securityConfirmLabel: "دوباره بنویسید",
    securitySetPin: "روشن کردن قفل",
    securityChangePin: "تغییر رمز",
    securityRemovePin: "برداشتن قفل",
    securityIdleLabel: "قفل مجدد پس از چند دقیقه بی‌کاری",
    securityIdleNever: "هرگز",
    securityOldPinLabel: "رمز کنونی",
    securityWrongPin: "آن رمز نادرست است.",
    securityLockedToast: "Clavis قفل شد.",
    securityBackupTitle: "پشتیبان‌های رمنگاری‌شده",
    securityBackupNote: "پروندهٔ پشتیبان (CLAVIS-ENC1، AES-256) زیر یک گذرواژه مهر شود. پروندهٔ پشتیبانِ دزدیده‌شده بدون آن بی‌فایده است. گذرواژه هیچ‌جا ذخیره نمی‌شود — اگر گم شود، پشتیبان باز نمی‌شود.",
    securityBackupExport: "ساختن پشتیبان رمنگاری‌شده",
    securityBackupCustom: "خودم گذرواژه‌ام را می‌نویسم",
    securityBackupGenerate: "یک گذرواژهٔ قوی برایم بساز",
    securityBackupPassword: "گذرواژهٔ پشتیبان",
    securityBackupConfirm: "دوباره بنویسید",
    securityBackupMistmatch: "دو گذرواژه یکسان نیستند.",
    securityGeneratedOnceTitle: "گذرواژهٔ پشتیبان شما — یک‌بار نمایش داده می‌شود",
    securityGeneratedOnceBody: "همین حالا آن‌را جایی امن رونوشت کنید. Clavis نگهش نمی‌دارد و بدون آن، پروندهٔ پشتیبان باز نمی‌شود.",
    securityGeneratedCopied: "گذرواژه رونوشت شد!",
    securityBackupDone: (name: string) => `پشتیبان رمنگاری‌شده ذخیره شد: ${name}`,
    securityEncryptedImportLead: "این پشتیبان با گذرواژه محافظت می‌شود. گذرواژه‌ای که با آن مهر شده را بنویسید:",
    securityEncryptedImportFailed: "آن گذرواژه پشتیبان را باز نکرد.",
    /* دورِ رمزگذاری مخزن در حالت سکون (docs/specs/at-rest-vault-
     * encryption.md §5): سومین کارت زبانهٔ امنیت — وضعیت مهرِ مخزنِ
     * فعال، آیین مهر کردن، خروجی دوبارهٔ کلید بازیابی، و رمزگشاییِ
     * ارادی. خطاهای فعل‌های Go بی‌واسطه می‌آیند؛ این‌ها فقط پوشهٔ رابط‌اند. */
    securityVaultTitle: "رمزگذاری مخزن",
    securityVaultPlaintext: "خام",
    securityVaultPlainNote: "پروندهٔ مخزن روی دیسک امروز خام است. مهر کردن آن را رمزگذاری می‌کند و به همین حساب کاربری ویندوز مقید می‌کند — Clavis همان‌طور و بی‌هیچ گذرواژهٔ تازه‌ای بازش می‌کند. پیش از آن، یک پروندهٔ کلید بازیابی زیر گذرواژه نوشته می‌شود تا ریست ویندوز، رایانهٔ نو یا جابه‌جایی پوشهٔ مخزن قابل نجات بماند.",
    securityVaultSeal: "مهر کردن این مخزن",
    securityVaultSealed: "مهر‌شده — این حساب کاربری ویندوز",
    securityVaultSealedNote: "پروندهٔ مخزن روی دیسک رمزگذاری‌شده است و با همین حساب کاربری ویندوز و بی‌گذرواژه باز می‌شود. پس از ریست ویندوز، روی رایانهٔ نو، یا هنگام جابه‌جایی پوشهٔ مخزن، راهِ ورود پروندهٔ کلید بازیابی است.",
    securityVaultExportKey: "خروجی کلید بازیابی نو",
    securityVaultUnseal: "رمزگشایی و بازگشت به خام",
    /* نمایش‌های آیین مهر کردن: انتخاب گذرواژه، یادداشتِ (گذرواژهٔ
     * یک‌بار‌نمایش)، و ذخیرهٔ پروندهٔ بازیابی از میان‌بر ذخیرهٔ پوسته. */
    securityVaultSealLead: "مهر کردن دری یک‌طرفه برای این مخزن است: پرونده روی دیسک رمزگذاری‌شده و به همین حساب کاربری ویندوز مقید می‌شود. پیش از گشوده شدنِ آن در، پروندهٔ کلید بازیابی نوشته می‌شود — بدون آن، ریست ویندوز یا رایانهٔ نو مخزن را از دست می‌دهد.",
    securityVaultCustom: "خودم گذرواژه‌ام را می‌نویسم",
    securityVaultGenerate: "یک گذرواژهٔ قوی برایم بساز",
    securityVaultPassword: "گذرواژهٔ بازیابی",
    securityVaultConfirm: "دوباره بنویسید",
    securityVaultMistmatch: "دو گذرواژه یکسان نیستند.",
    securityVaultWritedownTitle: "گذرواژهٔ بازیابی شما — یک‌بار نمایش داده می‌شود",
    securityVaultWritedownBody: "همین حالا آن‌را جایی امن رونوشت کنید. Clavis نگهش نمی‌دارد و بدون آن، پروندهٔ کلید بازیابی باز نمی‌شود.",
    securityVaultWritedownCustomTitle: "پروندهٔ کلید بازیابی با گذرواژهٔ شما ساخته می‌شود",
    securityVaultWritedownCustomBody: "Clavis نگهش نمی‌دارد — اگر فراموشش کنید، پروندهٔ کلید بازیابی باز نمی‌شود.",
    securityVaultSaveFile: "ذخیرهٔ پروندهٔ کلید بازیابی",
    securityVaultSavedToast: (name: string) => `کلید بازیابی ذخیره شد: ${name}`,
    securityVaultSealedToast: "مخزن مهر شد.",
    securityVaultUnsealedToast: "مخزن دوباره خام شد.",
    /* گفت‌وگوی تأیید رمزگشایی (بازگشت ارادی به خام). */
    securityVaultUnsealTitle: "مخزن رمزگشایی و به متن خام بازگردد؟",
    securityVaultUnsealBody: "پروندهٔ مخزن روی دیسک بدون Clavis خوانا می‌شود. پروندهٔ کلید بازیابی را نگه دارید — اگر این مخزن را دوباره مهر کنید، کلید بازیابی تازه‌ای نوشته می‌شود و همان است که اهمیت دارد.",
    securityVaultUnsealConfirm: "بله، رمزگشایی کن",
  },

  /* ---- صفحهٔ قفل (docs/specs/security-protocol.md) ---- */
  lockScreen: {
    lead: "Clavis قفل است",
    placeholder: "رمز یا گذرواژهٔ خود را وارد کنید",
    unlock: "باز کردن",
    checking: "بررسی…",
    wrong: "آن رمز نادرست است.",
    note: "از پنجرهٔ اصلی یا با میان‌بر، رمز را بنویسید تا Clavis باز شود.",
  },

  /* ---- صفحهٔ کلیدِ ازدست‌رفته (docs/specs/at-rest-vault-encryption.md §3،
     نمایشِ خودِ حالتِ vaultKeyLost — هرگز بنر آسیب) ---- */
  keyLoss: {
    lead: "این مخزن زیر حساب کاربری یا رایانهٔ دیگری از ویندوز مهر شده است. برای گشودنش از کلید بازیابی‌تان استفاده کنید.",
    fileLabel: "پروندهٔ کلید بازیابی",
    fileButton: "انتخاب پروندهٔ کلید بازیابی",
    notKey: "آن پرونده کلید بازیابی Clavis (CLAVIS-ENC1) نیست. پرونده‌ای را انتخاب کنید که مرحلهٔ مهر ذخیره کرده است.",
    passwordLabel: "گذرواژهٔ بازیابی",
    open: "گشودن با کلید بازیابی",
    checking: "در حال گشودن…",
  },

  /* ---- کارت به‌روزرسانی ---- */
  updater: {
    failedToast: "به‌روزرسانی کامل نشد. چیزی تغییر نکرد.",
    availableToast: (version) => `Clavis ${version} در دسترس است`,
    updateNow: "همین حالا به‌روزرسانی",
    checkFailed: "دوباره تلاش کنید — بررسی به‌روزرسانی ممکن نشد.",
    installFailed: "دوباره تلاش کنید — نصب به‌روزرسانی ممکن نشد.",
    checking: "در حال بررسی GitHub برای نسخه‌ای تازه‌تر…",
    checkingShort: "در حال بررسی…",
    downloading: (pct) => `در حال دانلود — ${Math.round(pct).toLocaleString("fa-IR")}٪`,
    installing: "در حال نصب — Clavis دوباره راه‌اندازی می‌شود…",
    preparing: "آماده‌سازی به‌روزرسانی…",
    availableLine: (version) => `Clavis ${version} در دسترس است`,
    upToDate: (version) => `به‌روز هستید — ${version}`,
    versionLine: (version) => `نسخهٔ ${version}`,
    updateTo: (version) => `به‌روزرسانی به ${version}`,
    installNow: "نصب همین حالا",
    installTitle: "دانلود و نصب — به داده‌هایتان دست نمی‌زند",
    getInstaller: "گرفتن نصب‌کننده",
    getInstallerTitle: "باز کردن صفحهٔ انتشار در مرورگر",
    check: "بررسی به‌روزرسانی",
    checkTitle: "مقایسهٔ نسخهٔ شما با آخرین انتشار GitHub",
    progressAria: "پیشرفت به‌روزرسانی",
    downloadInstaller: "دانلود نصب‌کننده",
    releasePage: "صفحهٔ انتشار",
    releasePageTitle: "باز کردن صفحهٔ انتشار در GitHub",
    /* UX Round 2 S4 (U13): پنجرهٔ پیشرفت به‌روزرسانی در سطح برنامه —
     * جملهٔ راه‌اندازی دوباره و دکمهٔ تلاش دوباره در حالت شکست (خطِ شکست
     * همان failedToast بالاست). */
    modalTitle: "به‌روزرسانی Clavis",
    restartLine: "‏Clavis خودکار دوباره راه‌اندازی می‌شود — چند لحظه طول می‌کشد.",
    modalRetry: "دوباره تلاش کنید",
    updateNote: "به‌روزرسانی، نصب‌کنندهٔ جدید را بی‌صدا اجرا و Clavis را دوباره راه‌اندازی می‌کند.",
    updateNotePortable: "به‌روزرسانی، پروندهٔ exe پرتابل را در همان‌جا جایگزین می‌کند و Clavis را دوباره راه‌اندازی می‌کند.",
    updateDataNote: "آیتم‌ها، گروه‌ها، پوشه‌ها و تنظیمات شما در %APPDATA%\\Clavis دقیقاً همان‌گونه می‌مانند که هستند.",
  },

  /* ---- شروع از صفر ---- */
  resetData: {
    title: "شروع از صفر",
    description: "همه‌چیز را پاک کنید و با حالت نخستینِ اجرای خالی شروع کنید — چیزی نمی‌ماند که بتواند اعتبارنامه‌های حذف‌شده یا نسخه‌های پیشین را بازگرداند.",
    eraseButton: "پاک‌کردن همهٔ داده‌ها…",
    eraseButtonTitle: "پاک‌کردن هر اعتبارنامه، گروه، پوشه، پشتیبان و حافظهٔ حذف",
    modalTitle: "شروع از صفر؟",
    erasesTitle: "این کار، برای همیشه پاک می‌کند:",
    bulletEntries: "همهٔ اعتبارنامه‌ها، گروه‌ها و پوشه‌ها — سطل زباله، اخیرها و وضعیت علاقه‌مندی‌ها هم",
    bulletDeletionMemory: "حافظهٔ حذف (همان که حذف‌شده‌ها را حذف‌شده نگه می‌دارد)",
    bulletBackupsZero: "پشتیبان‌های خودکار (هنوز هیچ نیست — و هیچ‌کدام از این کار بیرون نمی‌آیند)",
    bulletBackups: (n) => `همهٔ ${n.toLocaleString("fa-IR")} پشتیبان خودکار — هیچ چیز کهنه‌ای هیچ‌جا نمی‌ماند که از آن بازگردانی کنید`,
    keepLine: "تنظیمات برنامه‌تان می‌ماند (میان‌بر، حالت تاریک، جای پنجره)",
    alsoReset: "بازنشانی تنظیمات برنامه هم (میان‌بر، حالت تاریک، آغاز با Windows، جای پنجره)",
    confirm: "پاک‌کردن همه‌چیز",
    erasedToast: "همه‌چیز پاک شد. از نو شروع می‌کنیم.",
    cannotUndo: "این کار بازگشت‌پذیر نیست. اگر ممکن است چیزی را بخواهید، نخست یک پشتیبان بگیرید.",
  },

  /* ---- نمای سطل زباله ---- */
  trashView: {
    title: "سطل زباله",
    entryCount: (n) => `${n.toLocaleString("fa-IR")} ورودی`,
    emptyTrash: "خالی‌کردن سطل زباله",
    emptyTrashTitle: "حذف همهٔ چیزهای داخل سطل زباله",
    emptyHint: "سطل زباله خالی است. آیتم‌های حذف‌شده تا ۳۰ روز اینجا می‌مانند.",
    deletedOn: (date) => `· حذف‌شده ${date}`,
    kindItem: "آیتم",
    kindGroup: "گروه",
    restoreName: (name) => `بازگردانی ${name}`,
    deleteForeverName: (name) => `حذف ${name} برای همیشه`,
    deleteForever: "حذف برای همیشه",
  },

  /* ---- انتخاب پوشه ---- */
  categorySelect: {
    noCategory: "بدون پوشه",
    newCategory: "پوشهٔ جدید…",
    newNameAria: "نام پوشهٔ جدید",
    addAria: "افزودن پوشه",
  },

  /* ---- کیت رابط ---- */
  ui: {
    dialogAria: "گفت‌وگوی Clavis",
    closeDialog: "بستن گفت‌وگو",
    addTags: "افزودن برچسب‌ها…",
    addTagAria: "افزودن برچسب",
    removeTag: (tag) => `برداشتن برچسب ${tag}`,
  },

  /* ---- تعویض‌گر خزانه (v1.23.0؛ جدول کلیدهای مشخصات) ---- */
  vault: {
    label: "خزانه",
    switcherAria: "تغییر خزانه",
    manage: "مدیریت خزانه‌ها…",
    new: "خزانهٔ جدید…",
    createTitle: "خزانهٔ جدید",
    createName: "نام خزانه",
    createPlaceholder: "مثلاً یادداشت‌ها",
    createButton: "ایجاد خزانه",
    createBusy: "در حال ساختن…",
    createSlow:
      "کلویس بیشتر از معمول طول کشیده است. ممکن است مخزن ساخته شده باشد — فهرست خزانه‌ها را بررسی کنید؛ می‌توانید این پنجره را با × ببندید و دوباره تلاش کنید.",
    renameTitle: "تغییر نام خزانه",
    renameButton: "تغییر نام",
    remove: "حذف از فهرست",
    removeConfirmTitle: "این خزانه از فهرست حذف شود؟",
    removeConfirmBody: "پوشه و فایل‌های آن روی دیسک می‌مانند — هیچ چیزی حذف نمی‌شود.",
    lastOneRefusal: "حداقل یک خزانه باید در فهرست بماند.",
    activeChip: "فعال",
    open: "باز کردن",
    switchAwayFirst: "اول به خزانهٔ دیگری تغییر دهید.",
    folderLabel: "پوشه",
    manageTitle: "مدیریت خزانه‌ها",
    done: "تمام",
    switched: (n) => `خزانهٔ «${n}» فعال شد.`,
    created: (n) => `خزانهٔ «${n}» ساخته شد.`,
    renamed: "نام خزانه تغییر کرد.",
    removed: "از فهرست حذف شد؛ فایل‌ها روی دیسک می‌مانند.",
    migrated: "خزانهٔ شما به پوشهٔ مخصوص خودش منتقل شد — درون آن هیچ چیزی تغییر نکرده است.",
    count: (n) => `${n.toLocaleString("fa-IR")} خزانه`,
  },

  /* ---- نگهبانِ بستن با تغییر ---- */
  editorDirty: {
    title: "دور انداختن تغییرها؟",
    keepEditing: "ادامهٔ ویرایش",
    discard: "دور انداختن تغییرها",
    body: (name) => `«${name}» تغییرهای ذخیره‌نشده دارد. بستن ویرایشگر آن‌ها را دور می‌ریزد.`,
  },

  /* ---- دور سوم رابط کاربری (U23): پرسمانِ ذخیره + نگهبانِ ترکِ ویرایشگر ---- */
  saveConfirm: {
    title: "ذخیرهٔ تغییرات؟",
    body: (name) => `تغییرات «${name}» ذخیره شود؟`,
    leaveTitle: "تغییرهای ذخیره‌نشده",
    leaveBody: (name) => `«${name}» تغییرهای ذخیره‌نشده دارد. با آن‌ها چه کنیم؟`,
  },

  /* ---- نان‌تایپ‌های نتیجهٔ ویرایشگرها ---- */
  editorToasts: {
    added: (name) => `«${name}» افزوده شد.`,
    saved: (name) => `«${name}» ذخیره شد.`,
  },
};
