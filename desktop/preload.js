// Exposes only the license-activation calls to the renderer (used by license.html). The main web
// app needs nothing from Node, so nothing else is exposed. contextIsolation stays on.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("euphoria", {
  activate: (key) => ipcRenderer.invoke("license:activate", key),
  restart: () => ipcRenderer.invoke("app:restart"),
});
