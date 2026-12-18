// Builds renderer/index.html (desktop, loads core.js) and dist/resonance-web.html (single self-contained file).
const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'renderer');
const tpl = fs.readFileSync(path.join(dir, 'app.src.html'), 'utf8');
const FILES = ['core.js', 'stretch.js', 'looks-midi.js', 'looks-scenes.js', 'looks-nature.js', 'looks-vintage.js', 'looks-audio.js', 'looks-audio2.js', 'looks-audio3.js', 'looks-midi3.js', 'looks-kit.js', 'looks-audio4.js', 'looks-audio5.js', 'looks-midi4.js', 'looks-midi5.js', 'looks-audio6.js', 'looks-midi6.js', 'looks-audio7.js', 'looks-midi7.js', 'looks-audio8.js', 'looks-midi8.js', 'looks-audio9.js', 'looks-midi9.js']; // order matters: the looks register themselves into core
const core = FILES.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
const [headRaw, restRaw] = tpl.split('<!--BODY-->');
// The user manual is embedded so Help works offline in every build (skipped if docs/TonePuppet-manual.html is missing).
const manualPath = path.join(__dirname, 'docs', 'TonePuppet-manual.html');
const manualTag = fs.existsSync(manualPath) ? '<script>window.__MANUAL=' + JSON.stringify(fs.readFileSync(manualPath, 'utf8')).replace(/</g, '\\u003c') + ';</script>' : '';
const tagFile = ['mp3', 'wav', 'ogg', 'm4a'].map((e) => path.join(__dirname, 'assets', 'presspray-tag.' + e)).find((f) => fs.existsSync(f));
const tagMime = { mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4' };
const tagTag = tagFile ? '<script>window.__TAG="data:' + tagMime[path.extname(tagFile).slice(1)] + ';base64,' + fs.readFileSync(tagFile).toString('base64') + '";</script>' : '';
const rest = restRaw ? restRaw.replace('<!--MANUAL-->', () => manualTag + tagTag) : restRaw;
// Fonts: desktop links the bundled files, the standalone file inlines them (works from a double-click, fully offline),
// the published artifact keeps the Google Fonts link because its sandbox only allows that host.
const googleFonts = fs.readFileSync(path.join(dir, 'fonts-google.html'), 'utf8');
const fontCss = fs.readFileSync(path.join(dir, 'fonts', 'fonts.css'), 'utf8');
const inlineFonts = '<style>\n' + fontCss.replace(/url\('([^']+)'\)/g, (_m, f) => "url('data:font/woff2;base64," + fs.readFileSync(path.join(dir, 'fonts', f)).toString('base64') + "')") + '</style>\n';
const headFor = (kind) => headRaw.replace('<!--FONTS-->', kind === 'desktop' ? '<link rel="stylesheet" href="fonts/fonts.css">\n' : kind === 'standalone' ? inlineFonts : googleFonts);
if (!rest) throw new Error('app.src.html is missing the <!--BODY--> marker');

// Desktop: a normal document that loads core.js and the offline-first bridge.
const desktop =
  '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n' +
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' +
  headFor('desktop') +
  '</head>\n<body>\n' +
  rest.replace('<!--CORE-->', FILES.map((f) => '<script src="' + f + '"></script>').join('\n')) +
  '\n</body>\n</html>\n';
fs.writeFileSync(path.join(dir, 'index.html'), desktop);

// Web: one file, core inlined, no doctype/html/head/body so it can be published as-is or wrapped.
const web = headFor('web') + rest.replace('<!--CORE-->', '<script>\n' + core.replace(/<\/script>/g, '<\\/script>') + '\n</script>');
fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist', 'resonance-web.html'), web);

// Standalone version for double-clicking in a browser (wrapped in a normal document).
const standalone =
  '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n' +
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' +
  headFor('standalone') + '</head>\n<body>\n' + rest.replace('<!--CORE-->', '<script>\n' + core.replace(/<\/script>/g, '<\\/script>') + '\n</script>') +
  '\n</body>\n</html>\n';
fs.writeFileSync(path.join(__dirname, 'dist', 'resonance-standalone.html'), standalone);

console.log('built renderer/index.html, dist/resonance-web.html, dist/resonance-standalone.html');
