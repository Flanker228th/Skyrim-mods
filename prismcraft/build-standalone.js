const fs = require('fs');
const path = require('path');

const root = __dirname;
const files = [
  'src/noise.js', 'src/textures.js', 'src/blocks.js', 'src/world.js',
  'src/player.js', 'src/reactions.js', 'src/audio.js', 'src/hand.js', 'src/mobs.js',
  'src/main.js',
];

let combined = '';
for (const f of files) {
  let code = fs.readFileSync(path.join(root, f), 'utf8');
  code = code
    .split('\n')
    .filter((line) => !/^import .* from ['"].*['"];?$/.test(line.trim()))
    .join('\n')
    .replace(/^export (class|function|const)/gm, '$1');
  combined += `\n// ---- ${f} ----\n${code}\n`;
}

const threeLib = fs.readFileSync(path.join(root, 'vendor/three.min.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

// Pull the <style> block and body UI markup out of index.html.
const styleMatch = html.match(/<style>([\s\S]*?)<\/style>/)[1];
const bodyMatch = html.match(/<body>([\s\S]*?)<script type="importmap">/)[1];

const out = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Prismcraft: Isles of Flux</title>
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' fill='%23161225'/%3E%3Cpolygon points='16,3 27,12 22,29 10,29 5,12' fill='%23b06bff'/%3E%3Cpolygon points='16,3 27,12 16,17' fill='%23d79dff'/%3E%3C/svg%3E" />
  <style>${styleMatch}</style>
</head>
<body>
${bodyMatch}
  <script>${threeLib}</script>
  <script>
(function () {
'use strict';
${combined}
}());
  </script>
</body>
</html>
`;

fs.writeFileSync(path.join(root, 'Prismcraft.html'), out);
console.log('wrote', path.join(root, 'Prismcraft.html'), out.length, 'bytes');
