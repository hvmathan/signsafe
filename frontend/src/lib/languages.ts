export type LanguageCode =
  | "en-IN"
  | "hi-IN"
  | "ta-IN"
  | "te-IN"
  | "kn-IN"
  | "ml-IN"
  | "bn-IN"
  | "gu-IN"
  | "mr-IN"
  | "pa-IN"
  | "od-IN"
  | "as-IN";

export type LanguageInfo = {
  code: LanguageCode;
  name: string;
  nativeName: string;
  indianLanguage: boolean;
  tts: boolean;
  mayura: boolean;
  translate: boolean;
  stt: boolean;
  speechFallback: LanguageCode;
};

/** 11 Indian languages + English. Assamese is included for text translation. */
export const LANGUAGES: LanguageInfo[] = [
  {
    code: "en-IN",
    name: "English",
    nativeName: "English",
    indianLanguage: false,
    tts: true,
    mayura: true,
    translate: true,
    stt: true,
    speechFallback: "en-IN",
  },
  {
    code: "hi-IN",
    name: "Hindi",
    nativeName: "हिन्दी",
    indianLanguage: true,
    tts: true,
    mayura: true,
    translate: true,
    stt: true,
    speechFallback: "hi-IN",
  },
  {
    code: "ta-IN",
    name: "Tamil",
    nativeName: "தமிழ்",
    indianLanguage: true,
    tts: true,
    mayura: true,
    translate: true,
    stt: true,
    speechFallback: "ta-IN",
  },
  {
    code: "te-IN",
    name: "Telugu",
    nativeName: "తెలుగు",
    indianLanguage: true,
    tts: true,
    mayura: true,
    translate: true,
    stt: true,
    speechFallback: "te-IN",
  },
  {
    code: "kn-IN",
    name: "Kannada",
    nativeName: "ಕನ್ನಡ",
    indianLanguage: true,
    tts: true,
    mayura: true,
    translate: true,
    stt: true,
    speechFallback: "kn-IN",
  },
  {
    code: "ml-IN",
    name: "Malayalam",
    nativeName: "മലയാളം",
    indianLanguage: true,
    tts: true,
    mayura: true,
    translate: true,
    stt: true,
    speechFallback: "ml-IN",
  },
  {
    code: "bn-IN",
    name: "Bengali",
    nativeName: "বাংলা",
    indianLanguage: true,
    tts: true,
    mayura: true,
    translate: true,
    stt: true,
    speechFallback: "bn-IN",
  },
  {
    code: "gu-IN",
    name: "Gujarati",
    nativeName: "ગુજરાતી",
    indianLanguage: true,
    tts: true,
    mayura: true,
    translate: true,
    stt: true,
    speechFallback: "gu-IN",
  },
  {
    code: "mr-IN",
    name: "Marathi",
    nativeName: "मराठी",
    indianLanguage: true,
    tts: true,
    mayura: true,
    translate: true,
    stt: true,
    speechFallback: "mr-IN",
  },
  {
    code: "pa-IN",
    name: "Punjabi",
    nativeName: "ਪੰਜਾਬੀ",
    indianLanguage: true,
    tts: true,
    mayura: true,
    translate: true,
    stt: true,
    speechFallback: "pa-IN",
  },
  {
    code: "od-IN",
    name: "Odia",
    nativeName: "ଓଡ଼ିଆ",
    indianLanguage: true,
    tts: true,
    mayura: true,
    translate: true,
    stt: true,
    speechFallback: "od-IN",
  },
  {
    code: "as-IN",
    name: "Assamese",
    nativeName: "অসমীয়া",
    indianLanguage: true,
    tts: false,
    mayura: false,
    translate: true,
    stt: true,
    speechFallback: "hi-IN",
  },
];

export const INDIAN_LANGUAGE_CODES = LANGUAGES.filter((item) => item.indianLanguage).map(
  (item) => item.code,
);

export function getLanguage(code: string | undefined | null): LanguageInfo {
  return LANGUAGES.find((item) => item.code === code) ?? LANGUAGES[0];
}

export function isLanguageCode(value: string): value is LanguageCode {
  return LANGUAGES.some((item) => item.code === value);
}

export const MAYURA_LANGUAGES = LANGUAGES.filter((item) => item.mayura).map(
  (item) => item.code,
);

export const TTS_LANGUAGES = LANGUAGES.filter((item) => item.tts).map((item) => item.code);
