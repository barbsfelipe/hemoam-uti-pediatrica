/* Organiza texto livre no modelo de evolução GBTLI, só com regras (sem IA e sem rede).
   Seções são strings editáveis; os dados dos alertas são relidos delas. */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica(require('./protocolo.js'));
  else raiz.Organizador = fabrica(raiz.Protocolo);
})(this, function (P) {
  'use strict';
  const VAZIO = '      ';
  /** Maiúsculas sem acento, com o mesmo comprimento do original (os índices coincidem). */
  const norm = s => Array.from(s.normalize('NFC')).map(c => {
    const x = c.normalize('NFD')[0].toUpperCase(); return x.length === c.length ? x : c;
  }).join('');
  // "µg".toUpperCase() viraria "ΜG", que se lê MG: trocar antes.
  const caixa = s => s.replace(/[µμ]\s?g/gi, 'mcg').toUpperCase();
  const limpo = s => s.replace(/^[\s#*•·–—>]+|^\s*-(?=\s|[A-Za-zÀ-ú])\s*/g, '').trim();
  const semBullet = s => { let a; do { a = s; s = limpo(s); } while (s !== a); return s; };

  // vazio: linhas do modelo para seção sem dado. itens: linhas obrigatórias dentro de seção com dado.
  const SECOES = [
    { id: 'cab', titulo: '' },
    { id: 'cronologia', titulo: 'CRONOLOGIA DE INTERNAÇÃO', vazio: ['- INSTITUIÇÃO: ;PERÍODO:'] },
    { id: 'base', titulo: 'DIAGNÓSTICO DE BASE', vazio: ['- LEUCEMIA LINFOBLÁSTICA AGUDA DE CÉLULAS:'] },
    { id: 'risco', titulo: 'ESTRATIFICAÇÃO DE RISCO', vazio: ['- GRUPO DE RISCO: ;ESTRATIFICADO EM:'] },
    { id: 'motivo', titulo: 'MOTIVO DA INTERNAÇÃO', vazio: ['- PROTOCOLO GBTLI 2021 - INÍCIO DA INDUÇÃO EM:'] },
    { id: 'atuais', titulo: 'DIAGNÓSTICOS ATUAIS', vazio: ['- DIAGNÓSTICO:'] },
    { id: 'exdiag', titulo: 'EXAMES DIAGNÓSTICOS', itens: [
      ['MIELOGRAMA DO DIAGNÓSTICO', /MIELOGRAMA/], ['IMUNOFENOTIPAGEM DO DIAGNÓSTICO', /IMUNOFENO/], ['PAINEL MOLECULAR', /PAINEL MOLECULAR/], ['CARIÓTIPO', /CARIOTIPO/]] },
    { id: 'hda', titulo: 'HDA', livre: true, vazio: ['INÍCIO E EVOLUÇÃO DO QUADRO:'] },
    { id: 'hpp', titulo: 'HPP', itens: [['ALERGIAS', /ALERGI/], ['COMORBIDADES, INTERNAÇÕES E CIRURGIAS PRÉVIAS', /COMORBID|CIRURGIA|INTERNAC/]] },
    { id: 'familiar', titulo: 'HISTÓRIA FAMILIAR', itens: [['CÂNCER ATÉ A 3ª GERAÇÃO', /CANCER|NEOPLASIA|LEUCEMIA/]] },
    { id: 'emuso', titulo: 'MEDICAMENTOS EM USO', vazio: ['- MEDICAMENTO: ;DOSE: ;INÍCIO:'] },
    { id: 'utilizados', titulo: 'MEDICAMENTOS UTILIZADOS', vazio: ['- MEDICAMENTO: ;PERÍODO:'],
      itens: [['OBS - USO DE CORTICOIDE NOS 30 DIAS ANTERIORES AO DIAGNÓSTICO', /CORTICOIDE.*(30|ANTERIOR|PREVI)/]] },
    { id: 'dispositivos', titulo: 'DISPOSITIVOS', vazio: ['- TIPO: ;LOCAL: ;DATA DE INSERÇÃO:'] },
    { id: 'culturas', titulo: 'CULTURAS', itens: [['HMC 1 E 2', /\bHMC|HEMOCULTURA/], ['URC', /\bURC\b|UROCULTURA/]] },
    { id: 'sorologias', titulo: 'SOROLOGIAS', itens: [
      ['HEPATITE A', /HEPATITES? A\b|\bHAV\b/], ['HEPATITE B', /HEPATITES? (A, ?)?B\b|HBS|\bHBV\b|ANTI-?HB/], ['HEPATITE C', /HEPATITES? (A, ?B E |B E )?C\b|HCV/],
      ['CITOMEGALOVÍRUS', /CITOMEGALO|\bCMV\b/], ['HIV', /\bHIV\b/], ['CHAGAS', /CHAGAS/], ['EPSTEIN BARR', /EPSTEIN|\bEBV\b/], ['TOXOPLASMOSE', /TOXOPLASM/]] },
    { id: 'imagem', titulo: 'EXAMES DE IMAGEM', itens: [['RX DE TÓRAX', /\bRX\b|RAIO|RADIOGRAFIA/], ['USG DE ABDOME', /\b(USG|US|ULTRASS\w+)\b/], ['ECOCARDIOGRAMA', /\bECO(CARDIO\w*)?\b/]] },
    { id: 'lab', titulo: 'EXAMES LABORATORIAIS', vazio: ['- DATA: ;RESULTADOS:'] },
    { id: 'acomp', titulo: 'EXAMES DE ACOMPANHAMENTO - PROTOCOLO GBTLI' },
    { id: 'pareceres', titulo: 'PARECERES', vazio: ['- ESPECIALIDADE: ;DATA: ;CONDUTA:'] },
    { id: 'evolucao', titulo: 'EVOLUÇÃO/EXAME FÍSICO', livre: true },
    { id: 'controles', titulo: 'CONTROLES' },
    { id: 'vm', titulo: 'VENTILAÇÃO MECÂNICA', livre: true, vazio: ['MODO: ;FIO2: ;PEEP: ;PINSP: ;TINS: ;FR:'] },
    { id: 'condutas', titulo: 'CONDUTAS', vazio: ['- CONDUTA:'] },
    { id: 'programacao', titulo: 'PROGRAMAÇÃO', vazio: ['- PROGRAMAÇÃO DO DIA:'] }
  ];
  const DEF = Object.fromEntries(SECOES.map(s => [s.id, s]));
  const linhaModelo = l => l.split(' ;').join(VAZIO);

  // ---------- títulos reconhecidos ----------
  const T = [
    ['cronologia', 'CRONOLOGIA( DE| DA)? INTERNACAO|CRONOLOGIA|INTERNACOES'], ['base', 'DIAGNOSTICOS? DE BASE|DOENCA DE BASE'],
    ['risco', 'ESTRATIFICACAO( DE RISCO)?|GRUPO DE RISCO|CLASSIFICACAO DE RISCO'], ['motivo', 'MOTIVO D[AE] INTERNACAO|MOTIVO DA ADMISSAO|MOTIVO'],
    ['atuais', 'DIAGNOSTICOS ATUAIS|DIAGNOSTICO ATUAL|PROBLEMAS ATIVOS|LISTA DE PROBLEMAS|PROBLEMAS'],
    ['hd', 'HIPOTESES? DIAGNOSTICAS?|DIAGNOSTICOS?|HDS?'], ['exdiag', 'EXAMES DIAGNOSTICOS|EXAMES D[OE] DIAGNOSTICO|MEDULA OSSEA'],
    ['hda', 'HISTORIA DA DOENCA ATUAL|HISTORIA CLINICA|RESUMO D[AE] (INTERNACAO|HISTORIA)|HISTORICO|HDA|HMA'],
    ['hpp', 'HISTORIA PATOLOGICA PREGRESSA|ANTECEDENTES( PESSOAIS| PATOLOGICOS)?|HPP|AP PESSOAIS'], ['familiar', 'HISTORIA FAMILIAR|ANTECEDENTES FAMILIARES|HF'],
    ['utilizados', '(MEDICAMENTOS|MEDICACOES|MEDICACAO|ATB|ANTIBIOTICOS|ANTIMICROBIANOS)( JA)? (UTILIZAD[AO]S?|USAD[AO]S?|PREVI[AO]S?|SUSPENS[AO]S?)|JA UTILIZADOS|FEZ USO( DE)?'],
    ['emuso', '(MEDICAMENTOS?|MEDICACOES|MEDICACAO|ATB|ANTIBIOTICOS) EM USO( CONTINUO)?|EM USO( DE)?|MEDICAMENTOS|MEDICACOES|MEDICACAO|PRESCRICAO ATUAL|MUC'],
    ['emuso*', 'ANTIBIOTICOS?|ANTIBIOTICOTERAPIA|ANTIMICROBIANOS?|ANTIFUNGICOS?|ATBS?|DVA|SEDACAO|SEDOANALGESIA|PROFILAXIAS?'],
    ['dispositivos', 'DISPOSITIVOS?( INVASIVOS)?|INVASOES|ACESSOS?'], ['culturas', 'CULTURAS?( DE VIGILANCIA)?'], ['sorologias', 'SOROLOGIAS?'],
    ['imagem', 'EXAMES DE IMAGE(M|NS)|IMAGE(M|NS)'], ['acomp', 'EXAMES DE ACOMPANHAMENTO( ?- ?PROTOCOLO GBTLI| DO PROTOCOLO( GBTLI)?)?|EXAMES DO PROTOCOLO( GBTLI)?'],
    ['lab', '(EXAMES LABORATORIAIS|LABORATORIO|LABORATORIAIS|LABS?)( RELEVANTES| PRINCIPAIS| RECENTES| ATUAIS| DO DIA| DE HOJE)?'], ['exames', 'EXAMES PRINCIPAIS|EXAMES COMPLEMENTARES|EXAMES'],
    ['pareceres', 'PARECER(ES)?( D[EO]S? ESPECI[A-Z]+)?|INTERCONSULTAS?|AVALIACOES'],
    ['titulo', 'EVOLUCAO( MEDICA)?( D[AEO])?( ?- ?)?( ?(MANHA|TARDE|NOITE|DIURNA|NOTURNA|MATUTINA|UTI PEDIATRICA|UTI PED|UTIP|UTI|PLANTAO))+|EVOLUCAO MEDICA|EVOLUCAO(?=[ :-]*\\d{1,2}/\\d{1,2})'],
    ['evolucao', 'EVOLUCAO ?/ ?EXAME FISICO|EVOLUCAO E EXAME FISICO|EVOLUCAO( CLINICA)?'], ['exfis', 'EXAME FISICO|AO EXAME|EF'],
    ['controles', 'CONTROLES|SINAIS VITAIS|SSVV|DADOS VITAIS'], ['vm', 'VENTILACAO( MECANICA)?|SUPORTE VENTILATORIO|PARAMETROS VENTILATORIOS|VMI?'],
    ['ident', 'IDENTIFICACAO( D[AEO] PACIENTE)?|DADOS (D[AEO] PACIENTE|PESSOAIS|GERAIS|ANTROPOMETRICOS)|ANTROPOMETRIA|CABECALHO'],
    ['condutas', 'CONDUTAS?|CDS?|PLANO TERAPEUTICO'], ['programacao', 'PROGRAMACAO|PENDENCIAS|PLANEJAMENTO|PLANO']
  ].map(([id, re]) => ({ id, re: new RegExp('^(?:' + re + ')(?![A-Z0-9])') }));

  /** Título no começo da linha: {id, resto, desconhecido} ou null. */
  function acharTitulo(linha, atual) {
    const cru = linha.trim(), hash = /^#/.test(cru), bullet = !hash && /^[-•*·]/.test(cru);
    if (bullet && atual) return null;
    const s = semBullet(cru), n = norm(s);
    if (/^(DATAS|CALENDARIO|CRONOGRAMA|SEQUENCIA)\b.*(PROTOCOLO|GBTLI|INDUCAO)/.test(n) && (hash || /:\s*$/.test(n))) return { id: 'agenda', resto: '' };
    if (hash && /^(INICIO D[AE] |PROTOCOLO |FASE DE )?INDUCAO\b|^PROTOCOLO GBTLI|^GBTLI/.test(n)) return { id: 'motivo', resto: s };
    let m = null;
    T.forEach(t => { const x = t.re.exec(n); if (x && (!m || x[0].length > m.tam)) m = { id: t.id, tam: x[0].length }; });
    if (!m) return hash ? { id: null, resto: '', desconhecido: s } : null;
    const depois = n.slice(m.tam), sep = /^\s*(\((?:S|ES)\))?\s*([:;=]|-(?=\s)|–|—|$)\s*/.exec(depois);
    if (m.id === 'titulo') return { id: 'titulo', resto: s.slice(m.tam) };
    if (!sep && !hash) return null;
    const resto = s.slice(m.tam + (sep ? sep[0].length : 0)).trim();
    // Dentro de condutas/HDA/evolução, "EXAMES: solicitar..." é item, não título novo.
    if (!hash && resto && ['condutas', 'programacao', 'hda', 'evolucao'].includes(atual) &&
        !['condutas', 'programacao', 'evolucao', 'exfis', 'controles', 'hda', 'hpp', 'vm'].includes(m.id)) return null;
    if (m.id === 'emuso*') return ['condutas', 'programacao', 'hda', 'evolucao'].includes(atual) && !hash ? null
      : { id: 'emuso', resto: resto ? s.slice(0, m.tam) + ': ' + resto : s.slice(0, m.tam) + ':' };
    return { id: m.id, resto };
  }

  // ---------- rótulos com valor ----------
  // DIH e DI UTIP são lidos, mas nunca escritos: contagem de dias desatualiza. Vale a data, na cronologia.
  const CAB = ['LEITO', 'IDADE', 'PESO', 'ALTURA', 'SC'].map(c => [c]);
  // Só aparecem quando o texto traz o dado.
  const CAB_EXTRA = ['SEXO', 'PESO DA ADMISSÃO NA UTI', 'PCAL', 'PROCEDÊNCIA'].map(c => [c]);
  const CTRL = [['TAX', /\bTAX\b|\bT\.? ?AX\b|\bTEMP(ERATURA)?\b|\bT(?=\s*[:=]?\s*\d{2})/], ['FC', /\bFC\b/], ['FR', /\bFR\b/], ['PAM', /\bPAM\b/], ['SAT', /\bSATO2\b|\bSPO2\b|\bSAT\b\.?( ?O2)?/],
    ['DH', /\bDH\b|\bDEBITO HORARIO\b/], ['BH', /\bBH\b|\bBALANCO( HIDRICO)?\b/], ['EVAC', /\bEVAC(UAC(AO|OES))?\b|\bDEJECOES\b/]];
  const CTRL_EXTRA = [['TMAX', /\bTMAX\b|\bT MAX\b/], ['PA', /\bPA\b/], ['DU', /\bDU\b/], ['DIURESE', /\bDIURESE\b/], ['DXT', /\bDXT\b/], ['HGT', /\bHGT\b|\bDX\b|\bGLICEMIA CAPILAR\b/]];
  const SO_UNIDADE = /^(°C|ºC|C|MMHG|BPM|IRPM|%|ML\/KG\/H|ML|KG|CM|M2|M²|\s)*$/;

  /** Separa "RÓTULO valor RÓTULO valor". Exige ":" ou número depois do rótulo. */
  function extrair(txt, campos, destino) {
    const n = norm(txt), achados = [];
    campos.forEach(([rot, re]) => {
      const g = new RegExp(re.source, 'g'); let m;
      while ((m = g.exec(n))) if (/^\s*([:=]|[+\-<>]?\s*\d|(?=\/\/|$))/.test(n.slice(m.index + m[0].length))) achados.push({ rot, i: m.index, f: m.index + m[0].length });
    });
    achados.sort((a, b) => a.i - b.i || b.f - a.f);
    const uso = achados.filter((a, k) => !achados.slice(0, k).some(b => b.f > a.i));
    if (!uso.length) return txt;
    uso.forEach((a, k) => {
      const v = txt.slice(a.f, uso[k + 1] ? uso[k + 1].i : txt.length).replace(/^\s*[:=]?\s*/, '').replace(/[\s|,;\/]+$/, '').trim();
      if (SO_UNIDADE.test(norm(v)) || /^_+$/.test(v)) return;
      destino[a.rot] = destino[a.rot] ? destino[a.rot] + ' / ' + v : v;
    });
    return txt.slice(0, uso[0].i).replace(/[\s|,;\/-]+$/, '').trim();
  }
  const quantos = (txt, campos) => { const d = {}; extrair(txt, campos, d); return Object.keys(d).length; };
  const campoTxt = (rot, v) => rot + ':' + (v ? ' ' + v : '     ');

  // ---------- cabeçalho ----------
  // Rótulo, começo de valor aceitável e valor completo aceitável (este, para achar cabeçalho dentro de outra seção).
  const UN = '(?: ?\\((?:KG|CM|M|M2|M²|ANOS)\\))?', FIM = '(?: ?\\([^)]*\\))?\\.?$', NUMD = '\\d{1,3}(?:[.,]\\d{1,3})?';
  const LCAB = [
    ['DIH', '(?:DATA DE INTERNACAO HOSPITALAR|DIAS? DE INTERNACAO(?: HOSPITALAR)?|D\\.?I\\.?H\\b\\.?)', '(?:D ?)?\\d', '(?:(?:D ?)?\\d{1,3} ?[ºª°O]?(?: DIAS?)?(?:[ -]*\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?)?|\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?)'],
    ['LEITO', '(?:LEITO|LTO)', '\\S', '[A-Z]{0,3}[ -]?\\d{1,3}[A-Z]?'],
    ['IDADE', 'IDADE(?: ATUAL)?', '\\d', '\\d{1,2} ?(?:ANOS?|A|MESES|MES|M|DIAS?)?(?:(?: E|,)? ?\\d{1,2} ?(?:MESES|MES|M|DIAS?|D))*'],
    ['PESO', 'PESO(?: ATUAL| CORPORAL| SECO| DE HOJE| HOJE| DO DIA| ESTIMADO| AFERIDO)?', '\\d', NUMD + ' ?(?:KG|KGS|QUILOS|G|GRAMAS)?'],
    ['ALTURA', '(?:ALTURA|ESTATURA|COMPRIMENTO|EST|ALT)\\b\\.?(?: ATUAL)?', '\\d', NUMD + ' ?(?:CM|M|METROS?)?'],
    ['SC', '(?:SUP(?:ERFICIE|\\.)? ?CORP(?:ORAL|OREA|\\.)?|S\\.? ?C\\b\\.?|A\\.?S\\.?C\\b\\.?|SCT|BSA)(?: TOTAL)?', '[0-3](?:[.,]\\d+)?(?![\\d/])', '[0-3](?:[.,]\\d{1,3})? ?(?:M ?2|M²)?'],
    ['DI UTIP', '(?:DI ?(?:NA |DA )?UTI(?:P\\b| PED[A-Z]*)?|DIAS? DE (?:INTERNACAO (?:NA |EM |DE ))?UTI(?:P\\b| PED[A-Z]*)?)', '(?:D ?)?\\d', '(?:D ?)?\\d{1,3} ?[ºª°O]?(?: DIAS?)?'],
    ['SEXO', 'SEXO', '[MF]', '(?:M|F|MASC[A-Z]*|FEM[A-Z]*)'],
    ['PESO DA ADMISSÃO NA UTI', 'PESO (?:DA|DE|NA) ADMISSAO(?: (?:NA|DA|EM) UTI(?:P\\b| PED[A-Z]*)?)?', '\\d', NUMD + ' ?(?:KG)?'],
    ['PCAL', '(?:PESO CALORICO|P\\.? ?CAL)', '\\d', NUMD + ' ?(?:KG|KCAL(?:/KG)?(?:/DIA)?)?'],
    ['PROCEDÊNCIA', 'PROCEDENCIA', '\\S', '(?:(?!//)[^|])+']
  ].map(([rot, l, ini, val]) => ({ rot, l: '(?<![A-Z0-9])' + l + UN + '(?![A-Z0-9])', ini: new RegExp('^' + ini), val: new RegExp('^' + val + FIM) }));
  const SEPCAB = /^\s*[:;=\-–—]?\s*(?:(?:DE|EM) (?=\d))?/;
  // Valores sem rótulo, aceitos só quando ocupam o trecho inteiro entre vírgulas ou barras.
  const SOLTOS = [
['DIH', /^((?:D ?)?\d{1,3} ?[ºª°O]?) ?(?:DIH|(?:DIAS? )?DE INTERNACAO(?: HOSPITALAR)?)$/],
    ['DI UTIP', /^((?:D ?)?\d{1,3} ?[ºª°O]?) ?(?:DI ?UTI(?:P| PED[A-Z]*)?|(?:DIAS? )?(?:DE INTERNACAO )?(?:DE|NA|EM) UTI(?:P| PED[A-Z]*)?)$/], ['IDADE', /^(\d{1,2} ?ANOS?(?:(?: E|,)? ?\d{1,2} ?(?:MESES|MES|M))?|\d{1,2} ?MESES)$/],
    ['PESO', /^(?:PC?\.? ?[:=]? ?)?(\d{1,3}(?:[.,]\d{1,3})? ?KGS?)$/], ['ALTURA', /^(?:[EA]\.? ?[:=]? ?)?(\d{2,3}(?:[.,]\d)? ?CM|[01][.,]\d{1,2} ?M)$/], ['SC', /^([0-2][.,]\d{1,3} ?(?:M ?2|M²))$/]
  ];
  const igual = (a, b) => norm(a).replace(/\s/g, '') === norm(b).replace(/\s/g, '');
  const seco = (rot, lab, v) => (rot === 'PESO' && /SECO/.test(lab) && !/SECO/.test(norm(v)) ? v + ' (seco)' : v);
  const guardaCab = (v, rot, x) => { if (!v[rot]) v[rot] = x; else if (!v[rot].split(' / ').some(y => igual(y, x))) v[rot] += ' / ' + x; };
  const GRUPO = new RegExp('^(' + LCAB.map(c => c.l).join('|') + ')(?:\\s*[/|,;\\t]\\s*(?:' + LCAB.map(c => c.l).join('|') + '))*\\s*[:;=\\-–]?\\s*');
  /** "PESO/ALTURA/SC: 18 / 110 / 0,74" (ou um rótulo só): pares, se a quantidade e o formato baterem. */
  function grupoCab(l) {
    const n = norm(l), m = GRUPO.exec(n); if (!m) return null;
    const rot = []; LCAB.forEach(c => { const x = new RegExp(c.l).exec(m[0]); if (x) rot.push({ c, i: x.index }); });
    rot.sort((a, b) => a.i - b.i);
    const resto = l.slice(m[0].length).trim(); if (!resto) return { rot, pares: null };
    if (rot.length === 1 && /^(ALT|EST)\b/.test(n) && !/ ?(CM|M)\b/.test(norm(resto))) return { rot, pares: null };
    const vs = rot.length === 1 ? [resto] : resto.split(/\s*[\/|;\t]\s*|\s{2,}|,\s+/).map(x => x.trim()).filter(Boolean);
    return { rot, pares: vs.length === rot.length && rot.every((x, k) => x.c.val.test(norm(vs[k]))) ? rot.map((x, k) => [x.c.rot, seco(x.c.rot, m[0], vs[k])]) : null };
  }
  /** Lê uma linha de cabeçalho: { pares, controles, sobra, comeca } ou null se não houver dado de cabeçalho. */
  function lerCab(linha) {
    const l = semBullet(linha), n = norm(l), g = grupoCab(l);
    if (g && g.pares) return { pares: g.pares, controles: [], sobra: [], comeca: true };
    const ach = [], pares = [], controles = [], sobra = [];
    LCAB.forEach(c => { for (const m of n.matchAll(new RegExp(c.l, 'g'))) {
      const f = m.index + m[0].length, sep = SEPCAB.exec(n.slice(f))[0], dep = n.slice(f + sep.length);
      const vazio = /[:;=]/.test(sep) && (!dep || /^[|\/_]/.test(dep) || LCAB.some(o => new RegExp('^' + o.l).test(dep)));
      if (!vazio && !(c.ini.test(dep) && (c.rot !== 'LEITO' || /[:;=]/.test(sep) || /^[A-Z]{0,2}-?\d/.test(dep)))) continue;
      ach.push({ c, m: m[0], i: m.index, f: f + sep.length });
    } });
    // "PROCEDÊNCIA: enfermaria, leito 319": esse leito não é o atual.
    ach.filter(a => a.c.rot === 'PROCEDÊNCIA').forEach(a => {
      const fim = /\||\/\//.exec(n.slice(a.f)), ate = fim ? a.f + fim.index : n.length;
      for (let k = ach.length - 1; k >= 0; k--) if (ach[k].i > a.i && ach[k].i < ate) ach.splice(k, 1);
    });
    // "ALT" também é TGP: só vale com unidade de altura ou ao lado de peso/SC.
    const cab = ach.filter(a => !/^(ALT|EST)\b/.test(a.m) || /^\d[\d.,]* ?(CM|M)\b/.test(n.slice(a.f)) || ach.some(b => b.c.rot === 'PESO' || b.c.rot === 'SC'));
    const rots = cab.slice();
    if (cab.length) CTRL.concat(CTRL_EXTRA).forEach(([rot, re]) => { for (const m of n.matchAll(new RegExp(re.source, 'g'))) {
      const f = m.index + m[0].length;
      if (/^\s*([:=]|\d)/.test(n.slice(f)) && !cab.some(a => m.index < a.f && f > a.i)) rots.push({ ctrl: rot, i: m.index, f });
    } });
    rots.sort((a, b) => a.i - b.i || b.f - a.f);
    const uso = rots.filter((a, k) => !rots.slice(0, k).some(b => b.f > a.i));
    const soltos = t => t.split(/\s*(?:\||\/\/|;|\t|\s[-–]\s|(?<!\d),|,(?!\d))\s*/).forEach(x => {
      x = x.trim(); if (!x || /^[\s|,;\/\-–]+$/.test(x)) return;
      const q = norm(x), a = SOLTOS.find(y => y[1].test(q));
      if (a) { const val = a[1].exec(q)[1], k = q.indexOf(val); pares.push([a[0], x.slice(k, k + val.length)]); } else sobra.push(x);
    });
    const antes = uso.length ? l.slice(0, uso[0].i) : l;
    soltos(antes);
    uso.forEach((a, k) => {
      let v = l.slice(a.f, uso[k + 1] ? uso[k + 1].i : l.length);
      if (a.ctrl) { v = v.replace(/^\s*[:=]?\s*/, '').replace(/[\s|,;\/]+$/, ''); if (v) controles.push(a.ctrl + ': ' + v); return; }
      // Outro campo desconhecido no meio ("18 KG | SEXO: M") não faz parte do valor.
      const corte = /\s*(?:\||\/\/|\t)\s*(?=\S)|[\s,;]+(?=[A-Z][A-Z .]{2,}:)/.exec(norm(v));
      if (corte) { soltos(v.slice(corte.index + corte[0].length)); v = v.slice(0, corte.index); }
      // "LEITO 05, 5 ANOS": o que vem depois da vírgula é outro dado.
      const vir = /,\s+/.exec(v);
      if (vir && !a.c.val.test(norm(v.trim())) && a.c.val.test(norm(v.slice(0, vir.index).trim()))) { soltos(v.slice(vir.index + vir[0].length)); v = v.slice(0, vir.index); }
      v = v.replace(/^[\s|_]+|[\s|,;\/\-–_]+$/g, '');
      if (v && !SO_UNIDADE.test(norm(v))) pares.push([a.c.rot, seco(a.c.rot, a.m, v)]);
    });
    if (!pares.length) return null;
    // Sem rótulo nenhum, "18 kg" sozinho só conta se a linha for feita desses valores.
    if (sobra.length && antes.trim() && !uso.length && pares.length < 2) return null;
    return { pares, controles, sobra, comeca: !!uso.length && !antes.trim() && !uso[0].ctrl };
  }
  /** Linha que é inteira de cabeçalho, mesmo dentro de outra seção. Valor divergente do já lido fica onde está. */
  function cabInteiro(l, cab) {
    const x = lerCab(l);
    if (x && !x.sobra.length && x.pares.every(p => /^DI/.test(p[0]))) return x; // dias de internação saem de qualquer seção
    return x && x.comeca && !x.sobra.length && x.pares.every(([rot, v]) => LCAB.find(c => c.rot === rot).val.test(norm(v)) && (!cab[rot] || cab[rot].split(' / ').some(y => igual(y, v)))) ? x : null;
  }
  /** Junta rótulo de cabeçalho sozinho na linha com o valor da linha seguinte. */
  function juntarCab(texto) {
    const ls = texto.split('\n'), out = [];
    for (let i = 0; i < ls.length; i++) {
      const g = grupoCab(semBullet(ls[i]));
      if (g && !g.pares && g.rot.length && !norm(semBullet(ls[i])).replace(GRUPO, '')) {
        let j = i + 1; while (j < ls.length && !ls[j].trim()) j++;
        const junto = j < ls.length && !/^\s*#/.test(ls[j]) && !acharTitulo(ls[j], null) && semBullet(ls[i]).replace(/[\s:;=\-–]+$/, '') + ': ' + ls[j].trim(), x = junto && grupoCab(junto);
        if (x && x.pares) { out.push(junto); i = j; continue; }
      }
      out.push(ls[i]);
    }
    return out.join('\n');
  }

  /** Linha só com rótulos do modelo e sem valor: descartada, porque o modelo a recria. */
  const ROTULOS = [];
  SECOES.forEach(s => {
    (s.vazio || []).forEach(l => l.split(' ;').forEach(r => ROTULOS.push(norm(r).replace(/^- /, '').replace(/:$/, ''))));
    (s.itens || []).forEach(i => ROTULOS.push(norm(i[0])));
  });
  ['AO EXAME', 'AUSCULTA CARDIACA', 'AUSCULTA PULMONAR', 'ABDOME', 'EXTREMIDADES', 'EVOLUCAO NAS ULTIMAS 24 H', 'PEEEP', 'DU', 'TEMP', 'DIH', 'DI UTIP'].concat(CAB.map(c => c[0]), CTRL.map(c => c[0])).forEach(r => ROTULOS.push(r));
  ROTULOS.sort((a, b) => b.length - a.length);
  function linhaVazia(l) {
    let n = norm(semBullet(l));
    if (!n || /^[-_\s.]+$/.test(n)) return true;
    if (/BAIXO RISCO PROVISORIO \/ RISCO INTERMEDIARIO \/ ALTO RISCO/.test(n)) return true;
    if (!/:/.test(n)) return false;
    ROTULOS.forEach(r => { n = n.split(r + ':').join(' '); });
    return SO_UNIDADE.test(n.replace(/\(?[_\s]*\/[_\s\/]*\)?|[_|]/g, ' ').trim());
  }

  // ---------- acompanhamento D5 a D49 ----------
  const BLOCOS = [5, 12, 19, 26, 49];
  const EXAMES_BLOCO = { 5: ['lcr', 'ecgpre', 'ecgpos', 'troppre', 'trop4'], 12: ['lcr', 'ecgpre', 'ecgpos', 'troppre', 'trop4'], 19: ['lcr', 'mielo', 'drm'], 26: ['lcr', 'mielo', 'drm'], 49: ['lcr', 'mielo', 'drm'] };
  const DAUNO = '( D[AEO]| A)?([ -]?DAUNO(RRUBICINA)?)?( ?\\(D11\\))?';
  const CAMPOS_BLOCO = [
    ['ecgpre', new RegExp('ECG,? ?-?\\(?PRE' + DAUNO + '\\)?')], ['ecgpos', new RegExp('ECG,? ?-?\\(?POS' + DAUNO + '\\)?')],
    ['troppre', new RegExp('TROP(ONINA)?,? ?-?\\(?PRE' + DAUNO + '\\)?')], ['trop4', /TROP(ONINA)?,? ?\(?(DE |NA |COM |APOS |POS )?((HORA )?4 ?(H(ORAS?)?)?|POS-?)( ?(APOS|POS))?( DAUNO(RRUBICINA)?)?\)?(?![\d,.])/],
    ['lcr', /\b(LCR|LIQUOR)\b/], ['mielo', /\bMIELO(GRAMA)?\b/], ['drm', /\bDRM\b/], ['ecg', /\bECG\b/], ['trop', /\bTROP(ONINA)?\b/]
  ];
  const ROT_BLOCO = {
    lcr: () => 'LCR', ecgpre: n => 'ECG PRÉ-DAUNORRUBICINA' + (n === 12 ? ' (D11)' : ''), ecgpos: () => 'ECG PÓS-DAUNORRUBICINA',
    troppre: n => 'TROPONINA PRÉ-DAUNORRUBICINA' + (n === 12 ? ' (D11)' : ''), trop4: () => 'TROPONINA HORA 4 APÓS DAUNORRUBICINA', mielo: () => 'MIELOGRAMA', drm: () => 'DRM'
  };
  const COND_LCR12 = '(SE SNC (+), PLT, LEUCO > 100.000, T(1;19) OU KMT2A (+))';
  const COND_DRM26 = '(SE BAIXO RISCO VERDADEIRO, LEUCO >= 1.000 E NEUTRÓFILOS >= 300)';
  const COND_49 = ' - SE RISCO INTERMEDIÁRIO OU ALTO RISCO';
  const TIRAR = [COND_LCR12, COND_DRM26, COND_49].map(norm);
  const tiraCond = l => { TIRAR.forEach(t => { const i = norm(l).indexOf(t); if (i >= 0) l = l.slice(0, i) + l.slice(i + t.length); }); return l; };
  const RE_BLOCO = /^D ?(5|11|12|19|26|49)\b(?!\s*DE\b)/;
  const TEM_EXAME = /\b(LCR|LIQUOR|MIELO(GRAMA)?|DRM|TROP(ONINA)?|ECG)\b/;

  function lerAcomp(txt, ref) {
    const b = {}, sobra = []; let n = null, d11 = false;
    const bloco = k => (b[k] = b[k] || { data: null, v: {}, extras: [] });
    txt.split('\n').forEach(cru => {
      let l = semBullet(tiraCond(cru)); if (!l) return;
      const m = RE_BLOCO.exec(norm(l));
      if (m) {
        d11 = m[1] === '11'; n = d11 ? 12 : +m[1]; bloco(n); l = l.slice(m[0].length);
        const d = /^\s*[-:]?\s*\(?\s*(\d{1,2}\/\d{1,2}(\/\d{2,4})?)\s*\)?/.exec(l);
        if (d) { if (!d11) bloco(n).data = P.lerData(d[1], ref); l = l.slice(d[0].length); }
        l = l.replace(/^\s*(\([_\/\s]*\))?\s*[:\-–]*\s*/, '');
        if (!l) return;
      }
      if (n === null) { if (!linhaVazia(l)) sobra.push(l); return; }
      const alvo = bloco(n), N = norm(l), ach = [];
      CAMPOS_BLOCO.forEach(([id, re]) => { const g = new RegExp(re.source, 'g'); let x; while ((x = g.exec(N))) if (!ach.some(a => a.i < x.index + x[0].length && x.index < a.f)) ach.push({ id, i: x.index, f: x.index + x[0].length }); });
      ach.sort((a, c) => a.i - c.i);
      const antes = (ach.length ? l.slice(0, ach[0].i) : l).replace(/[\s,;\/+\-]+$/, '').trim();
      if (antes) alvo.extras.push(antes);
      ach.forEach((a, k) => {
        const v = l.slice(a.f, ach[k + 1] ? ach[k + 1].i : l.length).replace(/^\s*[:=]?\s*/, '').replace(/([\s,;\/+]|\sE)+$/i, '').replace(/^_+$/, '').trim();
        let id = a.id;
        if (d11 && id === 'ecg') id = 'ecgpre'; if (d11 && id === 'trop') id = 'troppre';
        if (!EXAMES_BLOCO[n].includes(id)) { if (v) alvo.extras.push(l.slice(a.i, a.f) + ': ' + v); else alvo.extras.push(l.slice(a.i, a.f)); }
        else if (v) alvo.v[id] = alvo.v[id] ? alvo.v[id] + ' / ' + v : v;
      });
    });
    return { b, sobra };
  }
  function montarAcomp(a, datas) {
    const out = a.sobra.map(l => '- ' + l);
    BLOCOS.forEach(n => {
      const x = a.b[n] || { v: {}, extras: [] }, d = datas[n], c = id => ROT_BLOCO[id](n);
      const f = id => campoTxt(c(id), x.v[id]).trimEnd(), par = (p, q) => '- ' + campoTxt(c(p), x.v[p]) + ' / ' + f(q);
      out.push('D' + n + (d ? ' (' + P.br(d) + ')' : '') + (n === 49 ? COND_49 : '') + ':');
      if (n === 5 || n === 12) {
        out.push('- ' + (n === 12 ? campoTxt('LCR ' + COND_LCR12, x.v.lcr).trimEnd() : f('lcr')), par('ecgpre', 'ecgpos'), par('troppre', 'trop4'));
      } else out.push('- ' + campoTxt('LCR', x.v.lcr) + ' / ' + campoTxt('MIELOGRAMA', x.v.mielo) + ' / ' + campoTxt('DRM' + (n === 26 ? ' ' + COND_DRM26 : ''), x.v.drm).trimEnd());
      x.extras.forEach(e => out.push('- ' + e));
    });
    return caixa(out.join('\n'));
  }

  // ---------- programação automática ----------
  const AUTO = /PROXIMAS COLETAS DO PROTOCOLO GBTLI|^ATENCAO: NO D12\b.*POSTERGAR|^ATENCAO: ACRESCENTAR PEG NO D42/;
  const ROT_PROG = { 5: ' + TROPONINA', 11: ' TROPONINA E ECG PRÉ-DAUNORRUBICINA', 12: ' + TROPONINA' };
  function linhasAuto(datas, hoje) {
    if (!datas[5]) return [];
    const f = P.DIAS.filter(n => datas[n] >= hoje), o = [];
    if (f.length) o.push('- PRÓXIMAS COLETAS DO PROTOCOLO GBTLI: ' + f.map(n => 'D' + n + ' (' + P.br(datas[n]) + ')' + (ROT_PROG[n] || '')).join('; '));
    if (datas[12] >= hoje) o.push('- ATENÇÃO: NO D12 (' + P.br(datas[12]) + '), CHECAR CRITÉRIOS PARA POSTERGAR A DAUNORRUBICINA (LEUCO <= 1.000, NEUTRÓFILOS <= 300, HIPERBILIRRUBINEMIA COM BRT > 2 E BRD > 1,4, MUCOSITE GRAVE E/OU INFECÇÃO GRAVE - TIFLITE, CHOQUE SÉPTICO OU VARICELA)');
    if (datas[42] >= hoje) o.push('- ATENÇÃO: ACRESCENTAR PEG NO D42 SE DRM >= 0,1% NO D19');
    return o;
  }

  // ---------- montagem de cada seção ----------
  /** Desfaz quebras de linha no meio da frase. unico: junta também depois de ponto final. */
  function juntarLinhas(ls, unico) {
    return ls.reduce((o, l) => {
      const ant = o[o.length - 1];
      if (o.length && !/^\s*[-•*·]/.test(l) && !/^[A-Z][A-Z0-9 \/]{1,30}:/.test(norm(l)) && !/^\(?\d{1,2}\/\d{1,2}/.test(l) && (unico || !/[.:!?]\s*$/.test(ant))) o[o.length - 1] = ant.trimEnd() + ' ' + l.trim();
      else o.push(l);
      return o;
    }, []);
  }
  const arrumar = t => t.replace(/([^:\s]) {2,}(?=\S)/g, '$1 ').replace(/\( +(?=\S)/g, '(').replace(/([^\s:-]) +\)/g, '$1)');
  function montarSecao(id, linhas) {
    const def = DEF[id];
    const ls = linhas.map(l => l.trim()).filter(l => l && !linhaVazia(l));
    if (id === 'controles') {
      const v = {}, extra = [];
      ls.forEach(l => semBullet(l).split(/\s*\/\/\s*/).forEach(t => {
        const s = extrair(t, CTRL.concat(CTRL_EXTRA), v); if (!s) return;
        if (/^[+-] ?[\d.,]+ ?ML$/.test(norm(s)) && !v.BH) v.BH = s.replace(/^([+-]) /, '$1'); else extra.push(s); // balanço sem rótulo
      }));
      const per = extra.filter(x => /^\(?\d{1,2} ?H/.test(norm(x))), demais = extra.filter(x => !per.includes(x));
      return caixa(per.concat([CTRL.concat(CTRL_EXTRA.filter(c => v[c[0]])).map(c => campoTxt(c[0], v[c[0]])).join(' // ').trimEnd()], demais).join('\n'));
    }
    if (id === 'evolucao') return arrumar(caixa(montarEvolucao(ls)));
    let out;
    if (def.livre) out = juntarLinhas(ls.map(l => l.replace(/^#+\s*/, '')));
    else {
      const algum = ls.some(l => /^\s*-\s/.test(l) || /^[•*·]/.test(l));
      out = ls.map((l, k) => (k && algum && !/^[-•*·–]/.test(l) ? semBullet(l) : '- ' + semBullet(l)));
    }
    const itens = def.itens || [], N = out.map(norm), falta = itens.filter(i => !N.some(x => i[1].test(x)));
    if (def.vazio && !out.some((l, k) => !itens.some(i => i[1].test(N[k])))) out = def.vazio.map(linhaModelo).concat(out);
    if (id === 'sorologias') { if (falta.length) out.push('- ' + falta.map(i => i[0] + ':').join(VAZIO + '/ ')); }
    else falta.forEach(i => out.push('- ' + i[0] + ':'));
    return arrumar(caixa(out.join('\n')));
  }
  const SISTEMAS = [
    ['AO EXAME', /^(AO EXAME|EXAME FISICO|EF|ECTOSCOPIA)\s*[:\-]\s*/, /^AO EXAME/],
    ['AUSCULTA CARDÍACA', /^(AUSCULTA CARDIACA|ACV|AC|CV|CARDIOVASCULAR|APARELHO CARDIOVASCULAR)\s*[:\-]\s*/, /\bBNF|\bBCNF|\bRCR\b|BULHAS/],
    ['AUSCULTA PULMONAR', /^(AUSCULTA PULMONAR|AP|AR|RESP|RESPIRATORIO|APARELHO RESPIRATORIO)\s*[:\-]\s*/, /\bMV\b|\bMVF|MURMURIO/],
    ['ABDOME', /^(ABDOMEN|ABDOME|ABD)\b\s*[:\-]?\s*/, /\bABD(OMEN?)?\b/],
    ['EXTREMIDADES', /^(EXTREMIDADES|EXTREM|EXT|MMII)\b\s*[:\-]?\s*/, /\bEXTREMIDADES\b|\bMMII\b|\bTEC\b/]
  ];
  const QUEBRA = /(\S)\s+(?=(?:AUSCULTA CARDIACA|AUSCULTA PULMONAR|ACV|AC|AP|AR|ABDOMEN|ABDOME|ABD|EXTREMIDADES|EXT|NEURO|AO EXAME)\s*:)/g;
  function montarEvolucao(ls) {
    const livre = [], slot = SISTEMAS.map(() => []); let atual = -1;
    ls.forEach(l0 => {
      const N = norm(l0), cortes = [0]; let m; QUEBRA.lastIndex = 0;
      while ((m = QUEBRA.exec(N))) cortes.push(m.index + m[0].length);
      cortes.forEach((c, k) => {
        const l = semBullet(l0.slice(c, cortes[k + 1])); if (!l || linhaVazia(l)) return;
        const i = SISTEMAS.findIndex(s => s[1].test(norm(l)));
        if (i >= 0) { atual = i; const v = l.slice(SISTEMAS[i][1].exec(norm(l))[0].length); if (v) slot[i].push(v); }
        else if (atual >= 0) slot[atual].push(l); else livre.push(l);
      });
    });
    const todo = norm(livre.concat(...slot).join('\n'));
    const out = livre.length ? juntarLinhas(livre, true) : ['EVOLUÇÃO NAS ÚLTIMAS 24 H:'];
    SISTEMAS.forEach((s, i) => { if (slot[i].length) out.push(s[0] + ': ' + juntarLinhas(slot[i], true).join('\n')); else if (!s[2].test(todo)) out.push(s[0] + ':'); });
    return out.join('\n');
  }
  function montarCab(v) { return caixa(CAB.concat(CAB_EXTRA.filter(c => v[c[0]])).map(c => campoTxt(c[0], v[c[0]])).join(' | ').trimEnd()); }

  // ---------- destino pelo conteúdo ----------
  const LAB = /\b(HB|HT|LEUCO\w*|NEUT\w*|PLAQ\w*|PLT|PCR|UR|CR|TGO|TGP|BT|BD|BRT|BRD|NA|K|CA|MG|DHL|LDH|TAP|INR|ALBUMINA|FIBRINOGENIO)\b\s*[:=]?\s*[<>]?\d/g;
  function porConteudo(l) {
    const n = norm(semBullet(l));
    if (RE_BLOCO.test(n) && TEM_EXAME.test(n)) return 'acomp';
    if (/^(MIELOGRAMA|IMUNOFENO|CARIOTIPO|PAINEL MOLECULAR|CITOMORFOLOGIA)/.test(n)) return 'exdiag';
    if (/^(HMC|URC|HEMOCULTURA|UROCULTURA|SWAB|CULTURA)/.test(n)) return 'culturas';
    if (/^(\(?[\d\/]+\)?\s*[:\-]?\s*)?(SOROLOGIA|HEPATITE|HIV|CMV|CITOMEGALO|CHAGAS|EBV|EPSTEIN|TOXOPLASM|HBSAG)/.test(n)) return 'sorologias';
    if (/^(\(?[\d\/]+\)?\s*[:\-]?\s*)?(RX|RAIO|RADIOGRAFIA|USG|US|ULTRASS|TC|TOMOGRAFIA|RNM|RM|RESSONANCIA|ECO|ECG ?\/ ?ECO\w*)\b/.test(n) || /^(ULTRASS|ECOCARDIO|TOMOGRAF)/.test(n)) return 'imagem';
    if ((n.match(LAB) || []).length >= 2) return 'lab';
    return null;
  }
  function orfa(l) {
    const n = norm(semBullet(l));
    if (quantos(l, CTRL) >= 2) return 'controles';
    if (/^ALERGI|^NEGA ALERGI|^COMORBID/.test(n)) return 'hpp';
    if (/^(CVC|PICC|PORT|SVD|SVA|SNE|SNG|TOT|TQT|AVP|PAI)\b/.test(n)) return 'dispositivos';
    if (/GBTLI/.test(n) && /INDUCAO|PROTOCOLO|\bD ?1\b/.test(n)) return 'motivo';
    if (/^(LLA|LEUCEMIA)/.test(n)) return 'base';
    if (/^(BAIXO|ALTO|RISCO|INTERMEDIARIO).*/.test(n) && lerRisco(n)) return 'risco';
    return porConteudo(l);
  }

  // ---------- informações do protocolo ----------
  function lerRisco(n) {
    const b = /\bBAIXO RISCO\b|\bRISCO BAIXO\b/.test(n), i = /RISCO INTERMEDIARIO|INTERMEDIARIO RISCO/.test(n), a = /\bALTO RISCO\b|\bRISCO ALTO\b/.test(n);
    if (b + i + a !== 1) return null;
    if (a) return 'alto'; if (i) return 'intermediario';
    return /VERDADEIRO/.test(n) ? 'baixo-verdadeiro' : /PROVISORIO/.test(n) ? 'baixo-provisorio' : 'baixo';
  }
  /** D1 só com contexto do protocolo. Datas conflitantes: devolve null e lista as opções. */
  function lerD1(texto, hoje) {
    const DATA = '(\\d{1,2}\\/\\d{1,2}(?:\\/\\d{2,4})?)', diretas = [], contadas = [];
    texto.split('\n').forEach(l => {
      const n = norm(l).replace(/GBTLI\s*[-–]?\s*(DE )?2021/g, 'GBTLI'); let m;
      [new RegExp('INICI\\w* (?:D[AE] |A )?INDUCAO[^\\d\\n]{0,12}' + DATA), new RegExp('INDUCAO[^\\d\\n]{0,15}INICI\\w*[^\\d\\n]{0,8}' + DATA)]
        .forEach(re => { if ((m = re.exec(n))) diretas.push(P.lerData(m[1], hoje)); });
      if (/INDUCAO|GBTLI|QUIMIO|\bQT\b/.test(n) && (m = new RegExp('\\bD ?1\\b[^\\w\\n]{0,4}(?:EM |INDUCAO |GBTLI |DA INDUCAO |DO PROTOCOLO )*[^\\w\\n]{0,3}' + DATA).exec(n))) diretas.push(P.lerData(m[1], hoje));
      if ((m = /\bD ?(\d{1,2}) (?:D[AEO] )?(?:PROTOCOLO |INDUCAO|GBTLI)/.exec(n) || /\b(?:INDUCAO|GBTLI(?: 2021)?)\s*[,:(-]?\s*\(?D ?(\d{1,2})\b(?!\s*[(:\d])/.exec(n)) && +m[1] >= 1 && +m[1] <= 60 && !TEM_EXAME.test(n))
        contadas.push(P.somar(hoje, 1 - +m[1]));
    });
    const u = [...new Set((diretas.some(Boolean) ? diretas : contadas).filter(Boolean))];
    return { d1: u.length === 1 ? u[0] : null, opcoes: u, calculado: !diretas.some(Boolean) && u.length === 1 };
  }

  // ---------- limpeza antes de ler ----------
  const DT = '\\d{1,2}\\/\\d{1,2}(?:\\/\\d{2,4})?';
  const CARIMBO = /^\s*(\d{1,2}\/\d{1,2}\/\d{4})\s+\d{1,2}:\d{2}(:\d{2})?\s*$/;
  /** Normaliza datas e lacunas, tira o que não é evolução e separa evoluções coladas juntas. */
  function preparar(texto, ref) {
    const fora = [];
    texto = texto.replace(/\b(\d{1,2})-(\d{1,2})-(\d{4}|\d{2})\b/g, (t, d, m, a) => (+d >= 1 && +d <= 31 && +m >= 1 && +m <= 12 ? d + '/' + m + '/' + a : t))
      .replace(/\(\(\s*([^()\n]*?)\s*\)\)/g, '($1)')
      .replace(new RegExp('(' + DT + ')[ \\t]*_{2,}[ \\t]*\\)', 'g'), '$1 - )')
      .replace(new RegExp('^(.*(?:UTI|ENFERMARIA|HOSPITAL).*' + DT + ')[ \\t]*[-–]?[ \\t]*_{2,}[ \\t]*$', 'gim'), '$1 - ATUAL');
    // Assinatura copiada do iDoctor
    const ls = texto.split('\n'), ass = new Set(), datas = {};
    ls.forEach((l, i) => {
      const n = norm(l).trim();
      if (CARIMBO.test(l)) {
        ass.add(i); datas[i] = P.lerData(l, ref);
        for (let j = i - 1, k = 0; j >= 0 && k < 2; j--) { if (!ls[j].trim()) continue; k++; if (/^\s*DRA?\b\.?(\(A\))? /.test(norm(ls[j])) && !/:/.test(ls[j])) { ass.add(j); break; } }
      } else if (/^\[?COPIAR\]?(\(.*\))?$/.test(n) || /^(PEDIATRA|MEDIC[OA]|RESIDENTE|INTENSIVISTA)[^:]{0,30}\/ ?\(\d+\)/.test(n)) ass.add(i);
      else if (/NEGRITO/.test(n) && /RETIRAR|MANTER|EVOLUC/.test(n)) { fora.push({ motivo: 'Instrução do modelo antigo', texto: l.trim() }); ls[i] = ''; }
    });
    // Mais de uma evolução completa: usa só a mais recente.
    const ini = []; ls.forEach((l, i) => { const t = acharTitulo(l, null); if (t && t.id === 'titulo') ini.push(i); });
    const blocos = ini.map((i, k) => {
      let a = i; if (k) { for (let j = i - 1; j > ini[k - 1] && (ass.has(j) || !ls[j].trim()); j--) a = j; } else a = 0;
      let c = null; for (let j = i - 1; j >= a; j--) if (datas[j]) { c = datas[j]; break; }
      return { a, data: P.lerData(ls[i], ref) || c };
    });
    blocos.forEach((b, k) => { b.f = blocos[k + 1] ? blocos[k + 1].a : ls.length; b.sec = ls.slice(b.a, b.f).filter(l => { const t = acharTitulo(l, null); return t && t.id && t.id !== 'titulo'; }).length; });
    let data = blocos.length ? blocos[0].data : Object.values(datas)[0] || null, outras = [], faixa = [0, ls.length];
    if (blocos.length > 1 && blocos.filter(b => b.sec >= 3).length === blocos.length) {
      const u = blocos.reduce((x, y) => ((y.data || '') > (x.data || '') ? y : x));
      outras = blocos.filter(b => b !== u); data = u.data; faixa = [u.a, u.f];
      outras.forEach(b => fora.push({ motivo: 'Outra evolução' + (b.data ? ' (' + P.br(b.data) + ')' : '') + ', não misturada com esta', texto: ls.slice(b.a, b.f).join('\n').replace(/\n\s*\n+/g, '\n').trim() }));
    }
    const a = [...ass].filter(i => i >= faixa[0] && i < faixa[1]).sort((x, y) => x - y);
    if (a.length) fora.push({ motivo: 'Assinatura do iDoctor', texto: a.map(i => ls[i].trim()).join('\n') });
    return { texto: ls.map((l, i) => (ass.has(i) ? '' : l)).slice(faixa[0], faixa[1]).join('\n'), fora, data, outras: outras.length };
  }
  /** Calendário escrito à mão: o do modelo o substitui. Sobram datas, observações e resultados. */
  function lerAgenda(ls, ref) {
    const datas = {}, antigo = [], acomp = [], solto = []; let n = null;
    ls.forEach(l0 => {
      const l = semBullet(l0), N = norm(l), m = /^D ?(\d{1,2})\b/.exec(N);
      if (m) { n = +m[1]; const d = P.lerData(l, ref); if (d) datas[n] = d; }
      const util = /NEGATIV|POSITIV|NORMA(L|IS)\b|REALIZAD|RELIZAD|COLETAD|ALTERAD|PENDENTE|^OBS/.test(N);
      if (!util) antigo.push(l);
      else if (!BLOCOS.includes(n)) solto.push(l);
      else if (m) acomp.push(l); else acomp.push('D' + n, l);
    });
    return { datas, antigo, acomp, solto };
  }

  // ---------- dia de antibiótico ----------
  // "CEFEPIME D6" desatualiza: vale a data de início. O D da quimioterapia não é tocado.
  const ATB = '(?:CEFEPIME|CEFTRIAXONA|CEFTAZIDIMA(?:[ -]AVIBACTAM)?|CEFAZOLINA|CEFALEXINA|CEFUROXIMA|MEROPENEM|IMIPENEM|ERTAPENEM|VANCOMICINA|TEICOPLANINA|LINEZOLIDA|DAPTOMICINA|PIPERACILINA(?: ?[-+/]? ?TAZOBACTAM)?|PIPE?[ -]?TAZO|TAZOCIN|AMPICILINA(?: ?[-+/]? ?SULBACTAM)?|AMOXICILINA(?: ?[-+/]? ?CLAVULANATO)?|OXACILINA|PENICILINA|AMICACINA|GENTAMICINA|CLINDAMICINA|AZITROMICINA|CLARITROMICINA|CIPROFLOXACINO|LEVOFLOXACINO|(?:BENZOIL)?METRONIDAZOL|POLIMIXINA(?: B)?|COLISTINA|TIGECICLINA|SULFAMETOXAZOL(?: ?[-+/]? ?TRIMETOPRIMA?)?|BACTRIM|SMZ-?TMP|FLUCONAZOL|VORICONAZOL|MICAFUNGINA|CASPOFUNGINA|ANIDULAFUNGINA|ANFOTERICINA(?: B)?(?: LIPOSSOMAL)?|ACICLOVIR|GANCICLOVIR|OSELTAMIVIR|ALBENDAZOL|IVERMECTINA)';
  const NDIA = '(?:D ?(\\d{1,2})|(\\d{1,2}) ?[ºª°O]? ?DIA)(?![A-Z0-9])';
  const QT_D = '(?!\\s*(?:D[OAE] )?(?:GBTLI|INDUCAO|PROTOCOLO|QT\\b|QUIMIO))(?!\\s*:(?!\\s*\\d))';
  const RE_ATB = '(\\b' + ATB + '\\b(?:\\s+(?:\\d[^\\s,;()]*|EV|IV|VO|MG\\S*|G|UI))*(?:\\s*\\(?\\s*' + DT + '(?:\\s*[-–]\\s*(?:' + DT + ')?)?\\s*\\)?)?)(\\s*[-–:,]?\\s*)(\\(?)\\s*' + NDIA +
    '(?:\\s*(?:\\/|DE)\\s*(\\d{1,2})(?! ?\\/)(?:\\s*DIAS)?)?' + QT_D + '(\\s*\\))?';
  /** Tira o dia do antibiótico de uma linha. lista: linha de MEDICAMENTOS EM USO, onde a data que falta vira campo em branco. */
  function tirarDiaAtb(l, lista, hoje, tirado) {
    if (lista) { // "D6 DE CEFEPIME" -> "CEFEPIME D6"
      const n = norm(l), m = new RegExp('^(\\W*)(' + NDIA + ')\\s*(?:DE )?(?=' + ATB + '\\b)').exec(n);
      if (m) { const med = new RegExp('^' + ATB).exec(n.slice(m[0].length))[0], k = m[0].length + med.length; l = m[1] + l.slice(m[0].length, k) + ' D' + (m[3] || m[4]) + l.slice(k); }
    }
    let i = 0;
    for (;;) {
      const n = norm(l), re = new RegExp(RE_ATB, 'g'); re.lastIndex = i; const m = re.exec(n); if (!m) return l;
      const dia = +(m[4] || m[5]), ini = m.index, fim = ini + m[0].length, pre = l.slice(ini, ini + m[1].length).trimEnd(), aberto = m[3] && !m[7];
      let resto = l.slice(fim); i = fim;
      // Prazo ("suspender cefepime D7") é plano, não contagem: fica, e a página avisa.
      if (/(SUSPEND|SUSPENS|\bATE\b|COMPLETAR|RETIRAR)[^.;,\n]{0,25}$/.test(n.slice(0, ini))) continue;
      const total = m[6] ? (lista ? ' - FAZER POR ' : ' POR ') + m[6] + ' DIAS' : '', temData = new RegExp(DT).test(m[1].replace(/\d+\/\d+ ?H/g, ''));
      let novo;
      const dep = new RegExp('^\\s*[-–:,]?\\s*(?:EM |DESDE |INICIO:? )?(\\(?\\s*)(' + DT + ')(\\s*[-–]\\s*(?=\\)|$))?').exec(norm(resto));
      if (temData) novo = pre + (m[7] && !m[3] ? (/[-–]$/.test(pre) ? ' )' : ')') : '') + (aberto ? ' (' : '') + total;
      else if (dep) {
        const x = P.dif(hoje, P.lerData(dep[2], hoje) || hoje);
        if (!(dia <= 1 || dep[3] || x === dia || x + 1 === dia)) continue; // a data pode ser a do próprio D6
        resto = resto.replace(/^\s*[-–:,]?\s*/, ''); novo = pre + ' ' + (aberto ? '(' : '');
      } else if (aberto) { resto = resto.replace(/^\s*[-–:,]?\s*/, ''); novo = pre + ' ('; }
      else novo = pre + (lista ? ' (INÍCIO:      )' : '') + total;
      tirado.push(l.slice(ini, fim).trim());
      l = l.slice(0, ini) + novo + resto; i = ini + novo.length;
    }
  }

  // ---------- contradições a conferir ----------
  const MEDS = 'CEFEPIME|MEROPENEM|VANCOMICINA|TEICOPLANINA|PIPERACILINA|TAZOBACTAM|CEFTRIAXONA|AMICACINA|GENTAMICINA|OXACILINA|(?:BENZOIL)?METRONIDAZOL|POLIMIXINA|LINEZOLIDA|SULFAMETOXAZOL|BACTRIM|FLUCONAZOL|MICAFUNGINA|ANFOTERICINA|VORICONAZOL|ACICLOVIR|ALBENDAZOL|IVERMECTINA|ANLODIPINO|CAPTOPRIL|ENALAPRIL|HIDRALAZINA|ESPIRONOLACTONA|FUROSEMIDA|HIDROCLOROTIAZIDA|PREDNISONA|PREDNISOLONA|DEXAMETASONA|HIDROCORTISONA|ALOPURINOL|RASBURICASE|OMEPRAZOL|HIPER-?H?IDRATACAO|MORFINA|FENTANIL|MIDAZOLAM|CETAMINA|DEXMEDETOMIDINA|NORADRENALINA|ADRENALINA|MILRINONA|DOBUTAMINA|INSULINA|FILGRASTIM|LEVETIRACETAM|FENITOINA';
  const chaveMed = m => m.replace(/^HIPER-?H?IDRATACAO$/, 'HIPER-HIDRATACAO').replace(/^BENZOIL/, '');
  function conferir(secoes, hoje, datas, info) {
    const g = id => norm(secoes[id] || ''), o = [], achar = t => [...t.matchAll(new RegExp('\\b(?:' + MEDS + ')\\b', 'g'))];
    const lista = new Set(achar(g('emuso')).map(m => chaveMed(m[0]))), usados = new Set(achar(g('utilizados')).map(m => chaveMed(m[0])));
    const parou = /(SUSPEN|RETIRO|RETIRAD[OA]|ENCERR|FEZ USO|DESCALON)[^.;\n]{0,40}$/, faltam = new Map();
    ['condutas', 'evolucao'].forEach(id => { const t = g(id); achar(t).forEach(m => {
      const k = chaveMed(m[0]), antes = t.slice(0, m.index), sus = parou.test(antes) || /^[^.;\n]{0,15}SUSPENS/.test(t.slice(m.index + m[0].length));
      if (sus) { if (id === 'condutas' && lista.has(k) && !/AVALIAR[^.;\n]*$/.test(antes)) o.push(m[0] + ': suspenso nas condutas, mas continua em MEDICAMENTOS EM USO.'); }
      else if (!lista.has(k) && !usados.has(k) && !faltam.has(k)) faltam.set(k, m[0]);
    }); });
    if (faltam.size) o.push('Citado no texto, mas fora de MEDICAMENTOS EM USO: ' + [...faltam.values()].join(', ') + '.');
    for (const m of (g('condutas') + '\n' + g('programacao')).matchAll(new RegExp('\\bPARA (?:O )?(?:DIA )?(' + DT + ')', 'g'))) {
      const d = P.lerData(m[1], hoje); if (d && d < hoje) o.push('Programado para ' + m[1] + ', data que já passou.');
    }
    const todo = SECOES.filter(x => x.id !== 'acomp').map(x => g(x.id)).join('\n');
    const da = new RegExp(RE_ATB + '|\\b' + NDIA + '\\s*(?:DE )?' + ATB + '\\b').exec(todo);
    if (da) o.push('Ficou um dia de antibiótico no texto: "' + da[0].trim() + '". Prefira a data.');
    ((info && info.atb) || []).forEach(t => {
      const med = new RegExp(ATB).exec(norm(t))[0], n = +new RegExp(NDIA).exec(norm(t)).slice(1).find(Boolean), l = g('emuso').split('\n').find(x => x.includes(med));
      if (!l || !new RegExp(DT).test(l.replace(/\d+\/\d+ ?H/g, ''))) o.push(med + ' estava como D' + n + ', sem data de início.' + (n ? ' Contando o primeiro dia como D1, seria ' + P.br(P.somar(hoje, 1 - n)) + '; confirme.' : ''));
    });
    const dias = /\b(?:D ?)?\d{1,3} ?[ºª°]? ?(?:DIH|DI UTIP?|(?:DIAS? )?DE INTERNACAO)\b|\bDIH ?:? ?\d+/.exec(SECOES.map(x => g(x.id)).join('\n'));
    if (dias) o.push('O texto cita "' + dias[0] + '" no meio de uma frase. Prefira a data de internação.');
    const d = P.lerData((/DESMAME[^\n]{0,15}?(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)/.exec(g('emuso')) || [])[1], hoje);
    if (d && datas[29] && d !== datas[29]) o.push('Desmame do corticoide em ' + P.br(d) + ', mas o D29 é ' + P.br(datas[29]) + '.');
    Object.keys((info && info.agenda) || {}).forEach(n => { const c = info.d1 && P.somar(info.d1, n - 1); if (+n > 1 && c && c !== info.agenda[n]) o.push('D' + n + ' está como ' + P.br(info.agenda[n]) + ' no texto; pelo D1 seria ' + P.br(c) + '.'); });
    return [...new Set(o)];
  }

  // ---------- principal ----------
  function organizar(texto, hojePC) {
    texto = (texto || '').normalize('NFC').replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').replace(/[\u200b\ufeff]/g, '').replace(/\*\*/g, '');
    const pre = preparar(texto, hojePC), fora = pre.fora;
    texto = pre.texto
      .replace(/[ \t]*\(_[_\/ ]*\)/g, '').replace(/_{2,}(\/_+)*[ºª%]?/g, '') // lacunas do modelo em branco
      .replace(/([^\n#])[ \t]*(#+[ \t]*[A-Za-zÀ-ú])/g, '$1\n$2')
      .replace(/([.;]|\s{2}|\/\/)[ \t]*(?=(?:HD|HDA|HPP|MUC|CD|EF|DISPOSITIVOS|CULTURAS|CONDUTAS?|CONTROLES|PARECERES|PROGRAMA[ÇC][ÃA]O|EXAME F[ÍI]SICO|SINAIS VITAIS)\s*:)/g, '$1\n');
    texto = juntarCab(texto);
    const cx = {}, nc = [], cab = {}; SECOES.forEach(s => { cx[s.id] = []; }); cx.agenda = [];
    let atual = null, desc = null, data = pre.data;
    const titulos = texto.split('\n').map(l => acharTitulo(l, null)).filter(t => t && t.id === 'titulo');
    if (!data) titulos.some(t => (data = P.lerData(t.resto, hojePC)));
    const hoje = data || hojePC;
    const d = lerD1(texto, hoje);

    const usarCab = c => { c.pares.forEach(([rot, v]) => guardaCab(cab, rot, v)); if (c.controles.length) cx.controles.push(c.controles.join(' // ')); };
    const solto = l => {
      if (linhaVazia(l)) return;
      const c = lerCab(l), nome = x => /^(NOME|PACIENTE)( COMPLETO)?\s*:/.test(norm(x)) && fora.push({ motivo: 'Nome do paciente (o modelo não tem esse campo)', texto: x });
      if (c) { usarCab(c); c.sobra = c.sobra.filter(x => !nome(x)); if (!c.sobra.length) return; l = c.sobra.join(', '); } else if (nome(semBullet(l))) return;
      const o = orfa(l); if (o) cx[o].push(l); else nc.push(l.trim());
    };
    const guardar = l => {
      if (!l.trim()) return;
      if (atual === null) return solto(l);
      const n = norm(semBullet(l));
      if (atual === 'hd') return l.split(/\s\+\s|;/).forEach(p => {
        if (!p.trim()) return; const q = norm(p);
        cx[/\bLLA\b|LEUCEMIA/.test(q) ? 'base' : /GBTLI/.test(q) ? 'motivo' : /^\W*(BAIXO|ALTO|RISCO)/.test(q) && lerRisco(q) ? 'risco' : 'atuais'].push(p);
      });
      if (atual === 'exames') return cx[porConteudo(l) || 'lab'].push(l);
      if (['base', 'atuais', 'risco', 'cronologia'].includes(atual) && /GBTLI/.test(n) && /INICI|\bD ?1\b/.test(n)) return cx.motivo.push(l);
      if (['evolucao', 'hda', 'condutas'].includes(atual) && !/^\s*-\s/.test(l) && quantos(l, CTRL) >= 3) return cx.controles.push(l);
      if (['lab', 'imagem', 'exdiag'].includes(atual) && porConteudo(l) === 'acomp') return cx.acomp.push(l);
      if (atual === 'lab' && ['sorologias', 'imagem', 'culturas'].includes(porConteudo(l)) && (n.match(LAB) || []).length < 2) return cx[porConteudo(l)].push(l);
      if (atual === 'emuso' && /GBTLI/.test(n) && /INICI/.test(n)) return cx.motivo.push(l);
      if (atual === 'hda' && /^(NEGA )?ALERGIAS?\b/.test(n)) return cx.hpp.push(l);
      if (atual === 'programacao' && AUTO.test(n)) return autos.push(n);
      cx[atual].push(l);
    };
    const autos = [];
    texto.split('\n').forEach(l => {
      const c = (atual !== null || desc !== null || /^\s*#/.test(l)) && cabInteiro(l, cab);
      if (c) return usarCab(c);
      const t = acharTitulo(l, atual);
      if (!t) { if (desc !== null) { if (l.trim()) nc[desc] += '\n' + l.trim(); } else guardar(l); return; }
      if (t.desconhecido !== undefined) { if (!t.desconhecido) return; desc = nc.push(t.desconhecido) - 1; return; }
      desc = null;
      if (t.id === 'titulo') {
        atual = null;
        const r = t.resto.replace(/\d{1,2}\/\d{1,2}(\/\d{2,4})?/, '').replace(/^[\s:()–—-]+|[\s:()–—-]+$/g, '');
        if (r && !/^[\s–-]*(MANHA|TARDE|NOITE|DIURNA|NOTURNA)[\s–-]*$/.test(norm(r))) guardar(r); return;
      }
      if (t.id === 'ident') { atual = null; if (t.resto) guardar(t.resto); return; }
      if (t.id === 'exfis') { atual = 'evolucao'; cx.evolucao.push('AO EXAME: ' + t.resto); return; }
      atual = t.id; if (t.resto) guardar(DEF[t.id] && !DEF[t.id].livre && t.id !== 'controles' ? '- ' + semBullet(t.resto) : t.resto);
    });

    const ag = lerAgenda(cx.agenda.filter(l => semBullet(l)), hoje), ajustes = {};
    if (ag.antigo.length) fora.push({ motivo: 'Calendário antigo, trocado pelo do modelo', texto: ag.antigo.join('\n') });
    cx.acomp.push(...ag.acomp); nc.push(...ag.solto);
    if (!d.opcoes.length) { // sem data de início: deduz do calendário, se todas as etapas concordarem
      const u = [...new Set(Object.keys(ag.datas).filter(n => P.DIAS.includes(+n)).map(n => P.somar(ag.datas[n], 1 - n)))];
      if (u.length === 1) { d.d1 = u[0]; d.opcoes = u; d.calculado = true; }
    }
    P.DIAS.forEach(n => { if (ag.datas[n]) ajustes[n] = ag.datas[n]; });
    const ac = lerAcomp(cx.acomp.join('\n'), d.d1 || hoje);
    BLOCOS.forEach(n => { if (ac.b[n] && ac.b[n].data) ajustes[n] = ac.b[n].data; });
    autos.forEach(n => { if (/PROXIMAS COLETAS/.test(n)) for (const m of n.matchAll(/\bD(\d+) \((\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\)/g)) ajustes[m[1]] = ajustes[m[1]] || P.lerData(m[2], hoje); });
    const datas = P.calendario(d.d1, ajustes);
    const risco = lerRisco(norm(cx.risco.join('\n'))) || lerRisco(norm(cx.base.concat(cx.motivo, cx.atuais).join('\n'))) || (cx.risco.length ? null : lerRisco(norm(texto)));
    if (!cx.risco.some(l => !linhaVazia(l)) && risco) cx.risco = ['- ' + NOME_RISCO[risco]];
    // A linha que só repete protocolo e data dá lugar à do modelo; "LLA B" solto repete o diagnóstico por extenso.
    if (d.d1) cx.motivo = cx.motivo.filter(l => norm(l).replace(new RegExp(DT, 'g'), '').replace(/\b(PROTOCOLO|FASE|INDUCAO|GBTLI|2021|INICIAD[OA]|INICIO|EM|D[AEO])\b|[^A-Z0-9]/g, '') || (P.lerData(l, hoje) || d.d1) !== d.d1);
    if (cx.base.some(l => /LEUCEMIA/.test(norm(l)))) cx.base = cx.base.filter(l => !/^LLA[ -]*[BT]?\W*$/.test(norm(semBullet(l))));
    const lla = /\bLLA ?-? ?([BT])\b/.exec(norm(texto));
    if (lla && !cx.base.some(l => !linhaVazia(l))) cx.base = ['- LEUCEMIA LINFOBLÁSTICA AGUDA DE CÉLULAS ' + lla[1] + ' (LLA-' + lla[1] + ')'];
    if (d.d1 && !cx.motivo.some(l => /INDUCAO/.test(norm(l)) && P.lerData(l, hoje) === d.d1)) cx.motivo = cx.motivo.filter(l => !linhaVazia(l)).concat('- PROTOCOLO GBTLI 2021 - INÍCIO DA INDUÇÃO EM ' + P.br(d.d1));

    const dias = ['DIH', 'DI UTIP'].filter(k => cab[k]);
    if (dias.length) {
      fora.push({ motivo: 'Dias de internação (o modelo usa a data, na cronologia)', texto: dias.map(k => k + ': ' + cab[k]).join('\n') });
      if (!cx.cronologia.some(l => P.lerData(l, hoje))) dias.forEach(k => { const x = P.lerData(cab[k], hoje); if (x) cx.cronologia.push('- ' + (k === 'DIH' ? 'INTERNAÇÃO HOSPITALAR' : 'UTI PEDIÁTRICA') + ' ' + P.br(x) + ' - ATUAL'); });
    }
    const atb = [];
    ['emuso', 'utilizados', 'condutas', 'programacao', 'atuais', 'evolucao', 'hda'].forEach(id => { cx[id] = cx[id].map(l => tirarDiaAtb(l, id === 'emuso', hoje, atb)); });
    if (atb.length) fora.push({ motivo: 'Dia de antibiótico (o modelo usa a data de início)', texto: atb.join('\n') });
    const secoes = {};
    SECOES.forEach(s => { secoes[s.id] = s.id === 'cab' ? montarCab(cab) : s.id === 'acomp' ? montarAcomp(ac, datas) : montarSecao(s.id, cx[s.id]); });
    const auto = linhasAuto(datas, hoje);
    if (auto.length) secoes.programacao += '\n' + auto.join('\n');
    return { secoes, naoClassificado: nc, fora, info: { atb, agenda: ag.datas, outras: pre.outras, data: hoje, dataNoTexto: !!data, d1: d.d1, d1Opcoes: d.opcoes, d1Calculado: d.calculado, datas, risco, citaGBTLI: /GB?TLI|GLBTI|GBLTI/.test(norm(texto)) } };
  }
  const NOME_RISCO = { baixo: 'BAIXO RISCO', 'baixo-provisorio': 'BAIXO RISCO PROVISÓRIO', 'baixo-verdadeiro': 'BAIXO RISCO VERDADEIRO', intermediario: 'RISCO INTERMEDIÁRIO', alto: 'ALTO RISCO' };

  /** Reaplica o calendário nas partes geradas, sem tocar no que o médico escreveu. */
  function atualizarProtocolo(secoes, datas, hoje, d1) {
    const s = { ...secoes };
    s.acomp = montarAcomp(lerAcomp(s.acomp, d1 || hoje), datas);
    s.programacao = s.programacao.split('\n').filter(l => !AUTO.test(norm(semBullet(l)))).concat(linhasAuto(datas, hoje)).join('\n');
    if (d1) {
      const re = /(IN[ÍI]CIO DA INDU[ÇC][ÃA]O EM):?[ \t]*(\d{1,2}\/\d{1,2}(\/\d{2,4})?)?/;
      s.motivo = re.test(s.motivo) ? s.motivo.replace(re, '$1 ' + P.br(d1)) : s.motivo + '\n- PROTOCOLO GBTLI 2021 - INÍCIO DA INDUÇÃO EM ' + P.br(d1);
    }
    return s;
  }
  function acrescentar(secoes, id, trecho) {
    const s = { ...secoes };
    if (id === 'cab') { // preenche os campos do cabeçalho em vez de repetir a linha
      const v = {}, extra = [];
      juntarCab(s.cab + '\n' + trecho).split('\n').forEach(l => {
        if (linhaVazia(l)) return; const c = lerCab(l);
        if (!c) return extra.push(l.trim());
        c.pares.forEach(([rot, x]) => guardaCab(v, rot, x)); if (c.sobra.length + c.controles.length) extra.push(c.sobra.concat(c.controles).join(' | '));
      });
      s.cab = [montarCab(v)].concat(extra.map(caixa)).join('\n'); return s;
    }
    if (id === 'acomp') { s.acomp = '- ' + caixa(trecho).split('\n').join('\n- ') + '\n' + s.acomp; return s; }
    s[id] = montarSecao(id, s[id].split('\n').concat(trecho.split('\n').map(l => DEF[id].livre || id === 'controles' ? l : '- ' + semBullet(l))));
    return s;
  }
  function montarTexto(secoes, data) {
    return SECOES.map(s => s.id === 'cab' ? '# EVOLUÇÃO MÉDICA MANHÃ - ' + P.br(data) + '\n' + secoes.cab : '# ' + s.titulo + '\n' + secoes[s.id]).join('\n\n');
  }
  /** Campos em branco da seção. Blocos de etapa futura não contam. */
  function pendencias(id, txt, hoje) {
    let futuro = false, n = 0;
    txt.split('\n').forEach(l => {
      const m = /^D(?:5|12|19|26|49)\b(?: \((.*?)\))?.*:$/.exec(l.trim());
      if (id === 'acomp' && m) { const d = P.lerData(m[1], hoje); futuro = !d || d > hoje; return; }
      if (!futuro) n += (l.match(/:(?=\s*$| {2,}|\s*\/)/g) || []).length;
    });
    return n;
  }

  // ---------- dados para os alertas ----------
  const NUM = '([<>]?\\s*\\d+(?:[.,]\\d+)*)';
  function contagem(cru, resto, neutro) {
    const t = cru.replace(/[<>\s]/g, '');
    let v = /^\d{1,3}(\.\d{3})+$/.test(t) ? +t.replace(/\./g, '') : /^\d+$/.test(t) ? +t : null;
    if (/^\s*%/.test(resto)) { const p = /^\s*%\s*\(?\s*=?\s*(\d{1,3}(?:\.\d{3})+|\d+)\b(?!\s*%|\/)/.exec(resto); return p ? +p[1].replace(/\./g, '') : undefined; }
    if (/^\s*(MIL|X ?10\^?3|K)\b/.test(resto)) return Math.round(parseFloat(t.replace(',', '.')) * 1000);
    return v === null || v < (neutro ? 100 : 50) ? undefined : v; // "0,9" ou "45" sem unidade: ambíguo
  }
  function lerDados(secoes, hoje) {
    const g = id => norm(secoes[id] || ''), crit = {}, origem = {}, ach = { leuco: [], neutro: [], brt: [], brd: [] };
    let dataLinha = null;
    (g('lab')).split('\n').forEach(l => {
      const d = P.lerData(l, hoje); if (d) dataLinha = d;
      const par = new RegExp('\\b(?:BT|BRT) ?\\/ ?(?:BD|BRD)\\s*[:=]?\\s*' + NUM + ' ?\\/ ?' + NUM).exec(l);
      const dec = x => parseFloat(x.replace(/[<>\s]/g, '').replace(',', '.'));
      if (par) { ach.brt.push([dataLinha, dec(par[1])]); ach.brd.push([dataLinha, dec(par[2])]); }
      const pega = (k, re, f) => {
        const m = new RegExp('\\b(?:' + re + ')\\b\\.?\\s*(?:TOTA(?:L|IS))?\\s*[:=]?\\s*' + NUM + '((?:\\s*(?:%|MIL)?\\s*(?:>|→|->)\\s*\\d+(?:[.,]\\d+)*)*)(.{0,25})').exec(l);
        if (!m) return; let v = m[1]; const seq = m[2].match(/\d+(?:[.,]\d+)*/g); if (seq) v = seq[seq.length - 1];
        const x = f(v, m[3]); ach[k].push([dataLinha, x]);
      };
      pega('leuco', 'LEUCO(?:CITOS|GRAMA)?S?|GB|LEUC', (v, r) => contagem(v, r, false));
      pega('neutro', 'NEUTROFILOS|NEUTRO|NEUT|CAN|ANC', (v, r) => contagem(v, r, true));
      if (!par) { pega('brt', 'BRT|BT|BILIRRUBINA TOTAL', dec); pega('brd', 'BRD|BD|BILIRRUBINA DIRETA', dec); }
    });
    Object.keys(ach).forEach(k => {
      const x = ach[k]; if (!x.length) return;
      const m = x.reduce((a, b) => (b[0] || '') >= (a[0] || '') ? b : a);
      if (m[1] !== undefined && !Number.isNaN(m[1])) { crit[k] = m[1]; origem[k] = m[0]; }
    });
    const clin = (g('atuais') + '\n' + g('evolucao')), NEG = /(SEM|NEGA|AUSENCIA DE|NAO APRESENTA)\s[^.;\n]{0,30}$/;
    const busca = (re, grave) => {
      let r; for (const m of clin.matchAll(re)) {
        const antes = clin.slice(0, m.index), dep = clin.slice(m.index + m[0].length, m.index + m[0].length + 30);
        if (NEG.test(antes)) r = r || 'nao';
        else if (/^[^.;\n]*(RESOLVID|TRATAD|DESCARTAD|AFASTAD|\?)/.test(dep)) continue;
        else if (!grave || grave.test(dep)) r = 'sim'; else if (r === 'nao') r = undefined;
      } return r;
    };
    const mu = busca(/MUCOSITE/g, /^\s*(ORAL )?(GRAVE|SEVERA|(GRAU |G ?)(3|4|III|IV)\b)/); if (mu) crit.mucosite = mu;
    if (busca(/TIFLITE|CHOQUE SEPTICO|VARICELA/g) === 'sim') crit.infeccao = 'sim';
    const doenca = ['base', 'atuais', 'exdiag', 'hda', 'risco'].map(g).join('\n');
    if (/SNC ?(3\b|POSITIVO|\(?\+\)?)|\bPLT\b (POSITIV|\+)|PUNCAO LOMBAR TRAUMATICA|(KMT2A|T\(1;19\)) ?:? ?(POSITIVO|\(?\+\)?|DETECTAD|PRESENTE)/.test(doenca)) crit.lcrD12 = 'sim';

    const ac = lerAcomp(secoes.acomp || '', hoje), registros = {}, tropSemHora = {};
    const PEND = /^(AGUARD|PENDENTE|SOLICITAD|COLETAD[AO]\W*$|A COLETAR|PREVIST)/;
    BLOCOS.forEach(n => {
      registros[n] = {}; const b = ac.b[n]; if (!b) return;
      Object.keys(b.v).forEach(k => { registros[n][k] = !!b.v[k]; });
      tropSemHora[n] = b.extras.some(e => /^TROP/.test(norm(e)));
    });
    const drm = ac.b[19] && ac.b[19].v.drm && !PEND.test(norm(ac.b[19].v.drm)) ? P.lerDRM(ac.b[19].v.drm) : null;
    // Só conta como registro o que tem valor: linhas em branco do modelo saem.
    const texto = SECOES.filter(s => s.id !== 'acomp' && s.id !== 'programacao').map(s => (secoes[s.id] || '').split('\n').filter(l => !linhaVazia(l)).join('\n')).map(norm).join('\n')
      .replace(/[A-Z][A-Z0-9 ]*:(?=\s*$| {2,}|\s*\/)/gm, '');
    return { crit, origem, registros, tropSemHora, drm, texto, risco: lerRisco(g('risco')), corticoide: /PREDNIS|DEXAMETASONA/.test(g('emuso')) && !/(?<!INICIAR (O )?)DESMAME/.test(g('emuso') + g('condutas')) };
  }
  return { SECOES, NOME_RISCO, norm, organizar, montarTexto, atualizarProtocolo, acrescentar, pendencias, lerDados, conferir };
});
