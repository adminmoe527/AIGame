// Bundles the game into one self-contained file: dist/threshold.html (CSS and JS inlined; body-level markup only,
// so it can be opened directly or embedded by a host that supplies its own document skeleton).
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const between = (a, b) => html.slice(html.indexOf(a) + a.length, html.indexOf(b));
const lib = '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>\n'; // hosted build loads three.js from the CDN
const scripts = [...html.replace(/<!--LIB-->[\s\S]*?<!--\/LIB-->/, '').matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => fs.readFileSync(path.join(root, m[1]), 'utf8'));
const out = between('<!--HEAD-->', '<!--/HEAD-->').trim() + '\n<style>\n' + fs.readFileSync(path.join(root, 'css/style.css'), 'utf8') + '</style>\n' +
  between('<!--APP-->', '<!--/APP-->').trim() + '\n' + lib + '<script>\n' + scripts.join('\n').replace(/<\/script/g, '<\\/script') + '\n</script>\n';
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/threshold.html'), out);
console.log('dist/threshold.html', (out.length / 1024).toFixed(0) + ' KB');
