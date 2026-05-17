const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('clickyAPI', {
  getScreenSize:  () => ipcRenderer.invoke('get-screen-size'),
  readAudioFile:  (p) => ipcRenderer.invoke('audio-file-read', p),
  onMouseMove:    (cb) => ipcRenderer.on('mouse-move', (_, pos) => cb(pos)),
  onRecordingStart:  (cb) => ipcRenderer.on('recording-start',  () => cb()),
  onProcessingStart: (cb) => ipcRenderer.on('processing-start', () => cb()),
  onProcessingEnd:   (cb) => ipcRenderer.on('processing-end',   () => cb()),
  onAiResponse:   (cb) => ipcRenderer.on('ai-response', (_, d) => cb(d)),
  onPlayAudio:    (cb) => ipcRenderer.on('play-audio',  (_, f) => cb(f)),
});
