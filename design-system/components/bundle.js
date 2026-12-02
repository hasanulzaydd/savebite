/* @ds-bundle: {"format":4,"namespace":"PastelClinic","components":[{"name":"Button"},{"name":"IconButton"},{"name":"Icon"},{"name":"Chip"},{"name":"Tag"},{"name":"TimePill"},{"name":"Avatar"},{"name":"StatCard"},{"name":"ListRow"},{"name":"NavItem"},{"name":"SearchField"}]} */
(function () {
  var React = window.React;
  var h = React.createElement;

  function cx() {
    return Array.prototype.filter.call(arguments, Boolean).join(' ');
  }

  function rest(props, omit) {
    var out = {};
    for (var k in props) if (omit.indexOf(k) < 0) out[k] = props[k];
    return out;
  }

  var PATHS = {
    search: 'M11 4a7 7 0 1 1 0 14a7 7 0 0 1 0-14zM16.2 16.2L20 20',
    bell: 'M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0',
    user: 'M12 4a4 4 0 1 1 0 8a4 4 0 0 1 0-8zM4.5 20a7.5 7.5 0 0 1 15 0',
    settings: 'M12 9a3 3 0 1 1 0 6a3 3 0 0 1 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1',
    grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
    users: 'M9 5a3.5 3.5 0 1 1 0 7a3.5 3.5 0 0 1 0-7zM2.5 20a6.5 6.5 0 0 1 13 0M16 5.5a3 3 0 0 1 0 6M18 14.5a5.5 5.5 0 0 1 3.5 5.5',
    chart: 'M11 4a8 8 0 1 0 9 9h-9zM14 3.5V10h6.5A7 7 0 0 0 14 3.5z',
    book: 'M4 5h5v15H4zM9 5h5v15H9zM15 6l4-1 2 14-4 1z',
    bookmark: 'M6 3h12v18l-6-4-6 4z',
    chat: 'M3 5h13v9H8l-5 4zM8 17h8l5 4V9h-2',
    dollar: 'M12 3a9 9 0 1 1 0 18a9 9 0 0 1 0-18zM15 9.5c0-1.4-1.3-2-3-2s-3 .7-3 2s1.3 1.7 3 2s3 .8 3 2.2s-1.3 2-3 2s-3-.6-3-2M12 5.5V7M12 16.5V18',
    doc: 'M6 3h9l4 4v14H6zM14 3v5h5',
    logout: 'M14 4H5v16h9M10 12h11M17 8l4 4-4 4',
    stethoscope: 'M6 3v6a4 4 0 0 0 8 0V3M10 13v3a4 4 0 0 0 8 0v-2M18 10a2 2 0 1 1 0 4a2 2 0 0 1 0-4z',
    video: 'M3 6h12v12H3zM15 10l6-3v10l-6-3',
    heart: 'M12 20s-8-5-8-11a4 4 0 0 1 8-1a4 4 0 0 1 8 1c0 6-8 11-8 11z',
    plus: 'M12 5v14M5 12h14',
    'chevron-down': 'M6 9l6 6 6-6',
    'chevron-left': 'M15 6l-6 6 6 6',
    'arrow-left': 'M20 12H4M10 6l-6 6 6 6',
    'arrow-right': 'M4 12h16M14 6l6 6-6 6',
    refresh: 'M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4',
    download: 'M6 3h9l4 4v14H6zM12 10v7M9 14l3 3 3-3'
  };

  function Icon(props) {
    var size = props.size || 20;
    return h('svg', {
      className: cx('pc-icon', props.className),
      width: size, height: size, viewBox: '0 0 24 24',
      fill: 'none', stroke: 'currentColor', strokeWidth: props.strokeWidth || 1.6,
      strokeLinecap: 'round', strokeLinejoin: 'round',
      'aria-hidden': props.label ? undefined : true,
      role: props.label ? 'img' : undefined,
      'aria-label': props.label
    }, h('path', { d: PATHS[props.name] || PATHS.plus }));
  }

  function Button(props) {
    var variant = props.variant || 'primary';
    var size = props.size || 'md';
    var other = rest(props, ['variant', 'size', 'icon', 'block', 'className', 'children']);
    return h('button', Object.assign({ type: 'button' }, other, {
      className: cx('pc-btn', 'pc-btn-' + variant, 'pc-btn-' + size, props.block && 'pc-btn-block', props.className)
    }), props.icon ? h(Icon, { name: props.icon, size: 16 }) : null, props.children);
  }

  function IconButton(props) {
    var variant = props.variant || 'dark';
    var other = rest(props, ['variant', 'icon', 'label', 'size', 'className']);
    return h('button', Object.assign({ type: 'button' }, other, {
      'aria-label': props.label,
      title: props.label,
      className: cx('pc-iconbtn', 'pc-iconbtn-' + variant, props.size === 'sm' && 'pc-iconbtn-sm', props.className)
    }), h(Icon, { name: props.icon, size: props.size === 'sm' ? 16 : 18 }));
  }

  function Chip(props) {
    var other = rest(props, ['active', 'className', 'children']);
    return h('button', Object.assign({ type: 'button', 'aria-pressed': !!props.active }, other, {
      className: cx('pc-chip', props.active && 'is-active', props.className)
    }), props.children);
  }

  function Tag(props) {
    return h('span', { className: cx('pc-tag', 'pc-tone-' + (props.tone || 'pink'), props.className) }, props.children);
  }

  function TimePill(props) {
    return h('span', { className: cx('pc-time', 'pc-time-' + (props.tone || 'surface'), props.className) }, props.children);
  }

  function Avatar(props) {
    return h('span', {
      className: cx('pc-avatar', 'pc-tone-' + (props.tone || 'yellow'), props.shape === 'circle' ? 'pc-avatar-circle' : 'pc-avatar-hex', props.className),
      title: props.name, 'aria-label': props.name, role: props.name ? 'img' : undefined
    }, props.initials);
  }

  var SHAPES = {
    cross: 'M70 0h60v70h70v60h-70v70H70v-70H0V70h70z',
    heart: 'M100 180S10 125 10 65a45 45 0 0 1 90-10a45 45 0 0 1 90 10c0 60-90 115-90 115z',
    triangle: 'M0 20h200L100 190z',
    burst: 'M100 0l22 50 50-22-22 50 50 22-50 22 22 50-50-22-22 50-22-50-50 22 22-50L0 100l50-22-22-50 50 22z'
  };

  function StatCard(props) {
    var tone = props.tone || 'yellow';
    var stats = props.stats || [];
    return h('section', { className: cx('pc-stat', 'pc-stat-' + tone, props.className) },
      props.shape ? h('svg', { className: 'pc-stat-shape', viewBox: '0 0 200 200', 'aria-hidden': true }, h('path', { d: SHAPES[props.shape] })) : null,
      h('h3', { className: 'pc-stat-title' }, props.title),
      stats.length ? h('dl', { className: 'pc-stat-row' }, stats.map(function (s, i) {
        return h('div', { key: i, className: 'pc-stat-item' },
          h('dt', { className: 'pc-stat-caption' }, s.label),
          h('dd', { className: 'pc-stat-value' }, s.value));
      })) : null,
      props.children ? h('div', { className: 'pc-stat-body' }, props.children) : null);
  }

  function ListRow(props) {
    var tone = props.tone || 'blue';
    var other = rest(props, ['icon', 'title', 'subtitle', 'time', 'tone', 'active', 'className']);
    return h('button', Object.assign({ type: 'button', 'aria-current': props.active ? 'true' : undefined }, other, {
      className: cx('pc-row', props.active && 'is-active', props.className)
    }),
      h('span', { className: cx('pc-row-icon', 'pc-tone-' + tone) }, h(Icon, { name: props.icon || 'stethoscope', size: 18 })),
      h('span', { className: 'pc-row-text' },
        h('span', { className: 'pc-row-title' }, props.title),
        props.subtitle ? h('span', { className: 'pc-row-sub' }, props.subtitle) : null),
      props.time ? h(TimePill, { tone: props.active ? 'surface' : tone }, props.time) : null);
  }

  function NavItem(props) {
    var other = rest(props, ['icon', 'active', 'className', 'children']);
    return h('a', Object.assign({ href: '#' }, other, {
      className: cx('pc-nav', props.active && 'is-active', props.className),
      'aria-current': props.active ? 'page' : undefined
    }), h(Icon, { name: props.icon || 'grid', size: 18 }), h('span', null, props.children));
  }

  function SearchField(props) {
    var scopes = props.scopes || [];
    return h('div', { className: cx('pc-search', props.className), role: 'search' },
      h('span', { className: 'pc-search-btn', 'aria-hidden': true }, h(Icon, { name: 'search', size: 18 })),
      h('div', { className: 'pc-search-field' },
        h('input', {
          className: 'pc-search-input', type: 'search', 'aria-label': props.label || 'Search',
          placeholder: props.placeholder || 'Search', value: props.value, defaultValue: props.defaultValue,
          onChange: props.onChange
        }),
        scopes.length ? h('span', { className: 'pc-search-scopes' },
          h('span', { className: 'pc-search-in' }, 'In:'),
          scopes.map(function (s) {
            return h(Chip, { key: s, active: s === props.scope, onClick: props.onScope ? function () { props.onScope(s); } : undefined }, s);
          })) : null));
  }

  window.PastelClinic = Object.assign(window.PastelClinic || {}, {
    Button: Button, IconButton: IconButton, Icon: Icon, Chip: Chip, Tag: Tag, TimePill: TimePill,
    Avatar: Avatar, StatCard: StatCard, ListRow: ListRow, NavItem: NavItem, SearchField: SearchField
  });
})();
