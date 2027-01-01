/**
 * Vault secrets & media API keys kept intentionally outside global UI stores.
 * Passed directly from AppModalsHost -> AppModals -> CoreModalBridges only.
 */
export interface VaultSecretsProps {
  vaultPin: string;
  setVaultPin: (pin: string) => void;
  initVault: (pin?: string) => any;
  pexelsApiKey: string | null;
  setPexelsApiKey: (k: string | null) => void;
  pixabayApiKey: string | null;
  setPixabayApiKey: (k: string | null) => void;
  unsplashAccessKey: string | null;
  setUnsplashAccessKey: (k: string | null) => void;
}
