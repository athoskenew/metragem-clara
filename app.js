(function () {
  var MAX_TRECHOS = 10;
  var state = {
    mode: 'piso',
    unit: 'm',
    trechos: [{ c: '', l: '' }],
    margem: '',
    rendCaixa: '',
    pComp: '',
    pLarg: '',
    pAlt: '',
    pAbert: '0',
    pDemaos: '2',
    pRend: ''
  };

  function parseDec(raw) {
    var s = String(raw == null ? '' : raw).trim();
    if (s === '') return { empty: true, ok: true, val: null };
    if (s.indexOf(',') !== -1 && s.indexOf('.') !== -1) return { empty: false, ok: false, val: null };
    var norm = s.replace(',', '.');
    if (!/^-?\d+(?:\.\d+)?$/.test(norm)) return { empty: false, ok: false, val: null };
    var n = Number(norm);
    if (!isFinite(n)) return { empty: false, ok: false, val: null };
    return { empty: false, ok: true, val: n };
  }

  function fmt(n, maxDec) {
    return n.toLocaleString('pt-BR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: maxDec == null ? 2 : maxDec
    });
  }

  function toMeters(v, unit) {
    return unit === 'cm' ? v / 100 : v;
  }

  function maxDim(unit) {
    return unit === 'cm' ? 100000 : 1000;
  }

  function calcPiso(st) {
    var errors = [];
    var unit = st.unit;
    var limit = maxDim(unit);
    var totalM2 = 0;
    var parts = [];
    var hasAny = false;

    for (var i = 0; i < st.trechos.length; i++) {
      var t = st.trechos[i];
      var pc = parseDec(t.c);
      var pl = parseDec(t.l);
      if (pc.empty && pl.empty) {
        if (i === 0 && st.trechos.length === 1) {
          return { status: 'empty' };
        }
        continue;
      }
      hasAny = true;
      if (!pc.ok || pc.empty || pc.val <= 0 || pc.val > limit) {
        errors.push({ field: 'c-' + i, msg: 'Informe um comprimento válido (> 0 e até ' + fmt(limit, 0) + ' ' + unit + ').' });
      }
      if (!pl.ok || pl.empty || pl.val <= 0 || pl.val > limit) {
        errors.push({ field: 'l-' + i, msg: 'Informe uma largura válida (> 0 e até ' + fmt(limit, 0) + ' ' + unit + ').' });
      }
      if (pc.ok && !pc.empty && pc.val > 0 && pc.val <= limit && pl.ok && !pl.empty && pl.val > 0 && pl.val <= limit) {
        var area = unit === 'cm' ? (pc.val * pl.val) / 10000 : (pc.val * pl.val);
        totalM2 += area;
        parts.push({ c: pc.val, l: pl.val, area: area });
      }
    }

    if (!hasAny) return { status: 'empty' };

    var pm = parseDec(st.margem);
    var margem = 0;
    if (!pm.empty) {
      if (!pm.ok || pm.val < 0 || pm.val > 50) {
        errors.push({ field: 'margem', msg: 'A margem deve ficar entre 0% e 50%.' });
      } else {
        margem = pm.val;
      }
    }

    var pr = parseDec(st.rendCaixa);
    var rendCaixa = null;
    if (!pr.empty) {
      if (!pr.ok || pr.val <= 0 || pr.val > 1000) {
        errors.push({ field: 'rendCaixa', msg: 'Informe um rendimento por embalagem positivo (m²/caixa).' });
      } else {
        rendCaixa = pr.val;
      }
    }

    if (errors.length > 0) return { status: 'error', errors: errors };

    var areaComMargem = totalM2 * (1 + margem / 100);
    var caixas = null;
    var cobertura = null;
    var sobra = null;
    if (rendCaixa !== null) {
      caixas = Math.ceil(areaComMargem / rendCaixa);
      cobertura = caixas * rendCaixa;
      sobra = cobertura - areaComMargem;
    }

    return {
      status: 'ok',
      unit: unit,
      parts: parts,
      totalM2: totalM2,
      margem: margem,
      hasMargem: !pm.empty,
      areaComMargem: areaComMargem,
      rendCaixa: rendCaixa,
      caixas: caixas,
      cobertura: cobertura,
      sobra: sobra
    };
  }

  function calcParede(st) {
    var errors = [];
    var unit = st.unit;
    var limit = maxDim(unit);
    var pc = parseDec(st.pComp);
    var pl = parseDec(st.pLarg);
    var pa = parseDec(st.pAlt);
    var pab = parseDec(st.pAbert);
    var pd = parseDec(st.pDemaos);
    var pr = parseDec(st.pRend);

    if (pc.empty && pl.empty && pa.empty) return { status: 'empty' };

    if (!pc.ok || pc.empty || pc.val <= 0 || pc.val > limit) {
      errors.push({ field: 'p-comp', msg: 'Informe o comprimento (> 0 e até ' + fmt(limit, 0) + ' ' + unit + ').' });
    }
    if (!pl.ok || pl.empty || pl.val <= 0 || pl.val > limit) {
      errors.push({ field: 'p-larg', msg: 'Informe a largura (> 0 e até ' + fmt(limit, 0) + ' ' + unit + ').' });
    }
    if (!pa.ok || pa.empty || pa.val <= 0 || pa.val > limit) {
      errors.push({ field: 'p-alt', msg: 'Informe a altura das paredes (> 0 e até ' + fmt(limit, 0) + ' ' + unit + ').' });
    }

    var abert = 0;
    if (!pab.empty) {
      if (!pab.ok || pab.val < 0) {
        errors.push({ field: 'p-abert', msg: 'A área de portas e janelas não pode ser negativa.' });
      } else {
        abert = pab.val;
      }
    }

    var demaos = null;
    if (!pd.empty) {
      if (!pd.ok || pd.val < 1 || pd.val > 10 || Math.floor(pd.val) !== pd.val) {
        errors.push({ field: 'p-demaos', msg: 'Informe demãos como número inteiro de 1 a 10.' });
      } else {
        demaos = pd.val;
      }
    }

    var rend = null;
    if (!pr.empty) {
      if (!pr.ok || pr.val <= 0 || pr.val > 1000) {
        errors.push({ field: 'p-rend', msg: 'Informe o rendimento da tinta (> 0 m²/L por demão).' });
      } else {
        rend = pr.val;
      }
    }

    if (errors.length > 0) return { status: 'error', errors: errors };

    var cm = toMeters(pc.val, unit);
    var lm = toMeters(pl.val, unit);
    var am = toMeters(pa.val, unit);
    var areaBruta = 2 * (cm + lm) * am;

    if (abert > areaBruta) {
      return {
        status: 'error',
        errors: [{ field: 'p-abert', msg: 'As aberturas (' + fmt(abert, 2) + ' m²) não podem superar a área bruta (' + fmt(areaBruta, 2) + ' m²).' }]
      };
    }

    var areaLiquida = areaBruta - abert;
    var litros = null;
    if (demaos !== null && rend !== null) {
      litros = (areaLiquida * demaos) / rend;
    }

    return {
      status: 'ok',
      cm: cm,
      lm: lm,
      am: am,
      areaBruta: areaBruta,
      abert: abert,
      areaLiquida: areaLiquida,
      demaos: demaos,
      rend: rend,
      litros: litros
    };
  }

  // Export para testes em Node.js sem afetar o navegador
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { parseDec: parseDec, calcPiso: calcPiso, calcParede: calcParede };
    return;
  }

  var btnPiso = document.getElementById('modo-piso');
  var btnParede = document.getElementById('modo-parede');
  var btnM = document.getElementById('unit-m');
  var btnCm = document.getElementById('unit-cm');
  var secPiso = document.getElementById('sec-piso');
  var secParede = document.getElementById('sec-parede');
  var trechosWrap = document.getElementById('trechos-wrap');
  var btnAddTrecho = document.getElementById('add-trecho');
  var btnExemplo = document.getElementById('btn-exemplo');
  var btnLimpar = document.getElementById('btn-limpar');
  var resBox = document.getElementById('resultado');

  function updateUnitLabels() {
    var els = document.querySelectorAll('.u-label');
    for (var i = 0; i < els.length; i++) els[i].textContent = state.unit;
  }

  function renderTrechos() {
    trechosWrap.innerHTML = '';
    for (var i = 0; i < state.trechos.length; i++) {
      (function (idx) {
        var t = state.trechos[idx];
        var box = document.createElement('div');
        box.className = 'trecho-card';

        var head = document.createElement('div');
        head.className = 'trecho-head';
        var title = document.createElement('span');
        title.className = 'trecho-label';
        title.textContent = state.trechos.length > 1 ? 'Trecho ' + (idx + 1) : 'Medidas do cômodo';
        head.appendChild(title);

        if (state.trechos.length > 1) {
          var rm = document.createElement('button');
          rm.type = 'button';
          rm.className = 'btn-remove';
          rm.textContent = 'Remover trecho ' + (idx + 1);
          rm.addEventListener('click', function () {
            state.trechos.splice(idx, 1);
            renderTrechos();
            renderResult();
          });
          head.appendChild(rm);
        }
        box.appendChild(head);

        var row = document.createElement('div');
        row.className = 'field-row';

        var f1 = document.createElement('div');
        f1.className = 'field';
        f1.innerHTML =
          '<label for="c-' + idx + '">Comprimento (<span class="u-label">' + state.unit + '</span>)</label>' +
          '<input id="c-' + idx + '" type="text" inputmode="decimal" autocomplete="off" placeholder="' + (state.unit === 'cm' ? 'Ex.: 320' : 'Ex.: 3,20') + '" aria-describedby="err-c-' + idx + '">' +
          '<span id="err-c-' + idx + '" class="field-err"></span>';
        var inpC = f1.querySelector('input');
        inpC.value = t.c;
        inpC.addEventListener('input', function () {
          state.trechos[idx].c = inpC.value;
          renderResult();
        });

        var f2 = document.createElement('div');
        f2.className = 'field';
        f2.innerHTML =
          '<label for="l-' + idx + '">Largura (<span class="u-label">' + state.unit + '</span>)</label>' +
          '<input id="l-' + idx + '" type="text" inputmode="decimal" autocomplete="off" placeholder="' + (state.unit === 'cm' ? 'Ex.: 450' : 'Ex.: 4,50') + '" aria-describedby="err-l-' + idx + '">' +
          '<span id="err-l-' + idx + '" class="field-err"></span>';
        var inpL = f2.querySelector('input');
        inpL.value = t.l;
        inpL.addEventListener('input', function () {
          state.trechos[idx].l = inpL.value;
          renderResult();
        });

        row.appendChild(f1);
        row.appendChild(f2);
        box.appendChild(row);
        trechosWrap.appendChild(box);
      })(i);
    }
    btnAddTrecho.hidden = state.trechos.length >= MAX_TRECHOS;
  }

  function clearErrors() {
    var errs = document.querySelectorAll('.field-err');
    for (var i = 0; i < errs.length; i++) errs[i].textContent = '';
    var invs = document.querySelectorAll('input[aria-invalid="true"]');
    for (var j = 0; j < invs.length; j++) invs[j].removeAttribute('aria-invalid');
  }

  function showErrors(errors) {
    for (var i = 0; i < errors.length; i++) {
      var e = errors[i];
      var errEl = document.getElementById('err-' + e.field);
      var inpEl = document.getElementById(e.field);
      if (errEl) errEl.textContent = e.msg;
      if (inpEl) inpEl.setAttribute('aria-invalid', 'true');
    }
  }

  function renderResult() {
    clearErrors();
    if (state.mode === 'piso') {
      var r = calcPiso(state);
      if (r.status === 'empty') {
        resBox.innerHTML =
          '<h2 class="result-title">Resultado da área e piso</h2>' +
          '<p class="empty-msg">Informe comprimento e largura para ver a área em m². Preencha margem e rendimento por caixa se quiser estimar embalagens.</p>';
        return;
      }
      if (r.status === 'error') {
        showErrors(r.errors);
        resBox.innerHTML =
          '<h2 class="result-title">Confira os campos destacados</h2>' +
          '<p class="empty-msg">' + r.errors[0].msg + '</p>';
        return;
      }

      var expr = r.parts.map(function (p) {
        return r.unit === 'cm'
          ? '(' + fmt(p.c, 2) + ' × ' + fmt(p.l, 2) + ') ÷ 10.000 = ' + fmt(p.area, 2) + ' m²'
          : fmt(p.c, 2) + ' × ' + fmt(p.l, 2) + ' = ' + fmt(p.area, 2) + ' m²';
      }).join(' + ');

      var rows = '<li><span>Área geométrica total</span><strong>' + fmt(r.totalM2, 2) + ' m²</strong></li>';
      if (r.hasMargem) {
        rows += '<li><span>Com margem de ' + fmt(r.margem, 2) + '%</span><strong>' + fmt(r.areaComMargem, 3) + ' m²</strong></li>';
      }
      if (r.caixas !== null) {
        rows += '<li><span>Embalagens estimadas (teto)</span><strong>' + r.caixas + (r.caixas === 1 ? ' caixa' : ' caixas') + '</strong></li>';
        rows += '<li><span>Cobertura nominal comprada</span><strong>' + fmt(r.cobertura, 2) + ' m²</strong></li>';
        rows += '<li><span>Sobra matemática nominal</span><strong>' + fmt(r.sobra, 3) + ' m²</strong></li>';
      }

      var headline = r.caixas !== null
        ? r.caixas + (r.caixas === 1 ? ' caixa' : ' caixas') + ' (' + fmt(r.areaComMargem, 2) + ' m²)'
        : fmt(r.hasMargem ? r.areaComMargem : r.totalM2, 2) + ' m²';

      resBox.innerHTML =
        '<h2 class="result-title">Resultado — Piso</h2>' +
        '<div class="result-main">' + headline + '</div>' +
        '<ul class="result-list">' + rows + '</ul>' +
        '<div class="formula-box">Conta: ' + expr + (r.hasMargem ? ' | × ' + fmt(1 + r.margem / 100, 4) : '') + (r.caixas !== null ? ' | teto(' + fmt(r.areaComMargem, 3) + ' ÷ ' + fmt(r.rendCaixa, 2) + ') = ' + r.caixas : '') + '</div>' +
        '<div class="limits-note">Estimativa matemática com base nas medidas e no rendimento informados. Confirme margem para recortes, lote e paginação com o fabricante ou instalador.</div>';
    } else {
      var rp = calcParede(state);
      if (rp.status === 'empty') {
        resBox.innerHTML =
          '<h2 class="result-title">Resultado — Paredes e tinta</h2>' +
          '<p class="empty-msg">Informe comprimento, largura e altura do cômodo para calcular a área pintável. Preencha demãos e rendimento do rótulo para estimar litros.</p>';
        return;
      }
      if (rp.status === 'error') {
        showErrors(rp.errors);
        resBox.innerHTML =
          '<h2 class="result-title">Confira os campos destacados</h2>' +
          '<p class="empty-msg">' + rp.errors[0].msg + '</p>';
        return;
      }

      var pRows =
        '<li><span>Área bruta (4 paredes)</span><strong>' + fmt(rp.areaBruta, 2) + ' m²</strong></li>' +
        '<li><span>Portas e janelas descontadas</span><strong>' + fmt(rp.abert, 2) + ' m²</strong></li>' +
        '<li><span>Área líquida pintável</span><strong>' + fmt(rp.areaLiquida, 2) + ' m²</strong></li>';
      if (rp.litros !== null) {
        pRows += '<li><span>Litros estimados (' + rp.demaos + (rp.demaos === 1 ? ' demão' : ' demãos') + ')</span><strong>' + fmt(rp.litros, 2) + ' L</strong></li>';
      }

      var pHead = rp.litros !== null
        ? fmt(rp.litros, 2) + ' L (' + fmt(rp.areaLiquida, 2) + ' m²)'
        : fmt(rp.areaLiquida, 2) + ' m² líquidos';

      var pExpr = '2 × (' + fmt(rp.cm, 2) + ' + ' + fmt(rp.lm, 2) + ') × ' + fmt(rp.am, 2) + ' = ' + fmt(rp.areaBruta, 2) + ' m² − ' + fmt(rp.abert, 2) + ' m² = ' + fmt(rp.areaLiquida, 2) + ' m²';
      if (rp.litros !== null) {
        pExpr += ' | ' + fmt(rp.areaLiquida, 2) + ' × ' + rp.demaos + ' ÷ ' + fmt(rp.rend, 2) + ' = ' + fmt(rp.litros, 3) + ' L';
      }

      resBox.innerHTML =
        '<h2 class="result-title">Resultado — Paredes e tinta</h2>' +
        '<div class="result-main">' + pHead + '</div>' +
        '<ul class="result-list">' + pRows + '</ul>' +
        '<div class="formula-box">Conta: ' + pExpr + '</div>' +
        '<div class="limits-note">Considera 4 paredes retangulares da mesma altura. Não inclui teto, textura, absorção, diluição ou perdas. Consulte o rótulo da tinta e veja <a href="/como-calcular-metros-quadrados-de-parede/">como medir paredes</a>.</div>';
    }
  }

  function setMode(m) {
    state.mode = m;
    btnPiso.setAttribute('aria-pressed', m === 'piso' ? 'true' : 'false');
    btnParede.setAttribute('aria-pressed', m === 'parede' ? 'true' : 'false');
    secPiso.hidden = m !== 'piso';
    secParede.hidden = m !== 'parede';
    renderResult();
  }

  function setUnit(u) {
    state.unit = u;
    btnM.setAttribute('aria-pressed', u === 'm' ? 'true' : 'false');
    btnCm.setAttribute('aria-pressed', u === 'cm' ? 'true' : 'false');
    updateUnitLabels();
    renderTrechos();
    renderResult();
  }

  btnPiso.addEventListener('click', function () { setMode('piso'); });
  btnParede.addEventListener('click', function () { setMode('parede'); });
  btnM.addEventListener('click', function () { setUnit('m'); });
  btnCm.addEventListener('click', function () { setUnit('cm'); });

  btnAddTrecho.addEventListener('click', function () {
    if (state.trechos.length < MAX_TRECHOS) {
      state.trechos.push({ c: '', l: '' });
      renderTrechos();
    }
  });

  var mapBind = [
    ['margem', 'margem'],
    ['rendCaixa', 'rendCaixa'],
    ['p-comp', 'pComp'],
    ['p-larg', 'pLarg'],
    ['p-alt', 'pAlt'],
    ['p-abert', 'pAbert'],
    ['p-demaos', 'pDemaos'],
    ['p-rend', 'pRend']
  ];
  mapBind.forEach(function (pair) {
    var el = document.getElementById(pair[0]);
    if (el) {
      el.addEventListener('input', function () {
        state[pair[1]] = el.value;
        renderResult();
      });
    }
  });

  btnExemplo.addEventListener('click', function () {
    if (state.mode === 'piso') {
      state.unit = 'm';
      state.trechos = [{ c: '3,60', l: '4,20' }];
      state.margem = '10';
      state.rendCaixa = '2,20';
      document.getElementById('margem').value = '10';
      document.getElementById('rendCaixa').value = '2,20';
      setUnit('m');
    } else {
      state.unit = 'm';
      state.pComp = '4';
      state.pLarg = '3';
      state.pAlt = '2,70';
      state.pAbert = '2,88';
      state.pDemaos = '2';
      state.pRend = '10';
      document.getElementById('p-comp').value = '4';
      document.getElementById('p-larg').value = '3';
      document.getElementById('p-alt').value = '2,70';
      document.getElementById('p-abert').value = '2,88';
      document.getElementById('p-demaos').value = '2';
      document.getElementById('p-rend').value = '10';
      setUnit('m');
    }
  });

  btnLimpar.addEventListener('click', function () {
    if (state.mode === 'piso') {
      state.trechos = [{ c: '', l: '' }];
      state.margem = '';
      state.rendCaixa = '';
      document.getElementById('margem').value = '';
      document.getElementById('rendCaixa').value = '';
      renderTrechos();
    } else {
      state.pComp = '';
      state.pLarg = '';
      state.pAlt = '';
      state.pAbert = '0';
      state.pDemaos = '2';
      state.pRend = '';
      document.getElementById('p-comp').value = '';
      document.getElementById('p-larg').value = '';
      document.getElementById('p-alt').value = '';
      document.getElementById('p-abert').value = '0';
      document.getElementById('p-demaos').value = '2';
      document.getElementById('p-rend').value = '';
    }
    renderResult();
  });

  renderTrechos();
  renderResult();
})();
