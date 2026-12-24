'use strict';

/* ===== Funções puras de cálculo (testáveis fora do navegador) ===== */

// TMB por Mifflin-St Jeor, arredondada para cima (como no original)
function calcularTMB(sexo, peso, altura, idade) {
  var ajusteSexo = (sexo === 'mulher') ? -161 : 5;
  return Math.ceil((10 * peso) + (6.25 * altura) - (5 * idade) + ajusteSexo);
}

// Ajuste diário pelo ritmo: 1 kg ≈ 7000 kcal; ritmo kg/semana -> kcal/dia
// (0,25 kg/semana = 250 kcal/dia; 0,5 = 500; 0,75 = 750; 1 = 1000)
function ajustePorRitmo(meta, ritmo) {
  if (meta === 'manter') return 0;
  var kcalDia = Math.round(ritmo * 7000 / 7);
  return (meta === 'perder') ? -kcalDia : kcalDia;
}

function calcularIMC(peso, alturaCm) {
  var m = alturaCm / 100;
  return peso / (m * m);
}

function classificarIMC(imc) {
  if (imc < 18.5) return 'Abaixo do peso';
  if (imc < 25) return 'Peso saudável';
  if (imc < 30) return 'Sobrepeso';
  if (imc < 35) return 'Obesidade grau I';
  if (imc < 40) return 'Obesidade grau II';
  return 'Obesidade grau III';
}

function faixaPesoSaudavel(alturaCm) {
  var m = alturaCm / 100;
  return { min: 18.5 * m * m, max: 24.9 * m * m };
}

// Distribui o total pelos percentuais somando exatamente o total
// (método do maior resto). Percentuais são normalizados se não somarem 100.
function distribuirRefeicoes(total, percentuais) {
  var soma = percentuais.reduce(function (a, b) { return a + b; }, 0);
  if (soma <= 0) return percentuais.map(function () { return 0; });
  var exatos = percentuais.map(function (p) { return total * p / soma; });
  var pisos = exatos.map(function (v) { return Math.floor(v); });
  var resto = total - pisos.reduce(function (a, b) { return a + b; }, 0);
  var ordem = exatos.map(function (v, i) { return { i: i, frac: v - Math.floor(v) }; })
    .sort(function (a, b) { return b.frac - a.frac; });
  for (var k = 0; k < resto; k++) pisos[ordem[k % ordem.length].i]++;
  return pisos;
}

// Distribuição padrão das refeições quando nenhuma está fixada (soma 100)
var PESOS_PADRAO_REFEICOES = [21, 33, 15, 31];

// Distribui a meta entre as refeições respeitando as kcal fixadas.
// - Refeição fixada mantém o valor; as livres dividem o restante na
//   proporção padrão (21/33/15/31), somando exatamente a meta.
// - Se a soma das fixadas passar da meta, as livres vão a zero e as
//   fixadas são reduzidas proporcionalmente para fechar a meta
//   (o excedente é devolvido para a tela avisar). Sem valor negativo.
// - Se todas estiverem fixadas somando diferente da meta, os valores
//   são ajustados proporcionalmente para fechar a meta.
// Devolve valores inteiros somando a meta e o percentual que cada
// refeição representa da meta (1 casa decimal; a soma exibida pode
// fechar em 99,9% ou 100,1% pelo arredondamento de cada um).
function distribuirRefeicoesFixadas(total, fixadas, pesosPadrao) {
  var pesos = pesosPadrao || PESOS_PADRAO_REFEICOES;
  total = Math.max(0, Math.round(total) || 0);
  var fix = fixadas.map(function (v) {
    return (v === null || v === undefined || isNaN(v) || v < 0)
      ? null : Math.round(v);
  });
  var somaFixadas = fix.reduce(function (a, v) { return a + (v || 0); }, 0);
  var livres = [];
  fix.forEach(function (v, i) { if (v === null) livres.push(i); });
  var valores = fix.map(function () { return 0; });
  var ajustado = false;

  if (total > 0) {
    if (somaFixadas > total) {
      // Excedente: livres zeradas, fixadas reduzidas proporcionalmente
      valores = distribuirRefeicoes(total, fix.map(function (v) { return v || 0; }));
      ajustado = true;
    } else if (livres.length === 0) {
      if (somaFixadas === total) {
        valores = fix.slice();
      } else if (somaFixadas > 0) {
        valores = distribuirRefeicoes(total, fix);
        ajustado = true;
      } else {
        valores = distribuirRefeicoes(total, pesos);
        ajustado = true;
      }
    } else {
      fix.forEach(function (v, i) { if (v !== null) valores[i] = v; });
      var restante = total - somaFixadas;
      var pesosLivres = livres.map(function (i) { return pesos[i]; });
      var parteLivre = distribuirRefeicoes(restante, pesosLivres);
      livres.forEach(function (idx, k) { valores[idx] = parteLivre[k]; });
    }
  } else if (somaFixadas > 0) {
    ajustado = true;
  }

  // Percentual de cada refeição sobre a meta, arredondado a 1 casa
  var percentuais = valores.map(function (v) {
    return total > 0 ? Math.round(v * 1000 / total) / 10 : 0;
  });

  return {
    valores: valores,
    percentuais: percentuais,
    somaFixadas: somaFixadas,
    excedente: Math.max(0, somaFixadas - total),
    diferencaFixadas: somaFixadas - total,
    todasFixadas: livres.length === 0,
    ajustado: ajustado
  };
}

// Tempo até o peso alvo, em semanas (null se não fizer sentido)
function semanasAteAlvo(peso, pesoAlvo, meta, ritmo) {
  if (!pesoAlvo || meta === 'manter' || ritmo <= 0) return null;
  var diff = (meta === 'perder') ? (peso - pesoAlvo) : (pesoAlvo - peso);
  if (diff <= 0) return null;
  return diff / ritmo;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    calcularTMB: calcularTMB, ajustePorRitmo: ajustePorRitmo,
    calcularIMC: calcularIMC, classificarIMC: classificarIMC,
    faixaPesoSaudavel: faixaPesoSaudavel,
    distribuirRefeicoes: distribuirRefeicoes,
    distribuirRefeicoesFixadas: distribuirRefeicoesFixadas,
    PESOS_PADRAO_REFEICOES: PESOS_PADRAO_REFEICOES,
    semanasAteAlvo: semanasAteAlvo
  };
}

/* ===== Interface (só no navegador) ===== */
if (typeof document !== 'undefined') {
  var CAMPOS = ['sexo', 'idade', 'peso', 'altura', 'atividade', 'meta', 'ritmo',
    'pesoAlvo'];
  // Refeições: campo de kcal editável, percentual exibido e botão de desfixar
  var REFEICOES = [
    { kcal: 'kcalCafe', pct: 'pctCafeValor', desfixar: 'desfixarCafe' },
    { kcal: 'kcalAlmoco', pct: 'pctAlmocoValor', desfixar: 'desfixarAlmoco' },
    { kcal: 'kcalLanche', pct: 'pctLancheValor', desfixar: 'desfixarLanche' },
    { kcal: 'kcalJantar', pct: 'pctJantarValor', desfixar: 'desfixarJantar' }
  ];
  // Kcal fixadas por refeição (null = livre, segue a distribuição padrão)
  var refeicoesFixadas = [null, null, null, null];
  var CHAVE_DADOS = 'calculadora-calorias-dados';
  var CHAVE_HISTORICO = 'calculadora-calorias-historico-peso';
  var ultimoResumo = '';

  function el(id) { return document.getElementById(id); }
  function fmt(n, casas) {
    return n.toLocaleString('pt-BR', {
      minimumFractionDigits: casas || 0, maximumFractionDigits: casas || 0
    });
  }

  function salvarDados() {
    try {
      var dados = {};
      CAMPOS.forEach(function (id) { dados[id] = el(id).value; });
      dados.refeicoesFixadas = refeicoesFixadas;
      localStorage.setItem(CHAVE_DADOS, JSON.stringify(dados));
    } catch (e) { /* localStorage indisponível: segue sem salvar */ }
  }

  function restaurarDados() {
    try {
      var dados = JSON.parse(localStorage.getItem(CHAVE_DADOS) || 'null');
      if (!dados) return;
      CAMPOS.forEach(function (id) {
        if (dados[id] !== undefined && dados[id] !== '') el(id).value = dados[id];
      });
      if (Array.isArray(dados.refeicoesFixadas)) {
        refeicoesFixadas = [0, 1, 2, 3].map(function (i) {
          var v = dados.refeicoesFixadas[i];
          return (typeof v === 'number' && isFinite(v) && v >= 0)
            ? Math.round(v) : null;
        });
      }
    } catch (e) { /* ignora dados inválidos */ }
  }

  function validar(idade, peso, altura) {
    var erros = [];
    if (!idade || idade < 5 || idade > 110) erros.push('idade entre 5 e 110 anos');
    if (!peso || peso < 20 || peso > 400) erros.push('peso entre 20 e 400 kg');
    if (!altura || altura < 80 || altura > 250) erros.push('altura entre 80 e 250 cm');
    return erros;
  }

  // Almoço/jantar: gramas de arroz, feijão e carne como no original
  // (19,09%, 13,63% e 18,18% das kcal da refeição, arredondado para cima)
  function detalhesPrato(kcal) {
    var arroz = Math.ceil(kcal * 0.1909);
    var feijao = Math.ceil(kcal * 0.1363);
    var carne = Math.ceil(kcal * 0.1818);
    return {
      texto: '<strong>Arroz:</strong> ' + arroz + ' g<br>' +
        '<strong>Feijão:</strong> ' + feijao + ' g<br>' +
        '<strong>Carne:</strong> ' + carne + ' g',
      arroz: arroz, feijao: feijao, carne: carne
    };
  }

  function calcular(forcarRefeicoes) {
    var sexo = el('sexo').value;
    var idade = parseFloat(el('idade').value);
    var peso = parseFloat(el('peso').value);
    var altura = parseFloat(el('altura').value);
    var fator = parseFloat(el('atividade').value);
    var meta = el('meta').value;
    var ritmo = parseFloat(el('ritmo').value);
    var pesoAlvo = parseFloat(el('pesoAlvo').value);

    el('ritmo').disabled = (meta === 'manter');
    el('ritmoHint').textContent = (meta === 'manter')
      ? 'Sem ritmo: meta é manter o peso.'
      : 'Equivale a ' + fmt(Math.abs(ajustePorRitmo(meta, ritmo))) + ' kcal/dia de ' +
        (meta === 'perder' ? 'déficit.' : 'superávit.');

    var erros = validar(idade, peso, altura);
    if (erros.length) {
      el('erro').textContent = 'Confira: ' + erros.join('; ') + '.';
      el('erro').classList.add('show');
      el('resultados').classList.remove('show');
      return;
    }
    el('erro').classList.remove('show');
    salvarDados();

    var tmb = calcularTMB(sexo, peso, altura, idade);
    var gastoTotal = Math.ceil(tmb * fator);
    var ajuste = ajustePorRitmo(meta, ritmo);
    var caloriasPorDia = gastoTotal + ajuste;

    var imc = calcularIMC(peso, altura);
    var faixa = faixaPesoSaudavel(altura);
    var semanas = semanasAteAlvo(peso, pesoAlvo, meta, ritmo);

    var distribuicao = distribuirRefeicoesFixadas(caloriasPorDia, refeicoesFixadas);
    var refeicoes = distribuicao.valores;
    var cafe = refeicoes[0], almoco = refeicoes[1], lanche = refeicoes[2], jantar = refeicoes[3];
    var pratoAlmoco = detalhesPrato(almoco);
    var pratoJantar = detalhesPrato(jantar);

    el('tmb').textContent = fmt(tmb) + ' kcal';
    el('gastoTotal').textContent = fmt(gastoTotal) + ' kcal';
    el('caloriasPorDia').textContent = fmt(caloriasPorDia) + ' kcal';
    el('ajusteDetalhe').textContent = (ajuste === 0)
      ? 'Manutenção, sem déficit nem superávit.'
      : (ajuste < 0 ? 'Déficit de ' : 'Superávit de ') + fmt(Math.abs(ajuste)) +
        ' kcal/dia (' + fmt(ritmo, 2) + ' kg/semana).';
    el('imc').textContent = fmt(imc, 1);
    el('imcDetalhe').textContent = classificarIMC(imc) + '.';
    el('faixaPeso').textContent = fmt(faixa.min, 1) + ' – ' + fmt(faixa.max, 1) + ' kg';
    if (semanas) {
      var meses = semanas * 7 / 30.44;
      el('tempoAlvo').textContent = '≈ ' + fmt(Math.ceil(semanas)) + ' semanas';
      el('tempoAlvoDetalhe').textContent = 'Cerca de ' + fmt(meses, 1) +
        ' meses no ritmo escolhido, de ' + fmt(peso, 1) + ' kg para ' + fmt(pesoAlvo, 1) + ' kg.';
    } else {
      el('tempoAlvo').textContent = '-';
      el('tempoAlvoDetalhe').textContent = pesoAlvo
        ? 'O peso alvo não combina com a meta escolhida.'
        : 'Informe um peso alvo para estimar.';
    }

    // Refeições: kcal editáveis, percentual da meta e estado de fixação.
    // Não sobrescreve o campo que a pessoa está editando (exceto ao forçar,
    // por exemplo ao confirmar a edição, desfixar ou voltar ao padrão).
    REFEICOES.forEach(function (ref, i) {
      var campo = el(ref.kcal);
      if (forcarRefeicoes || document.activeElement !== campo) {
        campo.value = refeicoes[i];
      }
      el(ref.pct).textContent = fmt(distribuicao.percentuais[i], 1) + '% da meta' +
        (refeicoesFixadas[i] !== null ? ' · fixada' : '');
      el(ref.desfixar).classList.toggle('show', refeicoesFixadas[i] !== null);
    });
    el('almocoDetalhes').innerHTML = pratoAlmoco.texto;
    el('jantarDetalhes').innerHTML = pratoJantar.texto;
    el('totalRefeicoes').textContent = fmt(cafe + almoco + lanche + jantar);

    var alerta = el('alertaRefeicoes');
    if (distribuicao.excedente > 0) {
      alerta.textContent = 'Atenção: as refeições fixadas somam ' +
        fmt(distribuicao.somaFixadas) + ' kcal, ' + fmt(distribuicao.excedente) +
        ' kcal acima da meta de ' + fmt(caloriasPorDia) + ' kcal. As refeições ' +
        'não fixadas foram zeradas e as fixadas, reduzidas proporcionalmente ' +
        'para o total fechar a meta. Desfixe alguma refeição ou reduza as kcal ' +
        'fixadas para voltar aos valores escolhidos.';
      alerta.classList.add('show');
    } else if (distribuicao.todasFixadas && distribuicao.diferencaFixadas !== 0) {
      alerta.textContent = 'Atenção: todas as refeições estão fixadas, somando ' +
        fmt(distribuicao.somaFixadas) + ' kcal, diferente da meta de ' +
        fmt(caloriasPorDia) + ' kcal. Os valores foram ajustados ' +
        'proporcionalmente para o total fechar a meta. Desfixe uma refeição ' +
        'ou volte à distribuição padrão.';
      alerta.classList.add('show');
    } else {
      alerta.classList.remove('show');
    }

    function linhaRefeicao(nome, kcal, indice, prato) {
      var linha = nome + ': ' + fmt(kcal) + ' kcal (' +
        fmt(distribuicao.percentuais[indice], 1) + '% da meta)';
      if (prato) {
        linha += ' (arroz ' + prato.arroz + ' g, feijão ' + prato.feijao +
          ' g, carne ' + prato.carne + ' g)';
      }
      return linha;
    }
    ultimoResumo =
      'Calculadora de Calorias\n' +
      'TMB: ' + fmt(tmb) + ' kcal · Gasto diário: ' + fmt(gastoTotal) +
      ' kcal · Meta: ' + fmt(caloriasPorDia) + ' kcal/dia\n' +
      'IMC: ' + fmt(imc, 1) + ' (' + classificarIMC(imc) + ') · Faixa saudável: ' +
      fmt(faixa.min, 1) + '–' + fmt(faixa.max, 1) + ' kg\n' +
      linhaRefeicao('Café da manhã', cafe, 0, null) + '\n' +
      linhaRefeicao('Almoço', almoco, 1, pratoAlmoco) + '\n' +
      linhaRefeicao('Lanche', lanche, 2, null) + '\n' +
      linhaRefeicao('Jantar', jantar, 3, pratoJantar);

    el('resultados').classList.add('show');
  }

  /* ===== Histórico de peso ===== */
  function lerHistorico() {
    try {
      var h = JSON.parse(localStorage.getItem(CHAVE_HISTORICO) || '[]');
      return Array.isArray(h) ? h : [];
    } catch (e) { return []; }
  }
  function salvarHistorico(h) {
    try { localStorage.setItem(CHAVE_HISTORICO, JSON.stringify(h)); } catch (e) {}
  }

  function desenharGrafico(h) {
    var svg = el('graficoPeso');
    if (h.length < 2) { svg.classList.remove('show'); svg.innerHTML = ''; return; }
    var W = 600, H = 220, pad = 36;
    var pesos = h.map(function (r) { return r.peso; });
    var min = Math.min.apply(null, pesos), max = Math.max.apply(null, pesos);
    if (max - min < 1) { max += 0.5; min -= 0.5; }
    var pontos = h.map(function (r, i) {
      var x = pad + (W - 2 * pad) * i / (h.length - 1);
      var y = H - pad - (H - 2 * pad) * (r.peso - min) / (max - min);
      return { x: x, y: y, r: r };
    });
    var linha = pontos.map(function (p) { return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ');
    var circulos = pontos.map(function (p) {
      return '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) +
        '" r="4" fill="#2a5298"><title>' + p.r.data + ': ' + fmt(p.r.peso, 1) + ' kg</title></circle>';
    }).join('');
    svg.innerHTML =
      '<line x1="' + pad + '" y1="' + (H - pad) + '" x2="' + (W - pad) + '" y2="' + (H - pad) + '" stroke="#d0d7e2"/>' +
      '<text x="4" y="' + (pad - 8) + '" font-size="12" fill="#666">' + fmt(max, 1) + ' kg</text>' +
      '<text x="4" y="' + (H - pad + 16) + '" font-size="12" fill="#666">' + fmt(min, 1) + ' kg</text>' +
      '<polyline points="' + linha + '" fill="none" stroke="#2a5298" stroke-width="2.5"/>' + circulos;
    svg.classList.add('show');
  }

  function renderHistorico() {
    var h = lerHistorico().slice().sort(function (a, b) { return a.data < b.data ? -1 : 1; });
    var lista = el('historicoLista');
    lista.innerHTML = '';
    el('historicoVazio').style.display = h.length ? 'none' : 'block';
    h.slice().reverse().forEach(function (r) {
      var li = document.createElement('li');
      var dataFmt = r.data.split('-').reverse().join('/');
      li.innerHTML = '<span>' + dataFmt + ' — <strong>' + fmt(r.peso, 1) + ' kg</strong></span>';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-apagar';
      btn.textContent = 'Apagar';
      btn.addEventListener('click', function () {
        salvarHistorico(lerHistorico().filter(function (x) {
          return !(x.data === r.data && x.peso === r.peso);
        }));
        renderHistorico();
      });
      li.appendChild(btn);
      lista.appendChild(li);
    });
    desenharGrafico(h);
  }

  function iniciar() {
    if (!el('sexo')) return; // página seletora: sem calculadora
    restaurarDados();
    CAMPOS.forEach(function (id) {
      el(id).addEventListener('input', function () { calcular(false); });
      el(id).addEventListener('change', function () { calcular(false); });
    });
    // Editar as kcal de uma refeição fixa aquela refeição; as livres se
    // redistribuem. Limpar o campo e sair dele desfixa a refeição.
    var timerRefeicao = null;
    REFEICOES.forEach(function (ref, i) {
      var campo = el(ref.kcal);
      campo.addEventListener('input', function () {
        var valor = parseFloat(campo.value);
        if (campo.value === '' || isNaN(valor) || valor < 0) return;
        refeicoesFixadas[i] = Math.round(valor);
        salvarDados();
        clearTimeout(timerRefeicao);
        timerRefeicao = setTimeout(function () { calcular(false); }, 400);
      });
      campo.addEventListener('change', function () {
        clearTimeout(timerRefeicao);
        var valor = parseFloat(campo.value);
        refeicoesFixadas[i] = (campo.value === '' || isNaN(valor) || valor < 0)
          ? null : Math.round(valor);
        salvarDados();
        calcular(true);
      });
      el(ref.desfixar).addEventListener('click', function () {
        refeicoesFixadas[i] = null;
        salvarDados();
        calcular(true);
      });
    });
    el('btnResetRefeicoes').addEventListener('click', function () {
      refeicoesFixadas = [null, null, null, null];
      salvarDados();
      calcular(true);
    });

    el('btnCopiar').addEventListener('click', function () {
      function ok() { el('copiarHint').textContent = 'Resumo copiado.'; }
      function falhou() { el('copiarHint').textContent = 'Não foi possível copiar automaticamente.'; }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ultimoResumo).then(ok, falhou);
      } else {
        var ta = document.createElement('textarea');
        ta.value = ultimoResumo;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); ok(); } catch (e) { falhou(); }
        document.body.removeChild(ta);
      }
    });
    el('btnImprimir').addEventListener('click', function () { window.print(); });

    var hoje = new Date();
    el('histData').value = hoje.toISOString().slice(0, 10);
    el('histPeso').value = el('peso').value;
    el('btnHistAdicionar').addEventListener('click', function () {
      var data = el('histData').value;
      var peso = parseFloat(el('histPeso').value);
      if (!data || !peso || peso < 20 || peso > 400) {
        el('historicoVazio').textContent = 'Informe uma data e um peso entre 20 e 400 kg.';
        el('historicoVazio').style.display = 'block';
        return;
      }
      var h = lerHistorico().filter(function (x) { return x.data !== data; });
      h.push({ data: data, peso: peso });
      salvarHistorico(h);
      renderHistorico();
    });
    el('btnHistUsar').addEventListener('click', function () {
      var h = lerHistorico().slice().sort(function (a, b) { return a.data < b.data ? -1 : 1; });
      if (!h.length) return;
      el('peso').value = h[h.length - 1].peso;
      calcular();
    });

    renderHistorico();
    calcular();

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register((window.CALCULADORA_OPCOES && window.CALCULADORA_OPCOES.sw) || 'sw.js').catch(function () {});
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
}

/* ===== Detecção de aparelho e escolha de versão ===== */
var CHAVE_VERSAO = 'calculadora-calorias-versao';

// Decide a versão: escolha manual ('pc' ou 'mobile') vence; senão, o detectado.
function decidirVersao(manual, detectado) {
  if (manual === 'pc' || manual === 'mobile') return manual;
  return (detectado === 'mobile') ? 'mobile' : 'pc';
}

// Detecta celular pelo navegador: UA-CH, user agent, ou tela estreita com toque.
function detectarAparelho(nav, larguraTela) {
  nav = nav || {};
  if (nav.userAgentData && typeof nav.userAgentData.mobile === 'boolean') {
    return nav.userAgentData.mobile ? 'mobile' : 'pc';
  }
  var ua = nav.userAgent || '';
  if (/Android|iPhone|iPod|Windows Phone|webOS|BlackBerry|Opera Mini|IEMobile/i.test(ua)) {
    return 'mobile';
  }
  if (/iPad|Tablet/i.test(ua)) return 'pc';
  var toque = (nav.maxTouchPoints || 0) > 0;
  if (toque && larguraTela && larguraTela <= 768) return 'mobile';
  return 'pc';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports.decidirVersao = decidirVersao;
  module.exports.detectarAparelho = detectarAparelho;
  module.exports.CHAVE_VERSAO = CHAVE_VERSAO;
}
