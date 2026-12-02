function norm(s){return String(s||'').normalize('NFKC').toLowerCase().replace(/[\s\-‐‑–—−]/g,'')}
function matches(q,text,number){if(!number)return String(text||'').toLowerCase().includes(q.toLowerCase());let n=norm(q).match(/\d+$/)?.[0];return !!n&&new RegExp('(^|[^0-9])'+n+'(?![0-9])').test(norm(text))}
function sameId(a,b){return !!a&&!!b&&String(a).replace(/[<>\s]/g,'')===String(b).replace(/[<>\s]/g,'')}
module.exports={matches,sameId};
