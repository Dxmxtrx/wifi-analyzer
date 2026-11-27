const path = require('path');
const { app, BrowserWindow, ipcMain } = require('electron');

let mainWindow = null;
let backendHandle = null;

function getBackendPath() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'backend', 'src', 'server.js');
  }
  return path.join(__dirname, '..', 'backend', 'src', 'server.js');
}

async function bootBackend() {
  const { startServer } = require(getBackendPath());
  try {
    backendHandle = await startServer(3001);
  } catch (err) {
    if (err.code === 'EADDRINUSE') {
      console.warn('[Electron] Porta 3001 já está em uso. Reutilizando instância existente.');
      return;
    }
    console.error('[Electron] Erro ao iniciar backend:', err);
  }
}

function registerWindowIpc() {
  ipcMain.on('window:minimize', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    win?.minimize();
  });

  ipcMain.on('window:toggle-maximize', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) return;
    if (win.isMaximized()) {
      win.unmaximize();
    } else {
      win.maximize();
    }
  });

  ipcMain.on('window:close', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    win?.close();
  });

  ipcMain.handle('window:is-maximized', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    return win ? win.isMaximized() : false;
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 700,
    title: 'Wi-Fi Analyzer',
    frame: false,
    backgroundColor: '#090d16',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('window:maximized-change', true);
  });

  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('window:maximized-change', false);
  });

  const devUrl = process.env.ELECTRON_START_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'frontend', 'build', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    registerWindowIpc();
    await bootBackend();
    createWindow();
  });
}

app.on('window-all-closed', async () => {
  if (backendHandle?.stopServer) {
    await backendHandle.stopServer();
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});