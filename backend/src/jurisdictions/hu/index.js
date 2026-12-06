// Hungary: the pilot jurisdiction. Everything country-specific lives in this folder;
// adding a country means adding a sibling folder with the same shape.

// HU account numbers: 2x8 or 3x8 digits; the IBAN adds "HU" and 2 check digits in front.
// A 16-digit number and the same number with "-00000000" appended are the same account.
const accountKey = (v) => v.replace(/^HU\d{2}/, "").replace(/\D/g, "").replace(/^(\d{16})0{8}$/, "$1");

export default {
  code: "hu",
  name: "Hungary",
  flag: "🇭🇺",
  contractLanguage: "Hungarian",
  letterLanguage: "Hungarian",
  status: "pilot",
  // OCR for scans and phone photos: Tesseract language code and the npm package with its trained data.
  ocr: { lang: "hun", data: "@tesseract.js-data/hun" },

  // Statutes to index for retrieval (RAG). `njt` is the id on the official
  // Nemzeti Jogszabálytár (njt.jog.gov.hu); scripts/ingest.js downloads them.
  laws: [
    { id: "fhtv", short: "Fhtv.", title: "2009. évi CLXII. törvény a fogyasztónak nyújtott hitelről", titleEn: "Act CLXII of 2009 on consumer credit", njt: "2009-162-00-00" },
    // Ptk.: Book 6 (contracts, unfair terms, loans, suretyship) and the lien/mortgage rules of Book 5.
    { id: "ptk", short: "Ptk.", title: "2013. évi V. törvény a Polgári Törvénykönyvről", titleEn: "Act V of 2013, Civil Code", njt: "2013-5-00-00", keepSections: /^(6:\d+|5:(8[6-9]|9\d|1[0-4]\d))(\/[A-Z])?$/ },
    // Hpt.: the consumer-facing chapters (information, contract form, unilateral changes, complaints).
    { id: "hpt", short: "Hpt.", title: "2013. évi CCXXXVII. törvény a hitelintézetekről és a pénzügyi vállalkozásokról", titleEn: "Act CCXXXVII of 2013 on credit institutions", njt: "2013-237-00-00", keepSections: /^(2[6-9]\d)(\/[A-Z])?$/ },
    { id: "mnbtv", short: "MNB tv.", title: "2013. évi CXXXIX. törvény a Magyar Nemzeti Bankról", titleEn: "Act CXXXIX of 2013 on the MNB (incl. the Financial Arbitration Board)", njt: "2013-139-00-00" },
    { id: "thm", short: "THM rendelet", title: "83/2010. (III. 25.) Korm. rendelet a teljes hiteldíj mutató meghatározásáról, számításáról és közzétételéről", titleEn: "Government Decree 83/2010 on calculating the APR (THM)", njt: "2010-83-20-22" },
    // Complaint handling: the 30-day (payment services: 15 working days) reply deadline is in this decree's annex, not in Hpt. 288. §.
    { id: "panasz", short: "16/2026 MNB rendelet", title: "16/2026. (VI. 3.) MNB rendelet egyes pénzügyi szervezetek panaszkezelésének formájára és módjára vonatkozó részletes szabályokról", titleEn: "MNB Decree 16/2026 on complaint handling by financial institutions", njt: "2026-16-20-2C" },
    { id: "khr", short: "KHR tv.", title: "2011. évi CXXII. törvény a központi hitelinformációs rendszerről", titleEn: "Act CXXII of 2011 on the Central Credit Information System (KHR)", njt: "2011-122-00-00" },
  ],

  // Fixed facts the app uses for deadlines and dispute steps. Each carries the law section and a
  // word-for-word quote; src/legalFacts.js checks the quote against the corpus at runtime and marks
  // the fact unverified if it no longer matches (e.g. after the law changed).
  deadlines: {
    bankReplyDays: {
      value: 30, unit: "days", startsFrom: "the day the institution received the complaint",
      source: "16/2026 MNB rendelet, 1. melléklet 5.1.1.", law: "panasz", quote: "a panasz közlését követő 30 napon belül küldi meg az ügyfélnek",
      note: "The institution must send a reasoned written answer within 30 days after it received the written complaint (payment-service complaints: 15 working days).",
    },
    arbitrationDays: {
      value: 90, unit: "days", startsFrom: "the day the Financial Arbitration Board procedure started", extendDays: 30,
      source: "MNB tv. 112. § (5)", law: "mnbtv", quote: "az eljárást az annak megindulását követő kilencven napon belül befejezi",
      note: "The Financial Arbitration Board closes its procedure within 90 days; its chair may extend this by at most 30 days.",
    },
    mnbProcedureMonths: {
      value: 6, unit: "months", startsFrom: "the day the MNB received the request",
      source: "MNB tv. 83. § (4)", law: "mnbtv", quote: "Az ügyintézési határidő a kérelemre indult fogyasztóvédelmi eljárásban hat hónap",
      note: "A consumer protection procedure started on request has a 6-month administrative deadline.",
    },
    mnbLimitYears: {
      value: 5, unit: "years", startsFrom: "the breach (for an ongoing breach: when it stops)",
      source: "MNB tv. 83. § (1)", law: "mnbtv", quote: "A fogyasztóvédelmi eljárás a jogsértés bekövetkezését követő öt éven túl nem indítható meg",
      note: "The MNB cannot start a consumer protection procedure more than 5 years after the breach.",
    },
  },

  // What each escalation forum needs and what to watch out for, each fact with its source.
  procedures: {
    pbt: {
      name: "Financial Arbitration Board (Pénzügyi Békéltető Testület, PBT)", url: "https://www.mnb.hu/bekeltetes",
      when: "Contract disputes with the institution (fees, interest, terms), settled outside court.",
      facts: [
        { text: "Handles disputes about a financial service contract out of court: it first tries to reach a settlement, and decides if that fails.", source: "MNB tv. 96. § (1)", law: "mnbtv", quote: "bírósági eljáráson kívüli rendezése" },
        { text: "The application must include the rejected complaint and the institution's rejection.", source: "MNB tv. 104. § (2) e)", law: "mnbtv", quote: "az elutasított panaszt és az elutasítást tartalmazó iratot" },
        { text: "You must declare that you have not started mediation or a court case about the matter.", source: "MNB tv. 104. § (2) f)", law: "mnbtv", quote: "közvetítői eljárást vagy polgári peres eljárást nem indított" },
        { text: "It closes within 90 days of starting (the chair may extend by at most 30 days).", source: "MNB tv. 112. § (5)", law: "mnbtv", quote: "az eljárást az annak megindulását követő kilencven napon belül befejezi" },
        { text: "Starting the procedure interrupts the limitation period of your claim.", source: "MNB tv. 105. §", law: "mnbtv", quote: "Az eljárás megindítása az elévülést megszakítja" },
      ],
      attach: ["The contract", "Your complaint and proof of sending", "The institution's reply (the rejection)", "A power of attorney, if someone represents you"],
      warn: { text: "If a court case about the same claim is pending, the Board rejects the application or ends its procedure.", source: "MNB tv. 107. § a) ac), 112. § (3) e)", law: "mnbtv", quote: "per van folyamatban vagy annak tárgyában már jogerős ítéletet hoztak" },
    },
    mnb: {
      name: "MNB Financial Consumer Protection Centre", url: "https://www.mnb.hu/fogyasztovedelem",
      when: "When the institution broke a consumer protection rule, e.g. did not answer your complaint. It does not decide the contract dispute itself.",
      facts: [
        { text: "You can turn to the MNB if you complained first and got no answer, or the answer suggests a breach of consumer rights.", source: "MNB tv. 81. § (3)", law: "mnbtv", quote: "a panaszára nem kapott választ" },
        { text: "The administrative deadline is 6 months.", source: "MNB tv. 83. § (4)", law: "mnbtv", quote: "Az ügyintézési határidő a kérelemre indult fogyasztóvédelmi eljárásban hat hónap" },
        { text: "It cannot be started more than 5 years after the breach.", source: "MNB tv. 83. § (1)", law: "mnbtv", quote: "A fogyasztóvédelmi eljárás a jogsértés bekövetkezését követő öt éven túl nem indítható meg" },
      ],
      attach: ["Your complaint and proof of sending", "The institution's reply, if any", "The contract"],
      warn: { text: "The institution must give you the MNB's request forms free of charge if you ask.", source: "16/2026 MNB rendelet 5. § (5)", law: "panasz", quote: "közzétett formanyomtatványt (a továbbiakban együtt: formanyomtatvány) költségmentesen" },
    },
  },

  // Numbers for the loan cost calculator. Each names its legal source; the corpus section is shown to the user.
  lending: {
    currency: "HUF",
    // The THM cap uses the base rate valid on the first day of the month before each calendar half-year,
    // for that whole half-year (Fhtv. 17/A. § (4)): 1 June for July-December, 1 December for January-June.
    // So only the rates valid on those days matter. Add an entry whenever a new half-year starts.
    baseRateHistory: [
      { value: 6.5, effectiveFrom: "2025-11-19", source: "MNB Monetary Council decision of 18 November 2025 (unchanged, effective 19 November 2025)", url: "https://www.mnb.hu/en/monetary-policy/the-monetary-council/press-releases/2025/press-release-on-the-monetary-council-meeting-of-18-november-2025" },
      { value: 6.25, effectiveFrom: "2026-05-27", source: "MNB Monetary Council decision of 26 May 2026 (unchanged, effective 27 May 2026)", url: "https://www.mnb.hu/en/monetary-policy/the-monetary-council/press-releases/2026/press-release-on-the-monetary-council-meeting-of-26-may-2026" },
      { value: 5.5, effectiveFrom: "2026-11-18", source: "MNB Monetary Council decision of 17 November 2026", url: "https://www.mnb.hu/monetaris-politika/a-monetaris-tanacs/kozlemenyek/2026/kozlemeny-a-monetaris-tanacs-2026-november-17-i-uleserol" },
    ],
    baseRateRule: { sectionId: "fhtv-17/A", ref: "Fhtv. 17/A. § (4)", quote: "az érintett naptári félévet megelőző hónap első napján érvényes jegybanki alapkamat irányadó az adott naptári félév teljes időtartamára" },
    // Latest decision, kept for display; the cap itself is computed per half-year from the history above.
    baseRate: { value: 5.5, asOf: "2026-11-17", source: "MNB Monetary Council decision of 17 November 2026", url: "https://www.mnb.hu/monetaris-politika/a-monetaris-tanacs/kozlemenyek/2026/kozlemeny-a-monetaris-tanacs-2026-november-17-i-uleserol" },
    thmCap: { spreadPoints: 24, sectionId: "fhtv-17/A", ref: "Fhtv. 17/A. § (1)", quote: "jegybanki alapkamat 24 százalékponttal növelt mértékét", note: "THM may not exceed the central bank base rate + 24 percentage points (higher cap for credit cards, overdrafts and some goods loans: + 39 points)." },
    lateInterest: { multiplier: 1.5, plusPoints: 3, sectionId: "fhtv-17/F", ref: "Fhtv. 17/F. §", quote: "ügyleti kamat másfélszeresének legfeljebb 3 százalékponttal növelt mértékét", note: "Late-payment interest: at most 1.5 x the contract interest rate + 3 points, and never above the THM cap." },
    // Checked against the official Fhtv. 24. § text (2026-12-05). The fee is a cost refund the lender may claim
    // only while the interest rate is fixed, and none at all for prepayments up to 500,000 HUF once in 12 months.
    prepayment: {
      maxPct: 1, maxPctLastYear: 0.5, freeUpTo: 500000, sectionId: "fhtv-24", ref: "Fhtv. 24. §",
      quote: "nem haladhatja meg az előtörlesztett összeg egy százalékát",
      onlyFixedQuote: "ha az előtörlesztés olyan időszakra esik, amikor a hitelkamat rögzített",
      freeQuote: "nem haladja meg az ötszázezer forintot",
      note: "Prepayment costs: only while the interest rate is fixed, at most 1% of the prepaid amount (0.5% if at most a year is left), and nothing for prepayments up to 500,000 HUF once in 12 months.",
    },
  },

  helpLinks: [
    { name: "MNB Financial Consumer Protection Centre", url: "https://www.mnb.hu/fogyasztovedelem" },
    { name: "Financial Arbitration Board (Pénzügyi Békéltető Testület)", url: "https://www.mnb.hu/bekeltetes" },
  ],

  escalation: {
    pbt: { name: "Financial Arbitration Board (Pénzügyi Békéltető Testület, PBT)", url: "https://www.mnb.hu/bekeltetes" },
    mnb: { name: "MNB Financial Consumer Protection Centre", url: "https://www.mnb.hu/fogyasztovedelem" },
  },

  // Extra search terms per risk topic, in the law's language, to improve retrieval.
  topicQueries: {
    cost: "teljes hiteldíj mutató THM díj költség számítás",
    interest: "ügyleti kamat egyoldalú módosítás kamatemelés hirdetmény",
    termination: "felmondás azonnali hatály késedelem fizetési felszólítás",
    withdrawal: "elállás tizennégy nap indokolás nélkül",
    prepayment: "előtörlesztés díj költség",
    collateral: "biztosíték munkabér levonás kezes zálogjog",
    unfair_term: "általános szerződési feltétel tisztességtelen kikötés megismerés",
    late_interest: "késedelmi kamat mértéke",
    complaint: "panasz panaszkezelés válasz harminc nap",
    arbitration: "Pénzügyi Békéltető Testület eljárás fogyasztó kérelem",
    credit_registry: "központi hitelinformációs rendszer KHR adatátadás késedelem",
  },

  // Core sections per risk topic: always sent to the AI when the contract touches the topic
  // (`detect` runs on the contract text) or a risk has this category. Search adds the rest.
  coreSections: {
    cost: { detect: /\bTHM\b|teljes hiteldíj|kezelési díj|folyósítási díj/i, sections: ["fhtv-17/A", "thm-3"] },
    interest: { detect: /változó kamat|kamat\S*[^.]{0,80}(módosít|emel|változ)/i, sections: ["fhtv-17/B", "ptk-6:104"] },
    termination: { detect: /felmond/i, sections: ["ptk-6:387"] },
    withdrawal: { detect: /eláll/i, sections: ["fhtv-21"] },
    prepayment: { detect: /előtörleszt/i, sections: ["fhtv-23", "fhtv-24"] },
    late_interest: { detect: /késedelmi kamat/i, sections: ["fhtv-17/F"] },
    unfair_term: { detect: /ÁSZF|általános szerződési feltétel|illetékesség/i, sections: ["ptk-6:78", "ptk-6:102", "ptk-6:104"] },
    collateral: { detect: /kezes/i, sections: ["ptk-6:416"] },
    mortgage: { detect: /zálog/i, sections: ["ptk-5:86"] },
    complaint: { detect: /panasz/i, sections: ["hpt-288", "panasz-5"] },
  },

  // Personal-data patterns for this country (used before anything goes to the AI).
  pii: {
    nameLabels: [
      "Adós", "Adóstárs", "Kölcsönfelvevő", "Hiteladós", "Fogyasztó", "Ügyfél", "Bérlő", "Bérbeadó",
      "Munkavállaló", "Kezes", "Zálogkötelezett", "Megbízó", "Vevő", "Eladó", "Név", "Neve",
      // Private loans, witnesses, representatives, identity data.
      "Kölcsönadó", "Kölcsönvevő", "Kölcsönbevevő", "Hitelező", "Tanú", "Képviselő", "Meghatalmazott",
      "Örökös", "Haszonbérlő", "Vállalkozó", "Megbízott", "Tulajdonos",
      "Anyja neve", "Anyja születési neve", "Születési név", "Születési neve", "Leánykori név",
    ],
    // Letter openings followed by the addressee's name.
    salutations: ["Tisztelt", "Kedves"],
    companyHint: /\b(Zrt|Kft|Nyrt|Bt|Kkt|Rt|Bank|Pénzügyi|Takarék)\b/,
    patterns: [
      // IBAN and domestic account numbers are the same account in two spellings, so both
      // become BANK_ACCOUNT with a shared key: the 16 or 24 digits, without "HUkk" and
      // without a trailing "-00000000" (11773016-11111018 = 11773016-11111018-00000000).
      { type: "BANK_ACCOUNT", re: /\bHU\d{2}(?:[ ]?\d{4}){6}\b/g, key: accountKey },
      { type: "BANK_ACCOUNT", re: /\b\d{8}[ -]\d{8}(?:[ -]\d{8})?\b/g, key: accountKey },
      { type: "EMAIL", re: /\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b/g },
      { type: "PHONE", re: /(?:\+36|\b06)[\s-]?\(?\d{1,2}\)?[\s-]?\d{3}[\s-]?\d{3,4}\b/g, key: (v) => v.replace(/\D/g, "").replace(/^36/, "06") },
      { type: "SOCIAL_SECURITY_NO", re: /\b\d{3}[\s-]\d{3}[\s-]\d{3}\b/g },
      { type: "TAX_ID", re: /\b8\d{9}\b/g },
      { type: "ID_CARD", re: /\b\d{6}\s?[A-Z]{2}\b/g, key: (v) => v.replace(/\s/g, "") },
      // "született: 1991. 03. 12.", "szül. hely, idő: Szeged, 1991.03.12.", "született Debrecen, 1975. április 3."
      {
        type: "DATE_OF_BIRTH",
        re: /(?<=sz[üu]l(?:et\w*|\.)[^\d\n]{0,40})\d{4}\.\s?(?:\d{1,2}\.\s?\d{1,2}\.?|(?:január|február|március|április|május|június|július|augusztus|szeptember|október|november|december|jan|febr?|márc|ápr|máj|jún|júl|aug|szept|okt|nov|dec)\.?\s+\d{1,2}\.?)/gi,
        key: (v) => v.replace(/\s/g, ""),
      },
      {
        type: "ADDRESS",
        re: /\b\d{4}\s+[A-ZÁÉÍÓÖŐÚÜŰ][a-záéíóöőúüű]+(?:-[A-ZÁÉÍÓÖŐÚÜŰ][a-záéíóöőúüű]+)?(?:\s*,)?\s+(?:[A-ZÁÉÍÓÖŐÚÜŰ][a-záéíóöőúüű]+(?:-[A-ZÁÉÍÓÖŐÚÜŰ][a-záéíóöőúüű]+)?\s+)*[a-záéíóöőúüűA-ZÁÉÍÓÖŐÚÜŰ]*\s*(?:utca|út|útja|tér|tere|körút|krt\.|köz|sor|sétány|fasor|lakótelep|dűlő|park)\s+\d+[\w/.\-]*(?:\s*\d+\.\s*em(?:elet)?\.?\s*\d+\.?)?/g,
      },
    ],
  },

  // Country-specific guidance added to the AI prompts.
  promptNotes: `Hungarian specifics: "THM" is the total annual cost of credit (APR). "ÁSZF" are general terms and conditions. Consumers must first complain in writing to the institution; then the Financial Arbitration Board (Pénzügyi Békéltető Testület, PBT) handles contract disputes and the MNB handles breaches of law.`,
};
