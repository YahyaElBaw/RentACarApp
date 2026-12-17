const { app, BrowserWindow, Menu, dialog, ipcMain } = require('electron');
const path = require('path');
const os = require('os');
const { autoUpdater } = require('electron-updater');

let mainWindow;
let isQuitting = false;

// Enable GPU hardware acceleration and high-performance compositor
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-accelerated-2d-canvas');

function createWindow() {
  Menu.setApplicationMenu(null);

  mainWindow = new BrowserWindow({
    frame: false,
    backgroundColor: '#f8fafc',
    minWidth: 1024,
    minHeight: 700,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      spellcheck: false,
    },
    icon: path.join(__dirname, '..', 'public', 'icon.png'),
  });

  const startUrl = process.env.ELECTRON_START_URL;
  if (startUrl) {
    mainWindow.loadURL(startUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.maximize();
    mainWindow.show();
  });

  const sendMaximized = () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window:maximized-changed', mainWindow.isMaximized());
    }
  };
  mainWindow.on('maximize', sendMaximized);
  mainWindow.on('unmaximize', sendMaximized);

  if (process.env.NODE_ENV === 'development') {
    mainWindow.webContents.openDevTools();
  }

  mainWindow.on('close', (e) => {
    if (isQuitting) return;

    e.preventDefault();
    isQuitting = true;
    if (mainWindow && mainWindow.webContents) {
      mainWindow.webContents.send('app:confirm-quit');
      setTimeout(() => {
        if (mainWindow) mainWindow.destroy();
      }, 500);
    } else {
      if (mainWindow) mainWindow.destroy();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.on('app:quit-confirmed', () => {
  isQuitting = true;
  if (mainWindow) mainWindow.close();
});

ipcMain.on('window:minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.on('window:toggle-maximize', () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});

ipcMain.on('window:close', () => {
  if (mainWindow) mainWindow.close();
});

ipcMain.handle('window:is-maximized', () => {
  return mainWindow ? mainWindow.isMaximized() : false;
});

ipcMain.handle('net:get-local-ips', () => {
  const ips = [];
  try {
    const ifaces = os.networkInterfaces();
    for (const name of Object.keys(ifaces)) {
      for (const net of ifaces[name] || []) {
        if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('127.')) {
          ips.push(net.address);
        }
      }
    }
  } catch {}
  return ips;
});

ipcMain.handle('app:get-version', () => app.getVersion());

function sendUpdateStatus(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('update:status', payload);
  }
}

function setupAutoUpdater() {
  if (!app.isPackaged) return;

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    sendUpdateStatus({ status: 'checking' });
  });

  autoUpdater.on('update-available', (info) => {
    sendUpdateStatus({ status: 'available', version: info?.version });
  });

  autoUpdater.on('update-not-available', () => {
    sendUpdateStatus({ status: 'up-to-date', version: app.getVersion() });
  });

  autoUpdater.on('download-progress', (progress) => {
    sendUpdateStatus({
      status: 'downloading',
      percent: Math.round(progress?.percent || 0),
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    sendUpdateStatus({ status: 'downloaded', version: info?.version });
  });

  autoUpdater.on('error', (err) => {
    sendUpdateStatus({ status: 'error', message: err?.message || 'Erreur de mise à jour' });
  });

  // Check for updates shortly after launch, then every 4 hours
  setTimeout(() => {
    autoUpdater.checkForUpdates().catch(() => {});
  }, 4000);

  setInterval(() => {
    autoUpdater.checkForUpdates().catch(() => {});
  }, 4 * 60 * 60 * 1000);
}

ipcMain.handle('update:check', async () => {
  if (!app.isPackaged) {
    return { status: 'dev-mode', version: app.getVersion() };
  }
  try {
    const res = await autoUpdater.checkForUpdates();
    return { status: 'checked', version: res?.updateInfo?.version || app.getVersion() };
  } catch (err) {
    return { status: 'error', message: err?.message || 'Erreur de vérification' };
  }
});

ipcMain.on('update:install', () => {
  isQuitting = true;
  autoUpdater.quitAndInstall(false, true);
});

app.whenReady().then(() => {
  createWindow();
  setupAutoUpdater();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
