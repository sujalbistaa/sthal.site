/// <reference types="astro/client" />

interface ImportMetaEnv {
  /** Where /request posts. The address of a form service. Without it the form says it cannot send. */
  readonly PUBLIC_REQUEST_ENDPOINT?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
