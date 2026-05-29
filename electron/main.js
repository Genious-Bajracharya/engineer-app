const { app, BrowserWindow, ipcMain, safeStorage, session, shell } = require('electron');
const path = require('path');

const isDev = !app.isPackaged;
const BACKEND_ORIGIN = 'http://localhost:4000';
const FRONTEND_DEV = 'http://localhost:3000';

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    title: 'Engineer Desk',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // Intercept requests and inject Origin header so backend CORS passes
  // when app is loaded from file:// in production
  session.defaultSession.webRequest.onBeforeSendHeaders(
    { urls: [`${BACKEND_ORIGIN}/*`] },
    (details, callback) => {
      const headers = { ...details.requestHeaders };
      if (!headers['Origin']) {
        headers['Origin'] = isDev ? FRONTEND_DEV : BACKEND_ORIGIN;
      }
      callback({ requestHeaders: headers });
    }
  );

  // Allow cookies from backend to be set when loaded from file://
  session.defaultSession.webRequest.onHeadersReceived(
    { urls: [`${BACKEND_ORIGIN}/*`] },
    (details, callback) => {
      const headers = { ...details.responseHeaders };
      // Strip SameSite=Lax in dev so cookie works across file:// origin
      if (headers['set-cookie']) {
        headers['set-cookie'] = headers['set-cookie'].map((c) =>
          c.replace(/;\s*SameSite=Lax/gi, '; SameSite=None; Secure')
        );
      }
      callback({ responseHeaders: headers });
    }
  );

  if (isDev) {
    win.loadURL(FRONTEND_DEV);
    win.webContents.openDevTools({ mode: 'detach' });
  } else {
    win.loadFile(path.join(__dirname, '..', 'frontend', 'out', 'index.html'));
  }

  // Open external links in the OS browser, not inside Electron
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

// ── safeStorage IPC ────────────────────────────────────────────────────────
ipcMain.handle('safeStorage:available', () => safeStorage.isEncryptionAvailable());

ipcMain.handle('safeStorage:encrypt', (_, plaintext) => {
  if (!safeStorage.isEncryptionAvailable()) return plaintext;
  return safeStorage.encryptString(plaintext).toString('base64');
});

ipcMain.handle('safeStorage:decrypt', (_, encoded) => {
  if (!safeStorage.isEncryptionAvailable()) return encoded;
  try {
    return safeStorage.decryptString(Buffer.from(encoded, 'base64'));
  } catch {
    return null;
  }
});

// ── lifecycle ──────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
