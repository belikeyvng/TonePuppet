const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('resonance', {
  isDesktop: true,
  saveFile: (name, data) => ipcRenderer.invoke('file:save', name, data),
  startRender: (opts, wav) => ipcRenderer.invoke('render:start', opts, wav),
  sendFrame: (jpeg) => ipcRenderer.invoke('render:frame', jpeg),
  finishRender: () => ipcRenderer.invoke('render:finish'),
  cancelRender: () => ipcRenderer.invoke('render:cancel'),
  revealFile: (p) => ipcRenderer.invoke('file:reveal', p),
  openFile: (p) => ipcRenderer.invoke('file:open', p),
});
