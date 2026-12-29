/* Motor da ordem de Iniciativa: Tormenta20 (LB pp. 119, 231-236) e A Lenda de Ghanor RPG (LB pp. 80, 188-192).
   Não conhece a tela. Toda função recebe o estado e o altera; quando a regra não deixa, lança Error com
   o texto para mostrar ao mestre.

   A lista `combatentes` É a ordem: a posição manda e `ini` acompanha, sempre do maior para o menor.
   A vez seguinte é sempre do primeiro da lista que ainda pode agir na rodada. Disso saem sozinhos o
   Plano de Ação (quem passa à frente age logo depois) e a reorganização à mão. */
(function (raiz) {
  'use strict';
  const TIPOS = ['jogador', 'aliado', 'inimigo'];
  const SISTEMAS = ['t20', 'ghanor'];
  const MODOS = ['unico', 'valor', 'individual'];

  const inteiro = (v, padrao = 0, min = -999, max = 999) => {
    if (v === '' || v === null || v === undefined) return padrao;
    const n = Math.trunc(Number(v));
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : padrao;
  };
  const d20 = (rng) => 1 + Math.floor((rng || Math.random)() * 20);
  const sinal = (n) => (n < 0 ? '−' + Math.abs(n) : '+' + n);
  const erro = (m) => { throw new Error(m); };

  const novoEstado = () => ({
    sistema: 't20', modoInimigos: 'unico', fase: 'preparo', rodada: 0, vez: null, fimRodada: false,
    seq: 0, combatentes: [], log: [],
  });

  /** Valor da perícia: metade do nível + Des + treino + outros (LB T20 p. 35; Ghanor p. 75). */
  function calcularBonus({ nivel, des, treinado, outros }) {
    const n = inteiro(nivel, 1, 1, 20);
    const treino = treinado ? (n >= 15 ? 6 : n >= 7 ? 4 : 2) : 0;
    return Math.floor(n / 2) + inteiro(des) + treino + inteiro(outros);
  }

  const criar = (e, d) => ({
    id: 'c' + (++e.seq),
    nome: String(d.nome || '').trim().slice(0, 60) || 'Sem nome',
    tipo: TIPOS.includes(d.tipo) ? d.tipo : 'jogador',
    // bonus null: só se conhece o total (personagens). Aí o valor da perícia não decide nada.
    bonus: d.bonus === null ? null : inteiro(d.bonus), des: inteiro(d.des),
    nunca: !!d.nunca, surpreendido: !!d.surpreendido && !d.nunca,
    d20: null, totalFixo: null, grupo: null, bonusTeste: null, desempate: [],
    ini: null, agiu: 0, entra: 0, esperando: false, preparada: null, fora: false, atrasouEm: 0,
  });

  const achar = (e, id) => e.combatentes.find((c) => c.id === id) || erro('Combatente não encontrado.');
  const pos = (e, id) => e.combatentes.findIndex((c) => c.id === id);
  const valor = (c) => (c.bonusTeste === null ? c.bonus : c.bonusTeste);
  const total = (c) => (c.totalFixo !== null ? c.totalFixo : c.d20 !== null ? c.d20 + valor(c) : null);
  /** Até onde dá para atrasar: −10 menos o valor de Iniciativa (T20 p. 235; Ghanor p. 192). */
  const limite = (c) => -10 - (c.bonus || 0);
  const semValor = (c) => c.bonus === null;
  /** Diferença de valor entre dois; 0 quando o de algum deles não é conhecido. */
  const maiorValor = (a, b) => (semValor(a) || semValor(b) ? 0 : valor(b) - valor(a));
  const anotar = (e, texto) => { e.log.push({ r: e.rodada, texto }); if (e.log.length > 200) e.log.shift(); };

  // ---------- preparo e testes ----------
  /** Junta os inimigos que dividem um teste. No modo "unico" vale o menor valor entre eles. */
  function agrupar(e) {
    const ini = e.combatentes.filter((c) => c.tipo === 'inimigo');
    const menor = Math.min(...ini.map((c) => c.bonus));
    for (const c of e.combatentes) { c.grupo = null; c.bonusTeste = null; }
    for (const c of ini) {
      if (e.modoInimigos === 'unico') { c.grupo = 'todos'; c.bonusTeste = menor; }
      if (e.modoInimigos === 'valor') c.grupo = 'v' + c.bonus;
    }
    for (const g of new Set(ini.map((c) => c.grupo).filter(Boolean))) {
      const m = ini.filter((c) => c.grupo === g);
      const dono = m.find((c) => total(c) !== null);
      if (dono) m.forEach((c) => { c.d20 = dono.d20; c.totalFixo = dono.totalFixo; });
    }
  }

  function adicionar(e, d, rng) {
    const qtd = d.tipo === 'inimigo' ? inteiro(d.qtd, 1, 1, 30) : 1;
    const novos = Array.from({ length: qtd }, (_, i) => criar(e, { ...d, nome: qtd > 1 ? `${String(d.nome || '').trim() || 'Inimigo'} ${i + 1}` : d.nome }));
    const fixo = inteiro(d.total, null);
    if (e.fase === 'preparo') {
      novos.forEach((c) => { c.totalFixo = fixo; });
      e.combatentes.push(...novos); agrupar(e); return novos;
    }
    // Entrando na Batalha (T20 p. 231; Ghanor p. 188): testa agora e age a partir da rodada seguinte
    const digitado = fixo === null && d.d20 ? inteiro(d.d20, 1, 1, 20) : null;
    if (fixo === null && semValor(novos[0])) erro(`Digite a Iniciativa total de ${novos[0].nome}.`);
    const separados = e.modoInimigos === 'individual' && fixo === null && digitado === null;
    let dado = null;
    novos.forEach((c, i) => {
      if (fixo === null && (separados || i === 0)) dado = digitado === null ? d20(rng) : digitado;
      if (qtd > 1 && !separados) c.grupo = 'chegada-' + novos[0].id;
      c.d20 = dado; c.totalFixo = fixo; c.surpreendido = false; c.entra = e.rodada + 1;
      c.ini = total(c);
      if (separados || i === 0) posicionar(e, c, { rng, sorteio: true });
      else e.combatentes.splice(pos(e, novos[i - 1].id) + 1, 0, c);
    });
    anotar(e, `${qtd > 1 ? 'Entram' : 'Entra'} na batalha, para agir a partir da rodada ${e.rodada + 1}: ${novos.map((c) => `${c.nome} (${c.ini})`).join(', ')}.`);
    if (!e.vez && !e.fimRodada) avancar(e);
    return novos;
  }

  function editar(e, id, campo, v) {
    const c = achar(e, id);
    if (campo === 'nome') c.nome = String(v).trim().slice(0, 60) || c.nome;
    else if (campo === 'bonus') {
      c.bonus = inteiro(v);
      if (e.fase !== 'preparo') return;
      // quem muda para um grupo que já tem teste adota o teste dele, e não o contrário
      const ja = e.modoInimigos === 'valor' && c.tipo === 'inimigo' && e.combatentes.some((x) => x !== c && x.tipo === 'inimigo' && x.bonus === c.bonus && total(x) !== null);
      if (ja) { c.d20 = null; c.totalFixo = null; }
      agrupar(e);
    }
    else if (campo === 'des') c.des = inteiro(v);
    else if (campo === 'surpreendido') {
      if (v && c.nunca) erro(`${c.nome} nunca fica surpreendido.`);
      c.surpreendido = !!v;
    } else if (campo === 'nunca') { c.nunca = !!v; if (v) c.surpreendido = false; }
  }

  /** Anota um teste: { d20 } ou { total }; vazio apaga. Vale para o grupo inteiro de inimigos. */
  function definirTeste(e, id, t) {
    const c = achar(e, id);
    const alvo = c.grupo ? e.combatentes.filter((x) => x.grupo === c.grupo) : [c];
    for (const x of alvo) {
      x.d20 = 'd20' in t ? inteiro(t.d20, null, 1, 20) : null;
      x.totalFixo = 'total' in t ? inteiro(t.total, null) : null;
    }
  }
  function rolar(e, { todos } = {}, rng) {
    agrupar(e);
    const feitos = new Set();
    for (const c of e.combatentes) {
      if (semValor(c) || (!todos && total(c) !== null)) continue;
      if (c.grupo && feitos.has(c.grupo)) continue;
      definirTeste(e, c.id, { d20: d20(rng) });
      if (c.grupo) feitos.add(c.grupo);
    }
  }
  function definirModo(e, m) { if (MODOS.includes(m)) { e.modoInimigos = m; agrupar(e); } }

  const lexico = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const x = (b[i] || 0) - (a[i] || 0); if (x) return x; } return 0; };

  /** Se alguém do empate só tem o total, o valor de perícia não conta para ninguém ali: decide o sorteio. */
  function valorNoEmpate(e) {
    const cegos = new Set(e.combatentes.filter(semValor).map(total));
    return (c) => (cegos.has(total(c)) ? 0 : valor(c));
  }

  /** Empate: maior valor de perícia; persistindo, novo teste entre os empatados (T20 p. 231; Ghanor p. 188). */
  function desempatar(e, rng) {
    e.combatentes.forEach((c) => { c.desempate = []; });
    const unidades = [];
    for (const c of e.combatentes) {
      const u = c.grupo && unidades.find((x) => x[0].grupo === c.grupo);
      if (u) u.push(c); else unidades.push([c]);
    }
    const v = valorNoEmpate(e);
    const chave = (u) => [total(u[0]), v(u[0]), ...u[0].desempate].join('|');
    for (;;) {
      const m = new Map();
      unidades.forEach((u) => m.set(chave(u), [...(m.get(chave(u)) || []), u]));
      const presos = [...m.values()].filter((l) => l.length > 1);
      if (!presos.length) return;
      // o valor de perícia é o mesmo entre eles, então comparar o d20 é comparar o teste
      presos.flat().forEach((u) => { const r = d20(rng); u.forEach((c) => c.desempate.push(r)); });
    }
  }

  function comecar(e, rng) {
    if (e.fase === 'combate') erro('O combate já começou.');
    if (!e.combatentes.length) erro('Adicione alguém antes de começar.');
    agrupar(e);
    const falta = e.combatentes.filter((c) => total(c) === null);
    if (falta.length) erro(`Falta a Iniciativa de ${falta.map((c) => c.nome).join(', ')}.`);
    if (e.combatentes.every((c) => c.surpreendido)) erro('Todos estão surpreendidos. Se nenhum lado percebe o outro, não há combate.');
    desempatar(e, rng);
    const ordem = new Map(e.combatentes.map((c, i) => [c.id, i]));
    const v = valorNoEmpate(e);
    e.combatentes.sort((a, b) => total(b) - total(a) || v(b) - v(a) || lexico(a.desempate, b.desempate) || b.bonus - a.bonus || ordem.get(a.id) - ordem.get(b.id));
    e.combatentes.forEach((c) => Object.assign(c, { ini: total(c), agiu: 0, entra: 0, esperando: false, preparada: null, fora: false, atrasouEm: 0 }));
    Object.assign(e, { fase: 'combate', rodada: 1, vez: null, fimRodada: false, log: [] });
    anotar(e, 'O combate começou.');
    e.combatentes.filter((c) => c.desempate.length).forEach((c) => anotar(e, `Desempate de ${c.nome}: ${c.desempate.join(', ')} no d20.`));
    const s = e.combatentes.filter((c) => c.surpreendido);
    if (s.length) anotar(e, `Surpreendidos, não agem na 1ª rodada: ${s.map((c) => c.nome).join(', ')}.`);
    avancar(e);
  }

  // ---------- turnos ----------
  const parado = (e, c) => e.rodada === 1 && c.surpreendido;
  const aindaAge = (e, c) => !c.fora && c.agiu < e.rodada && c.entra <= e.rodada && !parado(e, c);
  const naFila = (e, c) => aindaAge(e, c) && !c.esperando;
  const esperando = (e) => e.combatentes.filter((c) => c.esperando && !c.fora)
    // quem tem o maior valor tem o direito de agir depois: o menor decide primeiro
    .sort((a, b) => vantagem(e, b, a));

  /** Entre quem atrasa: maior valor de Iniciativa; no T20, depois a maior Destreza (p. 236). <0 = a na frente. */
  const vantagem = (e, a, b) => maiorValor(a, b) || (e.sistema === 't20' && !semValor(a) && !semValor(b) ? b.des - a.des : 0);

  /** Começa o turno de alguém. A ação preparada numa rodada anterior vence aqui. */
  function darVez(e, c) {
    e.vez = c.id; e.fimRodada = false;
    vencerPreparada(e, c);
  }
  function vencerPreparada(e, c) {
    if (!c.preparada || c.preparada.rodada >= e.rodada) return;
    anotar(e, `${c.nome} não usou a ação preparada, que se perde.`);
    c.preparada = null;
  }

  function avancar(e) {
    e.vez = null; e.fimRodada = false;
    if (!e.combatentes.some((c) => !c.fora)) return;
    for (;;) {
      const c = e.combatentes.find((x) => naFila(e, x));
      // a contagem passou por quem está caído acima da nova vez: o turno dele nesta rodada se foi
      e.combatentes.slice(0, c ? pos(e, c.id) : undefined).forEach((x) => { if (x.fora) x.agiu = e.rodada; });
      if (c) return darVez(e, c);
      if (esperando(e).length) { e.fimRodada = true; return; }
      e.rodada++;
      if (e.rodada === 2) e.combatentes.forEach((x) => { x.surpreendido = false; });
    }
  }
  function encerrarTurno(e) {
    if (!e.vez) erro('Ninguém está com a vez.');
    achar(e, e.vez).agiu = e.rodada;
    avancar(e);
  }

  /** Encaixa pelo valor de `ini`. sorteio: empate total vai a novo teste; senão, quem chega fica depois. */
  function posicionar(e, c, { rng, sorteio, atraso } = {}) {
    const l = e.combatentes.filter((x) => x !== c);
    const sorteados = new Map(); // quem dividiu um teste desempata uma vez só, pelo grupo todo
    let i = l.findIndex((o) => {
      if (o.ini !== c.ini) return o.ini < c.ini;
      if (sorteio && c.grupo && o.grupo === c.grupo) return false;
      if (o.grupo && sorteados.has(o.grupo)) return sorteados.get(o.grupo) < 0;
      let v = atraso ? vantagem(e, c, o) : maiorValor(c, o);
      while (!v && sorteio) {
        const a = d20(rng); const b = d20(rng); v = b - a;
        if (v) anotar(e, `Desempate entre ${c.nome} (${a}) e ${o.nome} (${b}).`);
      }
      if (o.grupo && sorteio) sorteados.set(o.grupo, v);
      return v < 0;
    });
    if (i < 0) i = l.length;
    l.splice(i, 0, c);
    e.combatentes = l;
  }
  function porJunto(e, c, ref, onde) {
    const l = e.combatentes.filter((x) => x !== c);
    l.splice(l.indexOf(ref) + (onde === 'depois' ? 1 : 0), 0, c);
    c.ini = ref.ini;
    e.combatentes = l;
  }

  // ---------- atrasar (T20 pp. 235-236; Ghanor p. 192) ----------
  const podeAtrasar = (e, c) => e.fase === 'combate' && naFila(e, c) && c.ini > limite(c);
  function exigirAtraso(e, c) {
    if (!podeAtrasar(e, c)) erro(c.ini <= limite(c) ? `${c.nome} já está no limite de ${limite(c)}: age ou abre mão do turno.` : `${c.nome} não pode atrasar agora.`);
  }
  function atrasarPara(e, id, v) {
    const c = achar(e, id);
    exigirAtraso(e, c);
    const n = inteiro(v, null);
    if (n === null) erro('Diga o novo valor de Iniciativa.');
    if (n >= c.ini) erro(`Atrasar só reduz a Iniciativa: use um valor menor que ${c.ini}.`);
    if (n < limite(c)) erro(`${c.nome} só pode atrasar até ${limite(c)} (${semValor(c) ? 'o app usa −10 para personagens' : `−10 menos o valor ${sinal(c.bonus)}`}).`);
    anotar(e, `${c.nome} atrasa de ${c.ini} para ${n}.`);
    c.ini = n; c.atrasouEm = e.rodada;
    posicionar(e, c, { atraso: true });
    if (e.vez === id) avancar(e);
  }
  function esperar(e, id) {
    const c = achar(e, id);
    exigirAtraso(e, c);
    c.esperando = true;
    anotar(e, `${c.nome} atrasa e espera o momento de agir.`);
    if (e.vez === id) avancar(e);
  }
  /** A contagem já chegou à Iniciativa de quem espera? Antes disso, agir seria adiantar, não atrasar. */
  const passou = (e, c) => e.fimRodada || (e.vez !== null && pos(e, e.vez) > pos(e, c.id));
  function voltarAoLugar(e, id) {
    const c = achar(e, id);
    if (!c.esperando || passou(e, c)) erro('A contagem já passou da Iniciativa original.');
    c.esperando = false;
    anotar(e, `${c.nome} desiste de atrasar.`);
  }
  function agirAgora(e, id, onde) {
    const c = achar(e, id);
    if (!c.esperando || c.agiu >= e.rodada) erro(`${c.nome} não está esperando.`);
    if (!e.vez) erro('Ninguém está com a vez.');
    if (!passou(e, c)) erro(`A contagem ainda não chegou à Iniciativa ${c.ini} de ${c.nome}.`);
    let ref = achar(e, e.vez);
    if (ref.ini < limite(c)) erro(`${c.nome} só pode esperar até ${limite(c)}.`);
    if (onde === 'antes') {
      if (ref.atrasouEm === e.rodada && vantagem(e, ref, c) < 0) erro(`Os dois atrasaram: ${ref.nome} tem o maior valor e age primeiro. Coloque ${c.nome} depois.`);
    } else {
      // outros que também entraram logo depois desta vez: o maior valor age primeiro
      for (let i = pos(e, ref.id) + 1; i < e.combatentes.length; i++) {
        const o = e.combatentes[i];
        if (o === c) continue;
        if (o.atrasouEm === e.rodada && !o.esperando && o.agiu < e.rodada && o.ini === ref.ini && vantagem(e, o, c) <= 0) ref = o; else break;
      }
    }
    porJunto(e, c, ref, onde);
    c.esperando = false; c.atrasouEm = e.rodada;
    anotar(e, `${c.nome} age ${onde} de ${ref.nome}, com Iniciativa ${c.ini}.`);
    if (onde === 'antes') darVez(e, c);
  }
  /** Fim da contagem: quem ainda espera age por último ou abre mão do turno. */
  function resolverEspera(e, id, agir) {
    const c = achar(e, id);
    if (!e.fimRodada || !c.esperando || c.agiu >= e.rodada) erro('A rodada ainda não chegou ao fim.');
    if (!agir) {
      vencerPreparada(e, c);
      c.ini = limite(c); c.agiu = e.rodada; c.esperando = false; c.atrasouEm = e.rodada;
      posicionar(e, c, { atraso: true });
      anotar(e, `${c.nome} abre mão do turno; a Iniciativa cai para ${c.ini}.`);
      return avancar(e);
    }
    const ativos = e.combatentes.filter((x) => !x.esperando);
    const ult = ativos[ativos.length - 1];
    if (ult && ult.ini <= c.ini && ult.ini >= limite(c)) porJunto(e, c, ult, 'depois');
    else { c.ini = Math.max(limite(c), Math.min(c.ini, ult ? ult.ini : c.ini)); posicionar(e, c, { atraso: true }); }
    c.esperando = false; c.atrasouEm = e.rodada;
    darVez(e, c);
    anotar(e, `${c.nome} age no fim da rodada, com Iniciativa ${c.ini}.`);
  }

  // ---------- preparar (T20 p. 234; Ghanor p. 190) ----------
  function preparar(e, id, texto) {
    if (e.vez !== id) erro('Só dá para preparar uma ação no próprio turno.');
    const c = achar(e, id);
    c.preparada = { texto: String(texto || '').trim().slice(0, 200) || 'Ação preparada', rodada: e.rodada };
    anotar(e, `${c.nome} prepara: ${c.preparada.texto}.`);
  }
  /** A ação acontece durante a vez atual; a Iniciativa passa a ser a imediatamente acima dela. */
  function dispararPreparada(e, id, mantemTurno) {
    const c = achar(e, id);
    if (!c.preparada) erro(`${c.nome} não tem ação preparada.`);
    if (!e.vez || e.vez === id) erro('A ação preparada acontece na vez de outro.');
    const ref = achar(e, e.vez);
    const outraRodada = c.preparada.rodada < e.rodada;
    anotar(e, `${c.nome} usa a ação preparada (${c.preparada.texto}) na vez de ${ref.nome}: Iniciativa ${c.ini} → ${ref.ini}.`);
    c.preparada = null; c.esperando = false;
    porJunto(e, c, ref, 'antes');
    // na rodada seguinte, a nova Iniciativa já passou: o turno desta rodada só fica se o mestre quiser
    if (outraRodada && !mantemTurno) c.agiu = e.rodada;
  }

  /** Guerra, CD 20 (T20 p. 119; Ghanor p. 80). */
  function planoDeAcao(e, id, alvoId, rng) {
    if (e.vez !== id) erro('O Plano de Ação é uma ação padrão, feita no próprio turno.');
    const a = achar(e, alvoId);
    if (alvoId === id || a.fora || a.esperando) erro('Escolha um aliado que esteja na ordem.');
    a.ini += 5;
    posicionar(e, a, { rng, sorteio: true });
    anotar(e, `Plano de Ação de ${achar(e, id).nome}: ${a.nome} recebe +5 e vai para Iniciativa ${a.ini}.`);
  }

  // ---------- mudanças do mestre ----------
  function mover(e, id, destino) {
    const c = achar(e, id);
    const l = e.combatentes.filter((x) => x !== c);
    const i = Math.max(0, Math.min(l.length, destino));
    if (i === pos(e, id)) return;
    l.splice(i, 0, c);
    e.combatentes = l;
    if (e.fase !== 'combate') return;
    const de = c.ini;
    if (l[i - 1] && c.ini > l[i - 1].ini) c.ini = l[i - 1].ini;
    if (l[i + 1] && c.ini < l[i + 1].ini) c.ini = l[i + 1].ini;
    anotar(e, `${c.nome} mudou de lugar na ordem${de === c.ini ? '' : `: Iniciativa ${de} → ${c.ini}`}.`);
  }
  function mudarIniciativa(e, id, v, rng) {
    const c = achar(e, id);
    const n = inteiro(v, null);
    if (n === null || n === c.ini) return;
    anotar(e, `Iniciativa de ${c.nome}: ${c.ini} → ${n}.`);
    c.ini = n;
    posicionar(e, c, { rng, sorteio: true });
  }
  function alternarFora(e, id) {
    const c = achar(e, id);
    if (c.fora) {
      // se a vez passou enquanto estava caído, avancar() já marcou: só age na próxima rodada
      c.fora = false;
      anotar(e, `${c.nome} volta ao combate.`);
      if (!e.vez && !e.fimRodada) avancar(e);
      return;
    }
    c.fora = true; c.preparada = null; c.esperando = false;
    anotar(e, `${c.nome} está fora de combate.`);
    if (e.vez === id || (e.fimRodada && !esperando(e).length)) avancar(e);
  }
  function remover(e, id) {
    const c = achar(e, id);
    const eraVez = e.vez === id;
    e.combatentes = e.combatentes.filter((x) => x !== c);
    if (e.fase === 'preparo') return agrupar(e);
    anotar(e, `${c.nome} saiu da lista.`);
    if (eraVez || (e.fimRodada && !esperando(e).length)) avancar(e);
  }
  /** Volta ao preparo. Jogadores e aliados ficam; os inimigos só se pedir. */
  function novoCombate(e, { manterInimigos } = {}) {
    e.combatentes = e.combatentes.filter((c) => manterInimigos || c.tipo !== 'inimigo');
    e.combatentes.forEach((c) => Object.assign(c, { d20: null, totalFixo: null, desempate: [], ini: null, agiu: 0, entra: 0, esperando: false, preparada: null, fora: false, surpreendido: false, atrasouEm: 0 }));
    Object.assign(e, { fase: 'preparo', rodada: 0, vez: null, fimRodada: false, log: [] });
    agrupar(e);
  }

  /** Confere um estado vindo de arquivo ou do navegador; devolve um estado são ou null. */
  function normalizar(o) {
    if (!o || typeof o !== 'object' || !Array.isArray(o.combatentes)) return null;
    const e = novoEstado();
    if (SISTEMAS.includes(o.sistema)) e.sistema = o.sistema;
    if (MODOS.includes(o.modoInimigos)) e.modoInimigos = o.modoInimigos;
    const ids = new Map();
    for (const x of o.combatentes.slice(0, 200)) {
      if (!x || typeof x !== 'object') continue;
      const c = criar(e, x);
      ids.set(x.id, c.id);
      c.d20 = inteiro(x.d20, null, 1, 20); c.totalFixo = inteiro(x.totalFixo, null);
      c.bonusTeste = inteiro(x.bonusTeste, null);
      if (typeof x.grupo === 'string' && /^[\w-]{1,20}$/.test(x.grupo)) c.grupo = x.grupo;
      c.ini = inteiro(x.ini, null); c.agiu = inteiro(x.agiu, 0, 0, 9999); c.entra = inteiro(x.entra, 0, 0, 9999);
      c.atrasouEm = inteiro(x.atrasouEm, 0, 0, 9999); c.esperando = !!x.esperando; c.fora = !!x.fora;
      if (Array.isArray(x.desempate)) c.desempate = x.desempate.slice(0, 20).map((n) => inteiro(n, 0, 0, 20));
      if (x.preparada && typeof x.preparada === 'object') c.preparada = { texto: String(x.preparada.texto || '').slice(0, 200), rodada: inteiro(x.preparada.rodada, 0, 0, 9999) };
      e.combatentes.push(c);
    }
    if (o.fase === 'combate' && e.combatentes.length && e.combatentes.every((c) => c.ini !== null)) {
      e.fase = 'combate'; e.rodada = inteiro(o.rodada, 1, 1, 9999);
      e.combatentes.sort((a, b) => b.ini - a.ini);
      if (Array.isArray(o.log)) e.log = o.log.slice(-200).map((l) => ({ r: inteiro(l && l.r, 0, 0, 9999), texto: String((l && l.texto) || '').slice(0, 400) }));
      const v = e.combatentes.find((c) => c.id === ids.get(o.vez));
      if (v && naFila(e, v)) e.vez = v.id; else avancar(e);
    } else agrupar(e);
    return e;
  }

  raiz.Iniciativa = {
    novoEstado, calcularBonus, adicionar, editar, definirTeste, rolar, definirModo, comecar, encerrarTurno, podeAtrasar, atrasarPara,
    esperar, voltarAoLugar, agirAgora, resolverEspera, preparar, dispararPreparada, planoDeAcao, mover, mudarIniciativa,
    alternarFora, remover, novoCombate, normalizar, total, valor, limite, sinal, passou, aindaAge, naFila, esperando, parado,
  };
})(globalThis);
