// online-shim.js — serve as fontes e o manifold.wasm a partir das cópias em base64 (.b64.txt)
(function () {
  const orig = window.fetch.bind(window), re = /\.(ttf|otf|wasm)$/i;
  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : (input instanceof URL ? input.href : (input && input.url) || '');
    const limpo = url.split('?')[0].split('#')[0], m = limpo.match(re);
    if (!m) return orig(input, init);
    return orig(limpo + '.b64.txt').then(r => { if (!r.ok) throw new Error('Falta ' + limpo); return r.text(); }).then(t => {
      const bin = atob(t.trim()), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      return new Response(u8, { status: 200, headers: { 'Content-Type': m[1].toLowerCase() === 'wasm' ? 'application/wasm' : 'font/ttf' } });
    });
  };
})();
