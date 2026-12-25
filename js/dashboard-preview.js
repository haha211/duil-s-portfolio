(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const main = $('#main');
  const overview = $('[data-tool="operations"]');
  const view = $('#projectView');
  const dialog = $('#actionDialog');
  const previewLinks = $$('[data-preview-tool]');
  const narrow = matchMedia('(max-width: 1200px)');
  const stages = ['기획', '디자인', '퍼블', '개발'];
  const projects = [
    { id: 'main', name: '대표 홈페이지',
      paths: ['대학 소개 > 모바일 메뉴', '대학 소개 > 인사말', '대학 생활 > 공지 목록 [게시판]', '대학 생활 > 학사 일정'],
      screens: [['INT-0101', '모바일 메뉴', 1], ['LIF-0201-01', '공지 목록', 3]],
      feedback: '모바일 메뉴의 현재 위치를 표시해 주세요.' },
    { id: 'admission', name: '입학 안내',
      paths: ['입학 안내 > 모집요강', '입학 안내 > 전형 일정', '입학 안내 > 입학 공지 [게시판]'],
      screens: [['ADM-0101', '모집요강', 2], ['ADM-0102', '전형 일정', 4]],
      feedback: '모집요강 다운로드 버튼을 본문 위에 배치해 주세요.' }
  ];
  const tools = {
    home: '프로젝트 대시보드', progress: '진행상황', ia: 'IA 자동 제작', spec: '화면설계서 제작',
    review: '화면 매칭·검토', handoff: '변경 전달문서', minutes: '회의록 자동 요약',
    weekly: '주간보고서', references: '참고사이트 보드', activity: '작업 이력', settings: '설정'
  };
  const presets = ['ia', 'spec', 'references'];
  const workspaces = new Map();
  let project = projects[0];
  let tool = 'operations';
  let lastProjectPage = {tool: 'home', project};
  const node = (tag, text, cls) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  function route(id, target = project) {
    if (id === 'operations') return '#operations';
    return '#' + (target === projects[0] ? '' : target.id + '/') + id;
  }
  function go(id, target) {
    const hash = route(id, target);
    if (hash !== location.hash) history.pushState(null, '', hash);
    selectPage();
  }
  function stateAt(done, index) {
    if (done > index) return '작업완료';
    return done === index ? '작업중' : '대기';
  }
  function badge(status) {
    return node('span', status, 'b c s-' + status);
  }
  function setupProgress(root, current) {
    const query = $('#progressQuery', root);
    const stage = $('#progressStage', root);
    const unfinished = $('#unfinished', root);
    const rows = $('#progressRows', root);
    function refresh() {
      const search = query.value.trim().toLowerCase();
      const selected = stages.indexOf(stage.value);
      rows.replaceChildren();
      for (const [id, name, done] of current.screens) {
        if (!(id + ' ' + name).toLowerCase().includes(search)) continue;
        if (unfinished.checked && (selected < 0 ? done === stages.length : selected < done)) continue;
        const tr = rows.insertRow();
        tr.insertCell().textContent = id;
        tr.insertCell().textContent = name;
        stages.forEach((_, index) => {
          const cell = tr.insertCell();
          cell.hidden = selected >= 0 && index !== selected;
          cell.append(badge(stateAt(done, index)));
        });
      }
      rows.closest('table').querySelectorAll('th').forEach((th, i) => {
        th.hidden = i >= 2 && selected >= 0 && i - 2 !== selected;
      });
      $('#progressCount', root).textContent = rows.rows.length + '개 화면';
      if (!rows.rows.length) {
        const empty = rows.insertRow().insertCell();
        empty.colSpan = selected >= 0 ? 3 : 6;
        empty.textContent = '조건에 맞는 화면이 없습니다.';
      }
    }
    query.addEventListener('input', refresh);
    stage.addEventListener('change', refresh);
    unfinished.addEventListener('change', refresh);
    refresh();
  }
  function setupActivity(root, current) {
    const today = new Date();
    const events = [{tool: 'review', message: current.screens[0][1] + ' 검토 의견 등록', time: today}];
    const kind = $('#activityKind', root);
    const search = $('#activityQuery', root);
    const list = $('#activityList', root);
    $('[data-activity-title]', root).textContent = current.name + ' 작업 이력';
    for (const key of ['ia', 'spec', 'review', 'handoff', 'minutes', 'weekly', 'references']) {
      kind.add(new Option(tools[key], key));
    }
    function draw() {
      list.replaceChildren();
      for (const item of events) {
        if (kind.value && kind.value !== item.tool) continue;
        if (!(item.message + tools[item.tool]).toLowerCase().includes(search.value.trim().toLowerCase())) continue;
        const article = node('article', undefined, 'pbox activity-item');
        const bar = node('div', undefined, 'bar');
        const time = node('time', item.time.toLocaleTimeString('ko-KR', {hour: '2-digit', minute: '2-digit'}));
        time.dateTime = item.time.toISOString();
        bar.append(node('span', tools[item.tool], 'b'), node('b', item.message), node('span', undefined, 'sp'), time);
        article.append(bar);
        list.append(article);
      }
      if (!list.children.length) list.append(node('div', '조회 조건에 해당하는 작업 이력이 없습니다.', 'empty'));
    }
    root.addEventListener('planning-action', event => {
      events.unshift({...event.detail, time: new Date()});
      draw();
    });
    $('#activityFilters', root).onsubmit = event => { event.preventDefault(); draw(); };
    kind.onchange = draw;
    search.oninput = draw;
    draw();
  }
  function showRegistry(root) {
    for (const current of projects) {
      const box = node('div', undefined, 'pbox');
      const title = node('h3', current.name + ' ');
      title.append(node('span', current.id, 'b'));
      box.append(title);
      for (const [label, value] of [['이름', current.name], ['상태', '진행중'], ['IA 시트', current.name]]) {
        const field = node('div', undefined, 'fld');
        const input = node('input');
        input.value = value;
        input.readOnly = true;
        input.setAttribute('aria-label', current.name + ' ' + label);
        field.append(node('span', label), input);
        box.append(field);
      }
      $('#registryList', root).append(box);
    }
  }
  function getWorkspace(current) {
    if (workspaces.has(current)) return workspaces.get(current);
    const root = document.createElement('div');
    root.append($('#projectTools').content.cloneNode(true));
    $('[data-tool="home"]', root).append($('#home-' + current.id).content.cloneNode(true));
    $('[data-feedback-title]', root).textContent = current.name + ' › ' + current.screens[0][1];
    $('[data-feedback-text]', root).textContent = current.feedback;
    const pendingOnly = $('#pendingFeedback', root);
    $('[data-reviewed-title]', root).textContent = current.name + ' › ' + current.screens[1][1];
    pendingOnly.onchange = () => { $('[data-reviewed]', root).hidden = pendingOnly.checked; };
    $('#previewMinutes', root).onclick = () => {
      const copy = $('#minutes-output', root).cloneNode(true);
      copy.removeAttribute('id');
      openDialog('회의록 미리보기', copy);
    };
    initPlanningTools(root, current);
    setupProgress(root, current);
    setupActivity(root, current);
    showRegistry(root);
    for (const link of $$('.next-tool', root)) link.href = route(link.hash.slice(1), current);
    workspaces.set(current, root);
    return root;
  }
  function selectPage() {
    const parts = location.hash.slice(1).split('/');
    const id = parts.length === 2 ? parts[1] : parts[0];
    project = projects.find(p => parts.length === 2 && p.id === parts[0]) || projects[0];
    tool = Object.hasOwn(tools, id) ? id : 'operations';
    const all = tool === 'operations';
    const previousFocus = document.activeElement;
    overview.hidden = !all;
    view.hidden = all;
    main.classList.toggle('full', all || tool === 'settings');
    $('#nav').hidden = all || tool === 'settings';
    $('#tabs').hidden = all;
    $('#btnAll').classList.toggle('weak', all);
    $('#btnAll').setAttribute('aria-pressed', String(all));
    for (const link of previewLinks) {
      const step = link.dataset.previewTool;
      link.href = route(step, project);
      if (step === tool) link.setAttribute('aria-current', 'step');
      else link.removeAttribute('aria-current');
    }
    if (!all) {
      lastProjectPage = {tool, project};
      const root = getWorkspace(project);
      if (view.firstChild !== root) view.replaceChildren(root);
      for (const panel of $$('[data-tool]', root)) panel.hidden = panel.dataset.tool !== tool;
      const run = presets.includes(tool);
      $('#runTools', root).hidden = !run;
      for (const button of $$('#tabs button, #runTools button')) {
        const active = button.dataset.open === (run && button.closest('#tabs') ? 'ia' : tool);
        button.classList.toggle('on', active);
        if (active) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
      }
      for (const card of $$('#nav .pitem')) {
        const active = projects[Number(card.dataset.i)] === project;
        card.classList.toggle('on', active);
        if (active) card.setAttribute('aria-current', 'page');
        else card.removeAttribute('aria-current');
      }
    }
    document.title = (all ? '전체 현황' : tools[tool] + ' · ' + project.name) + ' | 기획 대시보드 미리보기';
    if (previousFocus !== document.body && (!previousFocus.isConnected || !previousFocus.getClientRects().length)) {
      const target = all ? $('#btnAll') : $('#tabs .on');
      target.focus({preventScroll: true});
    }
    window.scrollTo(0, 0);
  }

  function openDialog(title, content) {
    $('#dialogTitle').textContent = title;
    $('#dialogBody').replaceChildren(content);
    if (!dialog.open) dialog.showModal();
    const input = dialog.querySelector('input');
    if (input) input.focus();
  }
  function openSearch() {
    const wrap = node('div', undefined, 'gsearch');
    const bar = node('div', undefined, 'gsbar');
    const query = node('input');
    query.type = 'search';
    query.placeholder = '프로젝트 또는 기획 도구 검색';
    query.setAttribute('aria-label', query.placeholder);
    bar.append(query);
    const results = node('div', undefined, 'gsresults');
    const items = [
      ...projects.map(p => ({kind: '프로젝트', title: p.name, id: 'home', target: p})),
      ...Object.entries(tools).filter(([id]) => id !== 'home')
        .map(([id, title]) => ({kind: '기획 도구', title, id, target: project}))
    ];
    function filter() {
      results.replaceChildren();
      for (const item of items) {
        if (!(item.title + item.kind).toLowerCase().includes(query.value.trim().toLowerCase())) continue;
        const button = node('button', undefined, 'gsitem');
        button.append(node('span', item.kind, 'gskind'), node('b', item.title, 'gstext'), node('span', '열기', 'gsopen'));
        button.onclick = () => { dialog.close(); go(item.id, item.target); };
        results.append(button);
      }
      if (!results.children.length) results.append(node('div', '검색 결과가 없습니다.', 'empty'));
    }
    query.addEventListener('input', filter);
    query.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.isComposing) {
        event.preventDefault();
        results.querySelector('button')?.click();
      }
    });
    filter();
    wrap.append(bar, results);
    openDialog('통합 검색', wrap);
  }
  function openStage(stage) {
    const rows = node('div', undefined, 'rows');
    const scope = tool === 'operations' ? projects : [project];
    for (const current of scope) {
      for (const [id, name, done] of current.screens) {
        const row = node('div', undefined, 'row');
        const detail = node('div', undefined, 'mn');
        detail.append(node('div', current.name + ' › ' + name, 't'), badge(stateAt(done, stages.indexOf(stage))));
        row.append(node('div', id, 'sid'), detail);
        rows.append(row);
      }
    }
    rows.id = 'stageDetail';
    openDialog(stage + ' · 화면별 진행상황', rows);
  }
  $('#closeDialog').onclick = () => dialog.close();
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const b = dialog.getBoundingClientRect();
    if (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom) dialog.close();
  });
  $('#btnAll').onclick = () => {
    if (tool === 'operations') go(lastProjectPage.tool, lastProjectPage.project);
    else go('operations');
  };
  $('#btnSearch').onclick = openSearch;
  $('#btnCollect').onclick = () => {
    filterQueue();
    updateSide();
    selectPage();
    $('#stamp').textContent = '예시 데이터 · ' + new Date().toLocaleTimeString('ko-KR', {hour: '2-digit', minute: '2-digit'});
  };
  for (const toggle of $$('.mlhead')) toggle.onclick = () => {
    const content = document.getElementById(toggle.getAttribute('aria-controls'));
    content.hidden = !content.hidden;
    toggle.closest('.mailbox').classList.toggle('open', !content.hidden);
    toggle.setAttribute('aria-expanded', String(!content.hidden));
    $('.meta', toggle).textContent = content.hidden ? '펼치기' : '접기';
  };
  $('#btnTheme').onclick = () => {
    const root = document.documentElement;
    root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    $('#btnTheme').setAttribute('aria-pressed', String(root.dataset.theme === 'dark'));
  };
  $('#btnTheme').setAttribute('aria-pressed', 'true');
  function updateRail() {
    const shown = narrow.matches ? main.classList.contains('show-rail') : !main.classList.contains('todo-off');
    $('#btnTodo').setAttribute('aria-expanded', String(shown));
    $('#btnTodo').classList.toggle('weak', shown);
    $('#closeRail').hidden = !narrow.matches;
  }
  $('#btnTodo').setAttribute('aria-controls', 'todo');
  $('#btnTodo').onclick = () => {
    main.classList.toggle(narrow.matches ? 'show-rail' : 'todo-off');
    updateRail();
    if (narrow.matches && main.classList.contains('show-rail')) $('#closeRail').focus();
  };
  $('#closeRail').onclick = () => {
    main.classList.remove('show-rail');
    updateRail();
    $('#btnTodo').focus();
  };
  narrow.addEventListener('change', updateRail);
  updateRail();
  function updateSide() {
    const memo = !$('#sideMemo').hidden;
    const checks = $$('#taskDoc input');
    checks.forEach(input => input.closest('p').classList.toggle('done', input.checked));
    $('#sideStatus').textContent = memo ? '이 탭에서 편집하는 예시 메모' : '완료 ' + checks.filter(c => c.checked).length + ' / ' + checks.length;
  }
  $('#todo').addEventListener('change', updateSide);
  for (const button of $$('[data-side]')) button.onclick = () => {
    const memo = button.dataset.side === 'memo';
    $('#taskDoc').hidden = memo;
    $('#sideMemo').hidden = !memo;
    $('#sideTitle').textContent = memo ? '메모' : 'TO-DO';
    for (const tab of $$('[data-side]')) {
      tab.classList.toggle('on', tab === button);
      tab.setAttribute('aria-pressed', String(tab === button));
    }
    updateSide();
  };
  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      openSearch();
    }
    if (event.key === 'Escape' && main.classList.contains('show-rail') && !dialog.open) $('#closeRail').click();
    if (['Enter', ' '].includes(event.key) && event.target.matches('[role="button"]:not(button)')) {
      event.preventDefault();
      event.target.click();
    }
  });

  function filterQueue() {
    const pid = $('#queueProject').value;
    const kind = $('#queueKind').value;
    const job = $('#queueJob').value;
    const rows = $$('.qrow', overview);
    for (const row of rows) {
      const p = projects[Number($('[data-go]', row).dataset.go)];
      row.hidden = Boolean((pid && pid !== p.id) || (kind && kind !== row.dataset.kind) || (job && job !== row.dataset.job));
    }
    const count = rows.filter(row => !row.hidden).length;
    $('#queueRows .empty').hidden = count > 0;
    $('.qcap', overview).textContent = count === rows.length ? '현재 ' + count + '건 전체 표시' : '필터 결과 ' + count + '건';
  }
  $('.qfilters').addEventListener('change', filterQueue);
  $('.rds').addEventListener('change', () => {
    const checked = $('input[name="allProj"]:checked', overview);
    for (const input of $$('input[name="allProj"]', overview)) input.closest('label').classList.toggle('on', input === checked);
    for (const group of $$('.rollup', overview)) {
      const rows = $$('.row[data-go]', group);
      for (const row of rows) row.hidden = Boolean(checked.value && projects[Number(row.dataset.go)].id !== checked.value);
      const count = rows.filter(row => !row.hidden).length;
      $('.empty', group).hidden = count > 0;
      const feedback = group.dataset.sec === 'fb';
      $('summary .b', group).textContent = feedback ? '오늘 ' + count : count;
      $('summary .meta', group).textContent = feedback ? '7일 ' + count + '건 · 전체 ' + count + '건' : count ? '대표 홈페 1' : '해당 없음';
      if (!feedback) group.previousElementSibling.querySelector('.c').textContent = count + '건 — 눌러서 펼칩니다';
    }
  });
  document.addEventListener('click', event => {
    const el = event.target.closest('[data-open],[data-stage],[data-i],[data-go]');
    if (!el) return;
    if (el.hasAttribute('data-stage')) return openStage(el.dataset.stage);
    if (el.dataset.open === 'search') return openSearch();
    if (el.dataset.open === 'completed') return openDialog('종료 프로젝트', node('div', '종료된 프로젝트가 없습니다.', 'empty'));
    const target = projects[Number(el.dataset.i ?? el.dataset.go)] || project;
    let dest = el.dataset.open || (el.closest('#nav') ? tool : 'home');
    if (el.dataset.tab === 'review') dest = 'review';
    if (dest === 'review' && (el.hasAttribute('data-go') || el.closest('[data-tool="home"]'))) {
      const workspace = getWorkspace(target);
      const screen = $('#review-screen', workspace);
      const first = [...screen.options].find(opt => opt.textContent.includes(target.screens[0][0]));
      if (first) { screen.value = first.value; screen.dispatchEvent(new Event('change')); }
    }
    go(dest, target);
  });
  window.addEventListener('hashchange', selectPage);
  selectPage();
})();
