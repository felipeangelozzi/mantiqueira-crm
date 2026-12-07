/* @ds-bundle: {"format":4,"namespace":"Orbita","components":[{"name":"Button"},{"name":"Icone"},{"name":"Tag"},{"name":"StatusBadge"},{"name":"EmailQualityBadge"},{"name":"ToqueMeter"},{"name":"Card"},{"name":"KpiCard"},{"name":"Banner"},{"name":"EmptyState"},{"name":"TextField"},{"name":"SearchField"},{"name":"Segmented"},{"name":"Switch"},{"name":"Avatar"}]} */
(function () {
  var React = window.React;
  var h = React.createElement;

  function cx() {
    var out = [];
    for (var i = 0; i < arguments.length; i++) { if (arguments[i]) out.push(arguments[i]); }
    return out.join(' ');
  }
  function omit(obj, keys) {
    var r = {};
    for (var k in obj) { if (Object.prototype.hasOwnProperty.call(obj, k) && keys.indexOf(k) < 0) r[k] = obj[k]; }
    return r;
  }

  var PATHS = {
    mais: 'M12 5v14M5 12h14',
    check: 'M20 6 9 17l-5-5',
    pausa: 'M10 4H6v16h4zM18 4h-4v16h4z',
    busca: 'M21 21l-4.3-4.3M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z',
    alerta: 'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
    relogio: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
    info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-4M12 8h.01',
    enviar: 'M22 2 11 13M22 2l-7 20-4-9-9-4z',
    externo: 'M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6',
    fechar: 'M18 6 6 18M6 6l12 12',
    seta: 'm6 9 6 6 6-6',
    email: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 6l-10 7L2 6',
    responder: 'M9 17l-5-5 5-5M20 18v-2a4 4 0 0 0-4-4H4',
    bloqueio: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM4.93 4.93l14.14 14.14'
  };

  function Icone(props) {
    var d = PATHS[props.nome] || PATHS.info;
    var s = props.tamanho || 16;
    return h('svg', { width: s, height: s, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: props.espessura || 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true', className: props.className },
      h('path', { d: d }));
  }

  function Button(props) {
    var variante = props.variante || 'secundario';
    var rest = omit(props, ['variante', 'tamanho', 'icone', 'somenteIcone', 'className', 'children', 'href']);
    var cls = cx('ob-btn', 'ob-btn-' + variante, props.tamanho === 'toque' && 'ob-btn-toque', props.somenteIcone && 'ob-btn-icone', props.className);
    var kids = [props.icone ? h(Icone, { key: 'i', nome: props.icone, espessura: variante === 'primario' ? 2 : 1.8 }) : null, props.somenteIcone ? null : props.children];
    if (props.href) return h('a', Object.assign({ href: props.href, className: cls }, rest), kids);
    return h('button', Object.assign({ type: 'button', className: cls }, rest), kids);
  }

  function Tag(props) {
    return h('span', { className: cx('ob-tag', props.variante === 'contorno' && 'ob-tag-contorno', props.className) }, props.children);
  }

  var STATUS = {
    ativa: ['acento', 'Ativa'],
    pausada: ['atencao', 'Pausada'],
    respondeu: ['sucesso', 'Respondeu'],
    concluida: ['neutro', 'Concluída'],
    cancelada: ['neutro', 'Cancelada'],
    descadastrou: ['erro', 'Descadastrou'],
    erro: ['erro', 'Erro'],
    agendado: ['acento', 'Agendado'],
    enviado: ['neutro', 'Enviado']
  };
  function StatusBadge(props) {
    var s = STATUS[props.status] || [props.tom || 'neutro', ''];
    return h('span', { className: cx('ob-selo', 'ob-tom-' + (props.tom || s[0]), props.className) },
      h('span', { className: 'ob-selo-ponto', 'aria-hidden': 'true' }), props.children || s[1]);
  }

  var QUALIDADE = {
    nominal_validado: ['sucesso', 'Nominal validado', true],
    nominal: ['acento', 'Nominal', false],
    generico: ['atencao', 'Genérico', false],
    sem_email: ['erro', 'Sem e-mail', false],
    nao_avaliado: ['vazio', 'Não avaliado', false]
  };
  function EmailQualityBadge(props) {
    var q = QUALIDADE[props.qualidade] || QUALIDADE.nao_avaliado;
    return h('span', { className: cx('ob-selo', 'ob-tom-' + q[0], props.className) },
      q[2] ? h(Icone, { nome: 'check', tamanho: 12, espessura: 2.6 }) : null, q[1]);
  }

  function ToqueMeter(props) {
    var total = props.total || 4, atual = props.atual || 0, segs = [];
    for (var i = 1; i <= total; i++) segs.push(h('span', { key: i, className: cx('ob-toque-seg', i <= atual && 'on') }));
    return h('span', { className: cx('ob-toque', props.tom === 'neutro' && 'ob-toque-neutro'), title: 'Toque ' + atual + ' de ' + total },
      h('span', { className: 'ob-toque-trilho', 'aria-hidden': 'true' }, segs),
      props.semTexto ? h('span', { className: 'ob-oculto' }, 'Toque ' + atual + ' de ' + total) : h('span', { className: 'ob-toque-txt' }, atual + ' de ' + total));
  }

  function Card(props) {
    var topo = (props.titulo || props.acao) ? h('div', { className: 'ob-card-topo' },
      h('div', null, props.titulo ? h('h2', { className: 'ob-card-titulo' }, props.titulo) : null, props.subtitulo ? h('div', { className: 'ob-card-sub' }, props.subtitulo) : null),
      props.acao || null) : null;
    return h('section', { className: cx('ob-card', props.destaque && 'ob-card-destaque', props.className), 'aria-label': props.titulo ? undefined : props['aria-label'] },
      topo, props.semPadding ? props.children : h('div', { className: 'ob-card-corpo' }, props.children));
  }

  function KpiCard(props) {
    var p = typeof props.progresso === 'number' ? Math.max(0, Math.min(1, props.progresso)) : null;
    return h('div', { className: cx('ob-kpi', props.className) },
      h('div', { className: 'ob-rotulo' }, props.rotulo),
      h('div', { className: 'ob-kpi-valor' }, h('span', { className: 'ob-kpi-num' }, props.valor), props.sufixo ? h('span', { className: 'ob-kpi-suf' }, props.sufixo) : null),
      p !== null ? h('div', { className: cx('ob-barra', props.tom === 'atencao' && 'ob-tom-atencao'), role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(p * 100) }, h('span', { style: { width: (p * 100) + '%' } })) : null,
      props.detalhe ? h('div', { className: 'ob-kpi-det' }, props.detalhe) : null);
  }

  var FAIXA_ICONE = { erro: 'alerta', atencao: 'relogio', acento: 'info' };
  function Banner(props) {
    var tom = props.tom || 'acento';
    return h('div', { className: cx('ob-faixa', 'ob-tom-' + tom, props.className), role: tom === 'erro' ? 'alert' : 'status' },
      h(Icone, { nome: FAIXA_ICONE[tom] || 'info', tamanho: 18 }),
      h('div', { className: 'ob-faixa-txt' }, h('div', { className: 'ob-faixa-tit' }, props.titulo), props.texto ? h('div', { className: 'ob-faixa-desc' }, props.texto) : null),
      props.acao || null);
  }

  function EmptyState(props) {
    return h('div', { className: cx('ob-vazio', props.className) },
      props.icone === null ? null : h('span', { className: 'ob-vazio-icone' }, h(Icone, { nome: props.icone || 'enviar', tamanho: 20 })),
      h('div', { className: 'ob-vazio-tit' }, props.titulo),
      props.texto ? h('div', { className: 'ob-vazio-txt' }, props.texto) : null,
      props.acao || null);
  }

  function TextField(props) {
    var rest = omit(props, ['rotulo', 'ajuda', 'erro', 'className']);
    return h('label', { className: cx('ob-campo', props.erro && 'ob-campo-erro', props.className) },
      props.rotulo, h('input', Object.assign({ type: 'text' }, rest)),
      (props.erro || props.ajuda) ? h('span', { className: 'ob-campo-ajuda' }, props.erro || props.ajuda) : null);
  }

  function SearchField(props) {
    var rest = omit(props, ['rotulo', 'className']);
    return h('label', { className: cx('ob-busca', props.className) },
      h(Icone, { nome: 'busca' }), h('span', { className: 'ob-oculto' }, props.rotulo || 'Buscar'),
      h('input', Object.assign({ type: 'search' }, rest)));
  }

  function Segmented(props) {
    var st = React.useState(props.valorInicial != null ? props.valorInicial : (props.opcoes && props.opcoes[0] ? props.opcoes[0].valor : null));
    var atual = props.valor != null ? props.valor : st[0];
    return h('div', { className: cx('ob-seg', props.className), role: 'group', 'aria-label': props.rotulo },
      (props.opcoes || []).map(function (o) {
        return h('button', { key: o.valor, type: 'button', 'aria-pressed': String(o.valor === atual), onClick: function () { st[1](o.valor); if (props.onChange) props.onChange(o.valor); } },
          o.rotulo, o.contagem != null ? h('span', { className: 'ob-seg-n' }, o.contagem) : null);
      }));
  }

  function Switch(props) {
    var st = React.useState(!!props.ligadoInicial);
    var on = props.ligado != null ? props.ligado : st[0];
    var btn = h('button', { type: 'button', role: 'switch', 'aria-checked': String(on), 'aria-label': props.texto ? undefined : props.rotulo, className: 'ob-switch',
      onClick: function () { st[1](!on); if (props.onChange) props.onChange(!on); } }, h('span', null));
    if (!props.texto) return btn;
    return h('label', { className: 'ob-chave' }, btn, props.texto);
  }

  function Avatar(props) {
    var ini = props.iniciais || String(props.nome || '').split(' ').filter(Boolean).slice(0, 2).map(function (p) { return p[0]; }).join('').toUpperCase();
    return h('span', { className: cx('ob-avatar', props.tamanho === 'sm' && 'ob-avatar-sm', props.className), title: props.nome }, ini);
  }

  var api = { Button: Button, Icone: Icone, Tag: Tag, StatusBadge: StatusBadge, EmailQualityBadge: EmailQualityBadge, ToqueMeter: ToqueMeter, Card: Card, KpiCard: KpiCard, Banner: Banner, EmptyState: EmptyState, TextField: TextField, SearchField: SearchField, Segmented: Segmented, Switch: Switch, Avatar: Avatar };
  window.Orbita = Object.assign(window.Orbita || {}, api);
})();
