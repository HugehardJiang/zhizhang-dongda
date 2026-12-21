const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

function createHarness() {
  const createEl = () => ({
    value: '', textContent: '', innerHTML: '', className: '', disabled: false, hidden: false, src: '',
    style: { setProperty() {}, removeProperty() {} },
    dataset: {}, selectedOptions: [],
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {}, removeEventListener() {}, setAttribute() {}, removeAttribute() {},
    replaceChildren() {}, querySelector() { return null; }, querySelectorAll() { return []; },
    matches() { return false; }, closest() { return null; }, remove() {}, focus() {}, click() {},
    getBoundingClientRect() { return { left: 0, top: 0, right: 360, bottom: 640, width: 360, height: 640 }; }
  });
  const elements = new Map();
  const profiles = new Map();
  let upload = null;
  let read = null;
  let active = '';
  let sequence = 0;

  const api = {
    loadPersonalCache() { return ''; },
    request() {},
    getCurrentTermSettings() { return ''; },
    setCurrentTermSettings() {},
    getCampusSetting() { return 'nanhu'; },
    setCampusSetting() {},
    getToastNotificationsEnabled() { return false; },
    setToastNotificationsEnabled() {},
    getLoginMethod() { return 'builtin'; },
    getLoginError() { return ''; },
    setEcodePanelHidden() {},
    cacheBeginWrite(id, student, length) {
      upload = { id, student, length, chunks: [] };
      return '{"ok":true}';
    },
    cacheWriteChunk(id, offset, chunk) {
      upload.chunks.push(chunk);
      return '{"ok":true}';
    },
    cacheCommitWrite(id) {
      const text = upload.chunks.join('');
      const payload = JSON.parse(text);
      const previous = profiles.get(upload.student);
      profiles.set(upload.student, { ...payload, termSnapshots: { ...previous?.termSnapshots, ...payload.termSnapshots } });
      active = upload.student;
      return JSON.stringify({ ok: true, requestId: id });
    },
    cacheAbortWrite() { upload = null; },
    cacheBeginRead(student) {
      const value = profiles.get(student || active);
      const text = value ? JSON.stringify(value) : '';
      read = { id: String(++sequence), text };
      return JSON.stringify({ ok: true, readId: read.id, length: text.length });
    },
    cacheReadChunk(id, offset) {
      return read.text.slice(offset, offset + 32768);
    },
    cacheEndRead() { read = null; },
    cacheClearProfile(student) {
      profiles.delete(student);
      return '{"ok":true}';
    }
  };

  const stored = new Map([
    ['zhizhang.campus.v1', 'nanhu'],
    ['zhizhang.firstWeekStart', '2026-08-30']
  ]);

  const context = {
    console, Blob, URL, URLSearchParams, TextEncoder, TextDecoder,
    setTimeout, clearTimeout, setInterval() {}, clearInterval() {},
    requestAnimationFrame(cb) { return 0; }, cancelAnimationFrame() {},
    AndroidApi: api,
    navigator: {},
    location: { href: 'file:///android_asset/dashboard.html' },
    document: {
      documentElement: createEl(),
      body: createEl(),
      getElementById(id) {
        if (!elements.has(id)) elements.set(id, createEl());
        return elements.get(id);
      },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      createElement: createEl
    },
    localStorage: {
      getItem(k) { return stored.has(k) ? stored.get(k) : null; },
      setItem(k, v) { stored.set(k, String(v)); },
      removeItem(k) { stored.delete(k); }
    },
    fetch: async () => { throw new Error('offline'); },
    addEventListener() {},
    open() {},
    matchMedia() { return { matches: false, addEventListener() {} }; }
  };
  context.window = context;
  context.globalThis = context;

  let code = fs.readFileSync(path.join(__dirname, '..', 'dashboard.js'), 'utf8');
  code = code.replace(/\n\/\/ 桌面扩展保持原有的自动刷新[\s\S]*$/, '\n');
  code += `
globalThis.__perfExports = {
  state,
  emptyPersonalData,
  mapScore,
  mapExam,
  mapCourse,
  courseWeekNumbers,
  parseSectionRange,
  courseSectionRange,
  courseDayIndex,
  courseLocationParts,
  comparableCourseIdentity,
  comparableTeacherTokens,
  prepareCourseColors,
  schoolPersonalScheduleRows,
  mergedPersonalScheduleRows,
  courseArrangementRows,
  localScheduleRowHasConflict,
  curriculumProgressMap,
  curriculumCourseCompletion,
  filterRows,
  renderOverview,
  renderPersonal,
  renderExams,
  renderScores,
  renderScheduleGrid,
  render,
  cacheSafeValue,
  cacheTermSnapshot,
  persistPersonalCache,
  hydratePersonalCache,
  normalizeLocalScheduleItem
};
`;
  vm.runInNewContext(code, context, { filename: 'dashboard.js' });
  return { exports: context.__perfExports, elements, profiles };
}

function buildHeavyDataset(e) {
  const terms = [
    { code: '2023-2024-1', name: '2023-2024学年第一学期' },
    { code: '2023-2024-2', name: '2023-2024学年第二学期' },
    { code: '2024-2025-1', name: '2024-2025学年第一学期' },
    { code: '2024-2025-2', name: '2024-2025学年第二学期' },
    { code: '2025-2026-1', name: '2025-2026学年第一学期' },
    { code: '2025-2026-2', name: '2025-2026学年第二学期' },
    { code: '2026-2027-1', name: '2026-2027学年第一学期' },
    { code: '2026-2027-2', name: '2026-2027学年第二学期' }
  ];

  // 2400 scores across 8 terms
  const allScores = [];
  const categories = ['专业必修', '专业选修', '通识必修', '通识选修', '学科基础'];
  const natures = ['必修', '选修'];
  for (let i = 0; i < 2400; i += 1) {
    const termObj = terms[i % terms.length];
    const code = `CS${String(1000 + (i % 600)).padStart(4, '0')}`;
    const numScore = 60 + (i % 40);
    const gpa = ((numScore - 50) / 10).toFixed(1);
    allScores.push({
      name: `高等工程与计算机课程_${i % 400}`,
      code,
      credit: String(((i % 4) + 1) * 0.5 + 1),
      score: i % 37 === 0 ? '55' : String(numScore),
      gpa: i % 37 === 0 ? '0.0' : gpa,
      term: termObj.name,
      category: categories[i % categories.length],
      nature: natures[i % 2],
      generalCategory: i % 5 === 3 ? '人文社科' : '',
      examType: i % 3 === 0 ? '考查' : '考试',
      retake: i % 40 === 0 ? '重修' : '初修',
      status: i % 37 === 0 ? '不及格' : '及格',
      detailId: `WID-SCORE-${i}`,
      raw: { WID: `WID-SCORE-${i}`, KCH: code, KCM: `高等工程与计算机课程_${i % 400}`, XNXQDM: termObj.code, XSZCJ: String(numScore) }
    });
  }
  const currentScores = allScores.slice(0, 2400);

  // 60 courses with multi-week / multi-day schedules -> ~150 schedule detail rows
  const weekdays = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日'];
  const campuses = ['南湖校区', '浑南校区'];
  const buildings = ['一号楼A302', '信息学馆B210', '建筑馆104', '机电馆405', '生命学馆A108'];
  const teachers = ['张伟', '李敏(副教授)', '王磊、陈芳', '赵强 等', '刘洋/周静'];
  const weekSpecs = ['1-16周', '1-8周(单),9-16周', '2-14周(双)', '1-12周', '3-18周'];
  const sectionPairs = [[1, 2], [3, 4], [5, 6], [7, 8], [9, 10], [11, 12]];

  const courses = [];
  const scheduleDetail = [];
  for (let i = 0; i < 60; i += 1) {
    const code = `A150${String(100 + i)}`;
    const teachClassId = `JXB-${202600 + i}`;
    const name = `核心专业课程_${i}`;
    const campus = campuses[i % 2];
    const loc1 = buildings[i % buildings.length];
    const loc2 = buildings[(i + 2) % buildings.length];
    const teacher = teachers[i % teachers.length];
    const d1 = i % 7;
    const d2 = (i + 3) % 7;
    const [s1Start, s1End] = sectionPairs[i % sectionPairs.length];
    const [s2Start, s2End] = sectionPairs[(i + 2) % sectionPairs.length];
    const w1 = weekSpecs[i % weekSpecs.length];
    const w2 = weekSpecs[(i + 1) % weekSpecs.length];
    const detailStr = `${w1} ${weekdays[d1]} 第${s1Start}-${s1End}节 ${teacher} ${campus} ${loc1}; ${w2} ${weekdays[d2]} 第${s2Start}-${s2End}节 ${teacher} ${campus} ${loc2}`;

    const courseObj = {
      name,
      code,
      catalogCode: code,
      teachingClassId: teachClassId,
      teacher,
      campus,
      location: `${campus} ${loc1}`,
      weeks: w1,
      weekday: weekdays[d1],
      section: `第${s1Start}-${s1End}节`,
      detail: detailStr,
      credit: String(((i % 3) + 2)),
      category: categories[i % categories.length],
      requirement: natures[i % 2],
      assessment: i % 2 === 0 ? '考试' : '考查',
      raw: {
        KCM: name, KCH: code, JXBID: teachClassId, SKJS: teacher,
        XQMC: campus, JASMC: loc1, SKZC: w1, SKXQ: d1 + 1,
        beginSection: s1Start, endSection: s1End, YPSJDD: detailStr
      }
    };
    courses.push(courseObj);

    const meetings = i % 2 === 0 ? 3 : 2;
    for (let m = 0; m < meetings; m += 1) {
      const dm = (i + m * 2) % 7;
      const [smStart, smEnd] = sectionPairs[(i + m) % sectionPairs.length];
      const wm = weekSpecs[(i + m) % weekSpecs.length];
      const lm = buildings[(i + m) % buildings.length];
      scheduleDetail.push({
        source: 'school',
        sourceCourseIndex: i,
        name,
        code,
        catalogCode: code,
        teachingClassId: teachClassId,
        teacher,
        campus,
        location: lm,
        weeks: wm,
        weekday: weekdays[dm],
        section: `第${smStart}-${smEnd}节`,
        detail: `${wm} ${weekdays[dm]} 第${smStart}-${smEnd}节 ${teacher} ${campus} ${lm}`,
        credit: courseObj.credit,
        category: courseObj.category,
        requirement: courseObj.requirement,
        assessment: courseObj.assessment,
        scheduleSegment: true,
        courseRecordVersion: 1
      });
    }
  }

  // 36 local items with deliberate overlaps/conflicts
  const localItems = [];
  for (let i = 0; i < 36; i += 1) {
    const isEvent = i % 4 === 0;
    const [sStart, sEnd] = sectionPairs[i % sectionPairs.length];
    localItems.push(e.normalizeLocalScheduleItem({
      id: `local-bench-${i}`,
      type: isEvent ? 'event' : 'course',
      termCode: '2026-2027-1',
      termName: '2026-2027学年第一学期',
      title: isEvent ? `实验室研讨会_${i}` : `本地辅修课程_${i}`,
      courseCode: `LOC${100 + i}`,
      credit: '2',
      teacher: '助教团队',
      location: '科学馆301',
      enabled: true,
      colorKey: ['blue', 'teal', 'green', 'violet', 'orange', 'rose'][i % 6],
      course: isEvent ? undefined : {
        weekNumbers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
        weekdayIndex: (i % 7),
        startSection: sStart,
        endSection: sEnd
      },
      event: isEvent ? {
        date: `2026-09-${String(1 + (i % 20)).padStart(2, '0')}`,
        allDay: i % 8 === 0,
        startTime: '14:00',
        endTime: '16:00',
        startSection: sStart,
        endSection: sEnd
      } : undefined
    }));
  }

  // 40 exam rows
  const exams = [];
  for (let i = 0; i < 40; i += 1) {
    const unarranged = i % 5 === 0;
    exams.push(e.mapExam({
      courseName: `期末考试科目_${i}`,
      courseNo: `EX${1000 + i}`,
      teachers: teachers[i % teachers.length],
      examTypeName: '期末考试',
      taskId: `EXAM-${i}`,
      examStatus: i % 4 === 1 ? '已结束' : '待考试',
      examDate: unarranged ? '' : `2026-12-${String(10 + (i % 18)).padStart(2, '0')}`,
      examTime: unarranged ? '' : '08:30-10:30',
      place: unarranged ? '' : buildings[i % buildings.length],
      seatNo: unarranged ? '' : String(10 + i),
      __unarranged: unarranged
    }, { unarranged }));
  }

  // Large curriculum tree: 25 groups, 180 courses
  const groups = [];
  const curriculumCourses = [];
  for (let g = 0; g < 25; g += 1) {
    const groupCourses = [];
    for (let c = 0; c < 8 && curriculumCourses.length < 180; c += 1) {
      const idx = curriculumCourses.length;
      const code = `CS${String(1000 + (idx * 2)).padStart(4, '0')}`;
      const course = {
        id: `CUR-${idx}`,
        code,
        name: `高等工程与计算机课程_${idx % 400}`,
        credit: String(((idx % 4) + 1) * 0.5 + 1),
        category: categories[idx % categories.length],
        nature: natures[idx % 2],
        required: natures[idx % 2],
        semester: String((idx % 8) + 1),
        groupId: `GRP-${g}`,
        groupName: `培养方案模块_${g}`
      };
      groupCourses.push(course);
      curriculumCourses.push(course);
    }
    groups.push({
      id: `GRP-${g}`,
      parentId: g >= 5 ? `GRP-${g % 5}` : '',
      name: `培养方案模块_${g}`,
      path: g >= 5 ? `培养方案模块_${g % 5}` : '',
      minCredits: '12',
      requiredCredits: '8',
      electiveCredits: '4',
      category: categories[g % categories.length],
      courses: groupCourses,
      raw: {}
    });
  }

  return {
    terms,
    allScores,
    currentScores,
    courses,
    scheduleDetail,
    localItems,
    exams,
    groups,
    curriculumCourses
  };
}

function measure(name, fn, { warmup = 3, minMs = 220, minIters = 5, maxIters = 2000 } = {}) {
  for (let i = 0; i < warmup; i += 1) fn();
  let iters = 0;
  const start = process.hrtime.bigint();
  while (true) {
    fn();
    iters += 1;
    const elapsedNs = Number(process.hrtime.bigint() - start);
    const elapsedMs = elapsedNs / 1e6;
    if (iters >= maxIters || (iters >= minIters && elapsedMs >= minMs)) {
      const avgMs = elapsedMs / iters;
      const opsPerSec = 1000 / avgMs;
      return { name, iters, elapsedMs, avgMs, opsPerSec };
    }
  }
}

function main() {
  const { exports: e } = createHarness();
  const data = buildHeavyDataset(e);

  e.state.studentId = '20250001';
  e.state.terms = data.terms;
  e.state.termCode = '2026-2027-1';
  e.state.connected = true;
  e.state.campus.code = 'nanhu';
  e.state.calendar.firstWeekStart = '2026-08-30';
  e.state.data = {
    ...e.emptyPersonalData(),
    scores: data.currentScores,
    allScores: data.allScores,
    exams: data.exams,
    courses: data.courses,
    scheduleDetail: data.scheduleDetail,
    scheduleSource: 'grid+list',
    gpa: '3.75',
    gpaMeta: {
      source: 'local', reported: '3.74', included: 2000, excluded: 400, total: 2400,
      credit: 140, rule: '2024级及以前全计', scope: '全部已查询学期累计',
      termCount: 8, successfulTermCount: 8, populatedTermCount: 8, failedTermCount: 0
    }
  };
  e.state.localSchedule.items = data.localItems;
  e.state.localSchedule.hydrated = true;
  e.state.localSchedule.profileKey = '20250001';
  e.state.curriculum.groups = data.groups;
  e.state.curriculum.courses = data.curriculumCourses;
  e.state.curriculum.loaded = true;
  e.state.scheduleWeek.personal = 3;

  // Sanity checks before benchmarking
  const schoolRows = e.schoolPersonalScheduleRows();
  assert.ok(schoolRows.length >= 100, `Expected >=100 schoolRows, got ${schoolRows.length}`);
  const mergedRows = e.mergedPersonalScheduleRows();
  assert.ok(mergedRows.length >= 130, `Expected >=130 mergedRows, got ${mergedRows.length}`);
  assert.equal(e.persistPersonalCache(), true);

  const sampleWeeks = mergedRows.map((r) => r);
  const sampleStrings = mergedRows.map((r) => r.section || '第1-2节');
  const sampleNames = data.allScores.slice(0, 300).map((s) => s.name);
  const sampleTeachers = mergedRows.map((r) => r.teacher || '');
  const week3Rows = mergedRows.filter((r) => e.courseWeekNumbers(r).has(3) || r.localDate);
  const curSample = data.curriculumCourses.slice(0, 40);

  const results = [];
  const run = (name, fn, opts) => results.push(measure(name, fn, opts));

  // 1. Pure & derived computations
  run('courseWeekNumbers (x180 rows)', () => {
    let sum = 0;
    for (let i = 0; i < sampleWeeks.length; i += 1) sum += e.courseWeekNumbers(sampleWeeks[i]).size;
    return sum;
  }, { maxIters: 400 });

  run('parseSectionRange (x180 strings)', () => {
    let sum = 0;
    for (let i = 0; i < sampleStrings.length; i += 1) {
      const r = e.parseSectionRange(sampleStrings[i]);
      if (r) sum += r.end;
    }
    return sum;
  }, { maxIters: 800 });

  run('courseSectionRange (x180 rows)', () => {
    let sum = 0;
    for (let i = 0; i < sampleWeeks.length; i += 1) {
      const r = e.courseSectionRange(sampleWeeks[i]);
      if (r) sum += r.start;
    }
    return sum;
  }, { maxIters: 400 });

  run('courseDayIndex (x180 rows)', () => {
    let sum = 0;
    for (let i = 0; i < sampleWeeks.length; i += 1) sum += e.courseDayIndex(sampleWeeks[i]);
    return sum;
  }, { maxIters: 800 });

  run('courseLocationParts (x180 rows)', () => {
    let len = 0;
    for (let i = 0; i < sampleWeeks.length; i += 1) len += e.courseLocationParts(sampleWeeks[i]).location.length;
    return len;
  }, { maxIters: 400 });

  run('comparableCourseIdentity (x300)', () => {
    let len = 0;
    for (let i = 0; i < sampleNames.length; i += 1) len += e.comparableCourseIdentity(sampleNames[i]).length;
    return len;
  }, { maxIters: 800 });

  run('comparableTeacherTokens (x180)', () => {
    let sum = 0;
    for (let i = 0; i < sampleTeachers.length; i += 1) sum += e.comparableTeacherTokens(sampleTeachers[i]).length;
    return sum;
  }, { maxIters: 600 });

  run('prepareCourseColors (180 rows)', () => {
    e.prepareCourseColors(mergedRows);
  }, { maxIters: 400 });

  // 2. Schedule merging, arrangement expansion, and O(N^2) conflict checks
  run('schoolPersonalScheduleRows (60c/150d)', () => {
    return e.schoolPersonalScheduleRows().length;
  }, { maxIters: 100 });

  run('mergedPersonalScheduleRows (60c+36l)', () => {
    return e.mergedPersonalScheduleRows().length;
  }, { maxIters: 100 });

  run('courseArrangementRows (60 courses)', () => {
    let sum = 0;
    for (let i = 0; i < data.courses.length; i += 1) sum += e.courseArrangementRows(data.courses[i]).length;
    return sum;
  }, { maxIters: 100 });

  run('localScheduleRowHasConflict (all)', () => {
    let hits = 0;
    for (let i = 0; i < mergedRows.length; i += 1) {
      if (e.localScheduleRowHasConflict(mergedRows[i], mergedRows)) hits += 1;
    }
    return hits;
  }, { maxIters: 60 });

  // 3. Curriculum & filtering
  run('curriculumCourseCompletion (40x2400)', () => {
    let earned = 0;
    for (let i = 0; i < curSample.length; i += 1) {
      if (e.curriculumCourseCompletion(curSample[i], data.allScores).earned) earned += 1;
    }
    return earned;
  }, { minIters: 3, maxIters: 20 });

  run('curriculumProgressMap (25g/180c/2400s)', () => {
    return e.curriculumProgressMap(data.groups).size;
  }, { minIters: 3, maxIters: 15 });

  run('filterRows (2400 scores, query)', () => {
    return e.filterRows(data.allScores, ['name', 'code', 'term', 'category', 'nature'], '计算机课程_12').length;
  }, { maxIters: 600 });

  // 4. Rendering
  run('renderOverview', () => {
    const html = e.renderOverview();
    assert.ok(html.length > 500);
    return html.length;
  }, { maxIters: 120 });

  run('renderPersonal (days view)', () => {
    e.state.scheduleDisplay.personal = 'days';
    const html = e.renderPersonal();
    assert.ok(html.length > 500);
    return html.length;
  }, { maxIters: 80 });

  run('renderPersonal (week view)', () => {
    e.state.scheduleDisplay.personal = 'week';
    const html = e.renderPersonal();
    assert.ok(html.length > 500);
    return html.length;
  }, { maxIters: 80 });

  run('renderScheduleGrid (week3 rows)', () => {
    const html = e.renderScheduleGrid(week3Rows, 'personal', { showDensityControls: false });
    assert.ok(html.length > 500);
    return html.length;
  }, { maxIters: 120 });

  run('renderExams (40 exams)', () => {
    const html = e.renderExams();
    assert.ok(html.length > 500);
    return html.length;
  }, { maxIters: 300 });

  run('renderScores (2400 scores)', () => {
    const html = e.renderScores();
    assert.ok(html.length > 5000);
    return html.length;
  }, { maxIters: 80 });

  // 5. Cache serialize / persist / hydrate
  run('cacheSafeValue (full term)', () => {
    return e.cacheSafeValue({ scores: data.currentScores, courses: data.courses, scheduleDetail: data.scheduleDetail }).scores.length;
  }, { maxIters: 80 });

  run('cacheTermSnapshot', () => {
    return e.cacheTermSnapshot(e.state.data).scores.length;
  }, { maxIters: 60 });

  run('persistPersonalCache (2400s)', () => {
    assert.equal(e.persistPersonalCache(), true);
  }, { minIters: 3, maxIters: 30 });

  run('hydratePersonalCache (2400s)', () => {
    e.state.personalCache.hydrated = false;
    assert.equal(e.hydratePersonalCache(), true);
  }, { minIters: 3, maxIters: 30 });

  console.log('\n=== ZZDD Performance Benchmark ===');
  console.log(`${'Benchmark'.padEnd(38)} | ${'Iters'.padStart(6)} | ${'Total(ms)'.padStart(10)} | ${'Avg(ms)'.padStart(10)} | ${'Ops/sec'.padStart(10)}`);
  console.log('-'.repeat(86));
  for (const r of results) {
    console.log(
      `${r.name.padEnd(38)} | ${String(r.iters).padStart(6)} | ${r.elapsedMs.toFixed(1).padStart(10)} | ${r.avgMs.toFixed(3).padStart(10)} | ${r.opsPerSec.toFixed(1).padStart(10)}`
    );
  }
  console.log('\nJSON_RESULTS:' + JSON.stringify(results));
}

main();
