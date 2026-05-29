interface Window {
  electronAPI?: {
    isElectron: boolean;
    encryptToken: (plain: string) => Promise<string>;
    decryptToken: (encoded: string) => Promise<string | null>;
    isEncryptionAvailable: () => Promise<boolean>;
  };
}
