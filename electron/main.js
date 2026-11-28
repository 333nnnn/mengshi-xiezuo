const { app, BrowserWindow, shell, Menu } = require('electron');
const path = require('path');

// 窗口与任务栏图标：用同一份 .ico，和 exe 里嵌入的一致
const ICON = path.join(__dirname, '..', 'icons', 'icon.ico');

// Windows 任务栏分组标识，缺了它任务栏可能显示成 Electron 的默认图标
app.setAppUserModelId('com.mengshi.xiezuo');

// 单实例：再次双击图标时聚焦已有窗口，而不是开第二个（避免两份数据并存）
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  let mainWindow = null;

  function createWindow() {
    mainWindow = new BrowserWindow({
      width: 1280,
      height: 880,
      minWidth: 900,
      minHeight: 600,
      backgroundColor: '#FAF6EF',
      title: '梦食写作',
      icon: ICON,
      autoHideMenuBar: true,
      webPreferences: {
        // 这个应用是纯前端，不需要 Node 能力，保持最严的默认设置
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    });

    mainWindow.loadFile(path.join(__dirname, '..', 'index.html'));

    // 任何外链都在系统浏览器打开，不在应用内跳走
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
      shell.openExternal(url);
      return { action: 'deny' };
    });

    mainWindow.on('closed', () => { mainWindow = null; });
  }

  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);   // 隐藏默认菜单，界面和网页版一致
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
