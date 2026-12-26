export type LanguageCode = "en-IN" | "ta-IN" | "te-IN" | "hi-IN";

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

/** SignSafe demo languages: English, Tamil, Telugu, and Hindi. */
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
