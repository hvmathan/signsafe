import type { PersonaId } from "./types";

export type Persona = {
  id: PersonaId;
  name: string;
  blurb: string;
  speaker: string;
  pace: number;
  pitch: number;
};

export const PERSONAS: Persona[] = [
  {
    id: "strict-parent",
    name: "Strict Indian Parent",
    blurb: "Direct, protective, and not impressed by bank jargon.",
    speaker: "ritu",
    pace: 0.95,
    pitch: 0.05,
  },
  {
    id: "calm-chief",
    name: "Calm Chief of Staff",
    blurb: "Measured briefing: what to sign, what to skip, what to ask.",
    speaker: "shubh",
    pace: 1.0,
    pitch: 0,
  },
  {
    id: "hype-commentator",
    name: "Hype Commentator",
    blurb: "High-energy play-by-play of every hidden charge.",
    speaker: "rohan",
    pace: 1.12,
    pitch: 0.08,
  },
];

export function getPersona(id: string | undefined | null): Persona {
  return PERSONAS.find((item) => item.id === id) ?? PERSONAS[1];
}

export function applyPersona(text: string, personaId: PersonaId, language: string): string {
  const cleaned = text.trim();
  if (!cleaned) return cleaned;
  if (language !== "en-IN") {
    return cleaned;
  }
  switch (personaId) {
    case "strict-parent":
      return `Listen carefully. ${cleaned} Do not sign just because someone is waiting at the desk.`;
    case "hype-commentator":
      return `Hold on — fine print alert! ${cleaned} Check every signature box before you pick up the pen.`;
    default:
      return `Quick briefing. ${cleaned} Ask for the optional pages to be removed before you sign.`;
  }
}
