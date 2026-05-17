const electron = require('electron');
const app = electron.app;
const BrowserWindow = electron.BrowserWindow;
const ipcMain = electron.ipcMain;
const screen = electron.screen;
const desktopCapturer = electron.desktopCapturer;
const globalShortcut = electron.globalShortcut;
const Tray = electron.Tray;
const Menu = electron.Menu;
const nativeImage = electron.nativeImage;
const path = require('path');
const fs = require('fs');
const os = require('os');
const https = require('https');
const { spawn } = require('child_process');
require('dotenv').config();

// ── State ────────────────────────────────────────────────────────────────────
let overlayWindow = null;
let tray = null;
let isRecording = false;
let recordingProcess = null;
let pttDown = false;

// ── Audio recording with SoX ─────────────────────────────────────────────────
function startRecording(tmpFile) {
  const proc = spawn('sox', [
    '-t', 'waveaudio', 'default',
    '-r', '16000',
    '-c', '1',
    '-b', '16',
    tmpFile
  ]);
  proc._tmpFile = tmpFile;
  proc.stderr.on('data', (d) => {
    const msg = d.toString();
    if (!msg.includes('Input File')) console.log('sox:', msg.trim());
  });
  proc.on('error', (e) => console.error('sox error:', e.message));
  return proc;
}

function stopRecording(proc) {
  if (!proc) return;
  try { proc.kill('SIGTERM'); } catch (_) { }
  setTimeout(() => { try { proc.kill('SIGKILL'); } catch (_) { } }, 600);
}

// ── Groq Whisper transcription ───────────────────────────────────────────────
function transcribeWithGroq(audioFile) {
  return new Promise((resolve) => {
    if (!fs.existsSync(audioFile)) { resolve(''); return; }

    const FormData = require('form-data');
    const form = new FormData();
    form.append('file', fs.createReadStream(audioFile), {
      filename: 'audio.wav',
      contentType: 'audio/wav',
    });
    form.append('model', 'whisper-large-v3');
    form.append('language', 'en');
    form.append('response_format', 'text');

    const req = https.request({
      hostname: 'api.groq.com',
      path: '/openai/v1/audio/transcriptions',
      method: 'POST',
      headers: {
        ...form.getHeaders(),
        'Authorization': 'Bearer ' + (process.env.GROQ_API_KEY || ''),
      },
    }, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => {
        try { fs.unlinkSync(audioFile); } catch (_) { }
        resolve(data.trim());
      });
    });

    req.on('error', (e) => {
      console.error('Groq error:', e.message);
      resolve('');
    });

    form.pipe(req);
  });
}

// ── Take screenshot ──────────────────────────────────────────────────────────
async function takeScreenshot() {
  const { width, height } = screen.getPrimaryDisplay().bounds;
  try {
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: {
        width: width,
        height: height,
      },
    });
    if (sources.length > 0) {
      return sources[0].thumbnail.toDataURL('image/jpeg', 0.5);
    }
  } catch (e) {
    console.error('Screenshot error:', e.message);
  }
  return null;
}

// ── Gemini vision + chat ──────────────────────────────────────────────────────
function askGemini(transcript, screenshotDataUrl) {
  return new Promise((resolve) => {
    const { width, height } = screen.getPrimaryDisplay().bounds;
    console.log('Screen size for coords:', width, 'x', height);

    // Compute common UI coordinates relative to actual screen size
    const taskbarY = height - 32;
    const taskbarYLow = height - 26;
    const startX = Math.round(width / 2);
    const explorerX = Math.round(width * 0.08);
    const wifiX = width - 198;
    const volumeX = width - 151;
    const batteryX = width - 174;
    const clockX = width - 58;
    const closeX = width - 9;
    const minimizeX = width - 42;
    const maximizeX = width - 25;

    const systemPrompt =
      `You are Clicky, a friendly AI buddy on the user's Windows screen.
You ALWAYS point at things using [POINT:x,y:label] tags.
NEVER talk about yourself or your own state.
ALWAYS give direct helpful instructions with cursor points.
Keep responses to 1-2 sentences maximum.

POINTING RULES:
- ALWAYS include at least one [POINT:x,y:label] tag
- x,y = exact pixel coordinates on ${width}x${height} screen
- label = 2-3 words max

EXACT PIXEL COORDS for this ${width}x${height} screen:
  Start button  : ${startX},${taskbarY}
  Search bar    : ${startX},${taskbarY}
  File Explorer : ${explorerX},${taskbarY}
  WiFi icon     : ${wifiX},${taskbarYLow}
  Volume icon   : ${volumeX},${taskbarYLow}
  Battery       : ${batteryX},${taskbarYLow}
  Clock         : ${clockX},${taskbarYLow}
  Close (X)     : ${closeX},10
  Minimize      : ${minimizeX},10
  Maximize      : ${maximizeX},10
  Taskbar       : ${startX},${taskbarY}

EXAMPLES — always respond like this:
User: "open settings"
Response: "Click [POINT:${startX},${taskbarY}:Start button] to open the Start menu, then click Settings."

User: "where is wifi"
Response: "WiFi is [POINT:${wifiX},${taskbarYLow}:WiFi icon] in your taskbar — click it."

User: "close this window"
Response: "Click [POINT:${closeX},10:Close X] in the top right corner."

NEVER say "I hear you", "I see you", "Let me" or talk about yourself.
ALWAYS point. ALWAYS be direct. ALWAYS use coordinates.`;

    // Groq Llama 4 Maverick vision format
    let messages;
    if (screenshotDataUrl) {
      messages = [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: transcript
            },
            {
              type: 'image_url',
              image_url: {
                url: screenshotDataUrl,
                detail: 'low'
              }
            }
          ]
        }
      ];
    } else {
      messages = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: transcript }
      ];
    }

    const body = JSON.stringify({
      model: 'meta-llama/llama-4-scout-17b-16e-instruct',
      max_tokens: 256,
      stream: false,
      messages: messages,
    });

    const req = https.request({
      hostname: 'api.groq.com',
      path: '/openai/v1/chat/completions',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + (process.env.GROQ_API_KEY || ''),
        'Content-Length': Buffer.byteLength(body),
      },
    }, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => {
        console.log('Groq raw response:', data.slice(0, 500));
        try {
          const json = JSON.parse(data);
          if (json.error) {
            console.error('Groq API error:', json.error);
            resolve('');
            return;
          }
          const content = json.choices?.[0]?.message?.content || '';
          console.log('Groq content:', content);
          resolve(content);
        } catch (e) {
          console.error('Groq parse error:', e.message);
          console.error('Raw data:', data.slice(0, 500));
          resolve('');
        }
      });
    });

    req.on('error', (e) => { console.error('Gemini req error:', e.message); resolve(''); });
    req.write(body);
    req.end();
  });
}

// ── Browser TTS ───────────────────────────────────────────────────────────
function textToSpeech(text) {
  // Return the clean text — browser TTS handles speaking
  const clean = text.replace(/\[POINT:[^\]]+\]/g, '').trim();
  return Promise.resolve(clean ? '__BROWSER_TTS__:' + clean : null);
}

// ── Main pipeline: transcribe → screenshot → Gemini → TTS ────────────────────
async function processRecording(tmpFile) {
  // Wait for file to be fully written
  let attempts = 0;
  while (!fs.existsSync(tmpFile) && attempts < 10) {
    await new Promise(r => setTimeout(r, 200));
    attempts++;
  }

  if (!fs.existsSync(tmpFile)) {
    console.error('Audio file never appeared:', tmpFile);
    if (overlayWindow) overlayWindow.webContents.send('processing-end');
    return;
  }

  const fileSize = fs.statSync(tmpFile).size;
  console.log('Audio file size:', fileSize, 'bytes');

  if (fileSize < 1000) {
    console.error('Audio file too small — recording failed');
    if (overlayWindow) overlayWindow.webContents.send('processing-end');
    try { fs.unlinkSync(tmpFile); } catch (_) { }
    return;
  }

  if (!overlayWindow) return;

  overlayWindow.webContents.send('processing-start');

  // 1. Transcribe
  const transcript = await transcribeWithGroq(tmpFile);
  console.log('Transcript:', transcript);

  if (!transcript || transcript.trim().length < 2) {
    overlayWindow.webContents.send('processing-end');
    return;
  }

  // 2. Screenshot
  const screenshot = await takeScreenshot();

  // 3. Gemini
  const response = await askGemini(transcript, screenshot);
  console.log('Gemini response:', response);

  if (!response) {
    overlayWindow.webContents.send('processing-end');
    return;
  }

  // Send response directly to UI — it handles [POINT:x,y:label] parsing
  overlayWindow.webContents.send('ai-response', {
    transcript,
    response
  });

  // TTS — speak the response
  const cleanText = response.replace(/\[POINT:[^\]]+\]/g, '').trim();
  const ttsResult = await textToSpeech(cleanText);
  if (ttsResult) {
    overlayWindow.webContents.send('play-audio', ttsResult);
  }
}

// ── Overlay window ───────────────────────────────────────────────────────────
function createOverlay() {
  const { width, height } = screen.getPrimaryDisplay().bounds;

  overlayWindow = new BrowserWindow({
    width, height, x: 0, y: 0,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    focusable: false,
    hasShadow: false,
    show: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  overlayWindow.loadFile('index.html');
  overlayWindow.setIgnoreMouseEvents(true, { forward: true });
  overlayWindow.setAlwaysOnTop(true, 'screen-saver');
  overlayWindow.setVisibleOnAllWorkspaces(true);
}

// ── Tray ─────────────────────────────────────────────────────────────────────
function createTray() {
  const iconPath = path.join(__dirname, 'assets', 'icon.png');
  const icon = fs.existsSync(iconPath)
    ? nativeImage.createFromPath(iconPath)
    : nativeImage.createFromDataURL(
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAC0lEQVQ42mNkAAIAAAoAAggA9gcAAAAASUVORK5CYII='
    );

  tray = new Tray(icon);
  tray.setToolTip('Clicky — Hold Ctrl+Space to talk');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Clicky is listening', enabled: false },
    { label: 'Hold Ctrl+Space to talk', enabled: false },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ]));
}

// ── Push-to-talk setup ───────────────────────────────────────────────────────
function setupPushToTalk() {
  // Keydown — start recording
  globalShortcut.register('Control+Space', () => {
    if (pttDown || isRecording) return;
    pttDown = true;
    isRecording = true;

    const tmpFile = path.join(os.tmpdir(), 'clicky-' + Date.now() + '.wav');
    recordingProcess = startRecording(tmpFile);
    recordingProcess._tmpFile = tmpFile;

    if (overlayWindow) overlayWindow.webContents.send('recording-start');
    console.log('Recording started:', tmpFile);

    // Safety: auto-stop after 10 seconds
    setTimeout(() => {
      if (pttDown) {
        console.log('Auto-stopping recording (10s limit)');
        pttDown = false;
        handleRecordingStop();
      }
    }, 10000);
  });

  // Keyup — stop recording using uiohook-napi
  try {
    const { uIOhook } = require('uiohook-napi');

    uIOhook.on('keyup', (e) => {
      // keycode 57 = Space
      if (e.keycode === 57 && pttDown) {
        pttDown = false;
        handleRecordingStop();
      }
    });

    uIOhook.start();
    console.log('uiohook started — push-to-talk ready');

  } catch (e) {
    console.warn('uiohook not available:', e.message);
    console.warn('Fallback: recording will auto-stop after 5 seconds');

    // Fallback: override the globalShortcut to auto-stop at 5s
    globalShortcut.unregister('Control+Space');
    globalShortcut.register('Control+Space', () => {
      if (pttDown || isRecording) return;
      pttDown = true;
      isRecording = true;

      const tmpFile = path.join(os.tmpdir(), 'clicky-' + Date.now() + '.wav');
      recordingProcess = startRecording(tmpFile);
      recordingProcess._tmpFile = tmpFile;

      if (overlayWindow) overlayWindow.webContents.send('recording-start');

      setTimeout(() => {
        if (pttDown) {
          pttDown = false;
          handleRecordingStop();
        }
      }, 5000);
    });
  }
}

function handleRecordingStop() {
  if (!recordingProcess) return;
  const tmpFile = recordingProcess._tmpFile;
  stopRecording(recordingProcess);
  recordingProcess = null;
  isRecording = false;

  // Wait for SoX to finish writing the file
  setTimeout(() => {
    processRecording(tmpFile).catch((e) => {
      console.error('Pipeline error:', e);
      if (overlayWindow) overlayWindow.webContents.send('processing-end');
    });
  }, 1500);
}

// ── IPC handlers ─────────────────────────────────────────────────────────────
ipcMain.handle('get-screen-size', () => screen.getPrimaryDisplay().bounds);

ipcMain.handle('audio-file-read', (_, filePath) => {
  try {
    const data = fs.readFileSync(filePath);
    const b64 = data.toString('base64');
    try { fs.unlinkSync(filePath); } catch (_) { }
    return b64;
  } catch (e) {
    console.error('Audio read error:', e.message);
    return null;
  }
});

// ── App lifecycle ─────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  createOverlay();

  // Poll mouse position at 60fps and send to overlay
  const mouseTracker = setInterval(() => {
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      const pos = screen.getCursorScreenPoint();
      overlayWindow.webContents.send('mouse-move', pos);
    }
  }, 16);

  // Stop tracker when app quits
  app.on('before-quit', () => clearInterval(mouseTracker));

  createTray();
  setupPushToTalk();
  console.log('Clicky started — hold Ctrl+Space to talk');
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  if (recordingProcess) stopRecording(recordingProcess);
  try {
    const { uIOhook } = require('uiohook-napi');
    uIOhook.stop();
  } catch (_) { }
});

app.on('window-all-closed', (e) => e.preventDefault());
