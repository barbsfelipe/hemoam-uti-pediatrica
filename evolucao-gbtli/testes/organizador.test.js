const test=require('node:test'),A=require('node:assert/strict');
const O=require('../organizador.js'),P=require('../protocolo.js');
const HOJE='2026-03-21';
// Exemplo fictício
const BAGUNCA=`Evolução médica 21/03/26
DIH 12 LEITO 5  PESO: 18 kg SC 0,74
HD: LLA B alto risco; neutropenia febril
protocolo GBTLI 2021, inicio da indução em 10/03/26
HDA: Criança com febre há 3 semanas, palidez.
Transferida do interior.
Alergias: nega
MUC:
- prednisona 60mg/m2/dia (10/03 - )
- fentanil 1 µg/kg/h
Dispositivos: CVC em jugular direita (09/03)
Culturas
HMC 1 e 2 (18/03): negativas até o momento
LAB
20/03: Hb 8,1 Leuco 2300 > 900 Neut 280 plaq 23.000 BT 2,5 BD 1,6
exames
Rx de tórax (09/03): sem alargamento
D5 (14/03): LCR negativo, ECG pré normal, troponina 4h 0,01
D19 previsto
Exame físico: BEG, hipocorado
AC: RCR 2T BNF  AP: MV+ sem RA
ABD: flácido, sem mucosite
sinais vitais: Tax 36,5 FC 110 FR 24 PAM 65 Sat 98% BH +120
CD:
- manter cefepime
- MEROPENEM D1 (10/02) suspenso
algo solto sem titulo?
Programação: transfundir se Hb < 7`;
const r=O.organizar(BAGUNCA,HOJE), T=O.montarTexto(r.secoes,r.info.data);
test('distribui nas seções',()=>{
  const s=r.secoes;
  A.doesNotMatch(s.cab,/DIH/);A.match(s.cab,/LEITO: 5/);A.match(s.cab,/PESO: 18 KG/);A.match(s.cab,/SC: 0,74/);
  A.match(s.base,/LLA B/);A.match(s.atuais,/NEUTROPENIA/);A.match(s.risco,/ALTO RISCO/);
  A.match(s.hda,/TRANSFERIDA/);A.match(s.hpp,/ALERGIAS: NEGA/);A.match(s.emuso,/PREDNISONA/);
  A.match(s.dispositivos,/CVC/);A.match(s.culturas,/HMC 1 E 2 \(18\/03\)/);A.match(s.lab,/HB 8,1/);
  A.match(s.imagem,/RX DE TÓRAX/);A.match(s.acomp,/D5 \(14\/03\/2026\):\n- LCR: NEGATIVO/);
  A.match(s.evolucao,/AO EXAME: BEG/);A.match(s.evolucao,/AUSCULTA CARDÍACA: RCR/);A.match(s.evolucao,/AUSCULTA PULMONAR: MV/);
  A.match(s.controles,/TAX: 36,5 .*FC: 110 .*FR: 24 .*PAM: 65 .*SAT: 98% .*BH: \+120/);
  A.match(s.condutas,/CEFEPIME/);A.match(s.programacao,/TRANSFUNDIR/);
});
test('D1, data e risco saem do texto',()=>{
  A.equal(r.info.d1,'2026-03-10');A.equal(r.info.data,HOJE);A.equal(r.info.risco,'alto');A.equal(r.info.citaGBTLI,true);
});
test('µg vira MCG',()=>{A.match(r.secoes.emuso,/1 MCG\/KG/);A.doesNotMatch(T,/ΜG| MG\/KG\/H/)});
test('nada se perde',()=>{
  const n=s=>O.norm(s.replace(/[µμ]g/g,'mcg'));
  const fim=n(T+' '+r.naoClassificado.join(' ')+' '+r.fora.map(f=>f.texto).join(' ')).match(/[A-Z0-9,]{3,}/g);
  const titulos=new Set(['MUC','LAB','EXAMES','SINAIS','VITAIS','EVOLUCAO','MEDICA','ABD','EXAME','FISICO']);
  const faltou=n(BAGUNCA).match(/[A-Z0-9,]{3,}/g).map(w=>w.replace(/,+$/,'')).filter(w=>w.length>2&&!titulos.has(w)&&!fim.some(f=>f.replace(/,+$/,'')===w));
  A.deepEqual(faltou,[]);
});
test('dados para alertas: último da sequência, data e negação',()=>{
  const d=O.lerDados(r.secoes,HOJE);
  A.equal(d.crit.leuco,900);A.equal(d.crit.neutro,280);A.equal(d.crit.brt,2.5);A.equal(d.crit.brd,1.6);
  A.equal(d.origem.leuco,'2026-03-20');A.equal(d.crit.mucosite,'nao');A.equal(d.crit.infeccao,undefined);
  A.equal(d.registros[5].lcr,true);A.equal(!!d.registros[5].troppre,false);A.equal(d.registros[5].trop4,true);
});
test('valores ambíguos não são adivinhados',()=>{
  const c=l=>O.lerDados({lab:l},HOJE).crit;
  A.equal(c('- LEUCO 0,9 NEUT 30%').leuco,undefined);A.equal(c('- LEUCO 0,9 NEUT 30%').neutro,undefined);
  A.equal(c('- LEUCO 1,2 MIL').leuco,1200);A.equal(c('- LEUCÓCITOS: 1.200').leuco,1200);
  A.equal(c('- NEUTRÓFILOS 30% (360)').neutro,360);
  A.equal(c('- 20/03: LEUCO 5000\n- 18/03: LEUCO 700').leuco,5000);
  A.equal(c('- BT/BD 2,3/1,5').brd,1.5);
});
test('D1 de antibiótico não é D1 do protocolo; D12 de indução é',()=>{
  A.equal(O.organizar('MUC: MEROPENEM D1 (10/03)',HOJE).info.d1,null);
  A.equal(O.organizar('Paciente no D12 de indução GBTLI',HOJE).info.d1,'2026-03-10');
  A.equal(O.organizar('GBTLI D1 10/03\nInício da indução em 12/03',HOJE).info.d1,null);
});
test('vazio: tudo em branco com rótulos, sem marcador e sem nega',()=>{
  const v=O.organizar('',HOJE),t=O.montarTexto(v.secoes,HOJE);
  O.SECOES.filter(s=>s.titulo).forEach(s=>A.ok(t.includes('# '+s.titulo),s.titulo));
  A.doesNotMatch(t,/PREENCHER|___|NEGA/);A.match(t,/- ALERGIAS:/);A.match(t,/TAX:/);A.match(t,/- TIPO:/);
  A.ok(O.pendencias('controles',v.secoes.controles)>=8);
});
test('etapa futura não conta como pendência',()=>{
  const s=O.organizar('D1 GBTLI 20/03',HOJE).secoes;
  A.match(s.acomp,/D5 \(24\/03\/2026\):/);A.equal(O.pendencias('acomp',s.acomp,HOJE),0);
});
test('ida e volta estável, com data ajustada',()=>{
  const b=O.organizar(T,HOJE);A.equal(O.montarTexto(b.secoes,b.info.data),T);A.deepEqual(b.naoClassificado,[]);
  const aj=P.calendario('2026-03-10',{12:'2026-03-25',42:'2026-04-22'});
  const t2=O.montarTexto(O.atualizarProtocolo(r.secoes,aj,HOJE,'2026-03-10'),HOJE),c=O.organizar(t2,HOJE);
  A.equal(c.info.datas[12],'2026-03-25');A.equal(c.info.datas[42],'2026-04-22');A.equal(O.montarTexto(c.secoes,HOJE),t2);
  const v=O.montarTexto(O.organizar('',HOJE).secoes,HOJE);A.equal(O.montarTexto(O.organizar(v,HOJE).secoes,HOJE),v);
});
test('título desconhecido e texto solto vão para a caixa',()=>{
  const x=O.organizar('Paciente do leito azul\n# FISIOTERAPIA\nSessão de manhã\n# CONDUTAS\n- manter',HOJE);
  A.match(x.naoClassificado.join('|'),/leito azul/i);A.match(x.naoClassificado.join('|'),/FISIOTERAPIA[\s\S]*Sess/i);
  A.match(x.secoes.condutas,/MANTER/);
});
test('modelo em branco com lacunas sai em branco',()=>{
  const x=O.organizar('DIH: __º (__/__/____) | LEITO: ___\n# ESTRATIFICAÇÃO DE RISCO\n- BAIXO RISCO PROVISÓRIO / RISCO INTERMEDIÁRIO / ALTO RISCO (ESTRATIFICADO EM __/__)\n# CULTURAS\n- URC (__/__/__): ___\n# PARECERES DE ESPECILISTA:\n-',HOJE);
  const t=O.montarTexto(x.secoes,HOJE);A.doesNotMatch(t,/_|ESPECILISTA/);A.match(x.secoes.risco,/^- GRUPO DE RISCO:/);A.equal(x.info.risco,null);A.deepEqual(x.naoClassificado,[]);
});

// ---------- cabeçalho ----------
const cabDe=t=>O.organizar(t,HOJE);
const campo=(cab,rot)=>(new RegExp('(?:^|\\| )'+rot+': +([^|\\n]*)').exec(cab)||['',''])[1].trim();
test('cabeçalho: peso, altura e SC em vários formatos',()=>{
  ['PESO: 18 KG | ALTURA: 110 CM | SC: 0,74 M2','# PESO: 18 KG | ALTURA: 110 CM | SC: 0,74','# IDENTIFICAÇÃO\nPESO: 18 KG\nALTURA: 110 CM\nSC: 0,74',
   '# HDA: febre\nPESO: 18 KG | ALTURA: 110 CM | SC: 0,74','# HPP\n- alergias: nega\nPESO: 18 KG\nEST: 110 CM\nSC: 0,74','P: 18 kg, E: 110 cm, SC: 0,74 m²',
   'PESO ATUAL: 18 KG ALT: 110 CM S.C.: 0,74','PESO (KG): 18 ALTURA (CM): 110 SC (M²): 0,74','PESO:\n18 KG\nALTURA:\n110 CM\nSC:\n0,74','PESO/ALTURA/SC: 18 KG / 110 CM / 0,74 M2',
   'PESO | ALTURA | SC\n18 KG | 110 CM | 0,74','5 anos, 18 kg, 110 cm, SC 0,74 m2','Peso\t18 kg\tAltura\t110 cm\tSC\t0,74','PESO - 18 KG - ALTURA - 110 CM - SC - 0,74',
   'PESO DE 18 KG, ESTATURA DE 110 CM, SUP. CORPÓREA DE 0,74 M²','**PESO:** 18 KG **ALTURA:** 110 CM **SC:** 0,74','PESO: 18 KG | FC: 110 | FR: 24 | ALTURA: 110 CM | SC: 0,74'
  ].forEach(t=>{const x=cabDe(t+'\n# CULTURAS\n- HMC negativa'),c=x.secoes.cab;
    A.match(campo(c,'PESO'),/^18( KG)?$/,t);A.match(campo(c,'ALTURA'),/^110( CM)?$/,t);A.match(campo(c,'SC'),/^0,74( M[2²])?$/,t);
    A.deepEqual(x.naoClassificado,[],t);
    const T=O.montarTexto(x.secoes,HOJE);A.equal((T.match(/PESO/g)||[]).length,1,t);A.equal((T.match(/ALTURA/g)||[]).length,1,t);});
});
test('cabeçalho: trecho enviado pelo médico preenche o campo, sem repetir a linha',()=>{
  let s=cabDe('# X\nabc').secoes;s=O.acrescentar(s,'cab','PESO: 18 KG ALTURA 110');s=O.acrescentar(s,'cab','sc 0,74 | sexo: m');
  A.equal(campo(s.cab,'PESO'),'18 KG');A.equal(campo(s.cab,'SC'),'0,74');A.equal(s.cab.match(/PESO/g).length,1);A.match(s.cab,/\| SEXO: M/);
});
test('cabeçalho: não confunde outros dados nem perde texto',()=>{
  const x=cabDe('PACIENTE: FULANO, 12º DIH, LEITO 05, 5 ANOS\nPESO: 18,5 KG | SEXO: M\n# HDA\nPeso 18 kg na admissão, evoluiu bem\n# CONTROLES\nPESO: 17,8 KG\nFC 110 FR 24 PAM 60\n# LAB\nALT 45\n# HPP\n- PESO AO NASCER: 3 KG\n# EM USO\n- HEPARINA SC 50 UI'),s=x.secoes;
  A.doesNotMatch(s.cab,/DIH/);A.equal(campo(s.cab,'LEITO'),'05');A.equal(campo(s.cab,'IDADE'),'5 ANOS');A.equal(campo(s.cab,'PESO'),'18,5 KG');A.equal(campo(s.cab,'ALTURA'),'');A.equal(campo(s.cab,'SC'),'');
  A.match(s.hda,/18 KG NA ADMISSÃO/);A.match(s.controles,/PESO: 17,8/);A.match(s.lab,/ALT 45/);A.match(s.hpp,/NASCER: 3 KG/);A.match(s.emuso,/SC 50 UI/);
  A.deepEqual(x.naoClassificado,[]);A.match(s.cab,/SEXO: M/);A.deepEqual(x.fora.map(f=>f.texto),['PACIENTE: FULANO','DIH: 12º']);
});
test('reorganizar a evolução já pronta não duplica nem apaga nada',()=>{
  A.equal(O.montarTexto(O.organizar(T,HOJE).secoes,HOJE),T);
});

// ---------- modelo antigo do iDoctor (caso fictício) ----------
const ANTIGA=`# EVOLUÇÃO UTI PEDIÁTRICA – 14/03/26 MANHÃ
***O QUE ESTIVER EM NEGRITO, NÃO RETIRAR DAS EVOLUÇÕES, PROTOCOLO GBTLI 2021***
NOME: FULANO // IDADE: 7 ANOS // SEXO: MASCULINO // LEITO: 2 // PESO SECO: 20 KG //

PESO CALÓRICO: 15 KCAL // SC: 0,8 M²  // ALT:120 CM // PESO DA ADMISSÃO NA UTI :21,3 KG
# DIH: 4°
# DI UTIP: 1º
# PROCEDÊNCIA:

ENFERMARIA LEITO 99

# CRONOLOGIA DE INTERNAÇÃO:
- UTI PEDIATRICA 13-03-26 _____
# HIPÓTESES DIAGNÓSTICAS:
- LEUCEMIA LINFOBLÁSTICA AGUDA DE CÉLULAS B (LLA-B).
# DIAGNÓSTICO DE BASE: LLA B
# INDUÇÃO GBTLI - 2021 INICIADO EM : 10/03/26
# DATAS IMPORTANTES PROTOCOLO GBTLI :
- D0 ( 09/03/26): EXS LAB; PARECER DA CARDIOLOGISTA.
- D5 (14/03/26): EXS LAB; TROPONINA NA HORA 4, LCR
OBS: MADIT NAO REALIZADO
- D12 ( 22/03/26 ): EXS LAB; LCR SE SNC +, CHECAR

SE TEM CRITÉRIOS PARA POSTERGAR
- D 42 ( 20/04/26): COLETAR EXS
# HDA:
CRIANÇA COM FEBRE E

PALIDEZ HÁ DIAS.
# MEDICAÇÕES EM USO:
- PROTOCOLO INDUÇÃO - GBTLI 2021- INICIADO EM 10/03/26
- PREDNISONA (10/03/26- ) INICIAR DESMAME EM 01/04/26
- CEFEPIME ((09/03 _____ ))
# EXAMES LABORATORIAIS RELEVANTES:
- SOROLOGIAS (08/03/26) = NEGATIVAS AS LIBERADAS
- ECG / ECOCARDIOGRAMA / USG DE ABD: SOLICITADOS
# CONTROLES 24H: 13/03 A 14/03
TAX: 36°C  //  FC: 90 BPM
DH: 2,1 ML/KG/H  //  + 200,5 ML  //  DXT 110 MG/DL  //  DU 1010
# CONDUTAS:
MANTENHO VANCOMICINA
SUSPENDO CEFEPIME
JEJUM (MADIT PARA DIA 05/03)`;
const ANTERIOR=`
Dra. BELTRANA DE TAL
13/03/2026 20:10
[Copiar](http://exemplo/x)
Pediatra / (36) UTI
# EVOLUÇÃO MÉDICA NOITE
# DIAGNÓSTICOS ATUAIS
- TROMBOSE
# CONTROLES (12H)
FC: 80
# CONDUTAS
- NOITE`;
const g=O.organizar(ANTIGA,'2026-03-15');
test('modelo antigo: D1, calendário e seções',()=>{
  const s=g.secoes;A.equal(g.info.d1,'2026-03-10');A.equal(g.info.data,'2026-03-14');A.deepEqual(g.naoClassificado,[]);
  A.match(s.cab,/^LEITO: 2 \| IDADE: 7 ANOS \| PESO: 20 KG \(SECO\) \| ALTURA: 120 CM \| SC: 0,8 M² \| SEXO: MASCULINO \| PESO DA ADMISSÃO NA UTI: 21,3 KG \| PCAL: 15 KCAL \| PROCEDÊNCIA: ENFERMARIA LEITO 99$/);
  A.match(s.cronologia,/13\/03\/26 - ATUAL/);A.equal(s.base.split('\n').length,1);A.equal(s.motivo,'- PROTOCOLO GBTLI 2021 - INÍCIO DA INDUÇÃO EM 10/03/2026');
  A.match(s.emuso,/CEFEPIME \(09\/03 - \)/);A.doesNotMatch(s.emuso,/GBTLI/);A.equal(s.hda,'CRIANÇA COM FEBRE E PALIDEZ HÁ DIAS.');
  A.match(s.sorologias,/NEGATIVAS AS LIBERADAS/);A.match(s.imagem,/SOLICITADOS/);A.match(s.acomp,/OBS: MADIT NAO REALIZADO\nD12 \(22\/03\/2026\)/);
  A.match(s.controles,/^24H: 13\/03 A 14\/03\nTAX: 36°C \/\/ FC: 90 BPM .*DH: 2,1 ML\/KG\/H \/\/ BH: \+200,5 ML .*DU: 1010 \/\/ DXT: 110 MG\/DL$/);
});
test('modelo antigo: calendário trocado e instrução ficam visíveis em "fora", e reorganizar não muda nada',()=>{
  A.deepEqual(g.fora.map(f=>f.motivo.split(',')[0].split(' (')[0]),['Instrução do modelo antigo','Nome do paciente','Calendário antigo','Dias de internação']);
  const t=O.montarTexto(g.secoes,g.info.data);A.equal(O.montarTexto(O.organizar(t,'2026-03-15').secoes,g.info.data),t);
});
test('contradições a conferir',()=>{
  const c=O.conferir(g.secoes,g.info.data,g.info.datas,g.info).join('\n');
  A.match(c,/fora de MEDICAMENTOS EM USO: VANCOMICINA\./);A.match(c,/CEFEPIME: suspenso/);A.match(c,/05\/03, data que já passou/);A.match(c,/Desmame.*01\/04\/2026.*07\/04\/2026/);A.match(c,/D12 está como 22\/03\/2026.*21\/03\/2026/);
});
test('duas evoluções coladas: usa a mais recente, em qualquer ordem, e guarda a outra',()=>{
  [ANTIGA+'\n'+ANTERIOR,ANTERIOR+'\n'+ANTIGA].forEach(t=>{const x=O.organizar(t,'2026-03-15');
    A.equal(x.info.outras,1);A.equal(x.info.data,'2026-03-14');A.deepEqual(x.secoes,g.secoes);A.ok(x.fora.some(f=>/TROMBOSE/.test(f.texto)));});
});
test('DIH nunca sai na evolução; a data vai para a cronologia só se ela não tiver datas',()=>{
  const a=cabDe('DIH: 12º (10/03/2026) | DI UTIP: 3 | LEITO: 5'),b=cabDe('DIH: 12º (10/03/2026)\n# CRONOLOGIA DE INTERNAÇÃO\n- ENFERMARIA 09/03/26 - ATUAL'),c=cabDe('DIH:      | LEITO:      | IDADE:');
  [a,b,c].forEach(x=>{A.doesNotMatch(O.montarTexto(x.secoes,HOJE),/DIH|DI UTIP/);A.deepEqual(x.naoClassificado,[]);});
  A.equal(a.secoes.cronologia,'- INTERNAÇÃO HOSPITALAR 10/03/2026 - ATUAL');A.equal(b.secoes.cronologia,'- ENFERMARIA 09/03/26 - ATUAL');
});
test('dias de internação: outras formas também saem; no meio de frase só avisa',()=>{
  ['6º DIH, 1º DI UTIP','6º DIA DE INTERNAÇÃO HOSPITALAR','1º DIA DE UTI','D6 DE INTERNAÇÃO','D1 DE UTI','DIH: D6','DI UTIP: D1','D.I.H.: 6','# DIAGNÓSTICOS ATUAIS\n- 6º DIH\n- NEUTROPENIA'].forEach(t=>{
    const x=cabDe(t);A.doesNotMatch(O.montarTexto(x.secoes,HOJE),/DIH|D\.I|DI UTI|DE UTI|DIA DE|D\d DE/,t);A.deepEqual(x.naoClassificado,[],t);A.equal(x.fora.length,1,t);});
  const y=cabDe('# EVOLUÇÃO/EXAME FÍSICO\nPACIENTE NO 6º DIH, ESTÁVEL\nHÁ 6 DIAS DE FEBRE');
  A.match(y.secoes.evolucao,/NO 6º DIH, ESTÁVEL/);A.match(O.conferir(y.secoes,HOJE,y.info.datas,y.info).join(),/6º DIH/);
});
test('dia de antibiótico sai; fica a data de início ou o campo em branco',()=>{
  const V=' (INÍCIO:      )',em=t=>cabDe('# EM USO\n- '+t).secoes.emuso;
  [['CEFEPIME D6','CEFEPIME'+V],['CEFEPIME (D6)','CEFEPIME'+V],['D6 DE CEFEPIME','CEFEPIME'+V],['6º DIA DE CEFEPIME','CEFEPIME'+V],['CEFEPIME 6º DIA','CEFEPIME'+V],
   ['CEFEPIME 50MG/KG 8/8H EV D6','CEFEPIME 50MG/KG 8/8H EV'+V],['CEFEPIME D6/10','CEFEPIME'+V+' - FAZER POR 10 DIAS'],
   ['CEFEPIME D6 (16/03 - )','CEFEPIME (16/03 - )'],['CEFEPIME (16/03) D6','CEFEPIME (16/03)'],['CEFEPIME (16/03 - D6)','CEFEPIME (16/03 - )'],['CEFEPIME D1 16/03','CEFEPIME 16/03'],['CEFEPIME D1: 16/03','CEFEPIME 16/03'],['CEFEPIME (D6 - 16/03)','CEFEPIME (16/03)'],
   ['CEFEPIME D6 + VANCOMICINA D3','CEFEPIME'+V+' + VANCOMICINA'+V],['CEFEPIME D6 (21/03)','CEFEPIME D6 (21/03)'],['PREDNISONA D12','PREDNISONA D12'],['DAUNORRUBICINA D5','DAUNORRUBICINA D5'],['CEFEPIME (16/03 - )','CEFEPIME (16/03 - )']
  ].forEach(([a,b])=>{A.equal(em(a),'- '+b,a);A.equal(em(b),'- '+b,'de novo: '+b);});
});
test('dia de antibiótico no texto corrido, avisos e D da quimioterapia intacto',()=>{
  const x=cabDe('INDUÇÃO GBTLI INICIADO EM 10/03/26\n# EM USO\n- CEFEPIME D6\n# EVOLUÇÃO/EXAME FÍSICO\nAFEBRIL, EM USO DE CEFEPIME D6, NO D12 DO GBTLI.\n# CONDUTAS\n- MANTENHO CEFEPIME (D6)\n- SUSPENDER VANCOMICINA D7\n- MANTENHO CEFEPIME, D12 DO PROTOCOLO HOJE'),s=x.secoes;
  A.match(s.evolucao,/EM USO DE CEFEPIME, NO D12 DO GBTLI\./);A.match(s.condutas,/- MANTENHO CEFEPIME\n/);A.match(s.condutas,/VANCOMICINA D7/);A.match(s.condutas,/CEFEPIME, D12 DO PROTOCOLO/);A.match(s.acomp,/^D12 \(21/m);
  const c=O.conferir(s,HOJE,x.info.datas,x.info).join('\n');A.match(c,/CEFEPIME estava como D6, sem data.*16\/03\/2026/);A.match(c,/VANCOMICINA D7/);
  A.ok(x.fora.some(f=>/CEFEPIME D6/.test(f.texto)));
  A.doesNotMatch(O.conferir({...s,emuso:'- CEFEPIME (16/03 - )'},HOJE,x.info.datas,x.info).join(),/sem data/);
});
