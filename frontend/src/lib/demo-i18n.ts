import type { LanguageCode } from "./languages";
import type { AnalysisReport, PushbackEmail, SampleId } from "./types";

export type UiCopy = {
  demoBanner: string;
  liveBanner: string;
  analyze: string;
  analyzing: string;
  pastePlaceholder: string;
  playWarning: string;
  ask: string;
  copy: string;
  copied: string;
};

const UI: Record<LanguageCode, UiCopy> = {
  "en-IN": {
    demoBanner: "Interactive Demo Mode — full scan, report, Q&A and spoken warnings without a live key.",
    liveBanner: "Live Sarvam Mode — analysis, translation, speech and voice questions use Sarvam AI.",
    analyze: "Analyse document",
    analyzing: "Scanning fine print…",
    pastePlaceholder: "Or paste contract / form text here",
    playWarning: "Play warning",
    ask: "Ask SignSafe",
    copy: "Copy pushback",
    copied: "Copied",
  },
  "ta-IN": {
    demoBanner: "டெமோ முறை — நேரடி சாவி இல்லாமலேயே முழு ஸ்கேன், அறிக்கை, கேள்வி-பதில், ஒலி எச்சரிக்கை.",
    liveBanner: "நேரடி சர்வம் முறை — பகுப்பாய்வு, மொழிபெயர்ப்பு, பேச்சு அனைத்தும் சர்வம் AI மூலம்.",
    analyze: "ஆவணத்தைப் பாருங்கள்",
    analyzing: "நுணுக்கமான எழுத்தைப் படிக்கிறது…",
    pastePlaceholder: "அல்லது ஒப்பந்த உரையை இங்கே ஒட்டவும்",
    playWarning: "எச்சரிக்கையைக் கேளுங்கள்",
    ask: "SignSafe-இடம் கேளுங்கள்",
    copy: "மறுப்புச் செய்தியை நகலெடு",
    copied: "நகலெடுக்கப்பட்டது",
  },
  "te-IN": {
    demoBanner: "డెమో మోడ్ — లైవ్ కీ లేకుండానే పూర్తి స్కాన్, నివేదిక, ప్రశ్నలు, వాయిస్ హెచ్చరిక.",
    liveBanner: "లైవ్ సర్వమ్ మోడ్ — విశ్లేషణ, అనువాదం, వాయిస్ అన్నీ సర్వమ్ AIతో.",
    analyze: "పత్రాన్ని చూడండి",
    analyzing: "సన్నని అక్షరాలు చదువుతోంది…",
    pastePlaceholder: "లేదా ఒప్పంద పాఠ్యాన్ని ఇక్కడ అతికించండి",
    playWarning: "హెచ్చరిక వినండి",
    ask: "SignSafeను అడగండి",
    copy: "తిరస్కరణ సందేశం కాపీ చేయండి",
    copied: "కాపీ అయింది",
  },
  "hi-IN": {
    demoBanner: "डेमो मोड — बिना लाइव कुंजी के पूरा स्कैन, रिपोर्ट, सवाल-जवाब और बोलकर चेतावनी।",
    liveBanner: "लाइव सर्वम मोड — जाँच, अनुवाद, आवाज़ और सवाल सर्वम AI से चलते हैं।",
    analyze: "दस्तावेज़ जाँचें",
    analyzing: "बारीक अक्षर पढ़े जा रहे हैं…",
    pastePlaceholder: "या अनुबंध / फ़ॉर्म का पाठ यहाँ चिपकाएँ",
    playWarning: "चेतावनी सुनें",
    ask: "SignSafe से पूछें",
    copy: "जवाबी संदेश कॉपी करें",
    copied: "कॉपी हो गया",
  },
};

type LocalizedBits = {
  summary: string;
  warnings: string[];
  email: PushbackEmail;
};

const SAMPLE_I18N: Record<SampleId, Record<LanguageCode, LocalizedBits>> = {
  "salary-kit": {
    "en-IN": {
      summary:
        "This 28-page salary-account kit quietly bundles a Demat and Trading account on pages 14–19. Skip the optional traps and sign only the savings-account and KYC boxes.",
      warnings: [
        "Do not sign every box in this salary kit.",
        "Pages 14 to 19 can open a demat and trading account with a 750 rupee yearly fee.",
        "Skip signature boxes 8, 9 and 10, and skip the paid SMS alerts on page 8.",
      ],
      email: {
        subject: "Please open only the salary savings account — remove demat pages",
        body: "Hello, I came to open a salary savings account only. Please remove pages 14–19 and the paid SMS / auto-debit consents before I sign. Thank you.",
      },
    },
    "ta-IN": {
      summary:
        "இந்த 28 பக்க சம்பளக் கணக்குத் தொகுப்பில், 14 முதல் 19 வரையிலான பக்கங்களில் டீமேட் மற்றும் டிரேடிங் கணக்கு அமைதியாக இணைக்கப்பட்டுள்ளது. சேமிப்புக் கணக்கு மற்றும் KYC பெட்டிகளில் மட்டும் கையெழுத்திடுங்கள்.",
      warnings: [
        "இந்த சம்பளத் தொகுப்பில் உள்ள எல்லா பெட்டிகளிலும் கையெழுத்திட வேண்டாம்.",
        "பக்கம் பதினான்கு முதல் பத்தொன்பது வரை டீமேட் மற்றும் டிரேடிங் கணக்கு திறக்கப்படலாம். அதற்கு ஆண்டுக்கு எழுநூற்று ஐம்பது ரூபாய் கட்டணம் வரலாம்.",
        "கையெழுத்து பெட்டி எட்டு, ஒன்பது, பத்து ஆகியவற்றைத் தவிருங்கள். பக்கம் எட்டில் உள்ள கட்டண எஸ் எம் எஸ் எச்சரிக்கையையும் எடுக்க வேண்டாம்.",
      ],
      email: {
        subject: "சம்பள சேமிப்புக் கணக்கு மட்டும் திறக்கவும் — டீமேட் பக்கங்களை நீக்கவும்",
        body: "வணக்கம், நான் சம்பளம் வரவு வைக்க சேமிப்புக் கணக்கு மட்டும் திறக்க வந்தேன். கையெழுத்திடும் முன் பக்கம் 14 முதல் 19 வரையும், கட்டண எஸ் எம் எஸ் ஒப்புதலையும் நீக்கித் தரவும். நன்றி.",
      },
    },
    "te-IN": {
      summary:
        "ఈ 28 పేజీల జీతం ఖాతా కిట్‌లో 14 నుంచి 19 పేజీల్లో డీమాట్, ట్రేడింగ్ ఖాతా నిశ్శబ్దంగా కలపబడింది. పొదుపు ఖాతా, KYC పెట్టెలపై మాత్రమే సంతకం చేయండి.",
      warnings: [
        "ఈ జీతం కిట్‌లోని ప్రతి పెట్టెపై సంతకం చేయవద్దు.",
        "పేజీ పద్నాలుగు నుంచి పంతొమ్మిది వరకు డీమాట్, ట్రేడింగ్ ఖాతా తెరవవచ్చు. దానికి సంవత్సరానికి ఏడు వందల యాభై రూపాయలు కట్టాల్సి రావచ్చు.",
        "సంతకం పెట్టెలు ఎనిమిది, తొమ్మిది, పది వదిలేయండి. పేజీ ఎనిమిదిలోని చెల్లింపు ఎస్ ఎమ్ ఎస్ హెచ్చరికలు కూడా తీసుకోవద్దు.",
      ],
      email: {
        subject: "జీతం పొదుపు ఖాతా మాత్రమే తెరవండి — డీమాట్ పేజీలు తొలగించండి",
        body: "నమస్కారం, నేను జీతం జమ కోసం పొదుపు ఖాతా మాత్రమే తెరవడానికి వచ్చాను. సంతకం చేసే ముందు పేజీలు 14 నుంచి 19, చెల్లింపు ఎస్ ఎమ్ ఎస్ అంగీకారం తొలగించండి. ధన్యవాదాలు.",
      },
    },
    "hi-IN": {
      summary:
        "यह 28 पन्नों की सैलरी अकाउंट किट पेज 14 से 19 पर डिमैट और ट्रेडिंग अकाउंट चुपचाप जोड़ देती है। सिर्फ़ बचत खाते और KYC वाले खाने पर दस्तखत करें।",
      warnings: [
        "इस सैलरी किट के हर खाने पर दस्तखत मत कीजिए।",
        "पेज चौदह से उन्नीस पर डिमैट और ट्रेडिंग अकाउंट खुल सकता है, और हर साल सात सौ पचास रुपये लग सकते हैं।",
        "दस्तखत वाले खाने आठ, नौ और दस छोड़ दीजिए, और पेज आठ पर दिए गए पेड एस एम एस अलर्ट भी मत लीजिए।",
      ],
      email: {
        subject: "केवल सैलरी बचत खाता खोलें — डिमैट पेज हटाएँ",
        body: "नमस्ते, मैं केवल वेतन जमा कराने के लिए बचत खाता खोलने आया हूँ। दस्तखत से पहले पेज 14 से 19 और पेड एस एम एस वाली सहमति हटा दीजिए। धन्यवाद।",
      },
    },
  },
  "health-renewal": {
    "en-IN": {
      summary:
        "This health renewal caps room rent at ₹5,000/day, adds a 20% co-pay, and keeps a 36-month waiting period. Confirm these in writing before you pay.",
      warnings: [
        "Do not renew this health policy until the room-rent cap and co-pay are clear.",
        "Room rent is limited to 5,000 rupees a day, and a costlier room can cut the whole hospital bill.",
        "A 20 percent co-pay and a 36 month waiting period are in the fine print.",
      ],
      email: {
        subject: "Please confirm room-rent, co-pay and waiting-period terms before I renew",
        body: "Hello, before I pay the renewal premium, please confirm in writing the room-rent cap, the 20% co-pay, and waiting-period continuity. Thank you.",
      },
    },
    "ta-IN": {
      summary:
        "இந்த மருத்துவக் காப்பீட்டுப் புதுப்பிப்பில் அறை வாடகை நாள் ஒன்றுக்கு ஐயாயிரம் ரூபாய் வரை மட்டுமே. இருபது சதவீத கோ-பே சேர்க்கப்பட்டுள்ளது. முன்பே இருந்த நோய்களுக்கு முப்பத்தாறு மாத காத்திருப்பு உள்ளது. பணம் செலுத்தும் முன் இவற்றை எழுத்தில் உறுதிப்படுத்துங்கள்.",
      warnings: [
        "அறை வாடகை வரம்பும் கோ-பேயும் தெளிவாகும் வரை இந்த பாலிசியைப் புதுப்பிக்க வேண்டாம்.",
        "அறை வாடகை நாள் ஒன்றுக்கு ஐயாயிரம் ரூபாய் மட்டுமே. விலை அதிகமான அறை எடுத்தால் முழு மருத்துவமனை பில்லும் குறையலாம்.",
        "நுணுக்கமான எழுத்தில் இருபது சதவீத கோ-பேயும் முப்பத்தாறு மாத காத்திருப்பும் உள்ளது.",
      ],
      email: {
        subject: "புதுப்பிக்கும் முன் அறை வாடகை, கோ-பே, காத்திருப்பு விதிகளை உறுதிப்படுத்தவும்",
        body: "வணக்கம், புதுப்பிப்பு பிரீமியம் செலுத்தும் முன் அறை வாடகை வரம்பு, இருபது சதவீத கோ-பே, காத்திருப்புத் தொடர்ச்சி ஆகியவற்றை எழுத்தில் உறுதிப்படுத்தித் தரவும். நன்றி.",
      },
    },
    "te-IN": {
      summary:
        "ఈ ఆరోగ్య పాలసీ రెన్యూవల్‌లో గది అద్దె రోజుకు ఐదు వేల రూపాయల వరకే. ఇరవై శాతం కో-పే కలిపారు. పాత వ్యాధులకు ముప్పై ఆరు నెలలు వేచి ఉండాలి. డబ్బు కట్టే ముందు ఇవి రాతపూర్వకంగా నిర్ధారించుకోండి.",
      warnings: [
        "గది అద్దె పరిమితి, కో-పే స్పష్టమయ్యే వరకు ఈ పాలసీని రెన్యూ చేయవద్దు.",
        "గది అద్దె రోజుకు ఐదు వేల రూపాయలు మాత్రమే. ఖరీదైన గది తీసుకుంటే మొత్తం ఆసుపత్రి బిల్లు తగ్గవచ్చు.",
        "సన్నని అక్షరాల్లో ఇరవై శాతం కో-పే, ముప్పై ఆరు నెలల వేచి ఉండే కాలం ఉన్నాయి.",
      ],
      email: {
        subject: "రెన్యూ చేసే ముందు గది అద్దె, కో-పే, వేచి ఉండే కాలం నిర్ధారించండి",
        body: "నమస్కారం, రెన్యూవల్ ప్రీమియం కట్టే ముందు గది అద్దె పరిమితి, ఇరవై శాతం కో-పే, వేచి ఉండే కాలం కొనసాగింపు రాతపూర్వకంగా నిర్ధారించండి. ధన్యవాదాలు.",
      },
    },
    "hi-IN": {
      summary:
        "इस हेल्थ रिन्यूअल में कमरे का किराया दिन के पाँच हज़ार रुपये तक ही है। बीस प्रतिशत को-पे जोड़ा गया है। पुरानी बीमारी पर छत्तीस महीने का इंतज़ार है। पैसे देने से पहले ये बातें लिखकर पक्की कर लें।",
      warnings: [
        "कमरे के किराए की सीमा और को-पे साफ़ होने तक यह हेल्थ पॉलिसी रिन्यू मत कीजिए।",
        "कमरे का किराया दिन के पाँच हज़ार रुपये तक ही है। महँगा कमरा लिया तो पूरा अस्पताल का बिल कट सकता है।",
        "बारीक अक्षरों में बीस प्रतिशत को-पे और छत्तीस महीने का इंतज़ार लिखा है।",
      ],
      email: {
        subject: "रिन्यू करने से पहले कमरे का किराया, को-पे और इंतज़ार की अवधि पक्की करें",
        body: "नमस्ते, रिन्यूअल प्रीमियम देने से पहले कमरे के किराए की सीमा, बीस प्रतिशत को-पे और पुरानी पॉलिसी का इंतज़ार जारी रहने की बात लिखकर बता दीजिए। धन्यवाद।",
      },
    },
  },
  "bengaluru-rent": {
    "en-IN": {
      summary:
        "This Bengaluru lease auto-raises rent by 10%, deducts one month as painting charges, and makes the tenant give 2 months' notice while the owner gives 1.",
      warnings: [
        "Do not sign this Bengaluru rental agreement as it is written.",
        "Rent can jump 10 percent automatically, and one month's rent can be kept as painting charges.",
        "You must give two months notice, but the owner needs to give only one.",
      ],
      email: {
        subject: "Request to revise escalation, painting deduction, and notice period",
        body: "Hello, please cap escalation, charge painting on actuals, and make notice 1 month for both sides before I sign. Thank you.",
      },
    },
    "ta-IN": {
      summary:
        "இந்த பெங்களூரு வாடகை ஒப்பந்தம் வாடகையைத் தானாக பத்து சதவீதம் உயர்த்துகிறது. பெயிண்டிங் என்று ஒரு மாத வாடகையைப் பிடிக்கிறது. வாடகைதாரர் இரண்டு மாத நோட்டீஸ் தர வேண்டும்; உரிமையாளர் ஒரு மாதம் மட்டும்.",
      warnings: [
        "இந்த பெங்களூரு வாடகை ஒப்பந்தத்தில் எழுதியபடி கையெழுத்திட வேண்டாம்.",
        "வாடகை தானாக பத்து சதவீதம் உயரலாம். பெயிண்டிங்கிற்கு ஒரு மாத வாடகையைப் பிடித்துக்கொள்ளலாம்.",
        "நீங்கள் இரண்டு மாத நோட்டீஸ் தர வேண்டும். உரிமையாளர் ஒரு மாதம் மட்டும் தந்தால் போதும்.",
      ],
      email: {
        subject: "வாடகை உயர்வு, பெயிண்டிங் பிடித்தம், நோட்டீஸ் காலத்தை மாற்றக் கோரிக்கை",
        body: "வணக்கம், கையெழுத்திடும் முன் வாடகை உயர்வைக் கட்டுப்படுத்துங்கள். பெயிண்டிங் உண்மையான செலவில் இருக்கட்டும். இரு தரப்பிலும் ஒரு மாத நோட்டீஸ் ஆக்குங்கள். நன்றி.",
      },
    },
    "te-IN": {
      summary:
        "ఈ బెంగళూరు అద్దె ఒప్పందం అద్దెను తనంతట తాను పది శాతం పెంచుతుంది. పెయింటింగ్ పేరుతో ఒక నెల అద్దె కోస్తుంది. అద్దెదారు రెండు నెలల నోటీసు ఇవ్వాలి; యజమాని ఒక నెల మాత్రమే.",
      warnings: [
        "ఈ బెంగళూరు అద్దె ఒప్పందంపై రాసినట్లు సంతకం చేయవద్దు.",
        "అద్దె తనంతట తాను పది శాతం పెరగవచ్చు. పెయింటింగ్ కోసం ఒక నెల అద్దె ఉంచుకోవచ్చు.",
        "మీరు రెండు నెలల నోటీసు ఇవ్వాలి. యజమాని ఒక నెల ఇస్తే సరిపోతుంది.",
      ],
      email: {
        subject: "అద్దె పెంపు, పెయింటింగ్ కోత, నోటీసు వ్యవధి మార్చమని అభ్యర్థన",
        body: "నమస్కారం, సంతకం చేసే ముందు అద్దె పెంపును పరిమితం చేయండి. పెయింటింగ్ నిజమైన ఖర్చుపై ఉంచండి. ఇరువైపులా ఒక నెల నోటీసు చేయండి. ధన్యవాదాలు.",
      },
    },
    "hi-IN": {
      summary:
        "यह बेंगलुरु किराया समझौता किराया अपने आप दस प्रतिशत बढ़ा देता है। पेंटिंग के नाम पर एक महीने का किराया काट लेता है। किरायेदार को दो महीने का नोटिस देना है, मालिक को सिर्फ़ एक महीना।",
      warnings: [
        "इस बेंगलुरु किराया समझौते पर जैसा लिखा है वैसा दस्तखत मत कीजिए।",
        "किराया अपने आप दस प्रतिशत बढ़ सकता है, और पेंटिंग के लिए एक महीने का किराया रखा जा सकता है।",
        "आपको दो महीने का नोटिस देना होगा, जबकि मालिक को सिर्फ़ एक महीना।",
      ],
      email: {
        subject: "किराया वृद्धि, पेंटिंग कटौती और नोटिस अवधि बदलने का अनुरोध",
        body: "नमस्ते, दस्तखत से पहले किराया वृद्धि सीमित कीजिए, पेंटिंग असली खर्च पर लीजिए, और दोनों तरफ़ एक महीने का नोटिस रखिए। धन्यवाद।",
      },
    },
  },
};

export function getUiCopy(language: LanguageCode): UiCopy {
  return UI[language] ?? UI["en-IN"];
}

export function localizeReport(
  report: AnalysisReport,
  language: LanguageCode,
  sampleId?: SampleId,
): { summary: string; warnings_for_speech: string[]; pushback_email: PushbackEmail } {
  if (sampleId && SAMPLE_I18N[sampleId]?.[language]) {
    const bits = SAMPLE_I18N[sampleId][language];
    return {
      summary: bits.summary,
      warnings_for_speech: bits.warnings,
      pushback_email: bits.email,
    };
  }
  return {
    summary: report.summary,
    warnings_for_speech: report.warnings_for_speech,
    pushback_email: report.pushback_email,
  };
}

const QA_HINTS: Record<
  LanguageCode,
  { skip: string; required: string; cost: string; fallback: string; page: string }
> = {
  "en-IN": {
    skip: "You can skip the optional signature boxes listed as SKIP in the checklist.",
    required: "Likely required",
    cost: "The estimated hidden cost is shown in rupees on the report.",
    fallback: "The answer is grounded in the analysed document and the risk report.",
    page: "page",
  },
  "ta-IN": {
    skip: "சரிபார்ப்புப் பட்டியலில் SKIP என்று உள்ள விருப்பக் கையெழுத்துப் பெட்டிகளைத் தவிர்க்கலாம்.",
    required: "தேவைப்படக்கூடியவை",
    cost: "மதிப்பிடப்பட்ட மறைமுகச் செலவு அறிக்கையில் ரூபாயில் காட்டப்பட்டுள்ளது.",
    fallback: "இந்தப் பதில் ஆய்வு செய்த ஆவணத்தையும் அபாய அறிக்கையையும் அடிப்படையாகக் கொண்டது.",
    page: "பக்கம்",
  },
  "te-IN": {
    skip: "చెక్‌లిస్ట్‌లో SKIP అని ఉన్న ఐచ్ఛిక సంతకం పెట్టెలను వదిలేయవచ్చు.",
    required: "అవసరం కావచ్చు",
    cost: "అంచనా దాచిన ఖర్చు నివేదికలో రూపాయల్లో చూపబడింది.",
    fallback: "ఈ సమాధానం విశ్లేషించిన పత్రం, రిస్క్ నివేదికపై ఆధారపడి ఉంది.",
    page: "పేజీ",
  },
  "hi-IN": {
    skip: "चेकलिस्ट में SKIP लिखे वैकल्पिक दस्तखत वाले खाने छोड़ सकते हैं।",
    required: "ज़रूरी हो सकते हैं",
    cost: "अनुमानित छिपी लागत रिपोर्ट पर रुपये में दिखती है।",
    fallback: "यह जवाब जाँचे गए दस्तावेज़ और जोखिम रिपोर्ट पर आधारित है।",
    page: "पेज",
  },
};

export function demoAnswerQuestion(
  question: string,
  report: AnalysisReport,
  language: LanguageCode,
  sampleId?: SampleId,
): { answer: string; citations: string[] } {
  const q = question.toLowerCase();
  const skippable = report.signature_boxes.filter((box) => box.can_skip);
  const citations = report.risky_clauses.slice(0, 3).map((clause) => clause.citation);
  const hints = QA_HINTS[language] ?? QA_HINTS["en-IN"];

  if (/skip|signature|box|sign|கையெழு|సంతక|दस्तखत|हस्ताक्षर/.test(q)) {
    const list = skippable
      .map((box) => `${box.label} (${hints.page} ${box.page})`)
      .join("; ");
    const mandatory = report.signature_boxes
      .filter((box) => !box.can_skip)
      .map((box) => `${box.label} (${hints.page} ${box.page})`)
      .join("; ");
    return {
      answer: `${hints.skip} ${list} ${
        mandatory ? `${hints.required}: ${mandatory}.` : ""
      }`.trim(),
      citations,
    };
  }

  if (/cost|fee|charge|₹|rupee|hidden|amc|खर्च|செலவு|ఖర్చు/.test(q)) {
    const amount = report.hidden_annual_cost_inr.toLocaleString("en-IN");
    const localized = localizeReport(report, language, sampleId);
    return {
      answer: `${hints.cost} ₹${amount}. ${localized.summary}`,
      citations,
    };
  }

  if (/email|pushback|branch|landlord|insurer|manager|letter|message/.test(q)) {
    const email = localizeReport(report, language, sampleId).pushback_email;
    return {
      answer: `${email.subject}. ${email.body}`,
      citations,
    };
  }

  const clause = report.risky_clauses[0];
  const localized = localizeReport(report, language, sampleId);
  return {
    answer: `${hints.fallback} ${localized.summary} ${
      clause ? `${clause.citation}` : ""
    }`.trim(),
    citations,
  };
}
