// Hungary: the pilot jurisdiction. Everything country-specific lives in this folder;
// adding a country means adding a sibling folder with the same shape.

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
    { id: "khr", short: "KHR tv.", title: "2011. évi CXXII. törvény a központi hitelinformációs rendszerről", titleEn: "Act CXXII of 2011 on the Central Credit Information System (KHR)", njt: "2011-122-00-00" },
  ],

  // Fixed facts the app uses for deadlines. Each names the source to show the user.
  deadlines: {
    bankReplyDays: { value: 30, source: "Hpt. 288. §", note: "Written complaints must be answered with reasons within 30 days (payment services: 15 working days)." },
    arbitrationDays: { value: 90, source: "MNB tv. (Pénzügyi Békéltető Testület)", note: "The Financial Arbitration Board closes its procedure within 90 days, extendable by 30." },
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
    complaint: { detect: /panasz/i, sections: ["hpt-288"] },
  },

  // Personal-data patterns for this country (used before anything goes to the AI).
  pii: {
    nameLabels: [
      "Adós", "Adóstárs", "Kölcsönfelvevő", "Hiteladós", "Fogyasztó", "Ügyfél", "Bérlő", "Bérbeadó",
      "Munkavállaló", "Kezes", "Zálogkötelezett", "Megbízó", "Vevő", "Eladó", "Név", "Neve",
    ],
    companyHint: /\b(Zrt|Kft|Nyrt|Bt|Kkt|Rt|Bank|Pénzügyi|Takarék)\b/,
    patterns: [
      { type: "IBAN", re: /\bHU\d{2}(?:\s?\d{4}){6}\b/g },
      { type: "BANK_ACCOUNT", re: /\b\d{8}-\d{8}(?:-\d{8})?\b/g },
      { type: "EMAIL", re: /\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b/g },
      { type: "PHONE", re: /(?:\+36|\b06)[\s-]?\(?\d{1,2}\)?[\s-]?\d{3}[\s-]?\d{3,4}\b/g },
      { type: "SOCIAL_SECURITY_NO", re: /\b\d{3}[\s-]\d{3}[\s-]\d{3}\b/g },
      { type: "TAX_ID", re: /\b8\d{9}\b/g },
      { type: "ID_CARD", re: /\b\d{6}[A-Z]{2}\b/g },
      { type: "DATE_OF_BIRTH", re: /(?<=szület\w*[^\d\n]{0,30})\d{4}\.\s?\d{2}\.\s?\d{2}\.?/gi },
      {
        type: "ADDRESS",
        re: /\b\d{4}\s+[A-ZÁÉÍÓÖŐÚÜŰ][a-záéíóöőúüű]+(?:-[A-ZÁÉÍÓÖŐÚÜŰ][a-záéíóöőúüű]+)?(?:\s*,)?\s+(?:[A-ZÁÉÍÓÖŐÚÜŰ][a-záéíóöőúüű]+(?:-[A-ZÁÉÍÓÖŐÚÜŰ][a-záéíóöőúüű]+)?\s+)*[a-záéíóöőúüűA-ZÁÉÍÓÖŐÚÜŰ]*\s*(?:utca|út|útja|tér|tere|körút|krt\.|köz|sor|sétány|fasor|lakótelep|dűlő|park)\s+\d+[\w/.\-]*(?:\s*\d+\.\s*em(?:elet)?\.?\s*\d+\.?)?/g,
      },
    ],
  },

  // Country-specific guidance added to the AI prompts.
  promptNotes: `Hungarian specifics: "THM" is the total annual cost of credit (APR). "ÁSZF" are general terms and conditions. Consumers must first complain in writing to the institution; then the Financial Arbitration Board (Pénzügyi Békéltető Testület, PBT) handles contract disputes and the MNB handles breaches of law.`,
};
