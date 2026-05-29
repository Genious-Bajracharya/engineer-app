const { contextBridge, ipcRenderer } = require('electron');

// Expose a minimal, typed API to the renderer process.
// Nothing node-specific leaks through — only these named methods.
contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,

  encryptToken: (plaintext) => ipcRenderer.invoke('safeStorage:encrypt', plaintext),
  decryptToken: (encoded) => ipcRenderer.invoke('safeStorage:decrypt', encoded),
  isEncryptionAvailable: () => ipcRenderer.invoke('safeStorage:available'),
});
