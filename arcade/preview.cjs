// Inline the same resources as a standalone game, including its shared route
// controls and artwork. Preview progress stays in memory for the current tab.
const fs = require('node:fs');
const path = require('node:path');

function buildPreview(root, { aspect = '16:9', sizing = '' } = {}) {
  const read = (file, encoding = 'utf8') => fs.readFileSync(path.resolve(root, file), encoding);
  const scripts = [];
  const html = read('index.html')
    .replace(
      '<meta charset="utf-8">',
      '<meta charset="utf-8"><meta name="conductor-theme" content="none"><meta name="conductor-embed-aspect" content="' +
        aspect +
        '">',
    )
    .replace(/<link rel="icon"[^>]+>/, '')
    .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, file) => '<style>' + read(file) + '</style>')
    .replace('</head>', () => '<style>' + sizing + '</style></head>')
    .replace(/src="([^"]+\.jpg)"/g, (_, file) => 'src="data:image/jpeg;base64,' + read(file, 'base64') + '"')
    .replace(/<a class="brand" href="[^"]+"/, '<span class="brand"')
    .replace('</a>', '</span>')
    .replace(/<script src="([^"]+)" defer><\/script>/g, (_, file) => {
      if (file !== '../arcade/game.js')
        scripts.push(read(file).replace(/\blocalStorage\b/g, 'previewStorage'));
      return '';
    })
    .replace(
      '</body>',
      () =>
        '<script>const previewStorage={getItem:()=>null,setItem:()=>{}};\n' +
        scripts.join('\n') +
        '</script></body>',
    );
  const destination = path.resolve(root, '../.context/artifacts', path.basename(root), 'index.html');
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, html);
  console.log('Built', destination);
}

module.exports = buildPreview;
