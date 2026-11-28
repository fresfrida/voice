/** Feature flags. A flag that is off means the feature is not built: no placeholder code. */
export const FLAGS = {
  /** HEAR: read the page aloud. The only feature built. */
  HEAR: true,
  /** READ: pages shown in the user's language as they browse. Not implemented. */
  READ: false,
  /** WRITE: type in the user's language, sent translated. Not implemented. */
  WRITE: false,
  /** TRANSLATION: the engine slot between language and voice. Not implemented. */
  TRANSLATION: false,
} as const;
