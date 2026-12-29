// Testes do motor de regras. Uso: node ferramentas/testar.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import '../js/regras.js';
const I = globalThis.Iniciativa;

const dados = (...l) => () => { assert(l.length, 'rolou dado demais'); return (l.shift() - 0.5) / 20; };
/** monta(["Ana",3,18], …): nome, bônus, total; tipo e extras opcionais. Começa o combate. */
function monta(lista, { sistema = 't20', modo = 'individual', rng } = {}) {
  const e = I.novoEstado(); e.sistema = sistema; I.definirModo(e, modo);
  for (const [nome, bonus, total, extra = {}] of lista) {
    const [c] = I.adicionar(e, { nome, bonus, tipo: 'jogador', ...extra });
    I.definirTeste(e, c.id, { total });
  }
  I.comecar(e, rng);
  return e;
}
const id = (e, n) => e.combatentes.find((c) => c.nome === n).id;
const c = (e, n) => e.combatentes.find((x) => x.nome === n);
const ordem = (e) => e.combatentes.map((x) => x.nome).join(' ');
const vez = (e) => (e.vez ? e.combatentes.find((x) => x.id === e.vez).nome : null);
const passa = (e, n = 1) => { while (n--) I.encerrarTurno(e); };
const ABC = [['A', 5, 20], ['B', 3, 15], ['C', 1, 10]];

test('bônus da perícia por nível e treino', () => {
  assert.equal(I.calcularBonus({ nivel: 1, des: 3, treinado: true }), 5);
  assert.equal(I.calcularBonus({ nivel: 7, des: 3, treinado: true }), 10);
  assert.equal(I.calcularBonus({ nivel: 15, des: 2, treinado: true, outros: 2 }), 17);
  assert.equal(I.calcularBonus({ nivel: 6, des: -1, treinado: false }), 2);
});
test('ordem decrescente, e ela se mantém nas rodadas', () => {
  const e = monta([ABC[2], ABC[0], ABC[1]]);
  assert.equal(ordem(e), 'A B C'); assert.equal(vez(e), 'A');
  passa(e, 3); assert.equal(e.rodada, 2); assert.equal(vez(e), 'A');
});
test('empate: maior valor de perícia; depois novo teste, repetido se empatar', () => {
  assert.equal(ordem(monta([['A', 2, 15], ['B', 6, 15]])), 'B A');
  const e = monta([['A', 2, 15], ['B', 2, 15]], { rng: dados(8, 8, 4, 12) });
  assert.equal(ordem(e), 'B A'); assert.deepEqual(c(e, 'B').desempate, [8, 12]);
});
test('inimigos: um teste com o menor valor / um por valor / individual', () => {
  const e = I.novoEstado();
  I.adicionar(e, { nome: 'Ogro', tipo: 'inimigo', bonus: 1 });
  I.adicionar(e, { nome: 'Goblin', tipo: 'inimigo', bonus: 6, qtd: 2 });
  I.rolar(e, {}, dados(10)); // um dado só
  assert.deepEqual(e.combatentes.map(I.total), [11, 11, 11]);
  I.definirModo(e, 'valor'); I.rolar(e, { todos: true }, dados(10, 4));
  assert.deepEqual(e.combatentes.map(I.total), [11, 10, 10]);
  I.definirModo(e, 'individual'); I.rolar(e, { todos: true }, dados(1, 2, 3));
  assert.deepEqual(e.combatentes.map(I.total), [2, 8, 9]);
});
test('surpreendido não age na 1ª rodada e age na 2ª; quem nunca é surpreendido não aceita', () => {
  const e = monta([['A', 5, 20, { surpreendido: true }], ABC[1], ABC[2]]);
  assert.equal(vez(e), 'B'); assert.throws(() => I.esperar(e, id(e, 'A')));
  passa(e, 2); assert.equal(e.rodada, 2); assert.equal(vez(e), 'A'); assert.equal(c(e, 'A').surpreendido, false);
  const f = I.novoEstado(); const [x] = I.adicionar(f, { nome: 'X', nunca: true, surpreendido: true });
  assert.equal(x.surpreendido, false); assert.throws(() => I.editar(f, x.id, 'surpreendido', true));
  assert.throws(() => monta([['A', 1, 5, { surpreendido: true }]]), /não há combate/);
});
test('entrando na batalha: age só na rodada seguinte', () => {
  const e = monta(ABC);
  I.adicionar(e, { nome: 'D', bonus: 0, total: 17 });
  assert.equal(ordem(e), 'A D B C'); passa(e); assert.equal(vez(e), 'B');
  passa(e, 3); assert.equal(e.rodada, 2); assert.equal(vez(e), 'D');
  I.adicionar(e, { nome: 'G', tipo: 'inimigo', bonus: 2, qtd: 2, d20: 10 });
  assert.equal(ordem(e), 'A D B G 1 G 2 C');
});
test('atrasar para um valor: vale pelo resto do combate, com limites', () => {
  const e = monta(ABC);
  assert.throws(() => I.atrasarPara(e, id(e, 'A'), 20), /menor que 20/);
  assert.throws(() => I.atrasarPara(e, id(e, 'A'), -16), /até -15/);
  I.atrasarPara(e, id(e, 'A'), 12);
  assert.equal(ordem(e), 'B A C'); assert.equal(vez(e), 'B');
  passa(e); assert.equal(vez(e), 'A'); passa(e, 2); assert.equal(vez(e), 'B'); assert.equal(e.rodada, 2);
  assert.equal(I.limite({ bonus: 3 }), -13); // exemplo dos dois livros
  passa(e); passa(e); I.atrasarPara(e, id(e, 'C'), -11);
  assert.throws(() => I.atrasarPara(e, id(e, 'C'), -12)); assert.throws(() => I.esperar(e, id(e, 'A')));
});
test('atrasar para a mesma contagem: valor, depois Destreza só no T20', () => {
  const l = [['A', 3, 20, { des: 4 }], ['B', 3, 10, { des: 1 }]];
  const t = monta(l); I.atrasarPara(t, id(t, 'A'), 10); assert.equal(ordem(t), 'A B');
  const g = monta(l, { sistema: 'ghanor' }); I.atrasarPara(g, id(g, 'A'), 10); assert.equal(ordem(g), 'B A');
});
test('esperar e agir depois ou antes de alguém', () => {
  const e = monta(ABC);
  I.esperar(e, id(e, 'A')); assert.equal(vez(e), 'B');
  I.agirAgora(e, id(e, 'A'), 'depois');
  assert.equal(ordem(e), 'B A C'); assert.equal(c(e, 'A').ini, 15); passa(e); assert.equal(vez(e), 'A');
  const f = monta(ABC); I.esperar(f, id(f, 'A')); passa(f); I.agirAgora(f, id(f, 'A'), 'antes');
  assert.equal(ordem(f), 'B A C'); assert.equal(vez(f), 'A'); passa(f); assert.equal(vez(f), 'C'); passa(f); assert.equal(f.rodada, 2);
});
test('esperar não serve para adiantar', () => {
  const e = monta(ABC); I.esperar(e, id(e, 'C'));
  assert.throws(() => I.agirAgora(e, id(e, 'C'), 'antes'), /ainda não chegou/);
  I.voltarAoLugar(e, id(e, 'C')); passa(e, 2); assert.equal(vez(e), 'C');
});
test('dois esperando no mesmo ponto: o maior valor age primeiro', () => {
  for (const seq of [['A', 'B'], ['B', 'A']]) {
    const e = monta(ABC); I.esperar(e, id(e, 'A')); I.esperar(e, id(e, 'B'));
    seq.forEach((n) => I.agirAgora(e, id(e, n), 'depois'));
    assert.equal(ordem(e), 'C A B', seq.join());
  }
  const e = monta(ABC); I.esperar(e, id(e, 'A')); I.esperar(e, id(e, 'B'));
  I.agirAgora(e, id(e, 'A'), 'antes'); assert.throws(() => I.agirAgora(e, id(e, 'B'), 'antes'), /maior valor/);
});
test('fim da rodada: quem espera age ou abre mão', () => {
  const e = monta(ABC); I.esperar(e, id(e, 'A')); I.esperar(e, id(e, 'B')); passa(e);
  assert.equal(e.fimRodada, true); assert.equal(e.vez, null); assert.equal(e.rodada, 1);
  assert.deepEqual(I.esperando(e).map((x) => x.nome), ['B', 'A']);
  I.resolverEspera(e, id(e, 'B'), true); assert.equal(vez(e), 'B'); assert.equal(c(e, 'B').ini, 10);
  passa(e); assert.equal(e.fimRodada, true);
  I.resolverEspera(e, id(e, 'A'), false); assert.equal(c(e, 'A').ini, -15);
  assert.equal(e.rodada, 2); assert.equal(ordem(e), 'C B A'); assert.equal(vez(e), 'C');
});
test('preparar: Iniciativa imediatamente acima de quem estava agindo', () => {
  const e = monta(ABC); I.preparar(e, id(e, 'A'), 'atirar'); passa(e, 2);
  I.dispararPreparada(e, id(e, 'A'));
  assert.equal(ordem(e), 'B A C'); assert.equal(c(e, 'A').ini, 10); assert.equal(vez(e), 'C');
  passa(e); assert.equal(e.rodada, 2); assert.equal(vez(e), 'B'); passa(e); assert.equal(vez(e), 'A');
});
test('preparada na rodada seguinte: sobe, e o turno depende do mestre', () => {
  for (const mantem of [false, true]) {
    const e = monta(ABC); passa(e, 2); I.preparar(e, id(e, 'C'), 'x'); passa(e);
    I.dispararPreparada(e, id(e, 'C'), mantem);
    assert.equal(ordem(e), 'C A B'); assert.equal(c(e, 'C').ini, 20); assert.equal(vez(e), 'A');
    passa(e); assert.equal(vez(e), mantem ? 'C' : 'B');
  }
});
test('preparada não usada se perde no próximo turno', () => {
  const e = monta(ABC); I.preparar(e, id(e, 'A'), 'x'); passa(e, 3); assert.equal(vez(e), 'A'); assert.equal(c(e, 'A').preparada, null);
});
test('Plano de Ação: passa à frente e age logo depois; quem já agiu não age de novo', () => {
  const e = monta([['A', 5, 20], ['B', 3, 15], ['C', 1, 12]]); passa(e);
  I.planoDeAcao(e, id(e, 'B'), id(e, 'C')); assert.equal(ordem(e), 'A C B'); passa(e); assert.equal(vez(e), 'C');
  passa(e); assert.equal(e.rodada, 2); passa(e); assert.equal(vez(e), 'C');
  const f = monta(ABC); passa(f); I.planoDeAcao(f, id(f, 'B'), id(f, 'A')); passa(f); assert.equal(vez(f), 'C');
});
test('mover à mão ajusta o valor e ninguém perde nem ganha turno', () => {
  const e = monta(ABC); I.mover(e, id(e, 'C'), 0);
  assert.equal(ordem(e), 'C A B'); assert.equal(c(e, 'C').ini, 20); assert.equal(vez(e), 'A');
  passa(e); assert.equal(vez(e), 'C'); passa(e); assert.equal(vez(e), 'B'); passa(e); assert.equal(e.rodada, 2);
});
test('fora de combate, volta, remoção e novo combate', () => {
  const e = monta(ABC); I.alternarFora(e, id(e, 'A')); assert.equal(vez(e), 'B');
  I.alternarFora(e, id(e, 'A')); assert.equal(vez(e), 'B'); passa(e); assert.equal(vez(e), 'C');
  I.remover(e, id(e, 'C')); assert.equal(e.rodada, 2); assert.equal(vez(e), 'A');
  I.adicionar(e, { nome: 'Z', tipo: 'inimigo', bonus: 0, total: 3 });
  ['A', 'B', 'Z'].forEach((n) => I.alternarFora(e, id(e, n))); assert.equal(e.vez, null);
  I.novoCombate(e); assert.equal(ordem(e), 'A B'); assert.equal(e.fase, 'preparo');
});
test('esperar com ação preparada: um turno só, e a preparada antiga vence', () => {
  const B = () => { const e = monta(ABC); passa(e); I.preparar(e, id(e, 'B'), 'x'); passa(e, 2); I.esperar(e, id(e, 'B')); return e; };
  const e = B(); I.dispararPreparada(e, id(e, 'B')); assert.equal(c(e, 'B').esperando, false);
  passa(e); assert.equal(vez(e), 'C'); assert.throws(() => I.agirAgora(e, id(e, 'B'), 'antes'));
  const f = B(); passa(f); I.agirAgora(f, id(f, 'B'), 'antes'); assert.equal(c(f, 'B').preparada, null);
  const g = B(); passa(g, 2); I.resolverEspera(g, id(g, 'B'), false); assert.equal(c(g, 'B').preparada, null);
});
test('turno interrompido por quem esperava não perde a preparação recém-feita', () => {
  const e = monta(ABC); I.esperar(e, id(e, 'A')); I.preparar(e, id(e, 'B'), 'x'); I.agirAgora(e, id(e, 'A'), 'antes');
  passa(e); assert.equal(vez(e), 'B'); assert.equal(c(e, 'B').preparada.texto, 'x');
});
test('cair e voltar: só perde o turno quem a contagem passou', () => {
  const e = monta(ABC); passa(e); I.mudarIniciativa(e, id(e, 'C'), 17);
  I.alternarFora(e, id(e, 'C')); I.alternarFora(e, id(e, 'C')); passa(e); assert.equal(vez(e), 'C'); assert.equal(e.rodada, 1);
  const f = monta(ABC); I.alternarFora(f, id(f, 'B')); passa(f); I.alternarFora(f, id(f, 'B')); passa(f); assert.equal(f.rodada, 2);
});
test('chegada no modo individual rola um dado para cada', () => {
  const e = monta(ABC); I.adicionar(e, { nome: 'G', tipo: 'inimigo', bonus: 0, qtd: 3 }, dados(3, 19, 12));
  assert.deepEqual(['G 1', 'G 2', 'G 3'].map((n) => c(e, n).ini), [3, 19, 12]); assert.equal(ordem(e), 'A G 2 B G 3 C G 1');
});
test('corrigir o valor adota o teste do grupo que já existia', () => {
  const e = I.novoEstado(); I.definirModo(e, 'valor');
  const [o] = I.adicionar(e, { nome: 'O', tipo: 'inimigo', bonus: 1 }); const [g] = I.adicionar(e, { nome: 'G', tipo: 'inimigo', bonus: 6, qtd: 2 });
  I.definirTeste(e, o.id, { d20: 3 }); I.definirTeste(e, g.id, { d20: 18 }); I.editar(e, o.id, 'bonus', 6);
  assert.deepEqual(e.combatentes.map((x) => x.d20), [18, 18, 18]);
});
test('empate com um grupo é um desempate só, e ninguém cai no meio dele', () => {
  for (const [r, esperado] of [[[5, 9], 'A G 1 G 2 G 3 J'], [[9, 5], 'A J G 1 G 2 G 3']]) {
    const e = monta([['A', 5, 20], ['G 1', 2, 12, { tipo: 'inimigo' }], ['G 2', 2, 12, { tipo: 'inimigo' }], ['G 3', 2, 12, { tipo: 'inimigo' }]], { modo: 'unico' });
    I.adicionar(e, { nome: 'J', bonus: 2, total: 12 }, dados(...r)); assert.equal(ordem(e), esperado);
  }
});
test('personagem só com o total: sem rolagem, e o inimigo não ganha o empate de graça', () => {
  const novo = () => { const e = I.novoEstado(); I.adicionar(e, { nome: 'P', bonus: null, total: 15 }); const [g] = I.adicionar(e, { nome: 'G', tipo: 'inimigo', bonus: 9 }); I.definirTeste(e, g.id, { total: 15 }); return e; };
  for (const [r, esperado] of [[[12, 4], 'P G'], [[4, 12], 'G P']]) { const e = novo(); I.comecar(e, dados(...r)); assert.equal(ordem(e), esperado); assert.equal(I.limite(c(e, 'P')), -10); const semId = (l) => l.map((x) => ({ ...x, id: 0 })); assert.deepEqual(semId(I.normalizar(JSON.parse(JSON.stringify(e))).combatentes), semId(e.combatentes)); }
  const e = I.novoEstado(); I.adicionar(e, { nome: 'P', bonus: null }); I.rolar(e, { todos: true }, dados());
  assert.throws(() => I.comecar(e), /Falta a Iniciativa de P/); I.definirTeste(e, id(e, 'P'), { total: 12 }); I.comecar(e);
  assert.throws(() => I.adicionar(e, { nome: 'Q', bonus: null, total: '' }), /Digite a Iniciativa total de Q/); assert.equal(e.combatentes.length, 1);
  I.adicionar(e, { nome: 'Q', bonus: null, total: 14 }); assert.equal(ordem(e), 'Q P');
});
test('estado salvo volta igual; lixo é recusado ou limpo', () => {
  const e = monta(ABC); I.esperar(e, id(e, 'A')); I.preparar(e, id(e, 'B'), 'y');
  assert.deepEqual(I.normalizar(JSON.parse(JSON.stringify(e))), e);
  assert.equal(I.normalizar({ a: 1 }), null);
  const s = I.normalizar({ combatentes: [{ id: '"><img>', nome: 5, bonus: 'x', tipo: '??' }, null] });
  assert.equal(s.combatentes[0].id, 'c1'); assert.equal(s.combatentes[0].bonus, 0);
});
test('sorteio: 400 combates ao acaso mantêm a ordem e um turno por rodada', () => {
  let s = 7; const rng = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; const r = (n) => Math.floor(rng() * n);
  for (let k = 0; k < 400; k++) {
    const e = I.novoEstado(); e.sistema = r(2) ? 't20' : 'ghanor'; I.definirModo(e, ['unico', 'valor', 'individual'][r(3)]);
    for (let i = 0; i < 2 + r(6); i++) I.adicionar(e, { nome: 'n' + i, bonus: r(12) - 2, des: r(5), tipo: r(2) ? 'inimigo' : 'jogador', surpreendido: i > 0 && !r(4) });
    I.rolar(e, {}, rng); I.comecar(e, rng);
    const turnos = new Set();
    for (let p = 0; p < 60; p++) {
      const x = e.combatentes[r(e.combatentes.length)];
      try {
        [() => I.esperar(e, x.id), () => I.atrasarPara(e, x.id, x.ini - 1 - r(9)), () => I.agirAgora(e, x.id, r(2) ? 'antes' : 'depois'),
          () => I.preparar(e, e.vez, 'p'), () => I.dispararPreparada(e, x.id, !r(2)), () => I.planoDeAcao(e, e.vez, x.id, rng),
          () => I.mover(e, x.id, r(8)), () => I.alternarFora(e, x.id), () => I.voltarAoLugar(e, x.id)][r(9)]();
      } catch (er) { assert(er instanceof Error && !/undefined|not a function/.test(er.message), er.stack); }
      if (e.fimRodada) I.resolverEspera(e, I.esperando(e)[0].id, !!r(2));
      else if (e.vez) { const ch = e.rodada + ':' + e.vez; assert(!turnos.has(ch), 'dois turnos na rodada'); turnos.add(ch); I.encerrarTurno(e); }
      e.combatentes.forEach((y, i, l) => assert(!i || l[i - 1].ini >= y.ini, 'fora de ordem'));
      assert(e.vez || e.fimRodada || e.combatentes.every((y) => y.fora), 'combate travado');
    }
  }
});
