/* Tela do app. As regras ficam em js/regras.js; aqui só se desenha o estado e se chama o motor. */
(function () {
  'use strict';
  const I = globalThis.Iniciativa;
  const ic = globalThis.icone;
  const CHAVE = 'iniciativa-rpg:estado';
  const CHAVE_TEMA = 'iniciativa-rpg:tema';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (n) => String(n).replace('-', '−');
  const TIPO = { jogador: 'Jogador', aliado: 'Aliado', inimigo: 'Inimigo' };

  /** Jogadores e aliados só têm nome e Iniciativa total; listas antigas, com d20 e valor, viram isso. */
  function lerEstado(o) {
    const e = I.normalizar(o);
    if (e) e.combatentes.filter((c) => c.tipo !== 'inimigo').forEach((c) => Object.assign(c, { totalFixo: I.total(c), d20: null, bonus: null, des: 0 }));
    return e;
  }
  const formNovo = () => ({ tipo: 'jogador', nome: '', bonus: '', des: '', qtd: 1, d20: '', total: '', nunca: false, calc: false, nivel: 1, treinado: true, outros: '', mods: [] });
  let estado = (() => { try { return lerEstado(JSON.parse(localStorage.getItem(CHAVE))); } catch (e) { return null; } })() || I.novoEstado();
  let tela = estado.fase === 'combate' ? 'combate' : 'preparo';
  let form = formNovo();
  const historia = [];
  const janela = $('#janela');

  const nome = (id) => { const c = estado.combatentes.find((x) => x.id === id); return c ? c.nome : ''; };
  const pag = (r) => (estado.sistema === 't20' ? r.pag[0] : r.pag[1]);
  const regra = (t) => { const r = globalThis.REGRAS.find((x) => x.t === t); return `LB p. ${pag(r)}`; };

  // ---------- estado: salvar, desfazer, avisar ----------
  function salvar() { try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (e) { /* sem armazenamento: segue só na memória */ } }
  let relogio;
  function avisar(t) {
    const v = $('#voo');
    v.textContent = t.replace(/(^|[\s(])-(?=\d)/g, '$1−');
    v.hidden = janela.open; // com a janela aberta, o texto sai dentro dela
    clearTimeout(relogio); relogio = setTimeout(() => { v.hidden = true; }, 4200);
  }
  /** Muda o estado com direito a desfazer. Se a regra não deixar, nada muda e o aviso explica. */
  function mudar(fn) {
    const antes = JSON.stringify(estado);
    try { fn(); } catch (e) { estado = JSON.parse(antes); avisar(e.message); render(); return false; }
    $('#voo').hidden = true;
    const depois = JSON.stringify(estado);
    if (depois !== antes) { historia.push(antes); if (historia.length > 80) historia.shift(); salvar(); }
    render();
    return true;
  }
  function desfazer() {
    if (!historia.length) return avisar('Nada para desfazer.');
    estado = JSON.parse(historia.pop());
    if (estado.fase !== 'combate' && tela === 'combate') tela = 'preparo';
    salvar(); render();
  }

  // ---------- peças ----------
  const btn = (acao, rotulo, o = {}) => `<button type="button" class="btn ${o.cls || ''}" data-acao="${acao}"${o.id ? ` data-id="${o.id}"` : ''}${o.v !== undefined ? ` data-v="${esc(o.v)}"` : ''}${o.title ? ` title="${esc(o.title)}"` : ''}${o.off ? ' disabled' : ''} data-foco="${acao}-${o.id || ''}-${o.v === undefined ? '' : esc(o.v)}">${o.ic ? ic(o.ic) : ''}${rotulo}</button>`;
  const segmentos = (acao, opcoes, atual, rotulo) => `<div class="segmentos" role="group" aria-label="${rotulo}">${opcoes.map(([v, n]) => `<button type="button" data-acao="${acao}" data-v="${v}" data-foco="${acao}-${v}" aria-pressed="${v === atual}">${n}</button>`).join('')}</div>`;
  const cab = (gotico, comum, titulo, texto) => `<header class="passo-cab"><span class="selo-passo">${ic(gotico, true, 'ic-gotico')}${ic(comum, true, 'ic-comum')}</span><div><h1>${titulo}</h1><p>${texto}</p></div></header>`;
  const nota = (tipo, texto) => `<div class="nota ${tipo}">${ic(tipo === 'info' ? 'info' : 'alerta')}<div>${texto}</div></div>`;
  const entrada = (campo, rotulo, tipo = 'number', extra = '') => `<label class="campo"><span>${rotulo}</span><input type="${tipo}" data-form="${campo}" data-foco="f-${campo}" value="${esc(form[campo])}" autocomplete="off" ${extra}></label>`;
  const marcar = (campo, rotulo, dica) => `<label class="check"><input type="checkbox" data-form="${campo}" data-foco="f-${campo}" ${form[campo] ? 'checked' : ''}><span>${rotulo}${dica ? `<small class="bloco">${dica}</small>` : ''}</span></label>`;

  const bonusForm = () => {
    if (!form.calc) return Number(form.bonus) || 0;
    const mods = globalThis.BONUS[estado.sistema].filter((m) => form.mods.includes(m.id)).reduce((s, m) => s + m.v, 0);
    return I.calcularBonus({ ...form, outros: (Number(form.outros) || 0) + mods });
  };

  // ---------- tela: preparo ----------
  function formulario() {
    const luta = estado.fase === 'combate';
    if (form.tipo !== 'inimigo') return `<form id="novo" class="cartao" autocomplete="off">
      ${segmentos('form-tipo', Object.entries(TIPO), form.tipo, 'Tipo de combatente')}
      <div class="form-linha">
        ${entrada('nome', 'Nome', 'text', 'maxlength="60" placeholder="Nome do personagem"')}
        ${entrada('total', 'Iniciativa total')}
      </div>
      ${luta ? '' : `<div class="form-marcas">${marcar('nunca', 'Nunca fica surpreendido')}</div>`}
      <button type="submit" class="btn ${luta || !estado.combatentes.length ? 'primario' : ''}">${ic('mais')}${luta ? 'Entrar na batalha' : 'Adicionar'}</button>
    </form>`;
    const t20 = estado.sistema === 't20';
    return `<form id="novo" class="cartao" autocomplete="off">
      ${segmentos('form-tipo', Object.entries(TIPO), form.tipo, 'Tipo de combatente')}
      <div class="form-linha">
        ${entrada('nome', 'Nome', 'text', `maxlength="60" placeholder="Goblin salteador"`)}
        ${form.calc ? `<div class="campo"><span>Iniciativa</span><output class="valor-calc" id="bonus-calc">${I.sinal(bonusForm())}</output></div>` : entrada('bonus', 'Iniciativa', 'number', 'placeholder="0"')}
        ${t20 || form.calc ? entrada('des', 'Destreza', 'number', 'placeholder="0"') : ''}
        ${entrada('qtd', 'Quantos', 'number', 'min="1" max="30"')}
        ${luta ? entrada('d20', 'd20 (vazio: o app rola)', 'number', 'min="1" max="20"') : ''}
      </div>
      <div class="form-marcas">
        ${marcar('calc', 'Calcular o valor pela ficha')}
        ${luta ? '' : marcar('nunca', 'Nunca fica surpreendido')}
      </div>
      ${form.calc ? `<div class="calculo">
        <div class="form-linha">${entrada('nivel', 'Nível', 'number', 'min="1" max="20"')}${entrada('outros', 'Outros', 'number', 'placeholder="0"')}</div>
        ${marcar('treinado', 'Treinado em Iniciativa')}
        <div class="chips" role="group" aria-label="Bônus e penalidades">${globalThis.BONUS[estado.sistema].map((m) => `<button type="button" class="chip" data-acao="form-mod" data-v="${m.id}" data-foco="mod-${m.id}" title="${m.p}" aria-pressed="${form.mods.includes(m.id)}">${m.n} <small>${I.sinal(m.v)}</small></button>`).join('')}</div>
        <p class="dica">${globalThis.BONUS_NOTAS[estado.sistema]}</p>
      </div>` : ''}
      <button type="submit" class="btn ${luta || !estado.combatentes.length ? 'primario' : ''}">${ic('mais')}${luta ? 'Entrar na batalha' : 'Adicionar'}</button>
    </form>`;
  }

  const MODOS = () => [
    ['unico', 'Um teste para todos, com o menor valor'],
    ['valor', estado.sistema === 'ghanor' ? 'Um teste por grupo de mesmo valor' : 'Um teste por grupo de mesmo valor (regra de Ghanor)'],
    ['individual', 'Um teste para cada (regra da casa)'],
  ];
  function linhaTeste(c) {
    const t = I.total(c);
    const junto = c.grupo && estado.combatentes.filter((x) => x.grupo === c.grupo).length > 1;
    const campo = (k, rot, v, extra = '') => `<label><span class="rot">${rot}</span><input type="number" data-campo="${k}" data-id="${c.id}" data-foco="${k}-${c.id}" aria-label="${rot} de ${esc(c.nome)}" value="${v === null ? '' : v}" ${extra}></label>`;
    return `<li class="teste ${c.tipo}">
      <input type="text" class="nome-ed" data-campo="nome" data-id="${c.id}" data-foco="nome-${c.id}" aria-label="Nome" maxlength="60" value="${esc(c.nome)}">
      <span class="etiqueta ${c.tipo}">${TIPO[c.tipo]}</span>
      ${c.tipo !== 'inimigo' ? campo('total', 'Iniciativa', t) : `${campo('bonus', 'Valor', c.bonus)}
      ${estado.sistema === 't20' ? campo('des', 'Des', c.des) : ''}
      <span class="dado">${campo('d20', 'd20', c.d20, 'min="1" max="20" placeholder="–"')}<button type="button" class="btn icone" data-acao="rolar-um" data-id="${c.id}" data-foco="rolar-${c.id}" aria-label="Rolar o d20 de ${esc(c.nome)}" title="Rolar o d20">${ic('dado')}</button></span>
      ${campo('total', 'Total', t, 'placeholder="–"')}`}
      <label class="check surpresa" title="${c.nunca ? 'Nunca fica surpreendido' : 'Não age na 1ª rodada'}"><input type="checkbox" data-campo="surpreendido" data-id="${c.id}" data-foco="surp-${c.id}" ${c.surpreendido ? 'checked' : ''} ${c.nunca ? 'disabled' : ''}><span>${c.nunca ? 'Nunca surpreso' : 'Surpreendido'}</span></label>
      <button type="button" class="btn icone discreto" data-acao="remover" data-id="${c.id}" aria-label="Remover ${esc(c.nome)}" title="Remover">${ic('x')}</button>
      ${junto && I.valor(c) !== c.bonus ? `<small class="junto">Soma ${I.sinal(I.valor(c))}, o menor valor entre os inimigos</small>` : ''}
    </li>`;
  }
  function telaPreparo() {
    const l = estado.combatentes;
    if (estado.fase === 'combate') {
      return cab('g_brasao', 'pessoas', 'Entrando na batalha', `Quem chega agora testa Iniciativa e age a partir da rodada ${estado.rodada + 1} (${regra('Entrando na batalha')}).`)
        + formulario()
        + `<h2 class="secao">Este combate</h2><p class="dica">Encerrar volta ao preparo: jogadores e aliados ficam, os testes são apagados.</p>
        <div class="acoes">${btn('novo-combate', 'Encerrar e tirar os inimigos')}${btn('novo-combate', 'Encerrar e manter todos', { v: 'tudo' })}</div>
        <footer class="passo-pe"><span></span>${btn('ir', 'Voltar ao combate' + ic('direita'), { v: 'combate', cls: 'primario' })}</footer>`;
    }
    const falta = l.filter((c) => c.tipo === 'inimigo' && I.total(c) === null).length;
    const tem = (t) => l.some((c) => (t === 'inimigo') === (c.tipo === 'inimigo'));
    return cab('g_brasao', 'pessoas', 'Quem vai lutar', 'Adicione o grupo e os inimigos, anote a Iniciativa e comece. O grupo fica salvo para o próximo combate.')
      + `<div class="linha-sistema"><span>Regras de</span>${segmentos('sistema', Object.entries(globalThis.LIVROS).map(([k, v]) => [k, v.nome]), estado.sistema, 'Sistema')}</div>`
      + `<h2 class="secao">Adicionar</h2>` + formulario()
      + (l.length ? `<h2 class="secao">Testes de Iniciativa <small>${regra('Teste de Iniciativa')}</small></h2>
        <p class="dica">${[tem('grupo') ? 'Digite a Iniciativa total de cada personagem.' : '', tem('inimigo') ? 'Para os inimigos, digite o d20, o total ou deixe o app rolar.' : ''].join(' ').trim()}</p>
        ${tem('inimigo') ? `<div class="acoes">
          ${btn('rolar', falta ? `Rolar inimigos (${falta})` : 'Inimigos já têm teste', { ic: 'dado', cls: falta ? 'primario' : '', off: !falta })}
          ${btn('rolar', 'Rolar inimigos de novo', { v: 'todos' })}
          ${tem('grupo') ? btn('surpresa', 'Inimigos surpreendidos', { v: 'inimigo' }) + btn('surpresa', 'Grupo surpreendido', { v: 'grupo' }) : ''}
        </div>` : ''}
        ${tem('inimigo') ? `<label class="campo modo"><span>Teste dos inimigos (${regra('Teste dos inimigos')})</span><select data-campo="modo" data-foco="modo">${MODOS().map(([v, n]) => `<option value="${v}" ${v === estado.modoInimigos ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}
        <ul class="testes">${l.map(linhaTeste).join('')}</ul>
        <footer class="passo-pe">${btn('limpar', 'Apagar todos', { ic: 'x' })}${btn('comecar', 'Começar o combate' + ic('direita'), { cls: 'primario' })}</footer>`
        : `<div class="vazio-estado"><strong>Ninguém na lista ainda</strong>Comece pelos jogadores: nome e Iniciativa total bastam.</div>`);
  }

  // ---------- tela: combate ----------
  function etiquetas(c) {
    const t = [`<span class="etiqueta ${c.tipo}">${TIPO[c.tipo]}</span>`];
    if (c.fora) t.push('<span class="etiqueta">Fora de combate</span>');
    else if (c.esperando) t.push(`<span class="etiqueta espera">Esperando, até ${num(I.limite(c))}</span>`);
    else if (I.parado(estado, c)) t.push('<span class="etiqueta surpresa">Surpreendido: não age, desprevenido</span>');
    else if (c.entra > estado.rodada) t.push(`<span class="etiqueta espera">Age na rodada ${c.entra}</span>`);
    else if (c.agiu >= estado.rodada) t.push('<span class="etiqueta">Já agiu</span>');
    if (c.preparada) t.push(`<span class="etiqueta pronta">Preparada: ${esc(c.preparada.texto)}</span>`);
    return t.join('');
  }
  function linhaOrdem(c, i, l) {
    const vez = c.id === estado.vez;
    const a = [];
    if (c.esperando && estado.vez) {
      if (I.passou(estado, c)) a.push(btn('agir-antes', `Agir antes de ${esc(nome(estado.vez))}`, { id: c.id, cls: 'peq' }), btn('agir-depois', `Agir depois de ${esc(nome(estado.vez))}`, { id: c.id, cls: 'peq' }));
      else a.push(btn('voltar-lugar', 'Desistir de atrasar', { id: c.id, cls: 'peq' }));
    }
    if (c.preparada && !vez && estado.vez) a.push(btn('disparar', 'Usar a preparada agora', { id: c.id, cls: 'peq' }));
    if (!vez && I.podeAtrasar(estado, c)) a.push(btn('atrasar', 'Atrasar', { id: c.id, cls: 'peq discreto' }));
    a.push(btn('fora', c.fora ? 'Voltar ao combate' : 'Caiu', { id: c.id, cls: 'peq discreto', title: c.fora ? 'Volta à ordem' : 'Tira da ordem sem apagar' }));
    const mini = (acao, icone, rot, off, cls = '') => `<button type="button" class="btn icone discreto ${cls}" data-acao="${acao}" data-id="${c.id}" data-foco="${acao}-${c.id}" aria-label="${rot} ${esc(c.nome)}" title="${rot}" ${off ? 'disabled' : ''}>${ic(icone)}</button>`;
    return `<li class="vaga ${c.tipo}${vez ? ' vez' : ''}${c.fora ? ' fora' : ''}${!vez && !I.naFila(estado, c) ? ' apagada' : ''}" data-linha="${c.id}" ${vez ? 'aria-current="true"' : ''}>
      <span class="pega" data-pega="${c.id}" title="Arraste para mudar a ordem" aria-hidden="true">${ic('pega')}</span>
      <input type="number" class="ini" data-campo="ini" data-id="${c.id}" data-foco="ini-${c.id}" aria-label="Iniciativa de ${esc(c.nome)}" title="Mudar a Iniciativa" value="${c.ini}">
      <div class="quem"><b>${esc(c.nome)}</b><div class="etiquetas">${etiquetas(c)}</div></div>
      <div class="vaga-acoes">${a.join('')}</div>
      <div class="setas">${mini('subir', 'direita', 'Subir', i === 0, 'cima')}${mini('descer', 'direita', 'Descer', i === l.length - 1, 'baixo')}${mini('remover', 'x', 'Remover', false)}</div>
    </li>`;
  }
  function telaCombate() {
    if (estado.fase !== 'combate') {
      return cab('g_espada', 'machado', 'Combate', 'A ordem aparece aqui depois dos testes de Iniciativa.')
        + `<div class="vazio-estado"><strong>Nenhum combate em andamento</strong><p>Adicione quem vai lutar e anote os testes.</p>${btn('ir', 'Ir para o preparo', { v: 'preparo', cls: 'primario' })}</div>`;
    }
    const v = estado.combatentes.find((c) => c.id === estado.vez);
    let topo;
    if (v) {
      topo = `<section class="detalhe agora"><h2>Vez de ${esc(v.nome)}</h2>
        <p class="desc">Iniciativa ${num(v.ini)}${v.preparada ? `. Preparada: ${esc(v.preparada.texto)}` : ''}</p>
        <div class="acoes">
          ${btn('proximo', 'Encerrar turno' + ic('direita'), { cls: 'primario', title: 'Tecla N' })}
          ${btn('atrasar', 'Atrasar', { id: v.id, ic: 'g_ampulheta', off: !I.podeAtrasar(estado, v) })}
          ${btn('preparar', 'Preparar ação', { id: v.id })}
          ${btn('plano', 'Plano de Ação', { id: v.id })}
        </div></section>`;
    } else if (estado.fimRodada) {
      const l = I.esperando(estado);
      topo = `<section class="detalhe agora"><h2>Fim da rodada: ${l.map((c) => esc(c.nome)).join(', ')} ${l.length > 1 ? 'ainda esperam' : 'ainda espera'}</h2>
        <p class="desc">A contagem chegou ao limite. Age agora ou abre mão do turno (${regra('Limite para atrasar')}).${l.length > 1 ? ' Quem tem o maior valor tem o direito de agir por último, então a lista começa pelo menor.' : ''}</p>
        <ul class="decidir">${l.map((c) => `<li><b>${esc(c.nome)}</b> ${c.bonus === null ? '' : `<span class="pag">valor ${I.sinal(c.bonus)}</span>`}${btn('fim-agir', 'Agir agora', { id: c.id, cls: 'peq' })}${btn('fim-passar', 'Abrir mão', { id: c.id, cls: 'peq' })}</li>`).join('')}</ul></section>`;
    } else topo = `<section class="detalhe agora"><h2>Ninguém de pé</h2><p class="desc">Todos estão fora de combate.</p></section>`;
    return cab('g_espada', 'machado', `Rodada ${estado.rodada}`, `Regras de ${globalThis.LIVROS[estado.sistema].nome}. Arraste ou use as setas para reorganizar; clique no número para mudar a Iniciativa.`)
      + topo
      + `<h2 class="secao">Ordem <small>${estado.combatentes.length} na lista</small></h2><ol class="ordem">${estado.combatentes.map(linhaOrdem).join('')}</ol>
      <footer class="passo-pe fixo">${btn('ir', ic('mais') + 'Entrar alguém', { v: 'preparo' })}${v ? btn('proximo', 'Encerrar turno' + ic('direita'), { cls: 'primario', v: 'pe' }) : ''}</footer>`;
  }

  // ---------- tela: regras ----------
  function telaRegras() {
    const s = estado.sistema;
    return cab('g_grimorio', 'livro', 'Regras de Iniciativa', 'Resumo do que o app aplica. Os dois livros usam quase o mesmo texto; as diferenças estão marcadas.')
      + `<div class="regras-lista">${globalThis.REGRAS.map((r) => `<article class="cartao"><h3>${r.t}</h3><p>${r.txt}</p>
        ${['t20', 'ghanor'].filter((k) => r[k]).map((k) => `<p class="so"><span class="fonte-tag">Só ${globalThis.LIVROS[k].nome}</span> ${r[k]}</p>`).join('')}
        <p class="pag">Tormenta20 LB p. ${r.pag[0]} · Ghanor LB p. ${r.pag[1]}</p></article>`).join('')}</div>
      <h2 class="secao">O que muda o valor <small>${globalThis.LIVROS[s].nome}</small></h2>
      ${segmentos('sistema', Object.entries(globalThis.LIVROS).map(([k, v]) => [k, v.nome]), s, 'Sistema')}
      <table class="tabela bonus"><tbody>${globalThis.BONUS[s].map((b) => `<tr><td>${b.n}</td><td class="num">${I.sinal(b.v)}</td><td class="pag">${b.p}</td></tr>`).join('')}</tbody></table>
      <p class="dica">${globalThis.BONUS_NOTAS[s]} Nunca fica surpreendido: ${globalThis.NUNCA[s].replace('Por', 'por')}</p>
      <h2 class="secao">Onde o livro não diz</h2>
      <div class="cartao"><p><b>Ação preparada usada já na rodada seguinte.</b> A Iniciativa sobe para acima de quem está agindo, e o livro não diz se o turno normal dessa rodada ainda vem. O app pergunta; por padrão, não vem, porque a nova Iniciativa já passou.</p>
      <p><b>Personagens só com o total.</b> O app não sabe o valor da perícia de jogadores e aliados. Por isso, empates com eles são sorteados (se a mesa decidir outra ordem, use as setas) e o limite para atrasarem é −10.</p>
      <p><b>Abrir mão do turno no limite.</b> O app deixa a Iniciativa no valor do limite para as próximas rodadas.</p>
      <p><b>Sobe quem estava caído.</b> Se a vez dele já passou na rodada, só age na próxima.</p></div>`;
  }

  // ---------- navegação e painel ----------
  function nav() {
    const itens = [['preparo', 'g_brasao', 'pessoas', estado.fase === 'combate' ? 'Entrar alguém' : 'Preparo'], ['combate', 'g_espada', 'machado', 'Combate'], ['regras', 'g_grimorio', 'livro', 'Regras']];
    const falta = estado.fase === 'preparo' ? estado.combatentes.filter((c) => I.total(c) === null).length : 0;
    $('#nav').innerHTML = `<div class="nav-fixa"><ol>${itens.map(([id, g, c, n]) => `<li class="${tela === id ? 'atual' : ''}"><button type="button" data-acao="ir" data-v="${id}" data-foco="nav-${id}" ${tela === id ? 'aria-current="page"' : ''}><span class="ic-passo">${ic(g, tela === id, 'ic-gotico')}${ic(c, tela === id, 'ic-comum')}</span><span>${n}</span>${id === 'preparo' && falta ? `<span class="pend" title="Faltam testes">${falta}</span>` : ''}</button></li>`).join('')}</ol>
      <p class="rodape-nav">Regras de <i>Tormenta20</i> e <i>A Lenda de Ghanor RPG</i> (Jambô).</p></div>`;
  }
  function painel() {
    const p = $('#painel');
    const luta = estado.fase === 'combate';
    const l = estado.combatentes;
    const caixa = (r, v) => `<div><small>${r}</small><b>${v}</b></div>`;
    if (!luta) {
      const n = (t) => l.filter((c) => c.tipo === t).length;
      p.innerHTML = `<div class="painel-in"><div class="ident"><h2>Antes da luta</h2><p class="quem">${globalThis.LIVROS[estado.sistema].livro}</p></div>
        <div class="painel-stats tres">${caixa('Jogadores', n('jogador'))}${caixa('Aliados', n('aliado'))}${caixa('Inimigos', n('inimigo'))}</div>
        <h3>Prévia da ordem</h3>${l.some((c) => I.total(c) !== null) ? `<ul>${l.filter((c) => I.total(c) !== null).sort((a, b) => I.total(b) - I.total(a) || I.valor(b) - I.valor(a)).map((c) => `<li><span>${esc(c.nome)}${c.surpreendido ? ' <i class="esp">surpreso</i>' : ''}</span><b>${num(I.total(c))}</b></li>`).join('')}</ul>` : '<p class="quem">Os testes aparecem aqui.</p>'}</div>`;
      return;
    }
    const fila = l.filter((c) => I.naFila(estado, c) && c.id !== estado.vez);
    const espera = l.filter((c) => c.esperando && !c.fora);
    const prontas = l.filter((c) => c.preparada && !c.fora);
    p.innerHTML = `<div class="painel-in"><div class="ident"><h2>${estado.vez ? esc(nome(estado.vez)) : 'Sem vez'}</h2><p class="quem">${estado.vez ? 'está agindo' : 'aguardando decisão'}</p></div>
      <div class="painel-stats tres">${caixa('Rodada', estado.rodada)}${caixa('Contagem', estado.vez ? num(l.find((c) => c.id === estado.vez).ini) : '–')}${caixa('Faltam', fila.length + espera.length)}</div>
      <h3>A seguir</h3>${fila.length ? `<ul>${fila.slice(0, 6).map((c) => `<li><span>${esc(c.nome)}</span><b>${num(c.ini)}</b></li>`).join('')}</ul>` : '<p class="quem">Último turno da rodada.</p>'}
      ${espera.length ? `<h3>Esperando</h3><ul>${espera.map((c) => `<li><span>${esc(c.nome)}</span><b>até ${num(I.limite(c))}</b></li>`).join('')}</ul>` : ''}
      ${prontas.length ? `<h3>Ações preparadas</h3><ul>${prontas.map((c) => `<li><span>${esc(c.nome)}: ${esc(c.preparada.texto)}</span></li>`).join('')}</ul>` : ''}
      <h3>Registro</h3><ul class="registro">${estado.log.slice(-12).reverse().map((x) => `<li><span>${esc(x.texto)}</span><b>R${x.r}</b></li>`).join('')}</ul></div>`;
  }

  // Um "change" acontece no meio de um clique em outro botão (o campo perde o foco no mousedown).
  // Redesenhar ali trocaria o botão e o clique se perderia: espera o ponteiro soltar.
  // Com Tab é igual: o destino do foco ainda não foi decidido, então o change redesenha logo depois.
  let ponteiro = false; let pendente = false; let mudandoCampo = false;
  const redesenharPendente = () => { if (pendente && !ponteiro) render(); };
  /** Onde cada linha da ordem está na tela, para mostrar quem mudou de lugar. */
  const lugares = () => new Map([...document.querySelectorAll('[data-linha]')].map((x) => [x.dataset.linha, x.offsetTop]));
  function deslizar(antes) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.querySelectorAll('[data-linha]').forEach((x) => {
      const dy = antes.has(x.dataset.linha) ? antes.get(x.dataset.linha) - x.offsetTop : 0;
      if (dy) x.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    });
  }
  const nomesNaOrdem = () => [...document.querySelectorAll('[data-linha]')].map((x) => x.dataset.linha).join();
  function render() {
    if (ponteiro || mudandoCampo) { pendente = true; if (!ponteiro) setTimeout(redesenharPendente, 0); return; }
    pendente = false;
    const antes = lugares(); const ordemAntes = nomesNaOrdem();
    const foco = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.foco;
    nav(); painel();
    $('#corpo').innerHTML = { preparo: telaPreparo, combate: telaCombate, regras: telaRegras }[tela]();
    $('[data-acao="desfazer"]').disabled = !historia.length;
    if (ordemAntes && ordemAntes !== nomesNaOrdem()) deslizar(antes);
    const n = foco && document.querySelector(`[data-foco="${CSS.escape(foco)}"]`);
    if (n) { n.focus({ preventScroll: true }); if (n.dataset.campo && n.select) n.select(); }
  }
  // a lista de um <select> pode engolir o pointerup: nele o clique não precisa de proteção
  addEventListener('pointerdown', (ev) => { ponteiro = !(ev.target instanceof Element && ev.target.closest('select')); }, true);
  for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, (ev) => { if (t === 'blur' && ev.target !== window) return; ponteiro = false; setTimeout(redesenharPendente, 0); }, true);
  // outra aba mudou a lista: esta acompanha, em vez de gravar por cima com um estado velho
  addEventListener('storage', (ev) => {
    if (ev.key !== CHAVE || !ev.newValue) return;
    let novo = null;
    try { novo = lerEstado(JSON.parse(ev.newValue)); } catch (e) { /* ignora valor inválido */ }
    if (!novo) return;
    estado = novo; historia.length = 0;
    if (janela.open) janela.close();
    if (estado.fase !== 'combate' && tela === 'combate') tela = 'preparo';
    render();
  });

  // ---------- janelas ----------
  function abrirJanela(html, aoConfirmar) {
    janela.innerHTML = `<form method="dialog" class="detalhe sem-anim">${html}</form>`;
    $('h2', janela).id = 'janela-titulo';
    janela.onsubmit = (ev) => {
      ev.preventDefault();
      if (mudar(() => aoConfirmar(new FormData(ev.target, ev.submitter)))) janela.close();
      else { const a = $('.erro-janela', janela); if (a) a.textContent = $('#voo').textContent; }
    };
    janela.showModal();
  }
  const rodapeJanela = (rotulo) => `<p class="erro-janela" role="alert"></p><div class="acoes"><button type="submit" class="btn primario" name="modo" value="ok">${rotulo}</button><button type="button" class="btn" data-acao="fechar">Cancelar</button></div>`;
  function janelaAtrasar(id) {
    const c = estado.combatentes.find((x) => x.id === id);
    const lim = I.limite(c);
    abrirJanela(`<h2>Atrasar</h2><p class="sub">${esc(c.nome)}, Iniciativa ${num(c.ini)}${c.bonus === null ? '' : `, valor ${I.sinal(c.bonus)}`}</p>
      <p class="desc">A Iniciativa cai pelo resto do combate, até no máximo ${num(lim)} (${regra('Atrasar')}).</p>
      <div class="opcao-atraso"><label class="campo"><span>Novo valor, de ${num(c.ini - 1)} a ${num(lim)}</span><input type="number" name="valor" value="${c.ini - 1}" min="${lim}" max="${c.ini - 1}" autofocus></label><button type="submit" class="btn primario" name="modo" value="valor">Atrasar para este valor</button></div>
      <p class="ou">ou</p><button type="submit" class="btn" name="modo" value="esperar" formnovalidate>Esperar e decidir na hora</button>
      <p class="erro-janela" role="alert"></p><div class="acoes"><button type="button" class="btn discreto" data-acao="fechar">Cancelar</button></div>`,
    (d) => (d.get('modo') === 'esperar' ? I.esperar(estado, id) : I.atrasarPara(estado, id, d.get('valor'))));
  }
  function janelaPreparar(id) {
    abrirJanela(`<h2>Preparar ação</h2><p class="sub">${esc(nome(id))}, ação padrão (${regra('Preparar')})</p>
      <label class="campo"><span>O que vai fazer e em que circunstância</span><input type="text" name="texto" maxlength="200" placeholder="Disparar na primeira criatura que passar pela porta" autofocus></label>
      <p class="desc">O turno continua. Depois, na vez de outro, use "Usar a preparada agora" na linha de ${esc(nome(id))}.</p>${rodapeJanela('Preparar')}`,
    (d) => I.preparar(estado, id, d.get('texto')));
  }
  function janelaPlano(id) {
    const l = estado.combatentes.filter((c) => c.id !== id && !c.fora && !c.esperando);
    if (!l.length) return avisar('Não há outro combatente na ordem.');
    const lado = (c) => c.tipo === 'inimigo';
    const eu = estado.combatentes.find((c) => c.id === id);
    l.sort((a, b) => (lado(a) !== lado(eu)) - (lado(b) !== lado(eu)));
    abrirJanela(`<h2>Plano de Ação</h2><p class="sub">Guerra, CD 20, ação padrão (${regra('Plano de Ação')})</p>
      <label class="campo"><span>Aliado que recebe +5 na Iniciativa</span><select name="alvo" autofocus>${l.map((c) => `<option value="${c.id}">${esc(c.nome)} (${num(c.ini)})</option>`).join('')}</select></label>
      <p class="desc">Confirme só se o teste de Guerra passou. Se o aliado ficar acima de ${esc(eu.nome)} e ainda não tiver agido, age logo depois.</p>${rodapeJanela('Passou no teste: +5')}`,
    (d) => I.planoDeAcao(estado, id, d.get('alvo')));
  }
  function disparar(id) {
    const c = estado.combatentes.find((x) => x.id === id);
    if (c.preparada.rodada === estado.rodada || c.agiu >= estado.rodada) return mudar(() => I.dispararPreparada(estado, id));
    abrirJanela(`<h2>Usar a preparada</h2><p class="sub">${esc(c.nome)}: ${esc(c.preparada.texto)}</p>
      <p class="desc">A Iniciativa vai para ${num(estado.combatentes.find((x) => x.id === estado.vez).ini)}, logo acima de ${esc(nome(estado.vez))}.</p>
      <label class="check"><input type="checkbox" name="mantem"><span>Ainda tem o turno normal desta rodada<small class="bloco">O livro não diz. Desmarcado, o turno desta rodada já passou.</small></span></label>${rodapeJanela('Usar agora')}`,
    (d) => I.dispararPreparada(estado, id, !!d.get('mantem')));
  }
  janela.addEventListener('click', (ev) => { if (ev.target === janela) janela.close(); });

  // ---------- arquivo e tema ----------
  function baixar() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'iniciativa-rpg', ...estado }, null, 2)], { type: 'application/json' }));
    a.download = 'iniciativa.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  $('#arquivo').addEventListener('change', async (ev) => {
    const f = ev.target.files[0]; ev.target.value = '';
    if (!f) return;
    let o = null;
    try { o = JSON.parse(await f.text()); } catch (e) { /* cai no aviso */ }
    const novo = o && o.app === 'iniciativa-rpg' ? lerEstado(o) : null;
    if (!novo) return avisar('Este arquivo não é uma lista salva por este app.');
    mudar(() => { estado = novo; tela = novo.fase === 'combate' ? 'combate' : 'preparo'; });
  });
  const TEMAS = { claro: ['sol', 'o tema claro'], escuro: ['lua', 'o tema noturno'], gotico: ['g_portal', 'o tema gótico'] };
  const proximoTema = () => { const k = Object.keys(TEMAS); return k[(k.indexOf(document.documentElement.dataset.tema) + 1) % k.length]; };
  function botaoTema() { const b = $('[data-acao="tema"]'); const [i, n] = TEMAS[proximoTema()]; b.innerHTML = ic(i); b.title = 'Usar ' + n; b.setAttribute('aria-label', b.title); }

  // ---------- ações ----------
  function irPara(t) { tela = t; render(); scrollTo(0, 0); const m = $('#corpo'); m.classList.remove('entrando'); void m.offsetWidth; m.classList.add('entrando'); setTimeout(() => m.classList.remove('entrando'), 900); }
  const deslocar = (id, d) => mudar(() => I.mover(estado, id, estado.combatentes.findIndex((c) => c.id === id) + d));
  const ACOES = {
    ir: (id, v) => irPara(v),
    desfazer, abrir: () => $('#arquivo').click(), salvar: baixar, fechar: () => janela.close(),
    tema: () => { const t = proximoTema(); document.documentElement.dataset.tema = t; try { localStorage.setItem(CHAVE_TEMA, t); } catch (e) { /* sem armazenamento */ } botaoTema(); },
    sistema: (id, v) => { form.mods = []; mudar(() => { estado.sistema = v; }); },
    'form-tipo': (id, v) => { form.tipo = v; render(); },
    'form-mod': (id, v) => { form.mods = form.mods.includes(v) ? form.mods.filter((x) => x !== v) : [...form.mods, v]; render(); },
    rolar: (id, v) => mudar(() => I.rolar(estado, { todos: v === 'todos' })),
    'rolar-um': (id) => mudar(() => I.definirTeste(estado, id, { d20: 1 + Math.floor(Math.random() * 20) })),
    surpresa: (id, v) => mudar(() => {
      const l = estado.combatentes.filter((c) => !c.nunca && (c.tipo === 'inimigo') === (v === 'inimigo'));
      const ligar = l.some((c) => !c.surpreendido);
      l.forEach((c) => { c.surpreendido = ligar; });
    }),
    limpar: () => { if (mudar(() => { estado.combatentes = []; })) avisar('Lista apagada. Desfazer, no topo, traz de volta.'); },
    comecar: () => { if (mudar(() => I.comecar(estado))) irPara('combate'); },
    'novo-combate': (id, v) => { if (mudar(() => I.novoCombate(estado, { manterInimigos: v === 'tudo' }))) irPara('preparo'); },
    proximo: () => mudar(() => I.encerrarTurno(estado)),
    atrasar: janelaAtrasar, preparar: janelaPreparar, plano: janelaPlano, disparar,
    'agir-antes': (id) => mudar(() => I.agirAgora(estado, id, 'antes')),
    'agir-depois': (id) => mudar(() => I.agirAgora(estado, id, 'depois')),
    'voltar-lugar': (id) => mudar(() => I.voltarAoLugar(estado, id)),
    'fim-agir': (id) => mudar(() => I.resolverEspera(estado, id, true)),
    'fim-passar': (id) => mudar(() => I.resolverEspera(estado, id, false)),
    fora: (id) => mudar(() => I.alternarFora(estado, id)),
    remover: (id) => { const n = nome(id); if (mudar(() => I.remover(estado, id))) avisar(`${n} saiu da lista. Desfazer traz de volta.`); },
    subir: (id) => deslocar(id, -1), descer: (id) => deslocar(id, 1),
  };
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-acao]');
    if (b && !b.disabled && ACOES[b.dataset.acao]) ACOES[b.dataset.acao](b.dataset.id, b.dataset.v);
  });
  document.addEventListener('input', (ev) => {
    const k = ev.target.dataset.form;
    if (!k || ev.target.type === 'checkbox') return;
    form[k] = ev.target.value;
    const o = $('#bonus-calc'); if (o) o.textContent = I.sinal(bonusForm());
  });
  document.addEventListener('change', (ev) => {
    const el = ev.target; const { campo, id } = el.dataset;
    if (el.dataset.form && el.type === 'checkbox') {
      if (el.dataset.form === 'calc' && !el.checked) form.bonus = bonusForm();
      form[el.dataset.form] = el.checked;
      return render();
    }
    if (!campo) return;
    mudandoCampo = true;
    if (campo === 'modo') mudar(() => I.definirModo(estado, el.value));
    else if (campo === 'd20') mudar(() => I.definirTeste(estado, id, { d20: el.value }));
    else if (campo === 'total') mudar(() => I.definirTeste(estado, id, { total: el.value }));
    else if (campo === 'ini') mudar(() => I.mudarIniciativa(estado, id, el.value));
    else mudar(() => I.editar(estado, id, campo, el.type === 'checkbox' ? el.checked : el.value));
    mudandoCampo = false;
  });
  document.addEventListener('submit', (ev) => {
    if (ev.target.id !== 'novo') return;
    ev.preventDefault();
    if (!form.nome.trim()) { avisar('Dê um nome.'); return $('[data-form="nome"]').focus(); }
    const luta = estado.fase === 'combate';
    if (!mudar(() => I.adicionar(estado, form.tipo === 'inimigo' ? { ...form, total: '', bonus: bonusForm() } : { tipo: form.tipo, nome: form.nome, nunca: form.nunca, total: form.total, bonus: null }))) return;
    form = { ...formNovo(), tipo: form.tipo, calc: form.calc, nivel: form.nivel };
    render();
    if (luta) return irPara('combate');
    $('[data-form="nome"]').focus();
  });
  document.addEventListener('keydown', (ev) => {
    if (janela.open) return;
    const campo = /^(INPUT|SELECT)$/.test(ev.target.tagName) && ev.target.type !== 'checkbox';
    // Enter num campo da tabela confirma o valor (o change já redesenha)
    if (campo && ev.key === 'Enter' && ev.target.dataset.campo) return ev.target.blur();
    if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && ev.key.toLowerCase() === 'z') {
      // com texto digitado e ainda não confirmado, o Ctrl+Z é do próprio campo
      if (campo && ev.target.tagName === 'INPUT' && ev.target.value !== ev.target.defaultValue) return;
      ev.preventDefault(); return desfazer();
    }
    if (campo || ev.ctrlKey || ev.metaKey || ev.altKey || ev.repeat) return;
    if (ev.key.toLowerCase() === 'n' && tela === 'combate' && estado.vez) ACOES.proximo();
  });

  // ---------- arrastar para reorganizar (mouse e toque) ----------
  document.addEventListener('pointerdown', (ev) => {
    const alca = ev.target.closest('[data-pega]');
    if (!alca || ev.button) return;
    ev.preventDefault();
    const id = alca.dataset.pega;
    const lista = $('.ordem');
    const linha = alca.closest('.vaga');
    const outras = [...lista.children].filter((x) => x !== linha);
    let destino = null;
    linha.classList.add('arrastando');
    alca.setPointerCapture(ev.pointerId);
    const mexer = (m) => {
      if (m.clientY < 90) scrollBy(0, -12); else if (m.clientY > innerHeight - 50) scrollBy(0, 12);
      destino = outras.filter((x) => { const r = x.getBoundingClientRect(); return m.clientY > r.top + r.height / 2; }).length;
      outras.forEach((x, i) => { x.classList.toggle('solta-antes', i === destino); x.classList.toggle('solta-fim', destino === outras.length && i === destino - 1); });
    };
    const fim = (m) => {
      for (const [t, f] of [['pointermove', mexer], ['pointerup', fim], ['pointercancel', fim]]) alca.removeEventListener(t, f);
      ponteiro = false;
      if (m.type === 'pointerup' && destino !== null) mudar(() => I.mover(estado, id, destino)); else render();
    };
    alca.addEventListener('pointermove', mexer); alca.addEventListener('pointerup', fim); alca.addEventListener('pointercancel', fim);
  });

  botaoTema(); render();
})();
