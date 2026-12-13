declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  readonly VITE_DEV_TOOLS?: string;
  readonly VITE_HASH_ROUTER?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv & {
    readonly DEV: boolean;
    readonly PROD: boolean;
    readonly MODE: string;
  };
}
