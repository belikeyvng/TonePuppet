// Electron main process: window, native save dialogs and the FFmpeg pipe for offline renders.
const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

let ffmpegPath = 'ffmpeg';
try {
  // ffmpeg-static ships a binary; inside a packaged app it is unpacked from the asar archive.
  ffmpegPath = require('ffmpeg-static').replace('app.asar', 'app.asar.unpacked');
} catch (e) { /* fall back to ffmpeg on PATH */ }

let win = null;
let job = null; // { proc, wavPath, outPath, stderr, closed, exit }

function createWindow() {
  win = new BrowserWindow({
    width: 1360, height: 900, minWidth: 900, minHeight: 640,
    backgroundColor: '#0c0b11', title: 'TonePuppet', show: false, icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true,
    },
  });
  win.once('ready-to-show', () => win.show());
  setTimeout(() => { if (win && !win.isDestroyed() && !win.isVisible()) win.show(); }, 4000);
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); // lets the launch sound play with the splash
app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});
app.on('window-all-closed', () => { cleanup(); if (process.platform !== 'darwin') app.quit(); });

function cleanup() {
  if (!job) return;
  try { job.proc.stdin.destroy(); } catch (e) { /* ignore */ }
  try { job.proc.kill('SIGKILL'); } catch (e) { /* ignore */ }
  try { fs.unlinkSync(job.wavPath); } catch (e) { /* ignore */ }
  job = null;
}

const goodDir = (d) => { try { return typeof d === 'string' && d && fs.statSync(d).isDirectory() ? d : ''; } catch (e) { return ''; } };
ipcMain.handle('manual:savePdf', async () => {
  const srcPdf = path.join(__dirname, 'docs', 'TonePuppet-manual.pdf');
  if (!fs.existsSync(srcPdf)) return { ok: false, error: 'The PDF manual is not included in this build.' };
  const r = await dialog.showSaveDialog(win, { defaultPath: 'TonePuppet-manual.pdf', filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (r.canceled || !r.filePath) return { ok: false, cancelled: true };
  try { fs.copyFileSync(srcPdf, r.filePath); return { ok: true, path: r.filePath }; } catch (e) { return { ok: false, error: String(e.message || e) }; }
});

ipcMain.handle('settings:pickFolder', async (_e, cur) => {
  const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'], defaultPath: goodDir(cur) || undefined });
  if (r.canceled || !r.filePaths[0]) return { ok: false, cancelled: true };
  return { ok: true, path: r.filePaths[0] };
});

ipcMain.handle('file:save', async (_e, name, data, dir) => {
  const d = goodDir(dir);
  const r = await dialog.showSaveDialog(win, { defaultPath: d ? path.join(d, path.basename(String(name))) : name });
  if (r.canceled || !r.filePath) return { ok: false, cancelled: true };
  fs.writeFileSync(r.filePath, Buffer.from(data));
  return { ok: true, path: r.filePath };
});

ipcMain.handle('render:start', async (_e, opts, wav) => {
  if (job) cleanup();
  const r = await dialog.showSaveDialog(win, {
    defaultPath: path.join(goodDir(opts.dir) || '', (String(opts.name || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').trim().slice(0, 80) || 'resonance-' + new Date().toISOString().slice(0, 10)) + '.mp4'),
    filters: [{ name: 'MP4 video', extensions: ['mp4'] }],
  });
  if (r.canceled || !r.filePath) return { ok: false, cancelled: true };

  const mute = !!opts.mute || !wav;
  const wavPath = path.join(os.tmpdir(), 'resonance-' + process.pid + '-' + Date.now() + '.wav');
  if (!mute) fs.writeFileSync(wavPath, Buffer.from(wav));
  const fps = String(opts.fps);
  const crf = String(Math.max(10, Math.min(30, Math.round(+opts.crf) || 18)));
  const abr = ([128, 192, 256, 320].includes(+opts.abr) ? +opts.abr : 192) + 'k';
  const args = [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'image2pipe', '-framerate', fps, '-c:v', 'mjpeg', '-i', 'pipe:0',
    ...(mute ? [] : ['-i', wavPath]),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', crf, '-pix_fmt', 'yuv420p', '-r', fps,
    ...(mute ? ['-an'] : ['-c:a', 'aac', '-b:a', abr, '-shortest']),
    '-movflags', '+faststart',
    r.filePath,
  ];
  const proc = spawn(ffmpegPath, args, { stdio: ['pipe', 'ignore', 'pipe'] });
  const j = { proc, wavPath, outPath: r.filePath, stderr: '', closed: false, exit: null, spawnError: null };
  proc.stderr.on('data', (d) => { j.stderr += d.toString(); if (j.stderr.length > 4000) j.stderr = j.stderr.slice(-4000); });
  proc.on('error', (err) => { j.spawnError = err; j.closed = true; });
  proc.on('close', (code) => { j.closed = true; j.exit = code; });
  proc.stdin.on('error', () => { /* surfaced through the next frame call */ });
  job = j;

  // give a missing binary a moment to report itself
  await new Promise((res) => setTimeout(res, 150));
  if (j.spawnError) {
    cleanup();
    return { ok: false, error: 'FFmpeg could not start (' + j.spawnError.code + '). Run "npm install" so ffmpeg-static is present, or install FFmpeg and put it on your PATH.' };
  }
  return { ok: true, path: r.filePath };
});

ipcMain.handle('render:frame', async (_e, buf) => {
  if (!job) return { ok: false, error: 'No render in progress.' };
  if (job.closed) return { ok: false, error: 'FFmpeg stopped: ' + (job.stderr.trim() || 'exit ' + job.exit) };
  const ok = job.proc.stdin.write(Buffer.from(buf));
  if (!ok) await new Promise((res) => job.proc.stdin.once('drain', res));
  return { ok: true };
});

ipcMain.handle('render:finish', async () => {
  if (!job) return { ok: false, error: 'No render in progress.' };
  const j = job;
  await new Promise((res) => {
    if (j.closed) return res();
    j.proc.once('close', res);
    j.proc.stdin.end();
  });
  try { fs.unlinkSync(j.wavPath); } catch (e) { /* ignore */ }
  job = null;
  if (j.exit !== 0) return { ok: false, error: j.stderr.trim() || 'FFmpeg exited with code ' + j.exit };
  return { ok: true, path: j.outPath };
});

ipcMain.handle('file:reveal', async (_e, p) => { try { if (typeof p === 'string' && fs.existsSync(p)) { shell.showItemInFolder(p); return { ok: true }; } } catch (e) { /* ignore */ } return { ok: false }; });
ipcMain.handle('file:open', async (_e, p) => { try { if (typeof p === 'string' && fs.existsSync(p)) { const err = await shell.openPath(p); return { ok: !err, error: err || undefined }; } } catch (e) { /* ignore */ } return { ok: false }; });

ipcMain.handle('render:cancel', async () => {
  if (job) {
    const out = job.outPath;
    cleanup();
    try { fs.unlinkSync(out); } catch (e) { /* partial file may not exist */ }
  }
  return { ok: true };
});
