/// <reference types="astro/client" />

interface ImportMetaEnv {
  /** Where /request posts. The address of a form service. Without it the form says it cannot send. */
  readonly PUBLIC_REQUEST_ENDPOINT?: string;
  /** The code from Google Search Console’s HTML tag method. Without it the tag is left out. */
  readonly PUBLIC_GSC_VERIFICATION?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
