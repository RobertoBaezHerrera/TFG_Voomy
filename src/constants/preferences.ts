// Presets para preferencias de perfil (música y modo de viaje).
// Cada id se internacionaliza vía claves `preferences.music.<id>` / `preferences.travel.<id>`.

export const MUSIC_PRESETS = [
  'indie',
  'pop',
  'rock',
  'reggaeton',
  'electronic',
  'hiphop',
  'classical',
  'podcasts',
  'silence',
] as const;

export const TRAVEL_PRESETS = [
  'talkative',
  'quiet',
  'punctual',
  'flexible',
  'fastDriver',
  'safeDriver',
  'noSmoking',
  'petFriendly',
] as const;

export type MusicPreset = typeof MUSIC_PRESETS[number];
export type TravelPreset = typeof TRAVEL_PRESETS[number];
