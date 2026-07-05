/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Origin of the mock-serving API, used to build shareable live URLs. */
  readonly VITE_SERVER_ORIGIN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
