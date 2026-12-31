/* Regras da indução GBTLI 2021. Fonte única: "Modelo Completo GBTLI.docx".
   Para mudar um prazo ou critério, mude aqui e rode: node --test evolucao-gbtli/testes/*.test.js */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.Protocolo = fabrica();
})(this, function () {
  'use strict';
  const DIAS = [5, 11, 12, 19, 26, 29, 37, 42, 49];
  const GERAIS = 'Exames gerais: hemograma, glicemia/hemoglobina glicada, TGO/TGP, bilirrubinas total e frações, ureia/creatinina, proteínas totais e albumina, sódio, potássio, fósforo, cálcio, magnésio, cloro, triglicerídeos e lipase/amilase';
  const TOX = 'Classificar toxicidades pelo NCI (G1 a G5): hematológica, hepática, renal, eletrolítica, glicemia, pancreatite, neurológica, PRES e trombose';
  const LCR12 = 'SNC positivo, PLT, leuco > 100.000, t(1;19) ou KMT2A positivo';

  // ---------- datas (ISO aaaa-mm-dd) ----------
  const ms = iso => Date.parse(iso + 'T00:00:00Z');
  const iso = t => new Date(t).toISOString().slice(0, 10);
  const somar = (d, n) => iso(ms(d) + n * 864e5);
  const dif = (a, b) => Math.round((ms(a) - ms(b)) / 864e5);
  const br = d => d ? d.slice(8) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '';
  function montar(a, m, d) {
    const t = Date.UTC(a, m - 1, d), x = new Date(t);
    return x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? iso(t) : null;
  }
  /** Primeira data dd/mm[/aa[aa]] do texto. Sem ano, usa o ano mais próximo da referência. */
  function lerData(txt, ref) {
    const m = /(?:^|[^\d\/])(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?(?![\d\/])/.exec(txt || '');
    if (!m) return null;
    const d = +m[1], mes = +m[2];
    if (m[3]) return montar(m[3].length === 2 ? 2000 + +m[3] : +m[3], mes, d);
    const a = +ref.slice(0, 4);
    return [a - 1, a, a + 1].map(x => montar(x, mes, d)).filter(Boolean)
      .sort((x, y) => Math.abs(dif(x, ref)) - Math.abs(dif(y, ref)))[0] || null;
  }
  function calendario(d1, ajustes) {
    const c = {};
    DIAS.forEach(n => { c[n] = (ajustes && ajustes[n]) || (d1 ? somar(d1, n - 1) : null); });
    return c;
  }

  // ---------- critérios ----------
  const tem = v => v !== null && v !== undefined && v !== '';
  const num = v => String(v).replace('.', ',');
  function postergarD12(c) {
    const motivos = [], faltam = [];
    if (!tem(c.leuco)) faltam.push('leucócitos'); else if (c.leuco <= 1000) motivos.push('leucócitos ' + c.leuco + ' (<= 1.000)');
    if (!tem(c.neutro)) faltam.push('neutrófilos'); else if (c.neutro <= 300) motivos.push('neutrófilos ' + c.neutro + ' (<= 300)');
    if (tem(c.brt) && tem(c.brd) && c.brt > 2 && c.brd > 1.4) motivos.push('hiperbilirrubinemia: BRT ' + num(c.brt) + ' e BRD ' + num(c.brd) + ' (BRT > 2 e BRD > 1,4)');
    if (!tem(c.brt)) faltam.push('bilirrubina total');
    if (!tem(c.brd)) faltam.push('bilirrubina direta');
    if (c.mucosite === 'sim') motivos.push('mucosite severa'); else if (c.mucosite !== 'nao') faltam.push('mucosite severa (sim ou não)');
    if (c.infeccao === 'sim') motivos.push('infecção grave (tiflite, choque séptico ou varicela)');
    else if (c.infeccao !== 'nao') faltam.push('infecção grave: tiflite, choque séptico ou varicela (sim ou não)');
    return { motivos, faltam };
  }
  /** alta: true (>= 0,1%), false ou null quando não dá para interpretar. */
  function lerDRM(txt) {
    const t = (txt || '').trim().toUpperCase();
    if (!t) return null;
    const m = /([<>]?)\s*=?\s*(\d+(?:[.,]\d+)?)\s*%/.exec(t);
    if (m) {
      const v = parseFloat(m[2].replace(',', '.'));
      if (m[1] === '<') return { valor: t, alta: v <= 0.1 ? false : null };
      if (m[1] === '>') return { valor: t, alta: v >= 0.1 ? true : null };
      return { valor: t, alta: v >= 0.1 };
    }
    if (/^(DRM )?(NEGATIV|INDETECT)/.test(t)) return { valor: t, alta: false };
    return { valor: t, alta: null };
  }

  // ---------- o que fazer em cada etapa ----------
  // campo: chave do registro no bloco da etapa. Sem campo, não dá para saber pelo texto se foi feito.
  function itensDaEtapa(n, ctx) {
    const c = ctx.crit || {}, r = ctx.risco, i = [], põe = (t, campo) => i.push({ t, campo });
    const gerais = () => { põe(GERAIS); põe(TOX); };
    const posDauno = () => {
      põe('Troponina 4 h após a infusão da daunorrubicina', 'trop4');
      põe('ECG nas primeiras 24 h após a daunorrubicina, interpretação preferencialmente por cardiopediatra', 'ecgpos');
    };
    if (n === 5) {
      põe('ECG antes da daunorrubicina', 'ecgpre'); põe('Troponina antes da daunorrubicina', 'troppre');
      põe('LCR', 'lcr'); posDauno(); gerais();
    } else if (n === 11) {
      põe('Troponina antes da daunorrubicina do D12', 'troppre');
      põe('ECG antes da daunorrubicina do D12, interpretação preferencialmente por cardiopediatra', 'ecgpre');
    } else if (n === 12) {
      if (c.lcrD12 === 'sim') põe('LCR (critério presente: ' + LCR12 + ')', 'lcr');
      else if (c.lcrD12 !== 'nao') põe('LCR apenas se ' + LCR12, 'lcr');
      posDauno(); gerais();
    } else if (n === 19) {
      põe('LCR', 'lcr'); põe('Mielograma', 'mielo'); põe('DRM (se >= 0,1%, acrescentar PEG no D42)', 'drm'); gerais();
    } else if (n === 26) {
      põe('LCR', 'lcr');
      const contagem = tem(c.leuco) && tem(c.neutro) ? c.leuco >= 1000 && c.neutro >= 300 : null;
      if (r !== 'alto' && r !== 'intermediario') {
        if (r === 'baixo-verdadeiro' && contagem === true) { põe('Mielograma', 'mielo'); põe('DRM', 'drm'); }
        else if (r === 'baixo-verdadeiro' && contagem === false) põe('Medula e DRM: contagem informada abaixo de leuco 1.000 ou neutrófilos 300; repetir a avaliação', 'mielo');
        else põe('Mielograma e DRM apenas se baixo risco verdadeiro, com leuco >= 1.000 e neutrófilos >= 300', 'mielo');
      }
      gerais();
    } else if (n === 29) { põe('Iniciar desmame do corticoide'); gerais(); }
    else if (n === 37) gerais();
    else if (n === 42) gerais();
    else if (n === 49) {
// Confirmado pelo médico responsável em 31/12/2026: baixo risco faz só os exames gerais no D49.
      if (!r || r === 'alto' || r === 'intermediario') {
        const cond = r ? '' : ' (só se risco intermediário ou alto)';
        põe('LCR' + cond, 'lcr'); põe('Mielograma' + cond, 'mielo'); põe('DRM' + cond, 'drm');
      }
      gerais();
    }
    return i;
  }
  const DIAGNOSTICO = [
    [/\b(TAP|INR|TTPA|COAGULOGRAMA)\b/, 'TAP/TTPA'], [/\b(DHL|LDH)\b/, 'DHL'], [/\bAC(IDO|\.)? URICO\b/, 'ácido úrico'],
    [/\bHEPATITES?\b|\bHBSAG\b|\bHCV\b/, 'sorologias de hepatites A, B e C'], [/CITOMEGALO|\bCMV\b/, 'sorologia para citomegalovírus'],
    [/\bHIV\b/, 'sorologia para HIV'], [/CHAGAS/, 'sorologia para Chagas'], [/EPSTEIN|\bEBV\b/, 'sorologia para Epstein Barr'], [/TOXOPLASM/, 'sorologia para toxoplasmose'],
    [/MIELOGRAMA|CITOMORFOLOGIA/, 'citomorfologia da medula'], [/IMUNOFENO/, 'imunofenotipagem'], [/CARIOTIPO/, 'cariótipo banda G'], [/PAINEL MOLECULAR/, 'painel molecular'],
    [/\bRX\b|RAIO|RADIOGRAFIA/, 'RX de tórax'], [/\b(USG|US|ULTRASS\w+)\b/, 'USG de abdome'], [/\bECO(CARDIO\w*)?\b/, 'ecocardiograma/ECG']
  ];
  const PARECERES = [[/NUTRI(CAO|CIONISTA|COLOG)/, 'nutrição'], [/ODONTO|DENTISTA/, 'odontologia'], [/CARDIO(LOG|PED)/, 'cardiologia'], [/PSICO/, 'psicologia']];
  const CONDICIONAIS = [
    'B-HCG em meninas em idade fértil', 'USG de testículo em meninos com suspeita de infiltração',
    'TC ou RNM de crânio apenas se suspeita de infiltração em SNC', 'TC de tórax apenas se alargamento de mediastino',
    'Endocrinologia apenas se alterações', 'Fundo de olho apenas se sinais de compressão medular, proptose ocular ou paralisia facial'
  ];
  const quando = n => n === 0 ? 'hoje' : n === 1 ? 'amanhã' : 'em ' + n + ' dias';

  /** ctx: {d1, hoje, datas, risco, crit, drm, registros:{5:{lcr:true}}, tropSemHora:{5:true}, corticoide, texto (sem acento, maiúsculo)} */
  function alertas(ctx) {
    if (!ctx.d1) return [];
    const { hoje, datas } = ctx, saida = [], dia = dif(hoje, ctx.d1) + 1, reg = ctx.registros || {};
    const add = (nivel, titulo, itens) => { if (itens.length) saida.push({ nivel, titulo, itens }); };
    const falta = n => dif(datas[n], hoje);
    const feito = (n, campo) => !!(campo && reg[n === 11 ? 12 : n] && reg[n === 11 ? 12 : n][campo]);
    const pend = n => itensDaEtapa(n, ctx).filter(x => !feito(n, x.campo));

    if (falta(12) >= 0 && falta(12) <= 2) {
      const p = postergarD12(ctx.crit || {}), it = p.motivos.map(m => 'Critério presente: ' + m);
      if (p.faltam.length) it.push('Falta informar: ' + p.faltam.join('; '));
      if (!p.motivos.length && !p.faltam.length) it.push('Nenhum critério para postergar nos dados informados');
      add('critico', (p.motivos.length ? 'Postergar a daunorrubicina do D12' : 'Checar critérios para postergar a daunorrubicina do D12') + ' (' + br(datas[12]) + ')', it);
    }
    if (dia >= 19 && falta(42) >= 0) {
      const d = ctx.drm;
      if (d && d.alta) add('critico', 'Acrescentar PEG no D42 (' + br(datas[42]) + ')', ['DRM do D19: ' + d.valor + ' (>= 0,1%)']);
      else if (falta(19) < 0 && (!d || d.alta === null)) add('critico', 'PEG no D42: definir pela DRM do D19',
        [d ? 'Não consegui interpretar a DRM do D19: "' + d.valor + '". Conferir se é >= 0,1%' : 'Falta informar: DRM do D19. Se >= 0,1%, PEG no D42']);
    }

    DIAS.forEach(n => {
      if (falta(n) >= 0) return;
      const it = pend(n).filter(x => x.campo).map(x => x.t + ': sem registro');
      if (ctx.tropSemHora && ctx.tropSemHora[n === 11 ? 12 : n] && it.length) it.push('Há troponina sem horário no texto: conferir se é pré ou 4 h após');
      add('atrasado', 'D' + n + ' (' + br(datas[n]) + ')', it);
    });
    if (falta(29) < 0 && falta(49) >= 0 && ctx.corticoide) add('atrasado', 'Corticoide', ['O D29 já passou e há corticoide em uso: conferir se o desmame foi iniciado']);
    if (dia <= 49) {
      const t = ctx.texto || '', it = PARECERES.filter(p => !p[0].test(t)).map(p => 'Solicitar avaliação: ' + p[1] + ' (sem registro)');
      const ex = DIAGNOSTICO.filter(p => !p[0].test(t)).map(p => p[1]);
      if (ex.length) it.push('Exames do diagnóstico sem registro: ' + ex.join(', '));
      const sexo = (/\bSEXO: *([MF])/.exec(t) || [])[1];
      if (dia <= 5) CONDICIONAIS.filter(x => !(sexo === 'M' && /meninas/.test(x)) && !(sexo === 'F' && /meninos/.test(x))).forEach(x => it.push(x));
      add(dia <= 1 ? 'hoje' : 'atrasado', 'Avaliação do diagnóstico (D0)', it);
    }
    DIAS.filter(n => falta(n) === 0).forEach(n => add('hoje', 'D' + n + ' é hoje', pend(n).map(x => x.t)));
    DIAS.filter(n => falta(n) > 0 && falta(n) <= 2).forEach(n => add('proximo', 'D' + n + ' ' + quando(falta(n)) + ' (' + br(datas[n]) + ')', pend(n).map(x => x.t)));
    if (!saida.some(a => a.nivel === 'hoje' || a.nivel === 'proximo')) {
      const n = DIAS.find(x => falta(x) > 2);
      if (n) add('proximo', 'Próxima etapa', ['D' + n + ' em ' + br(datas[n]) + ' (' + quando(falta(n)) + ')']);
      else add('proximo', 'Fim da indução', ['Esta ferramenta cobre só a indução (até o D49). Seguir a fase seguinte com a hematologia']);
    }
    const ordem = ['critico', 'atrasado', 'hoje', 'proximo'];
    return saida.map((a, k) => [a, k]).sort((x, y) => ordem.indexOf(x[0].nivel) - ordem.indexOf(y[0].nivel) || x[1] - y[1]).map(x => x[0]);
  }
  return { DIAS, somar, dif, br, lerData, calendario, postergarD12, lerDRM, itensDaEtapa, alertas };
});
