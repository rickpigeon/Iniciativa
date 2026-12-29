/* Textos da aba Regras (resumidos, com a página impressa de cada livro) e bônus de Iniciativa prontos. */
(function (raiz) {
  'use strict';
  raiz.LIVROS = {
    t20: { nome: 'Tormenta20', livro: 'Tormenta20, Jogo do Ano' },
    ghanor: { nome: 'Ghanor', livro: 'A Lenda de Ghanor RPG' },
  };
  /* sis: '' = igual nos dois. pag: [T20, Ghanor] */
  raiz.REGRAS = [
    { t: 'Teste de Iniciativa', pag: ['231', '188'], txt: 'No início do combate, cada jogador testa Iniciativa (1d20 + valor da perícia). Os maiores resultados agem primeiro. A ordem se mantém até o fim: não há novo teste a cada rodada.' },
    { t: 'Teste dos inimigos', pag: ['231', '188–189'], txt: 'O mestre faz um único teste para os inimigos. Se os valores forem diferentes, usa o menor.', ghanor: 'O mestre também pode fazer um teste para cada grupo de inimigos com o mesmo valor.' },
    { t: 'Empate', pag: ['231', '188'], txt: 'Age primeiro quem tem o maior valor de perícia. Se continuar empatado, os empatados fazem um novo teste entre si.' },
    { t: 'Entrando na batalha', pag: ['231', '188'], txt: 'Quem chega depois do começo testa Iniciativa e age quando seu turno chegar, na rodada seguinte.' },
    { t: 'Surpresa', pag: ['231', '188–189'], txt: 'Quem não percebeu os inimigos começa surpreendido: fica desprevenido e não age na primeira rodada. Quem nunca fica surpreendido age normalmente, mesmo falhando em Percepção.' },
    { t: 'Atrasar', pag: ['235', '192'], txt: 'Ação livre. Você reduz sua Iniciativa pelo resto do combate: diz o novo valor, ou espera e age no momento que quiser, e a nova Iniciativa fica fixada ali.' },
    { t: 'Limite para atrasar', pag: ['235', '192'], txt: 'Até −10 menos o seu valor de Iniciativa. Com +3, dá para esperar até −13. Nesse ponto, você age ou abre mão do turno.' },
    { t: 'Vários atrasos', pag: ['236', '192'], txt: 'Se dois que atrasam querem agir na mesma contagem, o de maior valor age primeiro. Se cada um quer agir depois do outro, o de maior valor tem o direito de ser o último.', t20: 'Com valores iguais, a vantagem é de quem tem a maior Destreza.' },
    { t: 'Preparar', pag: ['234', '190'], txt: 'Ação padrão. Você prepara uma ação padrão, de movimento ou livre e diz o que a dispara. Até o seu próximo turno, pode usá-la como reação. Sua Iniciativa passa a ser a imediatamente acima daquela em que você agiu, pelo resto do combate. Se não usar, ela se perde.' },
    { t: 'Plano de Ação', pag: ['119', '80'], txt: 'Guerra, CD 20, ação padrão. Um aliado em alcance médio recebe +5 na Iniciativa. Se ficar acima de você e ainda não tiver agido na rodada, age logo após o seu turno. Depois, segue a nova ordem.' },
    { t: 'Efeitos com duração em rodadas', pag: ['233', '189'], txt: 'Terminam imediatamente antes do mesmo resultado de Iniciativa em que começaram, depois do número certo de rodadas. O app não conta essas durações.' },
  ];
  raiz.BONUS = {
    t20: [
      { id: 'saque', n: 'Saque Rápido', v: 2, p: 'LB p. 129' },
      { id: 'mente', n: 'Mente Vazia', v: 2, p: 'LB p. 134' },
      { id: 'hynne', n: 'Valentia Nata', v: 5, p: 'Heróis p. 91' },
      { id: 'alerta', n: 'Aviso (Alerta)', v: 5, p: 'LB p. 182' },
      { id: 'elmol', n: 'Elmo leve', v: -2, p: 'Heróis p. 232' },
      { id: 'elmop', n: 'Elmo pesado', v: -5, p: 'Heróis p. 232' },
      { id: 'caolho', n: 'Caolho', v: -2, p: 'Heróis p. 282' },
      { id: 'distraido', n: 'Distraído', v: -5, p: 'Heróis p. 283' },
      { id: 'mouco', n: 'Mouco', v: -2, p: 'Heróis p. 284' },
    ],
    ghanor: [
      { id: 'saque', n: 'Saque Rápido', v: 2, p: 'LB p. 89' },
      { id: 'fuinha', n: 'Familiar fuinha', v: 2, p: 'LB p. 54' },
      { id: 'vibora', n: 'Braceletes da Víbora', v: 2, p: 'LB p. 280' },
      { id: 'cota', n: 'Cota Vigilante', v: 2, p: 'LB p. 282' },
      { id: 'alerta', n: 'Aviso (Alerta)', v: 5, p: 'LB p. 141' },
      { id: 'elmol', n: 'Elmo leve', v: -2, p: 'LB p. 116' },
      { id: 'elmop', n: 'Elmo pesado', v: -5, p: 'LB p. 116' },
    ],
  };
  raiz.BONUS_NOTAS = {
    t20: 'Proficiência com armaduras pesadas anula a penalidade do elmo leve e reduz a do pesado para −2. O bônus de Aviso vale só para o próximo teste. Presença Paralisante (LB p. 48) e Líder Enérgico (Heróis p. 75) somam o Carisma: use o campo Outros.',
    ghanor: 'Proficiência com armaduras pesadas anula a penalidade do elmo leve e reduz a do pesado para −2. O bônus de Aviso vale só para o próximo teste. Presença Paralisante (LB p. 34) soma o Carisma: use o campo Outros.',
  };
  raiz.NUNCA = {
    t20: 'Por exemplo, Esquiva Sobrenatural (LB pp. 42 e 74) ou o familiar falcão (LB p. 38).',
    ghanor: 'Por exemplo, Esquiva Sobrenatural (LB pp. 28 e 50) ou o familiar falcão (LB p. 54).',
  };
})(globalThis);
