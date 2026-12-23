// アイテム一覧（dp2_items.html）用。
// 武器・防具・アクセサリ・ポーションの各ページからカードを読み込み、エリアごとに混ぜて並べる。
// アイテムの追記や修正は各ページで行えばよく、このファイルと dp2_items.html の変更は不要。
(function () {
  var KINDS = [
    { key: 'weapon', label: '武器' },
    { key: 'armor', label: '防具' },
    { key: 'accessory', label: 'アクセサリ' },
    { key: 'potion', label: 'ポーション' }
  ];
  var AREAS = 6;
  var root = document.getElementById('allItems');
  var hub = document.querySelector('.items-hub');
  var precious = document.getElementById('precious');
  if (!root || !window.fetch) { return; }

  hub.hidden = true;
  root.innerHTML = '<p class="lead">読み込んでいます…</p>';

  Promise.all(KINDS.map(function (kind) {
    return fetch('dp2_items_' + kind.key + '.html').then(function (res) {
      if (!res.ok) { throw new Error(res.status); }
      return res.text();
    }).then(function (html) {
      return new DOMParser().parseFromString(html, 'text/html');
    });
  })).then(build).catch(function () {
    // 読み込めないときは、種類別ページへのリンクを表示する
    root.innerHTML = '';
    hub.hidden = false;
  });

  // 同じ種類（剣、槍、盾など）が続かないよう、1つずつ順に取り出す
  function alternate(cards) {
    var types = [], byType = {}, out = [];
    cards.forEach(function (card) {
      var type = card.querySelector('.item-type').textContent;
      if (!byType[type]) { byType[type] = []; types.push(type); }
      byType[type].push(card);
    });
    while (out.length < cards.length) {
      types.forEach(function (type) {
        if (byType[type].length) { out.push(byType[type].shift()); }
      });
    }
    return out;
  }

  function build(docs) {
    var toc = document.createElement('nav');
    toc.className = 'items-toc';
    toc.setAttribute('aria-label', 'エリア');
    var areas = [];
    var content = document.createDocumentFragment();

    for (var n = 1; n <= AREAS; n++) {
      var id = 'area' + n;
      var area = { byKind: [], mixed: [] };
      docs.forEach(function (doc, k) {
        var head = doc.getElementById(id);
        if (!head) { return; }
        var folded = head.tagName === 'DETAILS';
        var grid = folded ? head.querySelector('.items-grid') : head.nextElementSibling;
        var cards = Array.prototype.slice.call(grid.children).map(function (card) {
          card = document.importNode(card, true);
          card.dataset.kind = KINDS[k].key;
          return card;
        });
        if (!area.grid) {
          var block = document.importNode(head, folded);
          area.grid = folded ? block.querySelector('.items-grid') : document.createElement('section');
          area.grid.className = 'items-grid';
          area.grid.textContent = '';
          if (!folded) { block.textContent = head.textContent; }
          content.appendChild(block);
          if (!folded) { content.appendChild(area.grid); }
          var link = doc.querySelector('.items-toc a[href="#' + id + '"]');
          toc.appendChild(document.importNode(link, true));
        }
        area.byKind = area.byKind.concat(cards);
        // 種類ごとの件数の差があっても、全体に均等に散らばるように並べる
        alternate(cards).forEach(function (card, i) {
          area.mixed.push({ card: card, pos: (i + 0.5) / cards.length });
        });
      });
      area.mixed = area.mixed.sort(function (a, b) { return a.pos - b.pos; })
        .map(function (x) { return x.card; });
      areas.push(area);
    }

    var filter = document.createElement('div');
    filter.className = 'items-filter';
    filter.setAttribute('role', 'group');
    filter.setAttribute('aria-label', '種類で絞り込む');
    [{ key: 'all', label: 'すべて' }].concat(KINDS).forEach(function (kind) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = kind.label;
      btn.dataset.kind = kind.key;
      btn.addEventListener('click', function () { show(kind.key); });
      filter.appendChild(btn);
    });

    function show(key) {
      areas.forEach(function (area) {
        (key === 'all' ? area.mixed : area.byKind).forEach(function (card) {
          card.hidden = key !== 'all' && card.dataset.kind !== key;
          area.grid.appendChild(card);
        });
      });
      precious.hidden = key !== 'all';
      Array.prototype.forEach.call(filter.children, function (btn) {
        btn.setAttribute('aria-pressed', btn.dataset.kind === key ? 'true' : 'false');
      });
    }

    show('all');
    root.innerHTML = '';
    root.appendChild(filter);
    root.appendChild(toc);
    root.appendChild(content);
    if (/^#area\d$/.test(location.hash)) {
      var target = document.getElementById(location.hash.slice(1));
      if (target) { target.scrollIntoView(); }
    }
  }
}());
