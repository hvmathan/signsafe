export type LanguageCode =
  | "en-IN"
  | "hi-IN"
  | "ta-IN"
  | "te-IN"
  | "kn-IN"
  | "ml-IN"
  | "mr-IN"
  | "gu-IN"
  | "bn-IN"
  | "pa-IN"
  | "od-IN";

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

/** SignSafe languages: 10 Indian languages + English. */
export const LANGUAGES: LanguageInfo[] = [
  lang("en-IN", "English", "English", false),
  lang("hi-IN", "Hindi", "हिन्दी", true),
  lang("ta-IN", "Tamil", "தமிழ்", true),
  lang("te-IN", "Telugu", "తెలుగు", true),
  lang("kn-IN", "Kannada", "ಕನ್ನಡ", true),
  lang("ml-IN", "Malayalam", "മലയാളം", true),
  lang("mr-IN", "Marathi", "मराठी", true),
  lang("gu-IN", "Gujarati", "ગુજરાતી", true),
  lang("bn-IN", "Bengali", "বাংলা", true),
  lang("pa-IN", "Punjabi", "ਪੰਜਾਬੀ", true),
  lang("od-IN", "Odia", "ଓଡ଼ିଆ", true),
];

function lang(
  code: LanguageCode,
  name: string,
  nativeName: string,
  indianLanguage: boolean,
): LanguageInfo {
  return {
    code,
    name,
    nativeName,
    indianLanguage,
    tts: true,
    mayura: true,
    translate: true,
    stt: true,
    speechFallback: code,
  };
}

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

/** Dictate and Dubbing use `or-IN` for Odia; the rest of SignSafe uses `od-IN`. */
export function toDictateLanguage(code: LanguageCode): string {
  return code === "od-IN" ? "or-IN" : code;
}

export function toDubbingLanguage(code: LanguageCode): string {
  return code === "od-IN" ? "or-IN" : code;
}

export function fromSarvamLanguage(code: string | null | undefined): LanguageCode {
  if (code === "or-IN") return "od-IN";
  return isLanguageCode(code || "") ? (code as LanguageCode) : "en-IN";
}
