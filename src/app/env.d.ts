/// <reference types="vite/types/importMeta.d.ts" />

interface ViteTypeOptions {
  /** Unknown names in import.meta.env are errors. */
  strictImportMetaEnv: unknown
}

/** `define` in vite.config.ts sets both. */
interface ImportMetaEnv {
  readonly COMMIT: string
  readonly BUILD_TIME: string
}

/** Only Safari has it. */
interface Navigator {
  readonly audioSession?: { type: string }
}
