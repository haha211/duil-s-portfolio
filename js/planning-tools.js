function initPlanningTools(workspace, project) {
  const byId = id => workspace.querySelector('#' + id);
  function element(tag, text, cls) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function table(headers, rows) {
    const grid = element('table');
    const heading = grid.createTHead().insertRow();
    for (const name of headers) {
      const th = element('th', name);
      th.scope = 'col';
      heading.append(th);
    }
    const body = grid.createTBody();
    for (const values of rows) {
      const row = body.insertRow();
      for (const value of values) row.insertCell().textContent = value;
    }
    grid.className = 'grid';
    const wrapper = element('div', undefined, 'tblwrap');
    wrapper.append(grid);
    return wrapper;
  }
  function list(items, tag = 'ul') {
    const node = element(tag);
    for (const item of items) node.append(element('li', item));
    return node;
  }
  function lines(value) {
    return value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  }
  function section(title, content) {
    const block = element('div', undefined, 'doc-section');
    block.append(element('h4', title), content);
    return block;
  }
  function onSubmit(id, action, message) {
    const form = byId(id);
    form.addEventListener('input', () => {
      for (const field of form.elements) {
        if (field.validity?.customError) field.setCustomValidity('');
      }
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      for (const input of form.querySelectorAll('[required]')) {
        if (!input.value.trim()) {
          input.setCustomValidity('내용을 입력해 주세요.');
          input.reportValidity();
          return;
        }
      }
      if (action() !== false) {
        byId('tool-status').textContent = message;
        workspace.dispatchEvent(new CustomEvent('planning-action', {
          detail: { tool: form.closest('[data-tool]').dataset.tool, message }
        }));
      }
    });
  }

  let screens = [];
  const specs = new Map();
  const comments = new Map();
  const boardMark = /\s*\[게시판\]\s*$/;
  const menuPrefixes = new Map([['대학 소개', 'INT'], ['입학 안내', 'ADM'], ['대학 생활', 'LIF']]);
  function makeIA() {
    const input = byId('ia-paths');
    const paths = lines(input.value);
    const next = [];
    const roots = new Map();
    const seen = new Map();
    for (const [index, raw] of paths.entries()) {
      const board = boardMark.test(raw);
      const parts = raw.replace(boardMark, '').split(/[>›]/).map(part => part.trim());
      const path = parts.join(' › ');
      if (parts.some(part => !part) || parts.length > 5 || (seen.has(path) && seen.get(path) !== board)) {
        input.setCustomValidity((index + 1) + '번째 경로를 확인하세요. 빈 단계 없이 1~5단계를 쓰고, 같은 메뉴의 유형은 하나로 정해 주세요.');
        input.reportValidity();
        return false;
      }
      if (seen.has(path)) continue;
      seen.set(path, board);
      const numbers = [];
      let siblings = roots;
      for (const part of parts) {
        if (!siblings.has(part)) siblings.set(part, { number: siblings.size + 1, children: new Map() });
        const branch = siblings.get(part);
        numbers.push(String(branch.number).padStart(2, '0'));
        siblings = branch.children;
      }
      const prefix = menuPrefixes.get(parts[0]) || 'WEB';
      const base = prefix + '-' + numbers.join('');
      for (const [type, suffix] of board ? [['목록/조회', '-01'], ['상세', '-02']] : [['콘텐츠', '']]) {
        next.push({ id: base + suffix, path, name: parts.at(-1), type, key: JSON.stringify([parts, type]) });
      }
    }
    if (!next.length) return false;
    screens = next;
    const firstBoard = screens.find(screen => screen.type === '목록/조회') || screens[0];
    for (const id of ['spec-screen', 'review-screen', 'handoff-screen']) {
      const select = byId(id);
      const previous = select.value;
      select.replaceChildren(...screens.map(screen => new Option(screen.id + ' · ' + screen.name + ' · ' + screen.type, screen.key)));
      select.value = screens.some(screen => screen.key === previous) ? previous : firstBoard.key;
    }
    byId('ia-output').replaceChildren(element('h3', '메뉴 구조 · ' + screens.length + '개 화면'),
      table(['화면 ID', '메뉴 경로', '구분'], screens.map(s => [s.id, s.path, s.type])));
    loadSpec();
    renderHandoff();
    renderReview();
    return true;
  }
  const selectedScreen = id => screens.find(screen => screen.key === byId(id).value);
  const defaultNotes = {
    '콘텐츠': ['제목과 본문을 표시합니다.', '상단에 현재 메뉴 경로를 표시합니다.'],
    '목록/조회': ['검색어로 게시물을 조회합니다.', '제목을 누르면 해당 게시물의 상세 화면으로 이동합니다.'],
    '상세': ['제목, 등록일, 본문을 표시합니다.', '목록으로 돌아가면 이전 검색 조건을 유지합니다.']
  };
  function wireframe(screen) {
    const box = element('div', undefined, 'wireframe');
    box.append(element('small', screen.path), element('strong', screen.name));
    if (screen.type === '목록/조회') {
      box.append(element('div', '검색어 입력　⌕', 'wire-search'), element('div', '게시물 제목　　　　　　　　 등록일', 'wire-row'),
        element('div', '다음 게시물　　　　　　　　 등록일', 'wire-row'));
    } else if (screen.type === '상세') {
      box.append(element('div', '게시물 제목 · 등록일', 'wire-row'), element('div', '본문', 'wire-body'), element('small', '← 목록으로'));
    } else {
      box.append(element('div', screen.name + ' 안내', 'wire-row'), element('div', '콘텐츠 본문', 'wire-body'));
    }
    return box;
  }
  function renderSpec() {
    const screen = selectedScreen('spec-screen');
    byId('spec-output').replaceChildren(element('h3', screen.name + ' 화면설계서'),
      element('p', screen.id + ' · ' + screen.type, 'doc-meta'), wireframe(screen),
      section('동작 명세', list(specs.get(screen.key) || defaultNotes[screen.type], 'ol')));
  }
  function loadSpec() {
    const screen = selectedScreen('spec-screen');
    byId('spec-notes').value = (specs.get(screen.key) || defaultNotes[screen.type]).join('\n');
    renderSpec();
  }
  function saveSpec() {
    const screen = selectedScreen('spec-screen');
    specs.set(screen.key, lines(byId('spec-notes').value));
    byId('review-screen').value = screen.key;
    renderSpec();
    renderReview();
  }

  const meetings = {
    design: '기획: 오늘은 입학 공지 화면을 검토하겠습니다.\n디자인: 공지 제목을 누르면 상세로 이동하는 방식으로 확정했습니다.\n개발: 금요일까지 검색 초기화 버튼을 추가하겠습니다.\n기획: 모바일 검색창의 너비는 다음 회의에서 다시 논의하기로 했습니다.',
    release: '운영: 오늘은 오픈 전 점검 회의입니다.\n기획: 홈페이지 공개는 월요일 오전으로 결정했습니다.\n개발: 금요일까지 최종 배포 목록을 공유하겠습니다.\n운영: 오류 문의를 받을 창구는 아직 미정입니다.'
  };
  function summarize() {
    const raw = byId('meeting-notes').value;
    const mode = workspace.querySelector('[name="meeting-mode"]:checked').value;
    if (mode === 'raw') {
      byId('minutes-output').replaceChildren(element('h3', '회의 원문'), element('p', raw, 'transcript'));
      return;
    }
    const groups = new Map();
    const unique = new Set();
    for (const line of lines(byId('meeting-notes').value)) {
      const speaker = line.match(/^([^:：]{1,20})[:：]\s*/);
      const words = line.slice(speaker?.[0].length || 0);
      for (const sentence of words.split(/(?<=[.!?。])\s+/)) {
        const text = sentence.replace(/^(?:네[,，]|음[,，]|그러면[,，])\s*/, '').trim();
        if (!text || /^(?:안녕하세요|감사합니다|네)[.! ]*$/.test(text)) continue;
        if (/^오늘은 .*?(?:회의입니다|검토하겠습니다)[.!]?$/.test(text)) continue;
        const item = (speaker ? speaker[1].trim() + ' · ' : '') + text;
        if (unique.has(item)) continue;
        unique.add(item);
        let category = '논의 내용';
        if (/미정|미확정|보류|미결|다시 논의|추후 (?:논의|결정)|(?:결정|확정|합의)(?:하|되|하지|되지)?지?\s*(?:않|못)|정해지지 않|필요한가|[?？]$/.test(text)) category = '미결 사항';
        else if (/결정|확정|합의|하기로|채택/.test(text)) category = '결정 사항';
        else if (/까지|예정|담당|겠습니다|해야|하기로 한 작업|필요합니다/.test(text)) category = '후속 작업';
        if (!groups.has(category)) groups.set(category, []);
        groups.get(category).push({ speaker: speaker?.[1].trim(), text });
      }
    }
    const output = byId('minutes-output');
    output.replaceChildren(element('h3', '회의 요약'));
    const priorities = ['결정 사항', '후속 작업', '미결 사항', '논의 내용'];
    const ordered = priorities.flatMap(key => groups.get(key) || []);
    if (ordered.length) {
      const firstDecision = groups.get('결정 사항')?.[0] || ordered[0];
      const nextAction = groups.get('후속 작업')?.find(point => point !== firstDecision)
        || ordered.find(point => point !== firstDecision);
      const takeaway = [firstDecision, nextAction].filter(Boolean).map(point => point.text).join(' ');
      output.append(element('p', takeaway, 'meeting-summary'));
    }
    for (const key of priorities) {
      const points = groups.get(key);
      if (points) output.append(section(key, list(points.map(point =>
        point.speaker ? point.speaker + ' · ' + point.text : point.text))));
    }
    if (!groups.size) output.append(element('p', '정리할 논의가 없습니다. 안건이나 합의 내용을 입력해 주세요.'));
  }
  function loadMeeting() {
    byId('meeting-notes').value = meetings[byId('meeting-sample').value];
    summarize();
  }

  let frames = [];
  function matchFrames() {
    frames = lines(byId('frame-names').value);
    renderReview();
  }
  function renderReview() {
    const screen = selectedScreen('review-screen');
    const matches = frames.filter(name => name.split(/[\s·|]/, 1)[0].toUpperCase() === screen.id);
    const output = byId('review-output');
    output.replaceChildren(element('p', screen.id + ' · ' + screen.path, 'doc-meta'));
    if (matches.length === 1) {
      output.append(section('연결된 예시 프레임', element('p', matches[0])), wireframe(screen),
        section('검토할 동작', list(specs.get(screen.key) || defaultNotes[screen.type])));
    } else {
      output.append(element('p', matches.length ? '같은 화면 ID의 프레임이 여러 개입니다. 한 개만 남기고 다시 매칭하세요.' : '일치하는 프레임이 없습니다. 이 화면 ID로 시작하는 프레임명을 추가하세요.'));
    }
    byId('review-comments').replaceChildren(...(comments.get(screen.key) || []).map(text => element('li', text)));
  }
  function addComment() {
    const screen = selectedScreen('review-screen');
    const notes = comments.get(screen.key) || [];
    notes.push(byId('review-comment').value.trim());
    comments.set(screen.key, notes);
    byId('review-comment').value = '';
    renderReview();
  }

  function renderHandoff() {
    const screen = selectedScreen('handoff-screen');
    byId('handoff-output').replaceChildren(element('h3', screen.name + ' 변경 요청'),
      element('p', screen.id + ' · ' + screen.path + ' · ' + screen.type, 'doc-meta'),
      section('변경 전', element('p', byId('before-change').value.trim())),
      section('변경 후', element('p', byId('after-change').value.trim())));
  }
  function prepareWeekly() {
    const date = new Date();
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    byId('report-date').value = date.toISOString().slice(0, 10);
    for (const field of workspace.querySelectorAll('[data-percent]')) {
      const completed = project.screens.filter(screen => screen[2] > Number(field.dataset.percent)).length;
      field.value = Math.round(100 * completed / project.screens.length);
    }
  }
  function weeklyReport() {
    const week = byId('report-week').value + '주차';
    const done = byId('report-done').value.trim();
    const next = byId('report-next').value.trim();
    byId('weekly-output').replaceChildren(element('h3', project.name + ' · ' + week + ' 주간보고'),
      element('p', [byId('report-period').value, byId('report-date').value].filter(Boolean).join(' · '), 'doc-meta'),
      section('단계별 진척률', element('p', [...workspace.querySelectorAll('[data-percent]')].map(field =>
        field.parentElement.querySelector('span').textContent + ' ' + field.value + '%').join(' · '))),
      section('이번 주 작업', list(lines(done))), section('다음 주 계획', list(lines(next))),
      section('누적 시트 반영 예시', table(['구분', week], [['실적', done], ['계획', next]])));
    const issue = byId('report-issue').value.trim();
    if (issue) byId('weekly-output').append(section('이슈·토의', element('p', issue)));
  }

  const sites = [
    { name: '총신대학교', url: 'https://www.csu.ac.kr/main/index.do', image: 'work-company-01.webp', note: '메인 비주얼에서 학교 소식으로 이어지는 동선을 참고합니다.' },
    { name: '숙명여자대학교 교육대학원', url: 'https://ed.sookmyung.ac.kr/ed/index.do', image: 'work-sookmyung-edu.webp', note: '모집 공고와 자주 찾는 학사 메뉴의 배치를 참고합니다.' },
    { name: '이화글로벌사회공헌원', url: 'https://sustainability.ewha.ac.kr/sustainability/index.do', image: 'work-company-02.webp', note: '기관 소개와 지속가능발전목표별 성과의 연결 방식을 참고합니다.' }
  ];
  const board = new Map();
  function loadRef() {
    const site = sites[byId('ref-site').selectedIndex];
    byId('ref-note').value = board.get(site) || site.note;
  }
  function saveRef() {
    const current = sites[byId('ref-site').selectedIndex];
    board.set(current, byId('ref-note').value.trim());
    const output = byId('ref-output');
    output.replaceChildren(element('h3', '참고사이트 · ' + board.size + '곳'));
    for (const [site, note] of board) {
      const image = element('img', undefined, 'ref-img');
      image.src = 'img/' + site.image;
      image.alt = site.name + ' 홈페이지 캡처';
      const link = element('a', site.name + ' ↗');
      link.href = site.url;
      link.target = '_blank';
      link.rel = 'noopener';
      const card = element('div', undefined, 'ref-card');
      card.append(image, link, element('p', note));
      output.append(card);
    }
  }

  onSubmit('ia-form', makeIA, 'IA를 생성했습니다.');
  onSubmit('spec-form', saveSpec, '화면설계서를 생성했습니다.');
  onSubmit('minutes-form', summarize, '회의록을 요약했습니다.');
  onSubmit('review-form', matchFrames, '프레임 매칭 결과를 갱신했습니다.');
  onSubmit('comment-form', addComment, '검토 의견을 추가했습니다.');
  onSubmit('handoff-form', renderHandoff, '변경 전달문서를 생성했습니다.');
  onSubmit('weekly-form', weeklyReport, '주간보고서를 생성했습니다.');
  onSubmit('reference-form', saveRef, '참고사이트 보드에 반영했습니다.');
  byId('spec-screen').addEventListener('change', loadSpec);
  byId('review-screen').addEventListener('change', renderReview);
  for (const radio of workspace.querySelectorAll('[name="meeting-mode"]')) radio.onchange = () => {
    for (const choice of workspace.querySelectorAll('[name="meeting-mode"]')) {
      choice.parentElement.classList.toggle('on', choice.checked);
    }
    summarize();
  };
  byId('meeting-sample').addEventListener('change', loadMeeting);
  byId('ref-site').addEventListener('change', loadRef);

  byId('ia-paths').value = project.paths.join('\n');
  makeIA();
  byId('frame-names').value = screens.filter(s => s.type !== '상세').map(s => s.id + ' ' + s.name).join('\n');
  matchFrames();
  loadMeeting();
  prepareWeekly();
  weeklyReport();
  byId('ref-site').replaceChildren(...sites.map(site => new Option(site.name)));
  loadRef();
  saveRef();
}
