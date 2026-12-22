/* Figura viva: redesenha a cada cálculo com os números que app.js já calculou. */
(function () {
  'use strict';
  var fig = function (id, inner, box) { var el = document.getElementById(id || 'fig'); if (el) el.innerHTML = '<svg viewBox="0 0 ' + (box || '480 180') + '">' + inner + '</svg>'; };
  var R = function (x, y, w, h, c, r, more) { return '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + Math.max(0, w).toFixed(1) + '" height="' + Math.max(0, h).toFixed(1) + '" rx="' + (r == null ? 6 : Math.min(r, w / 2, h / 2)).toFixed(1) + '" class="' + c + '"' + (more || '') + '/>'; };
  var X = function (x, y, s, c, a) { return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '"' + (c ? ' class="' + c + '"' : '') + (a ? ' text-anchor="' + a + '"' : '') + '>' + s + '</text>'; };
  var nf = function (n, d) { return n.toLocaleString('pt-BR', { maximumFractionDigits: d == null ? 2 : d }); };
  var brl = function (n) { return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); };
  // Planta em escala, com piso quadriculado; ou as quatro paredes abertas lado a lado.
  var P = '<defs><pattern id="tile" width="22" height="22" patternUnits="userSpaceOnUse"><rect width="22" height="22" class="f1"/><path d="M0 22H22V0" fill="none" class="grout" stroke-width="1.6"/></pattern></defs>';
  function room(r) {
    var parts = r ? r.parts.map(function (p) { return r.unit === 'cm' ? { c: p.c / 100, l: p.l / 100, a: p.area } : { c: p.c, l: p.l, a: p.area }; }) : [{ c: 4.2, l: 3, a: 0 }];
    var gap = 30, tw = parts.reduce(function (s, p) { return s + p.c; }, 0), mh = Math.max.apply(null, parts.map(function (p) { return p.l; }));
    var k = Math.min((430 - gap * (parts.length - 1)) / tw, 160 / mh), used = tw * k + gap * (parts.length - 1), x = (480 - used) / 2 + 12, s = P;
    parts.forEach(function (p) {
      var w = Math.max(p.c * k, 6), h = Math.max(p.l * k, 6), y = 24 + (160 - h) / 2;
      s += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="4" ' + (r ? 'fill="url(#tile)"' : 'class="fg"') + '/>';
      if (r) {
        s += X(x + w / 2, y - 8, nf(p.c) + ' m', 'b', 'middle') + '<text class="b" text-anchor="middle" transform="translate(' + (x - 8).toFixed(1) + ' ' + (y + h / 2).toFixed(1) + ') rotate(-90)">' + nf(p.l) + ' m</text>';
        if (w > 110 && h > 40) s += R(x + w / 2 - 50, y + h / 2 - 16, 100, 32, 'fs', 9) + X(x + w / 2, y + h / 2 + 5, nf(p.a) + ' m²', 'd', 'middle');
      }
      x += w + gap;
    });
    fig('fig', '<g>' + s + '</g>', '480 196');
  }
  function walls(r) {
    var c = r ? r.cm : 4, l = r ? r.lm : 3, a = r ? r.am : 2.7, k = Math.min(462 / (2 * (c + l)), 130 / a), h = a * k, x = (480 - 2 * (c + l) * k - 12) / 2, y = 20 + (130 - h) / 2, s = '';
    var ws = [c, l, c, l], x0 = x;
    ws.forEach(function (w, i) { s += R(x, y, w * k, h, r ? (i % 2 ? 'f1' : 'f1b') : 'fg', 3); if (r) s += X(x + w * k / 2, y - 7, nf(w) + ' m', '', 'middle'); x += w * k + 4; });
    if (r && r.abert > 0) {
      var side = Math.sqrt(r.abert), ow = Math.min(side * k, c * k * .9), oh = Math.min(r.abert * k * k / ow, h * .94);
      s += R(x0 + (c * k - ow) / 2, y + h - oh, ow, oh, 'fs', 3) + (ow > 40 ? X(x0 + c * k / 2, y + h - oh / 2 + 5, 'vãos', '', 'middle') : '');
    }
    if (r) s += X(240, y + h + 22, 'altura ' + nf(a) + ' m, área líquida ' + nf(r.areaLiquida) + ' m²', 'b', 'middle');
    fig('fig', '<g>' + s + '</g>', '480 182');
  }
  Kit.onCalc(function (d) { if (d.mode === 'piso') room(d.r); else walls(d.r); });
})();
