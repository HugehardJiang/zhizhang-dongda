const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

function createElementStub() {
  return {
    value: '', textContent: '', innerHTML: '', className: '', disabled: false, hidden: false, src: '',
    dataset: {}, selectedOptions: [],
    classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } },
    addEventListener(){}, setAttribute(){}, remove(){}, focus(){}, setSelectionRange(){}, click(){}, replaceChildren(){},
    querySelector(){ return null; }, querySelectorAll(){ return []; }, matches(){ return false; }, closest(){ return null; }
  };
}

const elements = new Map();
global.window = global;
global.document = {
  documentElement: { classList: { add(){}, remove(){}, toggle(){} } },
  getElementById(id) { if (!elements.has(id)) elements.set(id, createElementStub()); return elements.get(id); },
  querySelector() { return null; },
  querySelectorAll() { return []; },
  createElement() { return createElementStub(); }
};
const storedSettings = new Map();
global.localStorage = {
  getItem(key){ return storedSettings.has(key) ? storedSettings.get(key) : null; },
  setItem(key, value){ storedSettings.set(key, String(value)); },
  removeItem(key){ storedSettings.delete(key); }
};
global.location = { href: 'chrome-extension://test/dashboard.html' };
global.navigator = {};
global.open = () => null;
global.fetch = async () => { throw new Error('network disabled in audit smoke test'); };

const dashboardPath = path.join(__dirname, '..', 'dashboard.js');
let code = fs.readFileSync(dashboardPath, 'utf8');
code = code.replace(/\n\/\/ 桌面扩展保持原有的自动刷新[\s\S]*$/, '\n');
code += `
const originalRequestJsonForTest = requestJson;
globalThis.__auditTest = {
  parseExamDate, mapExam, mergeExamSources, normalizeCachedExamRows, normalizeCalendarDate, escapeHtml, mergeCurriculumPlans,
  allScheduleApiPath, mapScheduleType, scheduleTypeKind, normalizedScheduleAction,
  isSupportedAllScheduleType, allScheduleDetailIdentity, scheduleDetailTypeCodes,
  isAllSchedulePermissionError, mapCourse, parseDay, parseSectionRange, courseWeekNumbers,
  splitScheduleSegments, expandMappedCourse, expandCourseRows, mergeCourseSources,
  splitCampusLocationText, campusTextFromValues, courseLocationText, courseDisplayDetailText,
  renderScheduleGrid,
  mergePersonalCourseSources, reconcileScheduleSources, inspectScheduleResponse, findArrangedScheduleList, postNativeScheduleDetail, comparableTeacherTokens, courseTeachersConflict,
  preferredAcademicStudentRole, ensureAcademicStudentRole, resetAcademicStudentRoleCheck,
  setRequestJson(fn) { requestJson = fn; },
  resetRequestJson() { requestJson = originalRequestJsonForTest; },
  calculateAverageGpa, courseIndexForScope,
  courseAtScopeIndex, courseRowsForScope, queryAllSchedule, loadAllScheduleList,
  currentAcademicWeekNumber, defaultPersonalScheduleWeek, scheduleWeekValue, scheduleWeekDateForDay,
  scheduleSectionClockText, scheduleGridSwipeDirection, handleScheduleGridTouchStart, handleScheduleGridTouchEnd,
  personalScheduleRows,
  courseArrangementRows, renderCourseRowsTable, scheduleExportRows,
  scheduleCsvEntries, buildScheduleCsv, scheduleCsvFileName,
  curriculumTreeKeys, curriculumTreeIsFullyExpanded, curriculumProgressMap, curriculumProgressOverviewMarkup, curriculumRequirementOverviewMarkup,
  curriculumExportMarkup, curriculumExportDocument, curriculumExportFileName,
  curriculumPdfDocumentModel, curriculumPdfPaginateBlocks,
  curriculumScoreLogicalKey, curriculumScoreGroups, curriculumBestScore, curriculumCourseCompletion,
  curriculumCategoryFallbackRecords, curriculumPdfCompletion,
  scoreRowDeduplicationKey, dedupeGpaRows, mergeScoreRows,
  meaningfulDisplayValue, estimateNeuCourseGpa, resolvedCourseGpaDisplay, reconcileTermScoreRows,
  renderScores, renderRefreshProgress,
  normalizeLocalScheduleItem, localScheduleItemToCourseRow, mergedPersonalScheduleRows,
  cacheScheduleDetailRows, cacheTermSnapshot, applyCachedTermSnapshot, schoolPersonalScheduleRows,
  compareScheduleItemsOverlap, SCHEDULE_COLLISION_STATUS, filterCoursesForDate, overviewTodayCourses, overviewNextCourse, schoolScheduleOccurrenceKey,
  findLocalScheduleConflicts, localScheduleDraftFromItem, localScheduleEditorMarkup, localScheduleSectionOptions,
  localScheduleModalMarkup, hasActiveModalState, clearActiveModalState,
  localScheduleDefaultCourseOccurrence,
  localScheduleRowHasConflict, syncLocalScheduleEndSectionSelect, analyzeCourseTransferCollisions, renderCourseTransferCollisionResult,
  localScheduleClockRange, courseClockText, campusPeriodClockRange, renderCampusPromptModal, prepareCampusPromptForPersonalView,
  matchingTermCode, findExplicitTermCode, officialCurrentTermCode, chooseCurrentTerm,
  currentTermCandidates, configuredCurrentTermCode, currentTermCodeFor, applyCurrentTermDefaults,
  scoreReminderFingerprint, scoreReminderStorageKey, queueNewScoreReminder,
  currentScoreReminder, acknowledgeCurrentScoreReminder, renderNewScoreReminderModal,
  examReminderFingerprint, examReminderStorageKey, queueNewExamReminder,
  currentExamReminder, acknowledgeCurrentExamReminder, renderNewExamReminderModal,
  localScheduleStorageKey, localScheduleProfileKey, localSchedulePayload,
  scheduleCsvHasRows, renderPersonal, renderOverview, renderOverviewPriority, renderExams, renderSettings, renderCourseDetailModal,
  personalScheduleActions, localScheduleAiPrompt, localScheduleTransferPeriodTimes, localScheduleTransferPeriodLines,
  localScheduleTransferParseDate, localScheduleTransferWeekNumbers, localScheduleTransferContext,
  localScheduleTransferAcademicInfo, localScheduleTransferInferSections, normalizeLocalScheduleImportItems, parseLocalScheduleTransferText,
  buildLocalScheduleImportPreview, localScheduleTransferSignature,
  courseOutlinePayloadFromRuntimeResponse, courseOutlineCollection, normalizeCourseOutlineEndpointPayload, courseOutlineQuerySettings,
  courseOutlineListBody, courseOutlineKey, courseOutlineExportDocument, courseOutlineBusinessError,
  courseOutlinePayloadFromResponse, courseOutlineApiUrl, courseOutlineHeaders, courseOutlineCodePathFromMetadata, courseOutlineCodePathsFromMetadata,
  isAuthenticationPayload, isAuthenticationUrl, authenticationFailure, isCourseOutlineLoginError, courseOutlineMapWithConcurrency, postCourseOutline, courseOutlineEndpointResult, requestJson,
  applyAccessNetworkResolved, shouldAttachWebVpnMarker, webVpnApiUrl, webVpnUrlFromInput, webVpnUrlToOriginal, webVpnEncryptHostname, webVpnDecryptHostname,
  ACCESS_NETWORK_CAMPUS, ACCESS_NETWORK_WEBVPN, CAMPUS_ACADEMIC_HTTPS, PORTAL_URL,
  courseOutlineFieldLabel, courseOutlineTeachingReferenceSupplementalLabel, courseOutlineShapeLabel, renderCourseOutlineRecord, renderCourseOutlineBasicRecord, renderCourseOutlineSection,
  normalizeCourseOutlineCourseCode, normalizeCourseOutlineCourseName, courseOutlineCandidateFromRow, dedupeCourseOutlineCandidates,
  courseOutlineExactCodeCandidates, courseOutlineExactNameCandidates, rankCourseOutlineCodeCandidates,
  courseOutlineTextbookFieldRole, normalizeCourseOutlineTextbookItem, extractCourseOutlineTextbookItems,
  curriculumTextbookState, renderCurriculumTextbookCandidates, renderCurriculumTextbookSection, curriculumCourseDetailMarkup,
  loadCurriculumCourseTextbook, selectCurriculumTextbookCandidate,
  COURSE_OUTLINE_SECTION_DEFINITIONS,
  state,
  setLoadAllSchedulePages(fn) { loadAllSchedulePages = fn; },
  setPostAllScheduleList(fn) { postAllScheduleList = fn; }
};
`;
vm.runInThisContext(code, { filename: dashboardPath });
const t = global.__auditTest;

(async () => {
  // Course-outline responses must preserve every raw field while accepting
  // the wrappers observed in the real system: paged rows, arrays, a single
  // record under datas.<endpoint>, null optional sections, and unknown data.
  const outlineListPayload = {
    code: '0',
    datas: {
      cxlb: {
        totalSize: 4609, pageNumber: 2, pageSize: 10,
        rows: [{ KCH: 'A-001', KCM: '测试课程', KKDWDM_DISPLAY: '测试学院', UNKNOWN_FIELD: '保留' }]
      }
    }
  };
  const outlineListCopy = JSON.parse(JSON.stringify(outlineListPayload));
  const outlineList = t.normalizeCourseOutlineEndpointPayload(outlineListPayload, 'modules/dgcx/cxlb.do');
  assert.strictEqual(outlineList.shape, 'paged');
  assert.strictEqual(outlineList.totalSize, 4609);
  assert.strictEqual(outlineList.pageNumber, 2);
  assert.strictEqual(outlineList.records[0].UNKNOWN_FIELD, '保留');
  assert.deepStrictEqual(outlineListPayload, outlineListCopy);

  const observedPortalList = {
    code: '0',
    datas: {
      cxlb: {
        totalSize: 3, pageNumber: 1, pageSize: 10,
        rows: [
          { WID: 'wid-1', KCH: 'A1501000080', KCM: '复变函数与积分变换', KKDWDM: '15', KCCCDM: '01', KCJBDM: null, XF: 2.5, XS: 40, KKDWDM_DISPLAY: '理学院', KCCCDM_DISPLAY: '本科', KCJBDM_DISPLAY: '' },
          { WID: 'wid-2', KCH: 'A1501000081', KCM: '复变函数与积分变换③（双语）', KKDWDM: '15', KCCCDM: '01', KCJBDM: null, XF: 2.5, XS: 48, KKDWDM_DISPLAY: '理学院', KCCCDM_DISPLAY: '本科', KCJBDM_DISPLAY: '' },
          { WID: 'wid-3', KCH: 'A1501000220', KCM: '复变函数', KKDWDM: '15', KCCCDM: '01', KCJBDM: null, XF: 3, XS: 48, KKDWDM_DISPLAY: '理学院', KCCCDM_DISPLAY: '本科', KCJBDM_DISPLAY: '' }
        ]
      }
    }
  };
  const observedList = t.normalizeCourseOutlineEndpointPayload(observedPortalList, 'modules/dgcx/cxlb.do');
  assert.deepStrictEqual(observedList.records.map((row) => row.KCH), ['A1501000080', 'A1501000081', 'A1501000220']);
  assert.deepStrictEqual(observedList.records.map((row) => row.KCM), ['复变函数与积分变换', '复变函数与积分变换③（双语）', '复变函数']);
  assert.equal(observedList.records[0].KCCCDM_DISPLAY, '本科');
  assert.deepStrictEqual(t.courseOutlinePayloadFromRuntimeResponse(JSON.stringify(observedPortalList)), observedPortalList);
  assert.strictEqual(t.courseOutlinePayloadFromRuntimeResponse('not-json'), 'not-json');

  const outlineSinglePayload = {
    code: '0',
    datas: { cxkcxxx: { KCH: 'A-001', KCM: '测试课程', MULTILINE: '第一行\n第二行', NULL_FIELD: null, UNKNOWN_FIELD: '不丢失' } }
  };
  const outlineSingle = t.normalizeCourseOutlineEndpointPayload(outlineSinglePayload, 'cxkcxxx.do');
  assert.strictEqual(outlineSingle.shape, 'object');
  assert.strictEqual(outlineSingle.records.length, 1);
  assert.strictEqual(outlineSingle.records[0].MULTILINE, '第一行\n第二行');
  assert.strictEqual(outlineSingle.records[0].NULL_FIELD, null);
  assert.strictEqual(outlineSingle.records[0].UNKNOWN_FIELD, '不丢失');
  assert.deepStrictEqual(t.normalizeCourseOutlineEndpointPayload({ code: '0', datas: { cxkcdgfj: null } }, 'cxkcdgfj.do').records, []);
  assert.deepStrictEqual(t.normalizeCourseOutlineEndpointPayload([{ WID: '1' }, { WID: '2' }], 'cxkhxs.do').records.map((row) => row.WID), ['1', '2']);
  const unknownOutline = t.normalizeCourseOutlineEndpointPayload({ code: '0', datas: { cxkcjcxx: { arbitrary: 'value' } } }, 'cxkcjcxx.do');
  assert.strictEqual(unknownOutline.records[0].arbitrary, 'value');
  assert.strictEqual(t.courseOutlineBusinessError({ code: '0' }), '');
  assert.match(t.courseOutlineBusinessError({ code: '401', msg: '登录失效' }), /登录.*失效/);
  // The transport adds a product-level prefix while preserving the login-loss meaning.
  assert.match(t.courseOutlineBusinessError({ code: '9', message: '业务失败' }), /业务失败/);

  // Direct transport contract: no page/iframe bridge, the course-outline
  // marker is a single query key after existing query parameters, and the
  // form matches the original EMAP request shape.
  const directUrl = new URL(t.courseOutlineApiUrl('modules/dgcx/cxlb.do', { '*json': 1 }));
  assert.equal(directUrl.pathname.endsWith('/jwapp/sys/kccx/modules/dgcx/cxlb.do'), true);
  assert.equal(directUrl.searchParams.get('*json'), '1');
  assert.equal(directUrl.searchParams.has('vpn-12-o2-jwxt.neu.edu.cn'), true);
  assert.equal(directUrl.toString().indexOf('?'), directUrl.toString().lastIndexOf('?'));
  assert.equal(t.courseOutlineCodePathFromMetadata('/jwapp/code/8afd75f4-fb19-4120-9d49-2e6e1de99f8f.do?x=1'), '/jwapp/code/8afd75f4-fb19-4120-9d49-2e6e1de99f8f.do');
  assert.equal(t.courseOutlineCodePathFromMetadata('https://example.com/jwapp/code/8afd75f4-fb19-4120-9d49-2e6e1de99f8f.do'), '');
  assert.deepEqual(t.courseOutlineCodePathsFromMetadata({ a: '/jwapp/code/8afd75f4-fb19-4120-9d49-2e6e1de99f8f.do', b: ['/jwapp/code/8afd75f4-fb19-4120-9d49-2e6e1de99f8f.do'] }), ['/jwapp/code/8afd75f4-fb19-4120-9d49-2e6e1de99f8f.do']);
  assert.equal(t.isAuthenticationUrl('https://webvpn.neu.edu.cn/tpass/login'), true);
  assert.equal(t.isAuthenticationUrl('https://pass.neu.edu.cn/tpass/login'), true);
  assert.equal(t.isAuthenticationUrl('https://webvpn.neu.edu.cn/jwapp/sys/kccx/modules/dgcx/cxlb.do'), false);
  t.applyAccessNetworkResolved(t.ACCESS_NETWORK_CAMPUS);
  assert.equal(t.shouldAttachWebVpnMarker(), false);
  assert.equal(t.webVpnApiUrl(t.CAMPUS_ACADEMIC_HTTPS + '/jwapp/sys/kbapp', 'api/wdkbcx/getMyScheduleDetail.do').includes('vpn-12-o1-jwxt.neu.edu.cn'), false);
  t.applyAccessNetworkResolved(t.ACCESS_NETWORK_WEBVPN);
  assert.equal(t.shouldAttachWebVpnMarker(), true);
  assert.equal(t.webVpnEncryptHostname('jwxt.neu.edu.cn'), 'baf6bc2bc4cb43c8bc1d6f66c806db');
  assert.equal(t.webVpnDecryptHostname('b5e2ab3b8f8b48d8e7566e77934bd689'), 'ecode.neu.edu.cn');
  assert.equal(t.webVpnDecryptHostname('a0e0b72cc4cb43c8bc1d6f66c806db'), 'pass.neu.edu.cn');
  const encodedJwxt = t.webVpnUrlFromInput('http://jwxt.neu.edu.cn/jwapp/sys/homeapp');
  assert.equal(t.webVpnUrlToOriginal(encodedJwxt), 'http://jwxt.neu.edu.cn/jwapp/sys/homeapp');
  assert.equal(t.isAuthenticationPayload({ code: 403 }), true);
  assert.equal(t.isCourseOutlineLoginError(t.authenticationFailure('HTTP 403', 403)), true);
  assert.equal(t.courseOutlineHeaders({ 'Fetch-Api': 'true' })['X-Requested-With'], 'XMLHttpRequest');

  const savedFetch = global.fetch;
  const directCalls = [];
  global.fetch = async (url, options) => {
    directCalls.push({ url: String(url), options });
    return {
      ok: true, status: 200, url: String(url), redirected: false,
      headers: { get() { return 'application/json'; } },
      text: async () => JSON.stringify({ code: '0', datas: { cxlb: { totalSize: 0, rows: [] } } })
    };
  };
  try {
    await t.postCourseOutline('modules/dgcx/cxlb.do', t.courseOutlineListBody({ name: '复变' }, 1, 10), { timeoutMs: 1000 });
  } finally {
    global.fetch = savedFetch;
  }
  assert.equal(directCalls.length, 1);
  const directCallUrl = new URL(directCalls[0].url);
  assert.equal(directCallUrl.searchParams.has('vpn-12-o2-jwxt.neu.edu.cn'), true);
  assert.equal(directCalls[0].options.headers['X-Requested-With'], 'XMLHttpRequest');
  assert.equal(Object.hasOwn(directCalls[0].options.headers, 'Fetch-Api'), false);
  const directForm = new URLSearchParams(directCalls[0].options.body.toString());
  assert.equal(directForm.get('*order'), '+KCH');
  assert.deepEqual(JSON.parse(directForm.get('querySetting')), t.courseOutlineQuerySettings({ name: '复变' }));

  let authVariantCalls = 0;
  global.fetch = async () => {
    authVariantCalls += 1;
    return {
      ok: false, status: 403, url: 'https://webvpn.neu.edu.cn/tpass/login',
      redirected: true, headers: { get() { return 'text/html'; } },
      text: async () => '<html>登录</html>'
    };
  };
  try {
    await assert.rejects(
      t.requestJson(t.courseOutlineApiUrl('modules/dgcx/cxlb.do'), { variantRetryPolicy: 'retryable-only' }),
      (error) => error.authFailure === true && /登录.*失效/.test(error.message)
    );
  } finally {
    global.fetch = savedFetch;
  }
  assert.equal(authVariantCalls, 1);

  const outlineQuery = t.courseOutlineQuerySettings({ code: 'A-001', name: '测试', unit: '07', level: '1', grade: '2' });
  assert.deepStrictEqual(outlineQuery.map((item) => item.name), ['KCH', 'KCM', 'KKDWDM', 'KCCCDM', 'KCJBDM', '*order']);
  assert.ok(outlineQuery.slice(0, 5).every((item) => item.builder === 'include' && item.builderList === 'cbl_String'));
  assert.deepStrictEqual(outlineQuery.slice(0, 5).map((item) => item.caption), ['课程代码', '课程名称', '开课单位', '课程层次', '课程级别']);
  assert.deepStrictEqual(t.courseOutlineQuerySettings({ name: '复变' }), [
    { name: 'KCM', caption: '课程名称', linkOpt: 'AND', builderList: 'cbl_String', builder: 'include', value: '复变' },
    { name: '*order', value: '+KCH', linkOpt: 'AND', builder: 'equal' }
  ]);
  assert.strictEqual(JSON.parse(t.courseOutlineListBody({ code: 'A-001' }, 3, 20).querySetting)[0].name, 'KCH');
  assert.notStrictEqual(t.courseOutlineKey({ KCH: 'A-001', BBWID: 'version-1', XNXQDM: '2025' }), t.courseOutlineKey({ KCH: 'A-001', BBWID: 'version-2', XNXQDM: '2025' }));
  const outlineExport = t.courseOutlineExportDocument({ key: 'A-001|version-1|2025', row: outlineSinglePayload.datas.cxkcxxx, endpoints: { 'cxkcxxx.do': { raw: outlineSinglePayload, records: outlineSingle.records } } });
  assert.strictEqual(outlineExport.schema, 'zhizhang-course-outline/v1');
  assert.strictEqual(outlineExport.endpoints['cxkcxxx.do'].raw.datas.cxkcxxx.MULTILINE, '第一行\n第二行');
  const rawEnvelope = { code: '0', data: { payload: { datas: { cxkcxxx: { KCH: 'A-001' } } }, trace: 'preserve' } };
  const normalizedEnvelope = t.courseOutlinePayloadFromResponse(rawEnvelope);
  const envelopeResult = t.courseOutlineEndpointResult('cxkcxxx.do', normalizedEnvelope, { raw: rawEnvelope });
  assert.strictEqual(envelopeResult.records[0].KCH, 'A-001');
  assert.deepStrictEqual(envelopeResult.raw, rawEnvelope);

  // The detail UI must be readable without exposing EMAP field names as the
  // primary labels. Technical codes remain available in a collapsed section
  // and in the untouched raw response/export.
  assert.strictEqual(t.courseOutlineFieldLabel('KCM'), '课程名称');
  assert.strictEqual(t.courseOutlineFieldLabel('KCFL1_DISPLAY'), '课程分类');
  assert.strictEqual(t.courseOutlineFieldLabel('XXKC'), '先修课程');
  assert.strictEqual(t.courseOutlineShapeLabel('paged'), '分页列表');
  assert.strictEqual(t.COURSE_OUTLINE_SECTION_DEFINITIONS[1].endpoint, 'cxkcdgxx.do');
  const readableOutline = t.renderCourseOutlineRecord({
    KCH: 'A1304000001', KCM: 'MATLAB语言与应用', XF: 1.75, XS: 32,
    KCCCDM: '02', KCCCDM_DISPLAY: '本科', KSLXDM: '02',
    SYXS: 8, NULL_FIELD: null, UNKNOWN_FIELD: '保留内容'
  });
  assert.match(readableOutline, /课程名称/);
  assert.match(readableOutline, /课程层次/);
  assert.match(readableOutline, /系统信息（2 项）/);
  assert.match(readableOutline, /补充信息（1 项）/);
  assert.match(readableOutline, /未填写信息（1 项）/);
  assert.doesNotMatch(readableOutline, /class="course-outline-field"><span>KCM<\/span>/);

  const compactBasicOutline = t.renderCourseOutlineBasicRecord({
    KCM: '模拟电子技术基础', KCH: 'A1307000063',
    KKDWDM: '13', KKDWDM_DISPLAY: '信息科学与工程学院',
    KSLXDM: '01', KSLXDM_DISPLAY: '考试', JYKKXQ: '3',
    KCFL1_DISPLAY: '理论课程', KCXZDM_DISPLAY: '专业核心',
    KCCCDM_DISPLAY: '本科', KCJBMC: '核心', SFWHCJGC: '否',
    XF: 3, XS: 48, KTJSXS: 48, SYXS: 0, SJIXS: 0, TLXS: 0,
    WID: 'record-1', BBWID: 'version-1'
  });
  assert.match(compactBasicOutline, /课程概况/);
  assert.match(compactBasicOutline, /课程属性/);
  assert.match(compactBasicOutline, /学分与学时/);
  assert.match(compactBasicOutline, /信息科学与工程学院/);
  assert.match(compactBasicOutline, /文化基础课程/);
  assert.match(compactBasicOutline, /系统信息（/);
  assert.doesNotMatch(compactBasicOutline, /class="course-outline-basic-value">13<\/div>/);
  assert.doesNotMatch(compactBasicOutline, /class="course-outline-basic-value">01<\/div>/);
  const compactBasicSection = t.renderCourseOutlineSection(
    { title: '基本信息', endpoint: 'cxkcxxx.do', hint: '课程基础字段' },
    { endpoints: { 'cxkcxxx.do': { status: 'success', shape: 'object', records: [{ KCM: '测试课程', XF: 2 }] } } }
  );
  assert.match(compactBasicSection, /course-outline-basic-record/);

  const teachingReferences = t.renderCourseOutlineRecord({
    KCH: 'A1308000022', KCM: '人工智能导论', WID: 'record-1', BBWID: 'version-1',
    SYZY: '自动化2025级、电气工程2025级',
    SFXYJC_DISPLAY: '否', SFXYJC: '0', XKKC: '人工智能数学基础',
    CKSJJXZY: '《机器学习》参考资料', QTSM: '无'
  }, { forceReadable: true, supplementalLabel: '教材参考信息' });
  assert.match(teachingReferences, /适用专业/);
  assert.match(teachingReferences, /是否需要先修课程/);
  assert.match(teachingReferences, /先修课程/);
  assert.match(teachingReferences, /课外参考书及资料/);
  assert.match(teachingReferences, /其他说明/);
  assert.match(teachingReferences, /系统信息（3 项）/);
  assert.doesNotMatch(teachingReferences, /补充信息（/);

  const realTeachingReferenceShape = t.renderCourseOutlineRecord({
    XXKC: '高等数学（一）、高等数学（二）',
    CKSJJXZY: '1.复变函数（第四版）\n2.积分变换',
    UNKNOWN_REFERENCE_FIELD: '课程先修信息',
    UNKNOWN_TEXTBOOK_FIELD: '复变函数与积分变换||2||978-7-03-054365-3||科学出版社||宋叔尼 张国伟 孙涛'
  }, { forceReadable: true, supplementalLabel: '教材参考信息', supplementalLabelResolver: t.courseOutlineTeachingReferenceSupplementalLabel });
  assert.match(realTeachingReferenceShape, /先修课程/);
  assert.match(realTeachingReferenceShape, /课外参考书及资料/);
  assert.match(realTeachingReferenceShape, /课程使用的教材/);
  assert.doesNotMatch(realTeachingReferenceShape, /教材参考信息 [12]/);

  // Curriculum-plan textbook lookup uses strict normalized matching, keeps
  // the original textbook text, and excludes prerequisites, extra references,
  // applicable-major metadata, and other system fields.
  assert.strictEqual(t.normalizeCourseOutlineCourseCode(' a - 001 '), 'A-001');
  assert.strictEqual(t.normalizeCourseOutlineCourseName('复变函数与积分变换（双语）'), '复变函数与积分变换(双语)');
  const curriculumCourseFixture = { code: 'A-001', name: '测试课程', credit: '2', semester: '1' };
  const codeCandidates = t.courseOutlineExactCodeCandidates([
    { KCH: ' a - 001 ', KCM: '测试课程', WID: 'one' },
    { KCH: 'A-0010', KCM: '测试课程', WID: 'two' },
    { KCH: 'A-001', KCM: '测试课程', WID: 'one' }
  ], curriculumCourseFixture);
  assert.strictEqual(codeCandidates.length, 1);
  assert.strictEqual(codeCandidates[0].code, 'A-001');
  const nameCandidates = t.courseOutlineExactNameCandidates([
    { KCH: 'A-001', KCM: '测试课程', WID: 'one' },
    { KCH: 'A-002', KCM: '测试课程（双语）', WID: 'two' },
    { KCH: 'A-003', KCM: '其他测试课程', WID: 'three' }
  ], curriculumCourseFixture);
  assert.strictEqual(nameCandidates.length, 1);
  assert.strictEqual(nameCandidates[0].name, '测试课程');
  const textbookItems = t.extractCourseOutlineTextbookItems([{
    KCH: 'A-001', KCM: '测试课程', WID: 'record',
    CKSJXZY: '教材名称||2||ISBN 978-7-03-000000-0||出版社||作者',
    CKSJJXZY: '课外参考书||出版社',
    XXKC: '高等数学',
    SYZY: '自动化',
    SFXYJC: '否',
    UNKNOWN_BOOK: '另一本教材（第二版）||出版社'
  }]);
  assert.strictEqual(textbookItems.length, 2);
  assert.ok(textbookItems.some((item) => item.rawText.includes('教材名称||2||ISBN')));
  assert.ok(textbookItems.some((item) => item.rawText.includes('另一本教材')));
  assert.ok(textbookItems.every((item) => !item.rawText.includes('课外参考书')));
  assert.strictEqual(t.courseOutlineTextbookFieldRole('ARBITRARY_FIELD', '普通课程说明', 1), '');
  const nestedTextbook = t.normalizeCourseOutlineEndpointPayload({
    code: '0',
    datas: { cxkcdgxx: JSON.stringify({ rows: [{ CKSJXZY: 'JSON书目||ISBN 1' }] }) }
  }, 'cxkcdgxx.do');
  assert.strictEqual(nestedTextbook.records.length, 1);
  assert.strictEqual(t.extractCourseOutlineTextbookItems(nestedTextbook.records)[0].rawText, 'JSON书目||ISBN 1');
  assert.match(t.renderCurriculumTextbookSection({ status: 'loading-code', candidates: [], items: [] }), /正在按课程代码查询/);
  assert.match(t.renderCurriculumTextbookSection({ status: 'choosing', candidates: [{ key: 'A|1', name: '测试课程', code: 'A-001' }], items: [] }), /选择此课程/);
  assert.match(t.renderCurriculumTextbookSection({ status: 'not-found', candidates: [], items: [] }), /课程大纲暂未收录此课程/);
  assert.match(t.renderCurriculumTextbookSection({ status: 'error', error: '教务系统登录已失效', candidates: [], items: [] }), /登录已失效/);
  assert.match(t.curriculumCourseDetailMarkup({ row: curriculumCourseFixture, textbook: { status: 'empty', candidates: [], items: [] } }), /课程使用教材/);

  // Exercise the real code-first request chain and the name-search fallback,
  // including the manual candidate selection path. The fake transport keeps
  // the test independent from the user's current WebVPN session.
  const savedTextbookDetail = t.state.curriculum.courseDetail;
  const savedTextbookView = t.state.view;
  const savedTextbookFetch = global.fetch;
  const textbookCalls = [];
  const textbookResponse = (payload) => ({
    ok: true, status: 200, url: 'https://webvpn.neu.edu.cn/test', redirected: false,
    headers: { get() { return 'application/json'; } },
    text: async () => JSON.stringify(payload)
  });
  global.fetch = async (url, options = {}) => {
    const pathname = new URL(String(url)).pathname;
    const form = new URLSearchParams(options.body?.toString() || '');
    const query = form.get('querySetting') ? JSON.parse(form.get('querySetting')) : [];
    const code = query.find((item) => item.name === 'KCH')?.value || '';
    textbookCalls.push({ pathname, code });
    if (pathname.endsWith('/cxlb.do')) {
      if (code) return textbookResponse({ code: '0', datas: { cxlb: { rows: [{ KCH: 'A-001', KCM: '测试课程', WID: 'outline-code' }] } } });
      return textbookResponse({ code: '0', datas: { cxlb: { rows: [
        { KCH: 'A-001', KCM: '测试课程', WID: 'outline-name-1' },
        { KCH: 'A-002', KCM: '测试课程', WID: 'outline-name-2' }
      ] } } });
    }
    if (pathname.endsWith('/cxkcdgxx.do')) {
      return textbookResponse({ code: '0', datas: { cxkcdgxx: { CKSJXZY: '教材名称||2||ISBN 1||出版社||作者' } } });
    }
    throw new Error(`unexpected textbook path: ${pathname}`);
  };
  try {
    t.state.view = 'curriculum';
    const codeDetail = { row: curriculumCourseFixture, textbook: t.curriculumTextbookState(curriculumCourseFixture) };
    t.state.curriculum.courseDetail = codeDetail;
    await t.loadCurriculumCourseTextbook(codeDetail, { force: true, timeoutMs: 1000 });
    assert.strictEqual(codeDetail.textbook.status, 'success');
    assert.strictEqual(codeDetail.textbook.lookupMode, 'code');
    assert.strictEqual(codeDetail.textbook.items[0].rawText, '教材名称||2||ISBN 1||出版社||作者');
    assert.deepStrictEqual(textbookCalls.map((call) => call.pathname.split('/').pop()), ['cxlb.do', 'cxkcdgxx.do']);

    textbookCalls.length = 0;
    const fallbackCourse = { code: 'A-404', name: '测试课程', credit: '2', semester: '1' };
    const fallbackDetail = { row: fallbackCourse, textbook: t.curriculumTextbookState(fallbackCourse) };
    t.state.curriculum.courseDetail = fallbackDetail;
    await t.loadCurriculumCourseTextbook(fallbackDetail, { force: true, timeoutMs: 1000 });
    assert.strictEqual(fallbackDetail.textbook.status, 'choosing');
    assert.strictEqual(fallbackDetail.textbook.candidates.length, 2);
    await t.selectCurriculumTextbookCandidate(fallbackDetail.textbook.candidates[1].key);
    assert.strictEqual(fallbackDetail.textbook.status, 'success');
    assert.strictEqual(fallbackDetail.textbook.lookupMode, 'manual');
  } finally {
    global.fetch = savedTextbookFetch;
    t.state.curriculum.courseDetail = savedTextbookDetail;
    t.state.view = savedTextbookView;
  }

  const gradingMethod = t.renderCourseOutlineRecord({ KCCJPDFF: '平时成绩30%＋期末成绩70%', KSLXDM: '02' }, { forceReadable: true, keepTechnicalCollapsed: false });
  assert.match(gradingMethod, /课程成绩评定方法/);
  assert.doesNotMatch(gradingMethod, /系统信息（/);

  // Input sanitization and strict calendar validation.
  assert.strictEqual(t.escapeHtml('<img src=x onerror=1>'), '&lt;img src=x onerror=1&gt;');
  assert.strictEqual(t.parseExamDate('2026-02-31'), null);
  assert.strictEqual(t.parseExamDate('2025-13-01'), null);
  assert.deepStrictEqual(t.parseExamDate('2026-02-28'), {
    year: 2026, month: 2, day: 28, dateKey: '2026-02-28', timestamp: new Date(2026, 1, 28).getTime()
  });
  assert.strictEqual(t.normalizeCalendarDate('2026-02-30'), null);

  // Academic-term defaults must follow the current-term marker/value returned
  // by the school system; a plain term list without a marker must not make the
  // first row look current just because of array order.
  const detectedTerms = [
    { code: '2025-2026-1', name: '2025-2026学年秋季学期' },
    { code: '2025-2026-2', name: '2025-2026学年春季学期' },
    { code: '2026-2027-1', name: '2026-2027学年秋季学期' }
  ];
  assert.strictEqual(t.officialCurrentTermCode({ XNXQDM: '2026-2027-1' }, detectedTerms), '2026-2027-1');
  assert.strictEqual(t.officialCurrentTermCode({ currentTerm: '2025-2026学年春季学期' }, detectedTerms), '2025-2026-2');
  assert.strictEqual(t.findExplicitTermCode({ datas: detectedTerms }, detectedTerms), '');
  assert.strictEqual(t.findExplicitTermCode({ datas: [{ XNXQDM: '2025-2026-1', isCurrent: false }, { XNXQDM: '2026-2027-1', isCurrent: true }] }, detectedTerms), '2026-2027-1');
  assert.strictEqual(t.chooseCurrentTerm(detectedTerms, [{ currentTermCode: '2025-2026-2' }]).code, '2025-2026-2');

  // Every default that means “current term” reads one persisted preference.
  // A page-level query selection becomes independent after the user touches it.
  const savedCurrentTermFixture = {
    terms: t.state.terms,
    allTerms: t.state.allTerms,
    termCode: t.state.termCode,
    allTermCode: t.state.allTermCode,
    termSelectionTouched: t.state.termSelectionTouched,
    allTermSelectionTouched: t.state.allTermSelectionTouched,
    currentTerm: { ...t.state.currentTerm }
  };
  t.state.terms = detectedTerms;
  t.state.allTerms = detectedTerms.slice();
  Object.assign(t.state.currentTerm, { mode: 'auto', overrideCode: '', detectedCode: '2025-2026-2', detectedSource: '教务系统' });
  assert.strictEqual(t.configuredCurrentTermCode(), '2025-2026-2');
  assert.strictEqual(t.currentTermCodeFor(detectedTerms), '2025-2026-2');
  t.state.termSelectionTouched = false;
  t.state.allTermSelectionTouched = false;
  t.applyCurrentTermDefaults();
  assert.strictEqual(t.state.termCode, '2025-2026-2');
  assert.strictEqual(t.state.allTermCode, '2025-2026-2');
  Object.assign(t.state.currentTerm, { mode: 'manual', overrideCode: '2026-2027-1' });
  t.applyCurrentTermDefaults();
  assert.strictEqual(t.state.termCode, '2026-2027-1');
  assert.strictEqual(t.state.allTermCode, '2026-2027-1');
  t.state.termSelectionTouched = true;
  t.state.allTermSelectionTouched = true;
  t.state.termCode = '2025-2026-1';
  t.state.allTermCode = '2025-2026-2';
  t.applyCurrentTermDefaults();
  assert.strictEqual(t.state.termCode, '2025-2026-1');
  assert.strictEqual(t.state.allTermCode, '2025-2026-2');
  // New local entries follow the central current term, not a historical term
  // currently selected only for browsing.
  assert.strictEqual(t.localScheduleDraftFromItem(null, 'course').termCode, '2026-2027-1');
  const currentTermSettingsMarkup = t.renderSettings();
  assert.ok(currentTermSettingsMarkup.includes('id="currentTermSelect"'));
  assert.ok(currentTermSettingsMarkup.includes('data-action="sync-current-term"'));
  assert.ok(currentTermSettingsMarkup.includes('各查询页仍可临时切换其他学期'));
  t.state.terms = savedCurrentTermFixture.terms;
  t.state.allTerms = savedCurrentTermFixture.allTerms;
  t.state.termCode = savedCurrentTermFixture.termCode;
  t.state.allTermCode = savedCurrentTermFixture.allTermCode;
  t.state.termSelectionTouched = savedCurrentTermFixture.termSelectionTouched;
  t.state.allTermSelectionTouched = savedCurrentTermFixture.allTermSelectionTouched;
  t.state.currentTerm = savedCurrentTermFixture.currentTerm;

  // New-score alerts are isolated by student and term. The first visit seeds a
  // baseline without alerting, while a later network-only row is queued only
  // when the user is actually on the matching score page.
  const savedScoreReminderFixture = {
    studentId: t.state.studentId,
    termCode: t.state.termCode,
    view: t.state.view,
    loading: t.state.loading,
    terms: t.state.terms,
    scores: t.state.data.scores,
    pendingByScope: t.state.scoreReminder.pendingByScope
  };
  const oldScore = { detailId: 'score-old', code: 'A1001', name: '高等数学', credit: '5', score: '88', gpa: '3.7', status: '已通过' };
  const newScore = { detailId: 'score-new', code: 'A1002', name: '大学物理', credit: '4', score: '95', gpa: '4.5', status: '已通过' };
  t.state.studentId = '20250001';
  t.state.termCode = '2025-2026-2';
  t.state.view = 'scores';
  t.state.loading = false;
  t.state.terms = [{ code: '2025-2026-2', name: '2025-2026学年春季学期' }, { code: '2024-2025-1', name: '2024-2025学年秋季学期' }];
  t.state.scoreReminder.pendingByScope = {};
  assert.deepStrictEqual(t.queueNewScoreReminder('2025-2026-2', [oldScore]), []);
  assert.strictEqual(t.currentScoreReminder(), null);
  assert.deepStrictEqual(t.queueNewScoreReminder('2025-2026-2', [oldScore, newScore], [oldScore]), [newScore]);
  assert.strictEqual(t.currentScoreReminder().rows.length, 1);
  assert.ok(t.renderNewScoreReminderModal().includes('有新成绩了'));
  assert.ok(t.renderNewScoreReminderModal().includes('大学物理'));
  t.state.data.scores = [oldScore, newScore];
  t.acknowledgeCurrentScoreReminder();
  assert.strictEqual(t.currentScoreReminder(), null);
  assert.deepStrictEqual(t.queueNewScoreReminder('2025-2026-2', [oldScore, newScore], [oldScore]), []);
  const currentTermKey = t.scoreReminderStorageKey('2025-2026-2', '20250001');
  const historicalTermKey = t.scoreReminderStorageKey('2024-2025-1', '20250001');
  assert.notStrictEqual(currentTermKey, historicalTermKey);
  t.state.termCode = '2024-2025-1';
  assert.deepStrictEqual(t.queueNewScoreReminder('2024-2025-1', [oldScore, newScore], []), []);
  assert.strictEqual(t.currentScoreReminder(), null);
  // A pending result from another term must remain invisible after switching.
  t.state.termCode = '2025-2026-2';
  const thirdScore = { detailId: 'score-third', code: 'A1003', name: '程序设计', credit: '3', score: '91', gpa: '4.1', status: '已通过' };
  t.queueNewScoreReminder('2025-2026-2', [oldScore, newScore, thirdScore], [oldScore, newScore]);
  assert.strictEqual(t.currentScoreReminder().rows[0].name, '程序设计');
  t.state.termCode = '2024-2025-1';
  assert.strictEqual(t.currentScoreReminder(), null);
  t.state.studentId = savedScoreReminderFixture.studentId;
  t.state.termCode = savedScoreReminderFixture.termCode;
  t.state.view = savedScoreReminderFixture.view;
  t.state.loading = savedScoreReminderFixture.loading;
  t.state.terms = savedScoreReminderFixture.terms;
  t.state.data.scores = savedScoreReminderFixture.scores;
  t.state.scoreReminder.pendingByScope = savedScoreReminderFixture.pendingByScope;

  // Course row GPA fallback & meta formatting + reminder persistence while refreshing
  assert.strictEqual(t.estimateNeuCourseGpa('98'), '4.8');
  assert.strictEqual(t.estimateNeuCourseGpa('90'), '4.0');
  assert.strictEqual(t.estimateNeuCourseGpa('55'), '0.0');
  assert.strictEqual(t.estimateNeuCourseGpa('合格'), '');
  const homeOnlyRow = { KCM: '复变函数与积分变换', XF: '2.5', XSZCJ: '98' };
  const enrichedRows = t.reconcileTermScoreRows(
    '2026-2027-1',
    [],
    [homeOnlyRow],
    [],
    [],
    [{ name: '复变函数与积分变换', code: 'A1023', credit: '2.5', nature: '必修' }],
    {}
  );
  assert.strictEqual(enrichedRows.length, 1);
  assert.strictEqual(enrichedRows[0].gpa, '4.8');
  assert.strictEqual(enrichedRows[0].gpaEstimated, true);
  assert.strictEqual(enrichedRows[0].nature, '必修');

  const savedScoresFixture2 = { view: t.state.view, loading: t.state.loading, termCode: t.state.termCode, studentId: t.state.studentId, scores: t.state.data.scores, pending: t.state.scoreReminder.pendingByScope };
  t.state.view = 'scores';
  t.state.termCode = '2026-2027-1';
  t.state.studentId = '20250001';
  t.state.data.scores = enrichedRows;
  t.state.filters.scores = '';
  const scoresHtml = t.renderScores();
  assert.ok(scoresHtml.includes('2.5 学分 · 绩点 4.8 · 必修'), 'mobile score row renders GPA and course nature cleanly');
  assert.ok(!scoresHtml.includes('绩点 —'), 'score card never shows placeholder GPA for numeric score');
  assert.ok(!scoresHtml.includes('· —'), 'score card never renders trailing placeholder dash');

  // Reminder modal remains visible even while loading=true triggers renderRefreshProgress()
  t.state.loading = true;
  t.state.scoreReminder.pendingByScope = {};
  const reminderScope = t.scoreReminderStorageKey('2026-2027-1', '20250001');
  t.queueNewScoreReminder('2026-2027-1', enrichedRows, [{ name: '旧课程', code: 'X1', credit: '2', score: '85', gpa: '3.5' }]);
  const activeReminder = t.currentScoreReminder();
  assert.ok(activeReminder && activeReminder.rows.length === 1, 'currentScoreReminder persists during background refresh when scores already exist');
  assert.ok(reminderScope);
  t.state.view = savedScoresFixture2.view;
  t.state.loading = savedScoresFixture2.loading;
  t.state.termCode = savedScoresFixture2.termCode;
  t.state.studentId = savedScoresFixture2.studentId;
  t.state.data.scores = savedScoresFixture2.scores;
  t.state.scoreReminder.pendingByScope = savedScoresFixture2.pending;

  // Exam mapping & merging: extract examSlot/session and seat ZWH, mark
  // notArranged entries as unarranged (ignoring internal KSRQ), deduplicate
  // scheduled sources, and drop unarranged once scheduled.
  const mappedHomeExam = t.mapExam({
    taskId: 'task-1',
    courseName: '复变函数与积分变换',
    courseNo: 'A1501000080',
    examPlace: '冶金馆中心考场4',
    examSeatNo: '3',
    examTimeDescription: '2026年10月29日 14:00-15:00(星期四第4场)',
    examDate: '2026-10-29 00:00:00',
    teachers: '袁媛',
    examType: '期末考试'
  });
  assert.strictEqual(mappedHomeExam.examSlot, '第4场');
  assert.strictEqual(mappedHomeExam.session, '第4场');
  assert.strictEqual(mappedHomeExam.seat, '3');
  assert.strictEqual(mappedHomeExam.unarranged, false);

  const mappedUnarrangedExam = t.mapExam({
    KSRWID: 'task-unarr',
    KCM: '模拟电子技术基础',
    KCH: 'A1307000063',
    KSRQ: '2026-12-28',
    SKJS: '田亚男,沈鸿媛',
    KSLXDM_DISPLAY: '期末考试'
  }, { unarranged: true });
  assert.strictEqual(mappedUnarrangedExam.unarranged, true);
  assert.strictEqual(mappedUnarrangedExam.status, '未排考');
  assert.strictEqual(mappedUnarrangedExam.dateKey, '');
  assert.strictEqual(mappedUnarrangedExam.date, '未排考');

  const mergedExams = t.mergeExamSources(
    [{
      taskId: 'task-1',
      courseName: '复变函数与积分变换',
      courseNo: 'A1501000080',
      examPlace: '冶金馆中心考场4',
      examSeatNo: '3',
      examTimeDescription: '2026年10月29日 14:00-15:00(星期四第4场)',
      examDate: '2026-10-29 00:00:00',
      teachers: '袁媛',
      examType: '期末考试'
    }],
    {
      datas: {
        queryMyExamArrangeMent: {
          arranged: [{
            KSRWID: 'task-1',
            KCM: '复变函数与积分变换',
            KCH: 'A1501000080',
            JASMC: '冶金馆中心考场4',
            ZWH: 3,
            KSRQ: '2026-10-29',
            KSSJ: '14:00',
            JSSJ: '15:00',
            KSSJMS: '2026年10月29日 14:00-15:00(星期四第4场)',
            SKJS: '袁媛',
            KSLXDM_DISPLAY: '期末考试'
          }],
          notArranged: [{
            KSRWID: 'task-unarr',
            KCM: '模拟电子技术基础',
            KCH: 'A1307000063',
            KSRQ: '2026-12-28',
            SKJS: '田亚男,沈鸿媛',
            KSLXDM_DISPLAY: '期末考试'
          }]
        }
      }
    },
    null,
    true
  );
  assert.strictEqual(mergedExams.length, 2);
  assert.strictEqual(mergedExams[0].examSlot, '第4场');
  assert.strictEqual(mergedExams[1].unarranged, true);

  // Once task-unarr appears in scheduled exams, the duplicate unarranged copy is dropped.
  const promotedExams = t.mergeExamSources(
    [{
      taskId: 'task-unarr',
      courseName: '模拟电子技术基础',
      courseNo: 'A1307000063',
      examPlace: '大成101',
      examSeatNo: '12',
      examTimeDescription: '2026年12月28日 09:00-11:00(星期一第1场)',
      examDate: '2026-12-28 00:00:00',
      teachers: '田亚男,沈鸿媛',
      examType: '期末考试'
    }],
    {
      datas: {
        queryMyExamArrangeMent: {
          arranged: [],
          notArranged: [{
            KSRWID: 'task-unarr',
            KCM: '模拟电子技术基础',
            KCH: 'A1307000063',
            KSRQ: '2026-12-28',
            SKJS: '田亚男,沈鸿媛',
            KSLXDM_DISPLAY: '期末考试'
          }]
        }
      }
    },
    null,
    true
  );
  assert.strictEqual(promotedExams.length, 1);
  assert.strictEqual(promotedExams[0].unarranged, false);

  // New-exam alerts mirror score alerts: per student × term isolation, silent
  // initial baseline, alerts on new exams or unarranged -> scheduled transition,
  // and ignores countdown/examSlot differences on pre-upgrade cached entries.
  const savedExamReminderFixture = {
    studentId: t.state.studentId,
    termCode: t.state.termCode,
    view: t.state.view,
    loading: t.state.loading,
    terms: t.state.terms,
    exams: t.state.data.exams,
    pendingByScope: t.state.examReminder.pendingByScope
  };
  const oldExam = t.mapExam({
    taskId: 'exam-old',
    courseName: '高等数学',
    courseNo: 'A1001',
    examPlace: '教101',
    examSeatNo: '10',
    examTimeDescription: '2027年01月05日 09:00-11:00(星期二第1场)',
    examDate: '2027-01-05 00:00:00',
    examType: '期末考试'
  });
  const newScheduledExam = t.mapExam({
    taskId: 'exam-new',
    courseName: '大学物理',
    courseNo: 'A1002',
    examPlace: '教202',
    examSeatNo: '25',
    examTimeDescription: '2027年01月08日 14:00-16:00(星期五第4场)',
    examDate: '2027-01-08 00:00:00',
    examType: '期末考试'
  });
  const unarrExam = t.mapExam({
    KSRWID: 'exam-unarr',
    KCM: '模拟电子技术基础',
    KCH: 'A1307000063',
    KSLXDM_DISPLAY: '期末考试'
  }, { unarranged: true });
  const unarrPromotedExam = t.mapExam({
    taskId: 'exam-unarr',
    courseName: '模拟电子技术基础',
    courseNo: 'A1307000063',
    examPlace: '大成201',
    examSeatNo: '18',
    examTimeDescription: '2027年01月10日 09:00-11:00(星期日第1场)',
    examDate: '2027-01-10 00:00:00',
    examType: '期末考试'
  });
  t.state.studentId = '20250001';
  t.state.termCode = '2026-2027-1';
  t.state.view = 'exams';
  t.state.loading = false;
  t.state.terms = [{ code: '2026-2027-1', name: '2026-2027学年秋季学期' }, { code: '2025-2026-1', name: '2025-2026学年秋季学期' }];
  t.state.examReminder.pendingByScope = {};
  // Silent initial snapshot without cache.
  assert.deepStrictEqual(t.queueNewExamReminder('2026-2027-1', [oldExam]), []);
  assert.strictEqual(t.currentExamReminder(), null);
  // Pre-upgrade cache lacking examSlot/session must not trigger false alert.
  const preUpgradeExam = { ...oldExam, examSlot: '', session: '', countdown: '距考试 99 天' };
  assert.strictEqual(
    t.examReminderFingerprint(preUpgradeExam, '2026-2027-1'),
    t.examReminderFingerprint(oldExam, '2026-2027-1')
  );
  // New scheduled exam triggers modal.
  assert.deepStrictEqual(t.queueNewExamReminder('2026-2027-1', [oldExam, newScheduledExam], [oldExam]), [newScheduledExam]);
  assert.strictEqual(t.currentExamReminder().rows.length, 1);
  assert.ok(t.renderNewExamReminderModal().includes('有新考试安排'));
  assert.ok(t.renderNewExamReminderModal().includes('大学物理'));
  t.state.data.exams = [oldExam, newScheduledExam];
  t.acknowledgeCurrentExamReminder();
  assert.strictEqual(t.currentExamReminder(), null);
  assert.deepStrictEqual(t.queueNewExamReminder('2026-2027-1', [oldExam, newScheduledExam], [oldExam]), []);
  // Unarranged exam appearing triggers reminder, and transitioning to scheduled triggers again.
  assert.deepStrictEqual(t.queueNewExamReminder('2026-2027-1', [oldExam, newScheduledExam, unarrExam], [oldExam, newScheduledExam]), [unarrExam]);
  assert.ok(t.renderNewExamReminderModal().includes('未排考'));
  t.state.data.exams = [oldExam, newScheduledExam, unarrExam];
  t.acknowledgeCurrentExamReminder();
  assert.deepStrictEqual(t.queueNewExamReminder('2026-2027-1', [oldExam, newScheduledExam, unarrPromotedExam], [oldExam, newScheduledExam, unarrExam]), [unarrPromotedExam]);
  assert.strictEqual(t.currentExamReminder().rows[0].name, '模拟电子技术基础');
  t.state.data.exams = [oldExam, newScheduledExam, unarrPromotedExam];
  t.acknowledgeCurrentExamReminder();
  // Historical term with no baseline or cache seeds silently.
  assert.notStrictEqual(t.examReminderStorageKey('2026-2027-1', '20250001'), t.examReminderStorageKey('2025-2026-1', '20250001'));
  t.state.termCode = '2025-2026-1';
  assert.deepStrictEqual(t.queueNewExamReminder('2025-2026-1', [oldExam, newScheduledExam], []), []);
  assert.strictEqual(t.currentExamReminder(), null);
  t.state.studentId = savedExamReminderFixture.studentId;
  t.state.termCode = savedExamReminderFixture.termCode;
  t.state.view = savedExamReminderFixture.view;
  t.state.loading = savedExamReminderFixture.loading;
  t.state.terms = savedExamReminderFixture.terms;
  t.state.data.exams = savedExamReminderFixture.exams;
  t.state.examReminder.pendingByScope = savedExamReminderFixture.pendingByScope;

  // Configured first-week Sunday drives only the personal schedule default.
  const today = new Date();
  const firstWeekSunday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay());
  const firstWeekText = `${firstWeekSunday.getFullYear()}-${String(firstWeekSunday.getMonth() + 1).padStart(2, '0')}-${String(firstWeekSunday.getDate()).padStart(2, '0')}`;
  t.state.calendar.firstWeekStart = firstWeekText;
  assert.strictEqual(t.currentAcademicWeekNumber(), 1);
  assert.strictEqual(t.defaultPersonalScheduleWeek(), '1');
  t.state.scheduleWeek.personal = '';
  assert.strictEqual(t.scheduleWeekValue('personal'), '1');
  assert.strictEqual(t.scheduleWeekValue('all-detail'), 'all');
  t.state.scheduleWeek.personal = 'all';
  assert.strictEqual(t.scheduleWeekValue('personal'), 'all');
  t.state.scheduleWeek.personal = '';
  assert.strictEqual(t.scheduleWeekValue('personal'), '1');
  t.state.calendar.firstWeekStart = '';
  assert.strictEqual(t.defaultPersonalScheduleWeek(), 'all');

  // A selected week shows the real Sunday-first dates in the grid header.
  // February 29 verifies that the calculation follows leap-year calendar days.
  t.state.calendar.firstWeekStart = '2024-02-25';
  t.state.scheduleWeek.personal = '1';
  const leapDay = t.scheduleWeekDateForDay('1', 4);
  assert.deepStrictEqual([leapDay.getFullYear(), leapDay.getMonth() + 1, leapDay.getDate()], [2024, 2, 29]);
  const leapWeekGrid = t.renderScheduleGrid([
    { name: '闰年课程', weekday: '星期四', weeks: '1周', section: '第1-2节' }
  ], 'personal');
  assert.ok(leapWeekGrid.includes('周四</span><small class="schedule-day-date">2月29日'));
  t.state.scheduleWeek.personal = 'all';
  const allWeeksGrid = t.renderScheduleGrid([
    { name: '整学期课程', weekday: '星期四', weeks: '1-16周', section: '第1-2节' }
  ], 'personal');
  assert.strictEqual(allWeeksGrid.includes('schedule-day-date'), false);

  // The fixed section column follows the selected campus timetable, and a
  // horizontal swipe is only a week-switch candidate when it is dominant.
  const savedScheduleCampus = t.state.campus.code;
  t.state.campus.code = 'nanhu';
  assert.strictEqual(t.scheduleSectionClockText(1), '08:00-08:45');
  assert.strictEqual(t.scheduleSectionClockText(5), '14:00-14:45');
  t.state.campus.code = 'hunnan';
  assert.strictEqual(t.scheduleSectionClockText(1), '08:30-09:15');
  const scheduleGridWithTimes = t.renderScheduleGrid([
    { name: '校区时间课程', weekday: '星期一', weeks: '1周', section: '第1-2节' }
  ], 'personal');
  assert.ok(scheduleGridWithTimes.includes('schedule-section-label-with-time'));
  assert.ok(scheduleGridWithTimes.includes('08:30-09:15'));
  assert.ok(scheduleGridWithTimes.includes('data-schedule-scope="personal"'));
  assert.strictEqual(t.scheduleGridSwipeDirection(-80, 10), 'next');
  assert.strictEqual(t.scheduleGridSwipeDirection(80, 10), 'previous');
  assert.strictEqual(t.scheduleGridSwipeDirection(10, 80), '');
  {
    const savedWeek = t.state.scheduleWeek.personal;
    const savedCourses = t.state.data.courses;
    t.state.data.courses = [{ name: '滑动测试', code: 'SWIPE', courseRecordVersion: 1, weeks: '1-8周', weekday: '周一', section: '第1-2节' }];
    t.state.scheduleWeek.personal = '2';
    const grid = { dataset: { scheduleScope: 'personal' }, scrollWidth: 360, clientWidth: 360,
      scrollLeft: 0, classList: { contains: name => name === 'density-overview' } };
    const swipe = (x, y = 0) => {
      t.handleScheduleGridTouchStart({ target: { closest: () => grid }, touches: [{ clientX: 200, clientY: 200 }] });
      t.handleScheduleGridTouchEnd({ changedTouches: [{ clientX: 200 + x, clientY: 200 + y }] });
    };
    swipe(90);
    assert.strictEqual(t.state.scheduleWeek.personal, '1', 'compact grid swipes without horizontal overflow');
    swipe(-90);
    assert.strictEqual(t.state.scheduleWeek.personal, '2');
    swipe(0, 90);
    assert.strictEqual(t.state.scheduleWeek.personal, '2', 'vertical scroll does not switch week');
    swipe(15);
    assert.strictEqual(t.state.scheduleWeek.personal, '2', 'small movement does not switch week');
    grid.classList.contains = () => false;
    swipe(90);
    assert.strictEqual(t.state.scheduleWeek.personal, '2', 'readable mode retains its edge-scroll behavior');
    grid.scrollWidth = 1000;
    swipe(90);
    assert.strictEqual(t.state.scheduleWeek.personal, '2', 'first edge swipe arms only');
    swipe(90);
    assert.strictEqual(t.state.scheduleWeek.personal, '1');
    t.state.scheduleWeek.personal = savedWeek;
    t.state.data.courses = savedCourses;
  }
  t.state.campus.code = savedScheduleCampus;
  t.state.calendar.firstWeekStart = '';
  t.state.scheduleWeek.personal = '';

  // Existing schedule parsing behavior remains intact.
  assert.deepStrictEqual(t.parseSectionRange('第5-8节'), { start: 5, end: 8 });
  assert.deepStrictEqual([...t.courseWeekNumbers({ weeks: '1-8周（单）、2-8周（双）' })].sort((a,b)=>a-b), [1,2,3,4,5,6,7,8]);
  const mapped = t.mapCourse({
    KCM: '电路原理', KCH: 'A123456', SKZC: '1-16周', SKXQMC: '星期二', JC: '5-8',
    SKJS: '张老师', JASMC: '信息楼101', XF: '4', KCXZDM_DISPLAY: '必修', KSLXDM_DISPLAY: '考试'
  });
  assert.strictEqual(mapped.name, '电路原理');
  assert.strictEqual(mapped.weekday, '星期二');
  assert.strictEqual(mapped.section, '第5-8节');
  assert.strictEqual(mapped.requirement, '必修');
  assert.strictEqual(mapped.assessment, '考试课');

  // School rows that only expose section numbers use the campus timetable.
  // A location-specific campus wins over the default, while an explicit clock
  // from the school always remains the highest-priority source.
  const savedCampusFixture = { ...t.state.campus };
  const savedCampusCalendarStart = t.state.calendar.firstWeekStart;
  t.state.campus.code = 'hunnan';
  const hunnanMorning = t.localScheduleClockRange({ section: '第3-4节', location: '' });
  assert.deepStrictEqual([hunnanMorning.startText, hunnanMorning.endText, hunnanMorning.source], ['10:30', '12:10', 'campus-period']);
  const nanhuByLocation = t.localScheduleClockRange({ section: '第3-4节', location: '南湖校区 逸201' });
  assert.deepStrictEqual([nanhuByLocation.startText, nanhuByLocation.endText, nanhuByLocation.campusCode], ['10:00', '11:40', 'nanhu']);
  const sharedEvening = t.localScheduleClockRange({ section: '第9-10节', location: '' });
  assert.deepStrictEqual([sharedEvening.startText, sharedEvening.endText], ['18:30', '20:10']);
  const explicitSchoolTime = t.localScheduleClockRange({ section: '第3-4节', time: '08:05-09:35', location: '浑南校区' });
  assert.deepStrictEqual([explicitSchoolTime.startText, explicitSchoolTime.endText, explicitSchoolTime.source], ['08:05', '09:35', 'explicit']);

  // At noon an evening class must be "next", not "ended". Without a campus
  // and without a location, the safe state is time-unknown and the timetable
  // entry prompt must be shown rather than guessing.
  t.state.calendar.firstWeekStart = '2026-08-09';
  const eveningOnly = [{ name: '复变函数与积分变换', weekday: '星期四', weeks: '2周', section: '第9-10节', location: '' }];
  const noon = new Date(2026, 7, 20, 12, 30, 0);
  t.state.campus.code = 'nanhu';
  assert.strictEqual(t.overviewNextCourse(eveningOnly, noon).state, 'next');
  assert.strictEqual(t.overviewNextCourse(eveningOnly, noon).until, 360);
  t.state.campus.code = '';
  assert.strictEqual(t.overviewNextCourse(eveningOnly, noon).state, 'time-unknown');
  t.prepareCampusPromptForPersonalView('personal', 'overview');
  assert.strictEqual(t.state.campus.promptOpen, true);
  assert.ok(t.renderCampusPromptModal().includes('请先选择默认校区'));
  assert.ok(t.renderCampusPromptModal().includes('id="campusPromptSelect"'));
  const campusSettingsMarkup = t.renderSettings();
  assert.ok(campusSettingsMarkup.includes('id="campusSettingSelect"'));
  assert.ok(campusSettingsMarkup.includes('南湖早课 08:00'));
  assert.ok(campusSettingsMarkup.includes('浑南早课 08:30'));
  t.state.campus = savedCampusFixture;
  t.state.calendar.firstWeekStart = savedCampusCalendarStart;

  // The personal grid can return multiple weekday/section segments inside one
  // classDateAndPlace string. Every segment must become an independent grid
  // record; otherwise the second meeting silently disappears.
  const multiDayGridRaw = {
    courseName: '人工智能导论',
    classId: 'A117877',
    courseNo: 'A1308000022',
    classDateAndPlace: '10-17周[理论]/星期三/第一节-第二节/郭世毅[主讲]，10-17周[理论]/星期五/第五节-第六节/郭世毅[主讲]'
  };
  assert.deepStrictEqual(t.splitScheduleSegments(multiDayGridRaw.classDateAndPlace), [
    '10-17周[理论]/星期三/第一节-第二节/郭世毅[主讲]',
    '10-17周[理论]/星期五/第五节-第六节/郭世毅[主讲]'
  ]);
  const expandedGrid = t.expandMappedCourse(t.mapCourse(multiDayGridRaw));
  assert.strictEqual(expandedGrid.length, 2);
  assert.deepStrictEqual(expandedGrid.map((course) => [course.weekday, course.section]), [
    ['星期三', '第1-2节'],
    ['星期五', '第5-6节']
  ]);
  const mergedMultiDayGrid = t.mergeCourseSources([], [multiDayGridRaw]);
  assert.strictEqual(mergedMultiDayGrid.length, 2);
  const mergedWithList = t.mergeCourseSources([
    { courseName: '人工智能导论', courseNo: 'A1308000022', weeks: '10-17周', weekday: '星期三', section: '第1-2节' }
  ], [multiDayGridRaw]);
  assert.strictEqual(mergedWithList.length, 2);
  assert.ok(t.renderScheduleGrid(mergedWithList, 'personal').includes('星期五'));

  // Real personal-schedule payloads can contain four independent placements
  // for one course.  The first two are weeks 1-2 in 教307/逸405; the latter
  // two are weeks 3-8 and 10-13 in 大成313.  Commas inside the week list and
  // commas between teachers must not change the four-segment boundary.
  const realAnalogCircuitDetail = '1-2周[理论]/星期五/第三节-第四节/田亚男[主讲],沈鸿媛[主讲]/教307，1-2周[理论]/星期三/第三节-第四节/田亚男[主讲],沈鸿媛[主讲]/逸405，3-8周,10-13周[理论]/星期五/第三节-第四节/田亚男[主讲],沈鸿媛[主讲]/大成313，3-8周,10-13周[理论]/星期三/第三节-第四节/田亚男[主讲],沈鸿媛[主讲]/大成313';
  const realAnalogCircuitRaw = { courseName: '模拟电子技术基础', courseNo: 'A1307000063', classDateAndPlace: realAnalogCircuitDetail };
  assert.strictEqual(t.splitScheduleSegments(realAnalogCircuitDetail).length, 4);
  const realAnalogCircuitExpanded = t.expandMappedCourse(t.mapCourse(realAnalogCircuitRaw));
  assert.strictEqual(realAnalogCircuitExpanded.length, 4);
  assert.deepStrictEqual(realAnalogCircuitExpanded.map((course) => [course.weeks, course.weekday, course.section, course.location]), [
    ['1-2周', '星期五', '第3-4节', '教307'],
    ['1-2周', '星期三', '第3-4节', '逸405'],
    ['3-8周、10-13周', '星期五', '第3-4节', '大成313'],
    ['3-8周、10-13周', '星期三', '第3-4节', '大成313']
  ]);
  assert.deepStrictEqual([...t.courseWeekNumbers(realAnalogCircuitExpanded[2])], [3, 4, 5, 6, 7, 8, 10, 11, 12, 13]);

  // Older payloads sometimes omit the repeated week or weekday after the
  // first slash-delimited placement. The parser must inherit only the
  // missing structural field, while still creating a separate arrangement.
  const omittedWeekdayDetail = '1-2周[理论]/星期五/第三节-第四节/张三[主讲]/教307，星期三/第一节-第二节/张三[主讲]/教308';
  assert.strictEqual(t.splitScheduleSegments(omittedWeekdayDetail).length, 2);
  const omittedWeekdayExpanded = t.expandMappedCourse(t.mapCourse({
    courseName: '省略字段课程', courseNo: 'OMIT-001', classDateAndPlace: omittedWeekdayDetail
  }));
  assert.deepStrictEqual(omittedWeekdayExpanded.map((course) => [course.weeks, course.weekday, course.section, course.location]), [
    ['1-2周', '星期五', '第3-4节', '教307'],
    ['1-2周', '星期三', '第1-2节', '教308']
  ]);
  const omittedDayDetail = '1-2周/星期五/第三节-第四节/张三[主讲]/教307，第五节-第六节/张三[主讲]/教308';
  assert.strictEqual(t.splitScheduleSegments(omittedDayDetail).length, 2);
  const omittedDayExpanded = t.expandMappedCourse(t.mapCourse({
    courseName: '省略星期课程', courseNo: 'OMIT-002', classDateAndPlace: omittedDayDetail
  }));
  assert.deepStrictEqual(omittedDayExpanded.map((course) => [course.weekday, course.section, course.location]), [
    ['星期五', '第3-4节', '教307'],
    ['星期五', '第5-6节', '教308']
  ]);

  // Some real responses put the same compound schedule in a location alias
  // instead of classDateAndPlace.  It must be promoted to a schedule source,
  // while mapCourse().location must never expose the whole compound string.
  for (const alias of ['JASMC', 'SKDD', 'location']) {
    const aliasRaw = { courseName: '模拟电子技术基础', courseNo: 'A1307000063', [alias]: realAnalogCircuitDetail };
    const mappedAlias = t.mapCourse(aliasRaw);
    assert.notStrictEqual(mappedAlias.location, realAnalogCircuitDetail);
    assert.strictEqual(mappedAlias.location, '教307');
    const expandedAlias = t.expandMappedCourse(mappedAlias);
    assert.strictEqual(expandedAlias.length, 4);
    assert.deepStrictEqual(expandedAlias.map((course) => course.location).sort(), ['大成313', '大成313', '教307', '逸405']);
  }
  const ordinaryCampusCourse = t.mapCourse({ courseName: '普通地点', JASMC: '南湖校区 教210' });
  assert.strictEqual(ordinaryCampusCourse.location, '教210');
  assert.strictEqual(ordinaryCampusCourse.campus, '南湖校区');
  assert.strictEqual(t.courseLocationText(ordinaryCampusCourse), '教210');
  assert.strictEqual(t.courseLocationText(ordinaryCampusCourse, true), '南湖校区 教210');
  assert.strictEqual(t.courseDisplayDetailText({ detail: '1-8周 袁媛 南湖校区 教210', campus: '南湖校区' }), '1-8周 袁媛 教210');

  // The real grid payload exposes placeName and campusName separately. The
  // campus must survive mapping and the cache projection even when the room
  // alias appears first.
  const campusGridRaw = {
    courseCode: 'A1307000063', courseName: '模拟电子技术基础', beginSection: 3, endSection: 4,
    beginTime: '10:00', endTime: '11:40', placeName: '逸405', dayOfWeek: 3,
    teachClassId: 'A117624', campusName: '南湖校区',
    cellDetail: [
      { text: '自动化2507-10' },
      { text: '模拟电子技术基础 A117624' },
      { text: '1周田亚男,沈鸿媛  南湖校区 逸405 ' },
      { text: '2周田亚男,沈鸿媛  南湖校区 线上 ' },
      { text: '3-8周,10-13周田亚男,沈鸿媛  南湖校区 大成313 ' },
      { text: '考试 / 百分制' }
    ],
    titleWeekTeacherClassroomDetail: [
      '1周 田亚男,沈鸿媛 南湖校区 逸405',
      '2周 田亚男,沈鸿媛 南湖校区 线上',
      '3-8周,10-13周 田亚男,沈鸿媛 南湖校区 大成313'
    ]
  };
  const campusGridCourse = t.mapCourse(campusGridRaw);
  assert.strictEqual(campusGridCourse.campus, '南湖校区');
  assert.strictEqual(campusGridCourse.location, '逸405');
  assert.strictEqual(t.courseLocationText(campusGridCourse), '逸405');
  assert.strictEqual(t.courseLocationText(campusGridCourse, true), '南湖校区 逸405');
  assert.deepStrictEqual(t.expandMappedCourse(campusGridCourse).map((course) => [course.campus, course.location]).sort((left, right) => left[1].localeCompare(right[1])), [
    ['南湖校区', '大成313'], ['南湖校区', '线上'], ['南湖校区', '逸405']
  ]);
  const roomFirstRaw = { ...campusGridRaw, placeName: '教210', courseName: '复变函数与积分变换', courseCode: 'A1501000080' };
  const roomFirstCourse = t.mapCourse(roomFirstRaw);
  assert.strictEqual(roomFirstCourse.campus, '南湖校区');
  assert.strictEqual(roomFirstCourse.location, '教210');

  // Section text contains Chinese numerals, but it is not a weekday.  parseDay
  // only accepts an explicit weekday token or a standalone numeric 1-7.
  assert.strictEqual(t.parseDay('第一节-第二节'), 0);
  assert.strictEqual(t.parseDay('第3节'), 0);
  assert.strictEqual(t.parseDay('星期三'), 3);
  assert.strictEqual(t.parseDay('周日'), 7);
  assert.strictEqual(t.parseDay('3'), 3);

  const realAiRaw = {
    courseName: '人工智能导论', courseNo: 'A1308000022',
    classDateAndPlace: '10-17周[理论]/星期五/第五节-第六节/郭世毅[主讲],王璐[主讲]/采302，10-17周[理论]/星期三/第一节-第二节/郭世毅[主讲],王璐[主讲]/大成213'
  };
  assert.strictEqual(t.expandMappedCourse(t.mapCourse(realAiRaw)).length, 2);
  assert.deepStrictEqual(t.expandMappedCourse(t.mapCourse(realAiRaw)).map((course) => [course.weekday, course.section, course.location]), [
    ['星期五', '第5-6节', '采302'], ['星期三', '第1-2节', '大成213']
  ]);

  const realPhysicsRaw = {
    courseName: '大学物理㈡', courseNo: 'A1502000016',
    classDateAndPlace: '1-16周[理论]/星期二/第三节-第四节/王强[主讲]/采302，1-2周[理论]/星期四/第三节-第四节/王强[主讲]/教306，3-8周,10-17周[理论]/星期四/第三节-第四节/王强[主讲]/大成211'
  };
  const realPhysicsExpanded = t.expandMappedCourse(t.mapCourse(realPhysicsRaw));
  assert.strictEqual(realPhysicsExpanded.length, 3);
  assert.deepStrictEqual(realPhysicsExpanded.map((course) => [course.weeks, course.weekday, course.location]), [
    ['1-16周', '星期二', '采302'], ['1-2周', '星期四', '教306'], ['3-8周、10-17周', '星期四', '大成211']
  ]);

  // Some versions return the same information as an array of cellDetail
  // objects.  Array entries are independent candidates and must not be
  // compressed into the first item before segment parsing.
  const arrayDetailRaw = {
    courseName: '数组课表格式', courseNo: 'ARRAY-001', weekday: '星期四', section: '第1-2节',
    cellDetail: [{ text: '1-2周 李硕 南湖校区 机211' }, { text: '3-4周 李硕 浑南校区 线上' }]
  };
  const arrayDetailExpanded = t.expandMappedCourse(t.mapCourse(arrayDetailRaw));
  assert.strictEqual(arrayDetailExpanded.length, 2);
  assert.deepStrictEqual(arrayDetailExpanded.map((course) => [course.weeks, course.campus, course.location]), [
    ['1-2周', '南湖校区', '机211'], ['3-4周', '浑南校区', '线上']
  ]);

  // If the grid endpoint only returns the current placement while the list
  // endpoint returns the complete row, list-only placements must be retained.
  const partialGrid = { ...realAnalogCircuitRaw, classDateAndPlace: realAnalogCircuitDetail.split('，')[2] };
  const completeMergedPersonal = t.mergePersonalCourseSources([realAnalogCircuitRaw], [partialGrid]);
  assert.strictEqual(completeMergedPersonal.scheduleDetail.length, 4);
  assert.deepStrictEqual(completeMergedPersonal.scheduleDetail.map((course) => course.location).sort(), ['大成313', '大成313', '教307', '逸405']);

  // Personal data keeps one compact course row for the table but exposes every
  // grid arrangement separately, so a course with two meetings is not lost.
  const personalMerged = t.mergePersonalCourseSources([
    { KCM: '人工智能导论', KCH: 'A1308000022', SKZC: '10-17周', SKXQMC: '星期三', JC: '1-2' }
  ], [multiDayGridRaw]);
  assert.strictEqual(personalMerged.courses.length, 1);
  assert.strictEqual(personalMerged.scheduleDetail.length, 2);
  assert.deepStrictEqual(personalMerged.scheduleDetail.map((course) => course.weekday), ['星期三', '星期五']);

  // CSV uses the complete normalized arrangement list, not the current day/week
  // view. Sunday is WakeUp's 7, and single/double week text stays intact.
  t.state.data.courses = personalMerged.courses;
  t.state.data.scheduleDetail = personalMerged.scheduleDetail;
  const csvEntries = t.scheduleCsvEntries('personal');
  assert.strictEqual(csvEntries.length, 2);
  assert.deepStrictEqual(csvEntries.map((entry) => [entry.weekday, entry.startSection, entry.endSection]), [
    ['3', '1', '2'],
    ['5', '5', '6']
  ]);

  // The course record list groups every placement under one course instead of
  // exposing a compound source string as the location. Image export and CSV
  // consume the same complete occurrence set.
  const completePersonal = t.mergePersonalCourseSources([
    realAnalogCircuitRaw,
    realAiRaw,
    realPhysicsRaw
  ], []);
  t.state.data.courses = completePersonal.courses;
  t.state.data.scheduleDetail = completePersonal.scheduleDetail;
  const arrangementMarkup = t.renderCourseRowsTable(completePersonal.courses, false, 'personal');
  assert.ok(arrangementMarkup.includes('4 条上课安排'));
  assert.ok(arrangementMarkup.includes('3 条上课安排'));
  assert.ok(arrangementMarkup.includes('2 条上课安排'));
  assert.ok(arrangementMarkup.includes('class="course-arrangement-list"'));
  assert.strictEqual((arrangementMarkup.match(/data-course-detail-index=/g) || []).length, 18);
  for (const location of ['教307', '逸405', '大成313', '采302', '大成213', '教306', '大成211']) {
    assert.ok(arrangementMarkup.includes(location), `course sub-list should include ${location}`);
  }
  assert.strictEqual(t.courseArrangementRows(completePersonal.courses[0], 'personal').length, 4);
  const imageRows = t.scheduleExportRows('personal');
  assert.strictEqual(imageRows.length, 9);
  assert.deepStrictEqual(imageRows.filter((course) => course.name === '模拟电子技术基础').map((course) => course.location).sort(), ['大成313', '大成313', '教307', '逸405']);

  // Offline snapshots must retain every parsed arrangement even though raw
  // interface rows are intentionally excluded from persistent storage. This
  // covers the live-grid/compound-list mismatch that previously reduced a
  // cached timetable from 35 rows to only the 25 grid rows.
  const partialScheduleSnapshot = t.cacheTermSnapshot({
    scores: [], exams: [], courses: completePersonal.courses,
    scheduleDetail: completePersonal.scheduleDetail.slice(0, 1),
    scheduleSource: '网格', gpa: '—', gpaMeta: {}
  });
  assert.strictEqual(partialScheduleSnapshot.scheduleDetail.length, completePersonal.scheduleDetail.length);
  assert.ok(partialScheduleSnapshot.scheduleDetail.every((row) => !Object.prototype.hasOwnProperty.call(row, 'raw')));
  assert.ok(partialScheduleSnapshot.courses.every((course) => !Object.prototype.hasOwnProperty.call(course, 'raw')));

  const campusSnapshot = t.cacheTermSnapshot({
    scores: [], exams: [], courses: [campusGridCourse],
    scheduleDetail: t.expandMappedCourse(campusGridCourse),
    scheduleSource: '网格', gpa: '—', gpaMeta: {}
  });
  assert.strictEqual(campusSnapshot.courses[0].campus, '南湖校区');
  assert.strictEqual(campusSnapshot.courses[0].location, '逸405');
  assert.deepStrictEqual(campusSnapshot.scheduleDetail.map((row) => [row.campus, row.location]).sort((left, right) => left[1].localeCompare(right[1])), [
    ['南湖校区', '大成313'], ['南湖校区', '线上'], ['南湖校区', '逸405']
  ]);
  assert.ok(campusSnapshot.scheduleDetail.every((row) => row.courseId === campusSnapshot.courses[0].courseId));
  assert.ok(campusSnapshot.scheduleDetail.every((row) => !Object.hasOwn(row, 'sourceCourseIndex')));
  assert.ok(campusSnapshot.scheduleDetail.every((row) => !Object.prototype.hasOwnProperty.call(row, 'raw')));

  const liveDataReference = t.state.data;
  t.state.data = { ...liveDataReference, courses: completePersonal.courses, scheduleDetail: completePersonal.scheduleDetail.slice(0, 1) };
  const liveScheduleSnapshot = t.cacheTermSnapshot();
  assert.strictEqual(liveScheduleSnapshot.scheduleDetail.length, completePersonal.scheduleDetail.length);
  t.state.data = liveDataReference;
  const previousCacheState = t.state.personalCache;
  const previousTermCode = t.state.termCode;
  const previousData = t.state.data;
  t.state.termCode = 'CACHE-TERM';
  t.state.personalCache = { ...previousCacheState, termSnapshots: { 'CACHE-TERM': partialScheduleSnapshot } };
  assert.strictEqual(t.applyCachedTermSnapshot('CACHE-TERM'), true);
  assert.strictEqual(t.schoolPersonalScheduleRows(t.state.data.courses).length, completePersonal.scheduleDetail.length);
  t.state.personalCache = previousCacheState;
  t.state.termCode = previousTermCode;
  t.state.data = previousData;

  // Independent grid meetings must survive a real JSON round trip, including
  // repeated offline saves. A compound text fallback cannot recover these.
  {
    const savedData = t.state.data;
    const savedCache = t.state.personalCache;
    const raw = {
      courseName: '[实]MATLAB语言与应用-科学绘图与基本数学问题的MATLAB求解',
      courseCode: 'A1304000078-MAT2', teachClassId: 'MAT2',
      dayOfWeek: 4, weeks: '6周', teacherName: '鲍艳',
      campusName: '南湖校区', placeName: '信息学馆250 自动化2508(30)'
    };
    const merged = t.mergePersonalCourseSources([], [
      { ...raw, beginSection: 1, endSection: 2 },
      { ...raw, beginSection: 5, endSection: 6 }
    ]);
    t.state.data = { ...savedData, ...merged };
    const fingerprint = () => t.schoolPersonalScheduleRows().map(row => (
      [row.name, row.weekday, row.section, row.weeks, row.teacher, row.location, row.campus]
    ));
    const expected = fingerprint();
    assert.strictEqual(expected.length, 2);
    for (let cycle = 0; cycle < 3; cycle += 1) {
      const snapshot = JSON.parse(JSON.stringify(t.cacheTermSnapshot()));
      assert.strictEqual(snapshot.scheduleDetail.length, 2);
      if (cycle === 0) {
        // Already installed v2 caches have no normalized-record marker.
        [...snapshot.courses, ...snapshot.scheduleDetail].forEach(row => delete row.courseRecordVersion);
      }
      t.state.personalCache = { ...savedCache, termSnapshots: { ROUNDTRIP: snapshot } };
      assert.strictEqual(t.applyCachedTermSnapshot('ROUNDTRIP'), true);
      assert.deepStrictEqual(fingerprint(), expected, `offline round trip ${cycle}`);
      assert.strictEqual(t.courseArrangementRows(t.state.data.courses[0]).length, 2);
      assert.ok(t.renderCourseRowsTable(t.state.data.courses, false, 'personal').includes('2 条安排'));
      assert.strictEqual(t.scheduleExportRows('personal').length, 2);
    }
    t.state.data = savedData;
    t.state.personalCache = savedCache;
  }

  // A legacy snapshot may have retained the campus only inside the location
  // string. Hydration normalizes it before any offline renderer reads it.
  const legacyCampusCourse = { ...campusGridCourse, location: '南湖校区 逸405', campus: undefined };
  delete legacyCampusCourse.raw;
  const legacyCampusDetail = { ...legacyCampusCourse, detail: '1周 田亚男,沈鸿媛 南湖校区 逸405', sourceCourseIndex: 0 };
  const legacyCacheState = t.state.personalCache;
  const legacyTermCode = t.state.termCode;
  const legacyData = t.state.data;
  t.state.termCode = 'LEGACY-CAMPUS-TERM';
  t.state.personalCache = { ...legacyCacheState, termSnapshots: {
    'LEGACY-CAMPUS-TERM': {
      courses: [legacyCampusCourse], scheduleDetail: [legacyCampusDetail], scores: [], exams: [], gpa: '—', gpaMeta: {}
    }
  } };
  assert.strictEqual(t.applyCachedTermSnapshot('LEGACY-CAMPUS-TERM'), true);
  assert.strictEqual(t.state.data.courses[0].campus, '南湖校区');
  assert.strictEqual(t.state.data.courses[0].location, '逸405');
  assert.strictEqual(t.state.data.scheduleDetail[0].campus, '南湖校区');
  assert.strictEqual(t.state.data.scheduleDetail[0].location, '逸405');
  const cachedDetailCourse = { ...t.state.data.courses[0] };
  delete cachedDetailCourse.raw;
  t.state.data.courses = [cachedDetailCourse];
  t.state.data.scheduleDetail = [{ ...cachedDetailCourse, sourceCourseIndex: 0 }];
  t.state.selectedCourse = cachedDetailCourse;
  t.state.selectedCourseScope = 'personal';
  const offlineDetailMarkup = t.renderCourseDetailModal();
  assert.ok(offlineDetailMarkup.includes('南湖校区 逸405'));
  const offlineTableMarkup = t.renderCourseRowsTable([cachedDetailCourse], false, 'personal');
  assert.ok(offlineTableMarkup.includes('逸405'));
  assert.ok(!offlineTableMarkup.includes('南湖校区'));
  const offlineRawTableMarkup = t.renderCourseRowsTable([cachedDetailCourse], true, 'personal');
  assert.ok(offlineRawTableMarkup.includes('1周 田亚男,沈鸿媛 逸405'));
  assert.ok(!offlineRawTableMarkup.includes('南湖校区'));
  t.state.selectedCourse = null;
  t.state.personalCache = legacyCacheState;
  t.state.termCode = legacyTermCode;
  t.state.data = legacyData;

  // Older v2 snapshots may still contain only a subset of scheduleDetail.
  // Their mapped course.detail retains the compound schedule text, so the
  // offline path must be able to rebuild the missing arrangements without a
  // network request.
  const legacyCourses = completePersonal.courses.map((course) => {
    const copy = { ...course };
    delete copy.raw;
    return copy;
  });
  const legacyDetails = completePersonal.scheduleDetail.slice(0, 1).map((detail) => {
    const copy = { ...detail };
    delete copy.raw;
    return copy;
  });
  t.state.termCode = 'LEGACY-CACHE-TERM';
  t.state.data = { ...previousData, courses: legacyCourses, scheduleDetail: legacyDetails };
  assert.strictEqual(t.schoolPersonalScheduleRows(legacyCourses).length, completePersonal.scheduleDetail.length);
  t.state.termCode = previousTermCode;
  t.state.data = previousData;

  const completeCsvEntries = t.scheduleCsvEntries('personal');
  assert.strictEqual(completeCsvEntries.length, 9);
  assert.deepStrictEqual(completeCsvEntries.filter((entry) => entry.courseName === '大学物理㈡').map((entry) => [entry.weekday, entry.startSection, entry.endSection, entry.location]), [
    ['2', '3', '4', '采302'],
    ['4', '3', '4', '教306'],
    ['4', '3', '4', '大成211']
  ]);

  // A partially cached grid must be completed from the parent course's raw
  // record. Hiding one exact school occurrence is applied after expansion, so
  // neither image export nor CSV can accidentally recreate it.
  const analogParent = t.mapCourse(realAnalogCircuitRaw);
  t.state.data.courses = [analogParent];
  t.state.data.scheduleDetail = [{ ...realAnalogCircuitExpanded[2], sourceCourseIndex: 0 }];
  assert.strictEqual(t.courseArrangementRows(analogParent, 'personal').length, 4);
  assert.strictEqual(t.scheduleExportRows('personal').length, 4);
  assert.strictEqual(t.scheduleCsvEntries('personal').length, 4);
  const hiddenAnalog = t.courseArrangementRows(analogParent, 'personal')[0];
  t.state.localSchedule.hiddenSchoolEntries = [{ key: t.schoolScheduleOccurrenceKey(hiddenAnalog) }];
  assert.strictEqual(t.scheduleExportRows('personal').length, 3);
  assert.strictEqual(t.scheduleCsvEntries('personal').length, 3);
  t.state.localSchedule.hiddenSchoolEntries = [];

  const sunday = t.mapCourse({
    courseName: '体育(二)', SKZC: '1-9周（单）、11-16周', SKXQMC: '星期日', JC: '3-4',
    SKJS: '宋建欣', JASMC: '线上'
  });
  t.state.data.courses = [sunday];
  t.state.data.scheduleDetail = [sunday];
  const sundayEntry = t.scheduleCsvEntries('personal')[0];
  assert.deepStrictEqual(sundayEntry, {
    courseName: '体育(二)', weekday: '7', startSection: '3', endSection: '4',
    teacher: '宋建欣', location: '线上', weekText: '1-9周（单）、11-16周'
  });
  const csv = t.buildScheduleCsv([sundayEntry]);
  assert.ok(csv.startsWith('\uFEFF"课程名称","星期","开始节数","结束节数","老师","地点","周数"\r\n'));
  assert.ok(csv.includes('"体育(二)","7","3","4","宋建欣","线上","1-9周（单）、11-16周"'));
  const escaped = t.buildScheduleCsv([{ ...sundayEntry, courseName: '含"引号"' }]);
  assert.ok(escaped.includes('"含""引号"""'));

  // Curriculum expand/collapse is a single state batch over every depth, not
  // a sequence of DOM clicks. The export tree is independent and always open.
  const curriculumGroups = [];
  for (let rootIndex = 0; rootIndex < 4; rootIndex += 1) {
    const rootId = `curriculum-root-${rootIndex}`;
    curriculumGroups.push({ id: rootId, name: `一级模块${rootIndex + 1}`, parentId: "", minCredits: "40", courses: [] });
    for (let childIndex = 0; childIndex < 7; childIndex += 1) {
      const childId = `${rootId}-child-${childIndex}`;
      curriculumGroups.push({ id: childId, name: `课组${rootIndex + 1}-${childIndex + 1}`, parentId: rootId, minCredits: "5", courses: [] });
    }
  }
  const curriculumCourses = Array.from({ length: 112 }, (_, index) => ({
    name: `培养课程${index + 1}`, code: `C${String(index + 1).padStart(4, "0")}`, credit: "2",
    category: "专业基础课", nature: "必修", required: "必修", semester: "2025-2026-1", raw: {}
  }));
  curriculumCourses.forEach((course, index) => {
    curriculumGroups[1 + (index % 28)].courses.push(course);
  });
  t.state.curriculum.groups = curriculumGroups;
  t.state.curriculum.courses = curriculumCourses;
  t.state.curriculum.plans = [{ id: "curriculum-plan", name: "2025 自动化", grade: "2025级", major: "自动化", college: "信息学院", credit: "162" }];
  t.state.curriculum.selectedPlanId = "curriculum-plan";
  t.state.curriculum.selectedPlan = t.state.curriculum.plans[0];
  t.state.curriculum.expanded = {};
  const curriculumKeys = t.curriculumTreeKeys(curriculumGroups);
  assert.strictEqual(curriculumKeys.length, 32);
  assert.strictEqual(t.curriculumTreeIsFullyExpanded(curriculumGroups), false);
  t.state.curriculum.expanded = Object.fromEntries(curriculumKeys.map((key) => [key, true]));
  assert.strictEqual(t.curriculumTreeIsFullyExpanded(curriculumGroups), true);
  const interactiveTree = t.curriculumRequirementOverviewMarkup(curriculumGroups, t.state.curriculum.selectedPlan, { progressMap: new Map() });
  assert.ok(interactiveTree.includes("收起全部"));
  assert.strictEqual((interactiveTree.match(/data-tree-depth=/g) || []).length, 32);
  const exportMarkup = t.curriculumExportMarkup();
  assert.ok(exportMarkup.includes('data-curriculum-export="full"'));
  assert.strictEqual((exportMarkup.match(/<tr class="curriculum-pdf-course-row/g) || []).length, 112);
  assert.strictEqual((exportMarkup.match(/<th>/g) || []).length, 28 * 8);
  assert.ok(exportMarkup.includes("课程号"));
  assert.ok(exportMarkup.includes("完成情况"));
  assert.ok(!exportMarkup.includes("curriculum-tree-node"));
  assert.ok(!exportMarkup.includes("curriculum-tree-summary"));
  assert.ok(!exportMarkup.includes("<details"));
  const exportDocument = t.curriculumExportDocument();
  assert.strictEqual(exportDocument.format, "A4 landscape");
  assert.strictEqual(exportDocument.model.groupCount, 32);
  assert.strictEqual(exportDocument.model.courseCount, 112);
  const exportCourses = exportDocument.model.groups.flatMap((entry) => entry.group.courses || []);
  assert.strictEqual(exportCourses.at(-1).name, "培养课程112");
  assert.strictEqual(exportDocument.scale, 2);
  assert.strictEqual(t.curriculumExportFileName(t.state.curriculum.selectedPlan), "培养计划_2025级_自动化");
  const syntheticMetrics = {
    title: 24,
    summary: 24,
    structure: 24,
    groupHeadings: new Map(exportDocument.model.groups.map((entry) => [entry.key, 28])),
    continuationHeadings: new Map(exportDocument.model.groups.map((entry) => [entry.key, 24])),
    rows: new Map(exportDocument.model.groups.flatMap((entry) => (entry.group.courses || []).map((_, index) => [`${entry.key}:${index}`, 22]))),
    tableHeader: 26,
    tableGap: 9
  };
  const curriculumPaged = t.curriculumPdfPaginateBlocks(exportDocument.model, syntheticMetrics);
  const pagedCourses = curriculumPaged.flatMap((page) => page.entries.filter((entry) => entry.type === "table").flatMap((entry) => entry.rows));
  assert.ok(curriculumPaged.length > 1);
  assert.strictEqual(pagedCourses.length, 112);
  assert.strictEqual(pagedCourses.at(-1).name, "培养课程112");

  // Credit progress is capped by each requirement. A completed 4-credit
  // required course plus a completed 4-credit elective course must render as
  // 4/4 required, 2/2 elective, and 6/6 overall when the plan requires 6.
  const cappedRequiredCourse = {
    name: "超额必修课程", code: "CAP-REQ", credit: "4", category: "专业课",
    nature: "必修", required: "必修", groupName: "分类学分测试", semester: "2025-2026-1", raw: {}
  };
  const cappedElectiveCourse = {
    name: "超额选修课程", code: "CAP-ELE", credit: "4", category: "专业选修课",
    nature: "选修", required: "选修", groupName: "分类学分测试", semester: "2025-2026-1", raw: {}
  };
  const cappedGroup = {
    id: "credit-cap-group", name: "分类学分测试", parentId: "", minCredits: "6",
    totalCredits: "6", requiredCredits: "4", electiveCredits: "2",
    courses: [cappedRequiredCourse, cappedElectiveCourse]
  };
  const cappedPlan = { id: "credit-cap-plan", name: "学分封顶测试", credit: "6" };
  t.state.curriculum.groups = [cappedGroup];
  t.state.curriculum.courses = [cappedRequiredCourse, cappedElectiveCourse];
  t.state.curriculum.selectedPlan = cappedPlan;
  t.state.data.allScores = [
    { name: cappedRequiredCourse.name, code: cappedRequiredCourse.code, credit: "4", score: "90", raw: {} },
    { name: cappedElectiveCourse.name, code: cappedElectiveCourse.code, credit: "4", score: "90", raw: {} }
  ];
  const cappedProgress = t.curriculumProgressMap([cappedGroup]).get("credit-cap-group");
  assert.strictEqual(cappedProgress.earnedCredits, 6);
  assert.strictEqual(cappedProgress.remainingCredits, 0);
  assert.strictEqual(cappedProgress.earnedRequiredCredits, 4);
  assert.strictEqual(cappedProgress.remainingRequiredCredits, 0);
  assert.strictEqual(cappedProgress.earnedElectiveCredits, 2);
  assert.strictEqual(cappedProgress.remainingElectiveCredits, 0);
  const cappedOverview = t.curriculumProgressOverviewMarkup(cappedPlan, new Map([["credit-cap-group", cappedProgress]]));
  assert.ok(cappedOverview.includes("6</strong><span> / 6 学分"));
  assert.ok(cappedOverview.includes("4 / 4 学分"));
  assert.ok(cappedOverview.includes("2 / 2 学分"));
  assert.ok(!cappedOverview.includes("8 / 6"));
  assert.ok(!/还差[^<]*-/.test(cappedOverview));

  // A failed attempt plus a retake/re-exam must be one logical course. Any
  // passing attempt completes it, and the visible/exported result is the
  // highest comparable passing score rather than the earlier failing score.
  const retakeCourse = { name: "高等数学", code: "MATH-001", credit: "5", nature: "必修", required: "必修", raw: {} };
  const retakeScores = [
    { name: "高等数学", code: "MATH-001", credit: "5", score: "42", status: "未通过", retake: "初修", raw: {} },
    { name: "高等数学", code: "MATH-001", credit: "5", score: "76", status: "已通过", retake: "补考", raw: {} },
    { name: "高等数学", code: "MATH-001", credit: "5", score: "88", status: "已通过", retake: "重修", raw: {} }
  ];
  assert.strictEqual(t.curriculumScoreGroups(retakeScores).length, 1);
  const retakeCompletion = t.curriculumCourseCompletion(retakeCourse, retakeScores);
  assert.strictEqual(retakeCompletion.earned, true);
  assert.strictEqual(retakeCompletion.score.score, "88");
  assert.strictEqual(retakeCompletion.matchType, "课程号");
  const savedAllScoresBeforeExportCheck = t.state.data.allScores;
  t.state.data.allScores = retakeScores;
  assert.ok(t.curriculumPdfCompletion(retakeCourse).includes("88"));
  const retakeProgress = t.curriculumProgressMap([{ id: "retake-course-group", name: "重修测试课组", minCredits: "5", courses: [retakeCourse] }]).get("retake-course-group");
  assert.strictEqual(retakeProgress.courseCount, 1);
  assert.strictEqual(retakeProgress.earnedCourseCount, 1);
  assert.strictEqual(retakeProgress.earnedCredits, 5);
  t.state.data.allScores = savedAllScoresBeforeExportCheck;

  const nameFallbackScores = [
    { name: "程序设计", code: "", credit: "3", score: "55", status: "未通过", raw: {} },
    { name: "程序设计", code: "", credit: "3", score: "61", status: "已通过", raw: {} }
  ];
  const nameFallbackCompletion = t.curriculumCourseCompletion({ name: "程序设计", code: "", credit: "3", raw: {} }, nameFallbackScores);
  assert.strictEqual(nameFallbackCompletion.earned, true);
  assert.strictEqual(nameFallbackCompletion.score.score, "61");
  assert.strictEqual(nameFallbackCompletion.matchType, "课程名");

  const mediumScore = { name: "大学英语", code: "ENG-001", credit: "2", score: "中等", status: "中等", raw: {} };
  const mediumCompletion = t.curriculumCourseCompletion({ name: "大学英语", code: "ENG-001", credit: "2", raw: {} }, [mediumScore]);
  assert.strictEqual(mediumCompletion.earned, true);
  const savedAllScoresBeforeMediumExport = t.state.data.allScores;
  t.state.data.allScores = [mediumScore];
  assert.ok(t.curriculumPdfCompletion({ name: "大学英语", code: "ENG-001", credit: "2", raw: {} }).includes("中等"));
  t.state.data.allScores = savedAllScoresBeforeMediumExport;

  const failedOnlyScores = [
    { name: "线性代数", code: "MATH-002", score: "48", status: "未通过", raw: {} },
    { name: "线性代数", code: "MATH-002", score: "57", status: "未通过", raw: {} }
  ];
  const failedOnlyCompletion = t.curriculumCourseCompletion({ name: "线性代数", code: "MATH-002", raw: {} }, failedOnlyScores);
  assert.strictEqual(failedOnlyCompletion.earned, false);
  assert.strictEqual(failedOnlyCompletion.score.score, "57");

  const firstAttempt = { KCH: "MATH-003", XNXQDM: "2025-2026-1", KCM: "大学物理", XF: "4", XSZCJ: "45", SFJG: "不及格", CXCKDM: "初修" };
  const retakeAttempt = { ...firstAttempt, XSZCJ: "82", SFJG: "通过", CXCKDM: "补考" };
  const exactDuplicate = { ...firstAttempt };
  assert.notStrictEqual(t.scoreRowDeduplicationKey(firstAttempt), t.scoreRowDeduplicationKey(retakeAttempt));
  assert.strictEqual(t.scoreRowDeduplicationKey(firstAttempt), t.scoreRowDeduplicationKey(exactDuplicate));
  const mergedAttemptRows = t.mergeScoreRows([firstAttempt, retakeAttempt, exactDuplicate]);
  assert.strictEqual(mergedAttemptRows.length, 2);
  assert.deepStrictEqual(new Set(mergedAttemptRows.map((row) => row.score)), new Set(["45", "82"]));
  const sameGenericIdDifferentAttempts = [
    { ...firstAttempt, id: "course-row-1", XSZCJ: "45", SFJG: "不及格", CXCKDM: "初修" },
    { ...firstAttempt, id: "course-row-1", XSZCJ: "82", SFJG: "通过", CXCKDM: "补考" }
  ];
  assert.strictEqual(t.mergeScoreRows(sameGenericIdDifferentAttempts).length, 2);
  const gpaAttemptRows = [
    { ...firstAttempt, JD: "0.0" },
    { ...retakeAttempt, JD: "4.0" }
  ];
  assert.strictEqual(t.dedupeGpaRows(gpaAttemptRows).length, 1);
  assert.strictEqual(t.calculateAverageGpa(t.dedupeGpaRows(gpaAttemptRows), "—", "").total, 1);

  // Match strength must win before score value: an exact course-number match
  // at 70 must not be replaced by a higher-score approximate name match.
  const exactCodeCourse = { name: "高等数学", code: "MATH-004", credit: "5", raw: {} };
  const exactCodeScore = { name: "高等数学", code: "MATH-004", term: "2025-2026-1", credit: "5", score: "70", status: "已通过", raw: {} };
  const approximateNameScore = { name: "高等数学（重修）", code: "MATH-999", term: "2025-2026-2", credit: "5", score: "95", status: "已通过", raw: {} };
  const exactCodeCompletion = t.curriculumCourseCompletion(exactCodeCourse, [exactCodeScore, approximateNameScore]);
  assert.strictEqual(exactCodeCompletion.matchType, "课程号");
  assert.strictEqual(exactCodeCompletion.score.score, "70");
  const savedAllScoresBeforeMatchPriority = t.state.data.allScores;
  t.state.data.allScores = [exactCodeScore, approximateNameScore];
  assert.ok(t.curriculumPdfCompletion(exactCodeCourse).includes("70"));
  t.state.data.allScores = savedAllScoresBeforeMatchPriority;

  // The same course number across different terms is one logical course;
  // completion uses the highest passing score in that group.
  const crossTermScores = [
    { name: "离散数学", code: "MATH-005", term: "2024-2025-2", credit: "3", score: "72", status: "已通过", raw: {} },
    { name: "离散数学", code: "MATH-005", term: "2025-2026-1", credit: "3", score: "91", status: "已通过", raw: {} }
  ];
  assert.strictEqual(t.curriculumScoreGroups(crossTermScores).length, 1);
  const crossTermCompletion = t.curriculumCourseCompletion({ name: "离散数学", code: "MATH-005", credit: "3", raw: {} }, crossTermScores);
  assert.strictEqual(crossTermCompletion.matchType, "课程号");
  assert.strictEqual(crossTermCompletion.score.score, "91");

  // Category fallback must also collapse repeated general-elective results;
  // otherwise the same course's retake would be counted twice in the group.
  const generalGroup = { id: "general-score-group", name: "通识选修", parentId: "", electiveCredits: "2", courses: [], raw: {} };
  const savedAllScoresForCurriculum = t.state.data.allScores;
  t.state.data.allScores = [
    { name: "通识选修课", code: "GEN-001", credit: "2", score: "50", status: "未通过", category: "通识选修", nature: "选修", raw: {} },
    { name: "通识选修课", code: "GEN-001", credit: "2", score: "86", status: "已通过", category: "通识选修", nature: "选修", raw: {} }
  ];
  const fallbackRecords = t.curriculumCategoryFallbackRecords([generalGroup], []);
  assert.strictEqual(fallbackRecords.get("general-score-group").length, 1);
  const fallbackProgress = t.curriculumProgressMap([generalGroup]).get("general-score-group");
  assert.strictEqual(fallbackProgress.courseCount, 1);
  assert.strictEqual(fallbackProgress.earnedCredits, 2);
  t.state.data.allScores = savedAllScoresForCurriculum;

  t.state.allDetail = {
    typeName: '教师课表', name: '张三', code: 'T001',
    courses: [sunday], rawRows: [sunday]
  };
  assert.strictEqual(t.scheduleCsvEntries('all-detail').length, 1);
  assert.ok(t.scheduleCsvFileName('all-detail').startsWith('教师课表_张三_'));

  // When the grid is available, a list row for the same course is metadata
  // only. Its aggregate string must not create duplicate arrangements, and a
  // list-only record without a weekday must remain a course-table row rather
  // than a fake grid booking.
  const personalGridPreferred = t.mergePersonalCourseSources([
    { courseName: '人工智能导论', courseNo: 'A1308000022', classDateAndPlace: '10-17周/星期三/第一节-第二节' },
    { courseName: '电工电子技术实验(模拟电子部分)', courseNo: 'A1312100003', classDateAndPlace: '2-8周、10-18周/南湖校区' }
  ], [multiDayGridRaw]);
  assert.strictEqual(personalGridPreferred.scheduleDetail.length, 2);
  assert.strictEqual(personalGridPreferred.courses.length, 2);
  assert.ok(personalGridPreferred.courses.some((course) => course.name === '电工电子技术实验(模拟电子部分)'));

  const personalUnscheduled = t.mergePersonalCourseSources([
    { courseName: '大学物理实验㈠', courseNo: 'A1502100031', weeks: '2-8周、10-18周', weekday: '', section: '第2-8节', classroom: '南湖校区' }
  ], [multiDayGridRaw]);
  assert.strictEqual(personalUnscheduled.scheduleDetail.length, 2);
  assert.ok(personalUnscheduled.courses.some((course) => course.name === '大学物理实验㈠'));

  // If every list row is unscheduled, no fake grid arrangement is exposed.
  const onlyUnscheduled = t.mergePersonalCourseSources([
    { courseName: '大学物理实验㈠', courseNo: 'A1502100031', weeks: '2-8周、10-18周', weekday: '', section: '第2-8节', classroom: '南湖校区' }
  ], []);
  t.state.data.courses = onlyUnscheduled.courses;
  t.state.data.scheduleDetail = [];
  assert.strictEqual(t.personalScheduleRows(t.state.data.courses).length, 0);

  // A non-empty grid response must not hide list-only courses. Both sources
  // use the same segment parser, so a list-only row keeps its full section range.
  const listOnlyMerged = t.mergePersonalCourseSources([
    { courseName: '大学物理㈡', courseNo: 'A1502000016', classDateAndPlace: '1-16周/星期二/第三节-第四节' }
  ], [multiDayGridRaw]);
  assert.strictEqual(listOnlyMerged.courses.length, 2);
  assert.ok(listOnlyMerged.scheduleDetail.some((course) => course.name === '大学物理㈡' && course.section === '第3-4节'));

  // Same course at different times must not be accidentally collapsed.
  const mergedCourses = t.mergeCourseSources([
    { KCM: '电路原理', KCH: 'A123456', SKZC: '1-16周', SKXQMC: '星期二', JC: '1-2' },
    { KCM: '电路原理', KCH: 'A123456', SKZC: '1-16周', SKXQMC: '星期四', JC: '3-4' }
  ], []);
  assert.strictEqual(mergedCourses.length, 2);

  // List and grid endpoints can return the same multi-teacher course with
  // different teacher ordering (e.g. courses.do vs getMyScheduleDetail.do) and
  // courseSerialNum / courseNo aliases. They must merge into one course with
  // grid authority preserved rather than rendering duplicate side-by-side cards.
  const aiListRow = {
    credit: 2,
    classId: 'A117877',
    courseName: '人工智能导论',
    courseNo: 'A1308000022',
    courseSerialNum: 'A117877',
    classDateAndPlace: '10-17周[理论]/星期五/第五节-第六节/吴子扬[主讲],刘晓玉[辅讲],郭世毅[主讲],宋扬[主讲],王璐[主讲]/采302，10-17周[理论]/星期三/第一节-第二节/吴子扬[主讲],刘晓玉[辅讲],郭世毅[主讲],宋扬[主讲],王璐[主讲]/大成213'
  };
  const aiGridRows = [
    {
      beginSection: 1, endSection: 2, beginTime: '08:00', endTime: '09:40',
      dayOfWeek: 3, campusName: '南湖校区', placeName: '大成213',
      courseCode: 'A1308000022', courseName: '人工智能导论', courseSerialNo: 'A117877',
      teachClassId: 'A117877', credit: '2.0',
      titleWeekTeacherClassroomDetail: ['10-17周 郭世毅,宋扬,王璐,吴子扬,刘晓玉 南湖校区 大成213'],
      weeksAndTeachers: '10-17周[理论]/郭世毅[主讲],宋扬[主讲],王璐[主讲],吴子扬[主讲],刘晓玉[辅讲]'
    },
    {
      beginSection: 5, endSection: 6, beginTime: '14:00', endTime: '15:40',
      dayOfWeek: 5, campusName: '南湖校区', placeName: '采302',
      courseCode: 'A1308000022', courseName: '人工智能导论', courseSerialNo: 'A117877',
      teachClassId: 'A117877', credit: '2.0',
      titleWeekTeacherClassroomDetail: ['10-17周 郭世毅,宋扬,王璐,吴子扬,刘晓玉 南湖校区 采302'],
      weeksAndTeachers: '10-17周[理论]/郭世毅[主讲],宋扬[主讲],王璐[主讲],吴子扬[主讲],刘晓玉[辅讲]'
    }
  ];
  const aiMergedPersonal = t.mergePersonalCourseSources([aiListRow], aiGridRows);
  assert.strictEqual(aiMergedPersonal.courses.length, 1);
  assert.strictEqual(aiMergedPersonal.courses[0].code, 'A117877');
  assert.strictEqual(aiMergedPersonal.courses[0].catalogCode, 'A1308000022');
  assert.strictEqual(aiMergedPersonal.courses[0].teachingClassId, 'A117877');
  assert.strictEqual(aiMergedPersonal.scheduleDetail.length, 2);
  assert.deepStrictEqual(aiMergedPersonal.scheduleDetail.map((row) => [row.weekday, row.section, row.location, row.code]), [
    ['星期三', '第1-2节', '大成213', 'A117877'],
    ['星期五', '第5-6节', '采302', 'A117877']
  ]);

  const aiReconciled = t.reconcileScheduleSources(
    null,
    { status: 'fulfilled', value: { datas: [aiListRow] } },
    { status: 'fulfilled', value: { datas: { getMyScheduleDetail: { arrangedList: aiGridRows } } } },
    '2026-12-08T10:00:00.000Z'
  );
  assert.strictEqual(aiReconciled.courses.length, 1);
  assert.strictEqual(aiReconciled.scheduleDetail.length, 2);
  assert.strictEqual(aiReconciled.courses[0].code, 'A117877');
  assert.strictEqual(aiReconciled.courses[0].catalogCode, 'A1308000022');
  assert.strictEqual(aiReconciled.courses[0].teachingClassId, 'A117877');
  assert.ok(aiReconciled.scheduleDetail[0].time.includes('08:00-09:40'));
  assert.ok(aiReconciled.scheduleDetail[1].time.includes('14:00-15:40'));

  // Non-contiguous subset teachers merge cleanly, while disjoint teachers still conflict.
  assert.strictEqual(t.courseTeachersConflict('郭世毅,王璐', '郭世毅,宋扬,王璐,吴子扬,刘晓玉'), false);
  assert.strictEqual(t.courseTeachersConflict('张三', '李四'), true);
  const subsetTeacherMerged = t.mergePersonalCourseSources([
    { ...aiListRow, classDateAndPlace: '10-17周[理论]/星期三/第一节-第二节/郭世毅[主讲],王璐[主讲]/大成213' }
  ], [aiGridRows[0]]);
  assert.strictEqual(subsetTeacherMerged.scheduleDetail.length, 1);
  const disjointTeacherMerged = t.mergePersonalCourseSources([
    { courseName: '同课异师', courseNo: 'DIS-1', weeks: '1-8周', weekday: '星期一', section: '第1-2节', teacher: '张三', location: '教101' }
  ], [
    { courseName: '同课异师', courseNo: 'DIS-1', weeks: '1-8周', weekday: '星期一', section: '第1-2节', teacher: '李四', location: '教101' }
  ]);
  assert.strictEqual(disjointTeacherMerged.scheduleDetail.length, 2);

  // GPA rules that existed before the audit are preserved.
  const gpa = t.calculateAverageGpa([
    { KCM: '必修课', KCH: 'A1', XF: '2', JD: '4.0', XSZCJ: '90', KCXZDM_DISPLAY: '必修' },
    { KCM: '通识选修课', KCH: 'B1', XF: '2', JD: '2.0', XSZCJ: '70', KCLBDM_DISPLAY: '通识选修' }
  ], '3.0', '2025012345');
  assert.strictEqual(gpa.excluded, 1);
  assert.strictEqual(gpa.value, '4.0000');

  // Curriculum list merge: fallback portal ID can be replaced by real ID without duplicates.
  const plans = t.mergeCurriculumPlans(
    [{ id: 'portal-name:plan-a', name: '2024 自动化', grade: '2024级', source: 'portal' }],
    [
      { id: 'REAL-001', name: '2024 自动化', credit: '160', source: 'api' },
      { id: 'REAL-001', name: '2024 自动化专业培养方案', major: '自动化', source: 'api-2' }
    ]
  );
  assert.strictEqual(plans.length, 1);
  assert.strictEqual(plans[0].id, 'REAL-001');
  assert.strictEqual(plans[0].name, '2024 自动化专业培养方案');
  assert.strictEqual(plans[0].major, '自动化');

  // Server queryAction is authoritative; name-based endpoint mapping remains a fallback.
  assert.strictEqual(t.allScheduleApiPath('customTeacherAction', '教师课表'), 'modules/qxkbcx/customTeacherAction.do');
  assert.strictEqual(t.allScheduleApiPath('', '教师课表'), 'modules/qxkbcx/lslb.do');
  assert.strictEqual(t.allScheduleApiPath('', '未知类型'), 'modules/qxkbcx/bjlb.do');

  // The raw type endpoint also exposes internal reports that the original page
  // hides when jwAppConfig.hasPermission is false. Keep the extension aligned
  // with the three object-list routes available to the signed-in account.
  const rawTypes = [
    { code: '01', name: '教室课表', queryAction: 'jslb', permission: 'qxkbcx-jaskb' },
    { code: '02', name: '教师课表', queryAction: 'lslb', permission: 'qxkbcx-jskb' },
    { code: '03', name: '学生课表', queryAction: 'xslb', permission: 'qxkbcx-xskb' },
    { code: '05', name: '班级课表', queryAction: 'bjlb', permission: 'qxkbcx-bjkb' }
  ];
  assert.deepStrictEqual(rawTypes.map((raw) => t.mapScheduleType(raw).queryAction), ['jslb', 'lslb', 'xslb', 'bjlb']);
  assert.deepStrictEqual(rawTypes.map((raw) => t.isSupportedAllScheduleType(t.mapScheduleType(raw))), [true, true, false, true]);
  assert.strictEqual(t.normalizedScheduleAction('/modules/qxkbcx/lslb.do'), 'lslb');
  assert.strictEqual(t.scheduleTypeKind({ name: '专业方向课表' }), 'direction');
  assert.strictEqual(t.isAllSchedulePermissionError({ status: 403 }), true);

  // The current deployment uses the dynamic type code as KBLX. Teacher and
  // room details must therefore try 02 and 01 before legacy 06/07 fallbacks.
  const teacherType = { code: '02', name: '教师课表', queryAction: 'lslb' };
  const roomType = { code: '01', name: '教室课表', queryAction: 'jslb' };
  const teacherIdentity = t.allScheduleDetailIdentity({ CODE: '00009945', WID: '9839', XM: '李硕' }, teacherType);
  const roomIdentity = t.allScheduleDetailIdentity({ CODE: 'A101', JASMC: '机211' }, roomType);
  assert.strictEqual(teacherIdentity.typeCode, '02');
  assert.strictEqual(roomIdentity.typeCode, '01');
  assert.strictEqual(t.scheduleDetailTypeCodes(teacherIdentity)[0], '02');
  assert.strictEqual(t.scheduleDetailTypeCodes(roomIdentity)[0], '01');

  // Direct full-school course rows remain clickable after mapping.
  const rawCourse = { KCM: '高等数学', KCH: 'MATH001', SKJS: '李老师', JASMC: 'A101', SKXQMC: '星期一', JC: '1-2' };
  t.state.allRows = [rawCourse];
  const mappedAll = t.mapCourse(rawCourse);
  assert.strictEqual(t.courseIndexForScope(mappedAll, 'all'), 0);
  assert.strictEqual(t.courseAtScopeIndex('all', 0).name, '高等数学');
  assert.strictEqual(t.courseRowsForScope('all').length, 1);

  // Full-school list pagination retries a transient failed page instead of silently dropping it.
  const pageCalls = new Map();
  t.setPostAllScheduleList(async (body) => {
    const page = Number(body.pageNumber || 1);
    pageCalls.set(page, (pageCalls.get(page) || 0) + 1);
    if (page === 2 && pageCalls.get(page) === 1) throw new Error('transient');
    return { datas: { list: { rows: [{ KCM: `课程${page}`, KCH: `C${page}`, JC: '1-2' }], totalSize: 21, pageSize: 10 } } };
  });
  const paged = await t.loadAllScheduleList('CODE', '01', '2026-2027-1');
  assert.strictEqual(paged.rawRows.length, 3);
  assert.strictEqual(pageCalls.get(2), 2);

  // Full-school queries must not clear the independent core-data loading flag.
  t.state.scheduleTypes = [{ code: '01', name: '班级课表', queryAction: 'bjlb' }];
  t.state.allTypeCode = '01';
  t.state.allTermCode = '2026-2027-1';
  t.state.loading = true;
  t.setLoadAllSchedulePages(async () => ({ payload: {}, rows: [{ BJMC: '自动化2601', BJDM: '13022601' }], totalSize: 1 }));
  await t.queryAllSchedule();
  assert.strictEqual(t.state.loading, true);
  assert.strictEqual(t.state.allRetrying, false);

  // A slower stale full-school query cannot overwrite a newer query.
  let releaseFirst;
  const firstGate = new Promise((resolve) => { releaseFirst = resolve; });
  let callNo = 0;
  t.setLoadAllSchedulePages(async () => {
    callNo += 1;
    if (callNo === 1) {
      await firstGate;
      return { payload: {}, rows: [{ BJMC: '旧结果', BJDM: 'OLD' }], totalSize: 1 };
    }
    return { payload: {}, rows: [{ BJMC: '新结果', BJDM: 'NEW' }], totalSize: 1 };
  });
  const firstQuery = t.queryAllSchedule();
  const secondQuery = t.queryAllSchedule();
  await secondQuery;
  releaseFirst();
  await firstQuery;
  assert.strictEqual(t.state.allRows[0].BJDM, 'NEW');

  // Local schedule overlay: school data remains untouched and local data has
  // its own compact schema/adapter instead of being pushed into courses.
  const savedLocalState = JSON.parse(JSON.stringify({
    data: t.state.data,
    termCode: t.state.termCode,
    studentId: t.state.studentId,
    localSchedule: t.state.localSchedule,
    calendar: t.state.calendar
  }));
  const savedCampusState = { ...t.state.campus };
  const savedTransferState = JSON.parse(JSON.stringify(t.state.localScheduleTransfer || {}));
  const localSchool = t.mapCourse({
    courseName: '大学物理', courseNo: 'A-PHYS', weeks: '1-16周', weekday: '星期二', section: '第3-4节',
    teacher: '崔老师', classroom: '逸201'
  });
  const localCourse = t.normalizeLocalScheduleItem({
    id: 'local-course-a', source: 'local', type: 'course', termCode: 'LOCAL-TERM', termName: '本地测试学期',
    title: '自动控制补课', teacher: '本地老师', location: '活动中心', note: '<script>不执行</script>',
    course: { weekNumbers: [1, 2, 3, 4, 5, 6, 7, 8], weekdayIndex: 2, startSection: 4, endSection: 5, startTime: '14:00', endTime: '15:40' }
  });
  const localEvent = t.normalizeLocalScheduleItem({
    id: 'local-event-a', source: 'local', type: 'event', termCode: 'LOCAL-TERM', termName: '本地测试学期',
    title: '摄影社例会', location: '活动中心 201', note: '123',
    event: { date: '2026-08-18', allDay: false, startTime: '18:30', endTime: '20:00' }
  });
  assert.strictEqual(localCourse.source, 'local');
  assert.deepStrictEqual(localCourse.course.weekNumbers, [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.strictEqual(localCourse.course.weekdayIndex, 2);
  assert.strictEqual(localEvent.event.date, '2026-08-18');
  const localEventRowWithNote = t.localScheduleItemToCourseRow(localEvent);
  assert.strictEqual(localEventRowWithNote.section, '');
  assert.strictEqual(t.renderScheduleGrid([localEventRowWithNote], 'personal').includes('第123节'), false);

  // A newly added course represents a one-off adjustment by default: use
  // today's weekday and only the current academic week. If the first-week
  // date is unknown, keep the week blank instead of silently adding weeks 1-16.
  t.state.calendar.firstWeekStart = '2026-08-16';
  assert.deepStrictEqual(t.localScheduleDefaultCourseOccurrence(new Date(2026, 7, 20, 12)), {
    weekNumbers: [1], weekdayIndex: 4
  });
  t.state.calendar.firstWeekStart = '';
  assert.deepStrictEqual(t.localScheduleDefaultCourseOccurrence(new Date(2026, 7, 20, 12)), {
    weekNumbers: [], weekdayIndex: 4
  });
  const localDefaultToday = new Date();
  const todaySunday = new Date(localDefaultToday.getFullYear(), localDefaultToday.getMonth(), localDefaultToday.getDate() - localDefaultToday.getDay(), 12);
  t.state.calendar.firstWeekStart = `${todaySunday.getFullYear()}-${String(todaySunday.getMonth() + 1).padStart(2, '0')}-${String(todaySunday.getDate()).padStart(2, '0')}`;
  const newCourseDraft = t.localScheduleDraftFromItem(null, 'course');
  assert.deepStrictEqual(newCourseDraft.course.weekNumbers, [1]);
  assert.strictEqual(newCourseDraft.course.weekdayIndex, localDefaultToday.getDay());
  t.state.localSchedule.editorOpen = true;
  t.state.localSchedule.draft = newCourseDraft;
  const currentCourseEditor = t.localScheduleEditorMarkup();
  assert.ok(currentCourseEditor.includes('默认只添加本周这一次'));
  assert.ok(currentCourseEditor.includes('value="1"'));
  t.state.calendar.firstWeekStart = '';
  const unknownWeekDraft = t.localScheduleDraftFromItem(null, 'course');
  assert.deepStrictEqual(unknownWeekDraft.course.weekNumbers, []);
  assert.strictEqual(unknownWeekDraft.course.weekdayIndex, localDefaultToday.getDay());
  t.state.localSchedule.draft = unknownWeekDraft;
  const unknownWeekEditor = t.localScheduleEditorMarkup();
  assert.ok(unknownWeekEditor.includes('无法自动计算当前教学周'));
  assert.ok(unknownWeekEditor.includes('id="localWeekStart" type="number" min="1" max="60" value=""'));
  t.state.localSchedule.editorOpen = false;
  t.state.localSchedule.draft = null;

  // Event fields are independent from course defaults. Empty section values
  // remain canonical nulls, including when an older payload used ""/null.
  const blankSectionEvent = t.normalizeLocalScheduleItem({
    id: 'event-blank-sections', type: 'event', termCode: 'LOCAL-TERM', title: '空节次日程',
    event: { date: '2026-08-18', startTime: '19:29', endTime: '19:35', startSection: '', endSection: null }
  });
  assert.strictEqual(blankSectionEvent.event.startSection, null);
  assert.strictEqual(blankSectionEvent.event.endSection, null);
  assert.strictEqual(blankSectionEvent.course.startSection, null);
  const newEventDraft = t.localScheduleDraftFromItem(null, 'event');
  assert.strictEqual(newEventDraft.event.startSection, null);
  assert.strictEqual(newEventDraft.event.endSection, null);
  const editedMissingEvent = t.localScheduleDraftFromItem(blankSectionEvent, 'event');
  assert.strictEqual(editedMissingEvent.event.startSection, null);
  assert.strictEqual(editedMissingEvent.event.endSection, null);
  const previousEditorState = { editorOpen: t.state.localSchedule.editorOpen, draft: t.state.localSchedule.draft, editingId: t.state.localSchedule.editingId };
  t.state.localSchedule.editorOpen = true;
  t.state.localSchedule.draft = newEventDraft;
  const eventEditorMarkup = t.localScheduleEditorMarkup();
  assert.strictEqual((eventEditorMarkup.match(/<option value="" selected>未指定<\/option>/g) || []).length, 2);
  assert.strictEqual(eventEditorMarkup.includes('<option value="1" selected>第1节</option>'), false);
  t.state.localSchedule.editorOpen = previousEditorState.editorOpen;
  t.state.localSchedule.draft = previousEditorState.draft;
  t.state.localSchedule.editingId = previousEditorState.editingId;
  const endSectionSelect = document.getElementById('localEndSection');
  endSectionSelect.options = [{ value: '', hidden: false }, { value: '2', hidden: false }, { value: '3', hidden: false }, { value: '4', hidden: false }];
  endSectionSelect.value = '';
  t.syncLocalScheduleEndSectionSelect('3');
  assert.strictEqual(endSectionSelect.value, '3');
  t.syncLocalScheduleEndSectionSelect('');
  assert.strictEqual(endSectionSelect.value, '');
  t.state.termCode = 'LOCAL-TERM';
  t.state.studentId = 'student-A';
  t.state.calendar.firstWeekStart = '';
  t.state.data.courses = [localSchool];
  t.state.data.scheduleDetail = [localSchool];
  t.state.localSchedule = {
    hydrated: true, loading: false, items: [localCourse, localEvent], hiddenSchoolEntries: [],
    profileKey: 'student-A', editorOpen: false, managerOpen: false, editingId: '', draft: null,
    editorError: '', conflict: null, filter: 'all', corrupted: false, lastCsvSkipped: 0
  };
  const localRows = t.mergedPersonalScheduleRows(t.state.data.courses);
  assert.strictEqual(localRows.filter((row) => row.source === 'local').length, 2);
  assert.strictEqual(t.state.data.courses.some((row) => row.source === 'local'), false);
  assert.strictEqual(t.state.data.scheduleDetail.some((row) => row.source === 'local'), false);
  assert.ok(localRows.some((row) => row.localId === 'local-course-a' && row.weekday === '星期二'));
  const localPersonalMarkup = t.renderPersonal();
  assert.ok(localPersonalMarkup.includes('自动控制补课'));
  assert.ok(localPersonalMarkup.includes('open-local-editor'));
  assert.ok(localPersonalMarkup.includes('管理自定义安排'));
  const localSettingsMarkup = t.renderSettings();
  assert.ok(localSettingsMarkup.includes('清除教务缓存'));
  assert.ok(localSettingsMarkup.includes('清除全部自定义安排'));
  assert.ok(!localSettingsMarkup.includes('value="builtin"'));
  assert.ok(!localSettingsMarkup.includes('Android Keystore'));
  // Settings owns the same local-schedule workflow as the timetable page. Its
  // manager, editor, conflict, and detail overlays must render immediately on
  // the page where the action was triggered instead of appearing after a later
  // route switch.
  t.state.localSchedule.managerOpen = true;
  assert.ok(t.renderSettings().includes('aria-label="管理自定义安排"'));
  t.state.localSchedule.managerOpen = false;
  t.state.localSchedule.editorOpen = true;
  t.state.localSchedule.draft = t.localScheduleDraftFromItem(localCourse, 'course');
  assert.ok(t.renderSettings().includes('aria-label="编辑本地课程"'));
  t.state.localSchedule.editorOpen = false;
  t.state.localSchedule.draft = null;
  t.state.selectedCourse = t.localScheduleItemToCourseRow(localEvent);
  assert.ok(t.renderCourseDetailModal().includes('自定义安排详情'));
  assert.ok(t.renderSettings().includes('自定义安排详情'));
  assert.ok(t.renderOverview().includes('自定义安排详情'));
  const overviewPriorityMarkup = t.renderOverviewPriority({
    state: 'next', course: localRows.find((row) => row.localId === 'local-course-a'), until: 30
  });
  assert.ok(overviewPriorityMarkup.startsWith('<button'));
  assert.ok(overviewPriorityMarkup.includes('data-action="show-local-schedule"'));
  assert.ok(t.renderOverviewPriority({ state: 'next', course: localSchool, until: 30 }).includes('data-action="show-course"'));
  t.state.selectedCourse = null;
  t.state.localSchedule.managerOpen = true;
  assert.strictEqual(t.hasActiveModalState(), true);
  t.clearActiveModalState();
  assert.strictEqual(t.hasActiveModalState(), false);
  assert.strictEqual(t.state.localSchedule.managerOpen, false);
  assert.strictEqual(t.state.localSchedule.editorOpen, false);
  assert.strictEqual(t.state.localSchedule.conflict, null);
  assert.ok(t.renderOverview().includes('今日时间线'));

  // An exact-date event is visible without firstWeekStart; a recurring school
  // course remains conservatively excluded until the academic week is known.
  const eventRow = localRows.find((row) => row.localId === 'local-event-a');
  assert.strictEqual(t.filterCoursesForDate(localRows, new Date(2026, 7, 18)).some((row) => row.localId === 'local-event-a'), true);
  assert.strictEqual(t.filterCoursesForDate([localSchool], new Date(2026, 7, 18)).length, 0);
  assert.strictEqual(t.overviewNextCourse([localSchool], new Date(2026, 7, 18, 9, 0)).state, 'unknown');

  // Collision results are explicit: none / possible / confirmed. Clock ranges
  // win over sections when both sides are complete; sections are only a
  // fallback when clock data cannot decide.
  t.state.calendar.firstWeekStart = '2026-08-16';
  assert.deepStrictEqual(t.SCHEDULE_COLLISION_STATUS, { NONE: 'none', POSSIBLE: 'possible', CONFIRMED: 'confirmed' });
  const overlapCourse = t.normalizeLocalScheduleItem({
    id: 'local-course-overlap', type: 'course', termCode: 'LOCAL-TERM', title: '冲突课程',
    course: { weekNumbers: [1, 2, 3, 4, 5, 6, 7, 8], weekdayIndex: 2, startSection: 4, endSection: 5 }
  });
  const disjointCourse = t.normalizeLocalScheduleItem({
    id: 'local-course-disjoint', type: 'course', termCode: 'LOCAL-TERM', title: '不冲突课程',
    course: { weekNumbers: [9, 10, 11, 12, 13, 14, 15, 16], weekdayIndex: 2, startSection: 4, endSection: 5 }
  });
  const shortSchool = { ...localSchool, weeks: '1-8周', time: '1-8周 星期二 第3-4节', detail: '1-8周 星期二 第3-4节 逸201' };
  const overlapResult = t.compareScheduleItemsOverlap(t.localScheduleItemToCourseRow(overlapCourse), localSchool);
  assert.strictEqual(overlapResult.status, 'confirmed');
  assert.strictEqual(t.compareScheduleItemsOverlap(t.localScheduleItemToCourseRow(disjointCourse), shortSchool).status, 'none');

  const schoolElectrical = t.mapCourse({ courseName: '电路原理', courseNo: 'A-ELEC', weeks: '1-16周', weekday: '星期二', section: '第1-2节', time: '08:00-09:40' });
  const schoolSports = t.mapCourse({ courseName: '体育（二）', courseNo: 'A-SPORT', weeks: '1-16周', weekday: '星期二', section: '第3-4节', time: '10:00-11:40' });
  const schoolPhysics = t.mapCourse({ courseName: '大学物理（一）', courseNo: 'A-PHYSICS', weeks: '1-16周', weekday: '星期二', section: '第5-6节', time: '14:00-15:40' });
  const event1929 = t.normalizeLocalScheduleItem({
    id: 'event-1929', type: 'event', termCode: 'LOCAL-TERM', title: '19:29 测试日程',
    event: { date: '2026-08-18', startTime: '19:29', endTime: '19:35', startSection: null, endSection: null }
  });
  const event1929Row = t.localScheduleItemToCourseRow(event1929);
  [schoolElectrical, schoolSports, schoolPhysics].forEach((course) => {
    assert.strictEqual(t.compareScheduleItemsOverlap(event1929Row, course).status, 'none');
  });
  assert.strictEqual(t.localScheduleRowHasConflict(event1929Row, [event1929Row, schoolElectrical, schoolSports, schoolPhysics]), false);

  const event1430 = t.normalizeLocalScheduleItem({ id: 'event-1430', type: 'event', termCode: 'LOCAL-TERM', title: '14:30 测试日程', event: { date: '2026-08-18', startTime: '14:30', endTime: '15:00' } });
  assert.strictEqual(t.compareScheduleItemsOverlap(t.localScheduleItemToCourseRow(event1430), schoolElectrical).status, 'none');
  assert.strictEqual(t.compareScheduleItemsOverlap(t.localScheduleItemToCourseRow(event1430), schoolSports).status, 'none');
  assert.strictEqual(t.compareScheduleItemsOverlap(t.localScheduleItemToCourseRow(event1430), schoolPhysics).status, 'confirmed');
  const edgeEvent = t.normalizeLocalScheduleItem({ id: 'event-edge', type: 'event', termCode: 'LOCAL-TERM', title: '边界测试日程', event: { date: '2026-08-18', startTime: '15:40', endTime: '16:00' } });
  assert.strictEqual(t.compareScheduleItemsOverlap(t.localScheduleItemToCourseRow(edgeEvent), schoolPhysics).status, 'none');
  const containedEvent = t.normalizeLocalScheduleItem({ id: 'event-contained', type: 'event', termCode: 'LOCAL-TERM', title: '包含测试日程', event: { date: '2026-08-18', startTime: '14:10', endTime: '14:20' } });
  const broadEvent = t.normalizeLocalScheduleItem({ id: 'event-broad', type: 'event', termCode: 'LOCAL-TERM', title: '长时段测试日程', event: { date: '2026-08-18', startTime: '13:00', endTime: '17:00' } });
  assert.strictEqual(t.compareScheduleItemsOverlap(t.localScheduleItemToCourseRow(containedEvent), schoolPhysics).status, 'confirmed');
  assert.strictEqual(t.compareScheduleItemsOverlap(t.localScheduleItemToCourseRow(broadEvent), schoolPhysics).status, 'confirmed');

  const otherDateEvent = t.normalizeLocalScheduleItem({ id: 'event-other-date', type: 'event', termCode: 'LOCAL-TERM', title: '其他日期', event: { date: '2026-08-19', startTime: '14:30', endTime: '15:00' } });
  assert.strictEqual(t.compareScheduleItemsOverlap(t.localScheduleItemToCourseRow(otherDateEvent), schoolPhysics).status, 'none');
  const mondayCourse = t.normalizeLocalScheduleItem({ id: 'local-monday', type: 'course', termCode: 'LOCAL-TERM', title: '周一课程', course: { weekNumbers: [1], weekdayIndex: 1, startSection: 5, endSection: 6 } });
  assert.strictEqual(t.compareScheduleItemsOverlap(t.localScheduleItemToCourseRow(mondayCourse), schoolPhysics).status, 'none');
  const laterWeeksCourse = t.normalizeLocalScheduleItem({ id: 'local-later', type: 'course', termCode: 'LOCAL-TERM', title: '后半学期', course: { weekNumbers: [9, 10], weekdayIndex: 2, startSection: 5, endSection: 6 } });
  const earlySchoolPhysics = { ...schoolPhysics, weeks: '1-8周' };
  assert.strictEqual(t.compareScheduleItemsOverlap(t.localScheduleItemToCourseRow(laterWeeksCourse), earlySchoolPhysics).status, 'none');
  const oddWeeksCourse = t.normalizeLocalScheduleItem({ id: 'local-odd', type: 'course', termCode: 'LOCAL-TERM', title: '单周课程', course: { weekNumbers: [1, 3, 5], weekdayIndex: 2, startSection: 5, endSection: 6 } });
  const evenWeeksCourse = t.normalizeLocalScheduleItem({ id: 'local-even', type: 'course', termCode: 'LOCAL-TERM', title: '双周课程', course: { weekNumbers: [2, 4, 6], weekdayIndex: 2, startSection: 5, endSection: 6 } });
  assert.strictEqual(t.compareScheduleItemsOverlap(t.localScheduleItemToCourseRow(oddWeeksCourse), t.localScheduleItemToCourseRow(evenWeeksCourse)).status, 'none');

  const sectionOnlyLocal = t.normalizeLocalScheduleItem({ id: 'local-section-only', type: 'course', termCode: 'LOCAL-TERM', title: '只填节次', course: { weekNumbers: [1], weekdayIndex: 2, startSection: 3, endSection: 4 } });
  const sectionOnlySchool = t.mapCourse({ courseName: '无时间课程', courseNo: 'A-NOTIME', weeks: '1周', weekday: '星期二', section: '第4-5节' });
  assert.strictEqual(t.compareScheduleItemsOverlap(t.localScheduleItemToCourseRow(sectionOnlyLocal), sectionOnlySchool).status, 'confirmed');
  const sectionSeparatedLocal = t.normalizeLocalScheduleItem({ id: 'local-section-separated', type: 'course', termCode: 'LOCAL-TERM', title: '节次不重叠', course: { weekNumbers: [1], weekdayIndex: 2, startSection: 1, endSection: 2 } });
  assert.strictEqual(t.compareScheduleItemsOverlap(t.localScheduleItemToCourseRow(sectionSeparatedLocal), sectionOnlySchool).status, 'none');
  const unknownLocal = t.normalizeLocalScheduleItem({ id: 'local-unknown', type: 'course', termCode: 'LOCAL-TERM', title: '信息不全', course: { weekNumbers: [1], weekdayIndex: 2 } });
  assert.strictEqual(t.compareScheduleItemsOverlap(t.localScheduleItemToCourseRow(unknownLocal), schoolPhysics).status, 'possible');
  assert.strictEqual(t.localScheduleRowHasConflict(t.localScheduleItemToCourseRow(unknownLocal), [t.localScheduleItemToCourseRow(unknownLocal), schoolPhysics]), false);

  const timedEventA = t.normalizeLocalScheduleItem({ id: 'event-a', type: 'event', termCode: 'LOCAL-TERM', title: 'A', event: { date: '2026-08-18', startTime: '14:00', endTime: '15:00' } });
  const timedEventB = t.normalizeLocalScheduleItem({ id: 'event-b', type: 'event', termCode: 'LOCAL-TERM', title: 'B', event: { date: '2026-08-18', startTime: '14:30', endTime: '16:00' } });
  const timedEventRow = t.localScheduleItemToCourseRow(timedEventA);
  const overviewActive = t.overviewNextCourse([timedEventRow], new Date(2026, 7, 18, 14, 30));
  assert.strictEqual(overviewActive.state, 'active');
  assert.strictEqual(overviewActive.course.localId, 'event-a');
  assert.strictEqual(t.overviewTodayCourses([timedEventRow], new Date(2026, 7, 18)).length, 1);
  assert.strictEqual(t.compareScheduleItemsOverlap(t.localScheduleItemToCourseRow(timedEventA), t.localScheduleItemToCourseRow(timedEventB)).status, 'confirmed');
  const allDayEvent = t.normalizeLocalScheduleItem({ id: 'event-all-day', type: 'event', termCode: 'LOCAL-TERM', title: '校庆', event: { date: '2026-08-18', allDay: true } });
  assert.strictEqual(t.compareScheduleItemsOverlap(t.localScheduleItemToCourseRow(allDayEvent), t.localScheduleItemToCourseRow(timedEventB)).status, 'none');
  const dateOnlyEvent = t.normalizeLocalScheduleItem({ id: 'event-date-only', type: 'event', termCode: 'LOCAL-TERM', title: '日期备注', event: { date: '2026-08-18', allDay: false, startTime: '', endTime: '', startSection: null, endSection: null } });
  assert.strictEqual(t.compareScheduleItemsOverlap(t.localScheduleItemToCourseRow(dateOnlyEvent), schoolPhysics).status, 'none');

  // Import analysis keeps confirmed and possible collision buckets separate.
  const savedAllDetail = t.state.allDetail;
  t.state.allDetail = { courses: [schoolPhysics], typeName: '全校课表', name: '测试课表' };
  const importedPhysics = t.mapCourse({ courseName: '导入物理', courseNo: 'I-PHYSICS', weeks: '1-16周', weekday: '星期二', section: '第5-6节', time: '14:30-15:00' });
  const importedUnknown = t.mapCourse({ courseName: '信息不全导入', courseNo: 'I-UNKNOWN', weeks: '1-16周', weekday: '星期二' });
  const transferResult = t.analyzeCourseTransferCollisions([importedPhysics, importedUnknown]);
  assert.ok(transferResult.conflicts.some((item) => item.imported === importedPhysics && item.status === 'confirmed'));
  assert.ok(transferResult.possible.some((item) => item.imported === importedUnknown && item.status === 'possible'));
  assert.ok(t.renderCourseTransferCollisionResult(transferResult).includes('可能冲突'));
  t.state.allDetail = savedAllDetail;

  // “同时保留” is the default merge; “仅保留新安排” is represented by a
  // hidden occurrence key and never mutates the school arrays.
  const occurrenceKey = t.schoolScheduleOccurrenceKey(localSchool);
  t.state.localSchedule.hiddenSchoolEntries = [{ key: occurrenceKey, termCode: 'LOCAL-TERM', label: '大学物理', hiddenByLocalId: 'local-course-a' }];
  assert.strictEqual(t.mergedPersonalScheduleRows(t.state.data.courses).some((row) => row.name === '大学物理'), false);
  assert.strictEqual(t.state.data.courses[0].name, '大学物理');
  t.state.localSchedule.hiddenSchoolEntries = [];
  assert.strictEqual(t.mergedPersonalScheduleRows(t.state.data.courses).some((row) => row.name === '大学物理'), true);

  // Local course can be represented by WakeUp CSV; an exact-date event without
  // a teaching week/section is skipped and reports the count instead of faking a
  // section number.
  t.state.localSchedule.items = [localCourse, localEvent];
  const localCsv = t.scheduleCsvEntries('personal');
  assert.ok(localCsv.some((entry) => entry.courseName === '自动控制补课'));
  assert.strictEqual(localCsv.skippedCount, 1);
  assert.strictEqual(t.scheduleCsvHasRows('personal'), true);

  // Student profile keys are different and deterministic.
  assert.notStrictEqual(t.localScheduleStorageKey('student-A'), t.localScheduleStorageKey('student-B'));
  assert.strictEqual(t.localScheduleProfileKey('student-A'), 'student-A');
  assert.strictEqual(t.localSchedulePayload().schema, 'zhizhang-local-schedule/v1');
  assert.strictEqual(t.localSchedulePayload().studentId, 'student-A');

  // AI batch import: the prompt is generated from the live campus table and
  // the configured first Sunday; the parser accepts both week/weekday and
  // explicit dates without trusting external ids or raw fields.
  t.state.campus.code = 'nanhu';
  t.state.calendar.firstWeekStart = '2024-02-25';
  const nanhuPrompt = t.localScheduleAiPrompt();
  assert.ok(nanhuPrompt.includes('南湖校区'));
  assert.ok(nanhuPrompt.includes('第一周周日：2024-02-25'));
  assert.ok(nanhuPrompt.includes('第1节：08:00-08:45'));
  assert.ok(nanhuPrompt.includes('第12节：21:15-22:00'));
  assert.ok(nanhuPrompt.includes('zhizhang-schedule-import/v1'));
  const scheduleActionMarkup = t.personalScheduleActions();
  assert.ok(scheduleActionMarkup.includes('schedule-primary-actions'));
  assert.ok(scheduleActionMarkup.includes('<details class="schedule-tools">'));
  assert.ok(!scheduleActionMarkup.includes('<details class="schedule-tools" open'));
  assert.ok(scheduleActionMarkup.includes('data-action="open-day-moves"'));
  assert.ok(scheduleActionMarkup.includes('data-action="open-schedule-image-export"'));
  assert.ok(scheduleActionMarkup.includes('data-action="open-local-schedule-ai-prompt"'));
  t.state.campus.code = 'hunnan';
  assert.ok(t.localScheduleAiPrompt().includes('第1节：08:30-09:15'));
  t.state.campus.code = 'nanhu';
  assert.deepStrictEqual(t.localScheduleTransferWeekNumbers('第1-6周（单周）'), [1, 3, 5]);
  assert.deepStrictEqual(t.localScheduleTransferWeekNumbers('1-6周（双周）'), [2, 4, 6]);
  assert.deepStrictEqual(t.localScheduleTransferParseDate('2024年2月29日', 2024), { date: '2024-02-29', inferredYear: false, error: '' });
  assert.strictEqual(t.localScheduleTransferParseDate('2023-02-29', 2023).date, '');

  const aiImportText = JSON.stringify({
    schema: 'zhizhang-schedule-import/v1', schemaVersion: 1,
    context: { termCode: 'LOCAL-TERM', termName: '本地测试学期', firstWeekSunday: '2024-02-25', campus: 'nanhu' },
    items: [
      { type: 'course', title: '日期课', courseCode: 'LEAP-001', credit: '3', category: '专业课', assessment: '考试课', requirement: '必修', dates: ['2024-02-29'], startSection: 3, endSection: 4, location: '南湖校区 教101', teacher: '张三', id: '外部ID', raw: { password: '不要保存' } },
      { type: 'course', title: '周次课', weeks: '第2-4周', weekday: '星期一', section: '第5-6节', location: '教202', teacher: '李四', startTime: '14:00', endTime: '15:40' },
      { type: 'event', title: '班会', dates: ['2024-03-03'], allDay: true, location: '会议室' }
    ]
  }, null, 2);
  const parsedAiImport = t.parseLocalScheduleTransferText(aiImportText);
  const aiRows = parsedAiImport.items.flatMap((item, index) => t.normalizeLocalScheduleImportItems(item, index, parsedAiImport.context));
  assert.strictEqual(aiRows[0].item.course.weekdayIndex, 4);
  assert.deepStrictEqual(aiRows[0].item.course.weekNumbers, [1]);
  assert.strictEqual(aiRows[0].item.course.startSection, 3);
  assert.strictEqual(aiRows[0].item.location.includes('教101'), true);
  assert.strictEqual(aiRows[0].item.courseCode, 'LEAP-001');
  assert.strictEqual(aiRows[0].item.credit, '3');
  assert.strictEqual(aiRows[0].item.category, '专业课');
  assert.strictEqual(aiRows[0].item.assessment, '考试课');
  assert.strictEqual(aiRows[0].item.requirement, '必修');
  assert.strictEqual(aiRows[0].item.id === '外部ID', false);
  assert.strictEqual(aiRows[0].item.raw, undefined);
  assert.deepStrictEqual(aiRows[1].item.course.weekNumbers, [2, 3, 4]);
  assert.strictEqual(aiRows[1].item.course.weekdayIndex, 1);
  assert.strictEqual(aiRows[1].item.course.startTime, '');
  assert.strictEqual(aiRows[1].warnings.some((message) => message.includes('校区') || message.includes('标准时间')), false);
  assert.strictEqual(aiRows[2].item.type, 'event');
  assert.strictEqual(aiRows[2].item.event.date, '2024-03-03');
  const nestedCourseRow = t.normalizeLocalScheduleImportItems({
    type: 'course',
    course: {
      title: '嵌套字段课', courseCode: 'NEST-001', credit: 2, teacher: '嵌套老师', location: '教303',
      weeks: '1周', weekday: '周一', sections: '第1-2节', startTime: '08:00', endTime: '09:40'
    }
  }, 0, parsedAiImport.context)[0];
  assert.strictEqual(nestedCourseRow.item.title, '嵌套字段课');
  assert.strictEqual(nestedCourseRow.item.courseCode, 'NEST-001');
  assert.strictEqual(nestedCourseRow.item.credit, '2');
  assert.strictEqual(nestedCourseRow.item.teacher, '嵌套老师');
  assert.strictEqual(nestedCourseRow.item.location, '教303');
  assert.deepStrictEqual([nestedCourseRow.item.course.startSection, nestedCourseRow.item.course.endSection], [1, 2]);
  assert.strictEqual(nestedCourseRow.item.course.startTime, '');
  assert.strictEqual(t.localScheduleTransferInferSections('08:00', '09:40', 'nanhu').start, 1);
  const timeInferredRow = t.normalizeLocalScheduleImportItems({
    type: 'course', title: '时间反推课', weeks: [1], weekday: '周一', startTime: '08:00', endTime: '09:40'
  }, 0, parsedAiImport.context)[0];
  assert.deepStrictEqual([timeInferredRow.item.course.startSection, timeInferredRow.item.course.endSection], [1, 2]);
  assert.strictEqual(timeInferredRow.item.course.startTime, '');
  assert.ok(timeInferredRow.warnings.some((message) => message.includes('反推')));
  const mismatchedTimeRow = t.normalizeLocalScheduleImportItems({
    type: 'course', title: '时间校验课', weeks: [1], weekday: '周一', startSection: 1, endSection: 2,
    startTime: '10:00', endTime: '10:45'
  }, 0, parsedAiImport.context)[0];
  assert.strictEqual(mismatchedTimeRow.item.course.startTime, '');
  assert.ok(mismatchedTimeRow.warnings.some((message) => message.includes('不一致')));
  const inferredEvent = t.normalizeLocalScheduleImportItems({ title: '日期日程', date: '2024-02-29', startSection: 3, endSection: 4 }, 0, parsedAiImport.context)[0];
  assert.strictEqual(inferredEvent.item.type, 'event');
  assert.strictEqual(inferredEvent.item.event.date, '2024-02-29');

  t.state.calendar.firstWeekStart = '';
  const missingFirstWeekContext = t.localScheduleTransferContext({ context: { termCode: 'LOCAL-TERM', campus: 'nanhu' } });
  const missingFirstWeek = t.normalizeLocalScheduleImportItems({ type: 'course', title: '无法换算', date: '2024-02-29', startSection: 1, endSection: 2 }, 0, missingFirstWeekContext)[0];
  assert.ok(missingFirstWeek.errors.some((message) => message.includes('第一周周日')));
  const importPreview = t.buildLocalScheduleImportPreview(JSON.stringify({
    schema: 'zhizhang-schedule-import/v1', schemaVersion: 1,
    context: { termCode: 'LOCAL-TERM', firstWeekSunday: '2024-02-25', campus: 'nanhu' },
    items: [
      { type: 'course', title: '批量重复', weeks: [1], weekday: '周一', startSection: 1, endSection: 2 },
      { type: 'course', title: '批量重复', weeks: [1], weekday: '周一', startSection: 1, endSection: 2 }
    ]
  }));
  assert.strictEqual(importPreview.valid.length, 1);
  assert.strictEqual(importPreview.duplicateCount, 1);

  // Editing an item does not collide with itself.
  t.state.localSchedule.items = [localCourse];
  t.state.data.courses = [];
  t.state.data.scheduleDetail = [];
  const selfOnly = t.localScheduleItemToCourseRow(localCourse);
  assert.strictEqual(t.findLocalScheduleConflicts(localCourse).length, 0);
  assert.strictEqual(t.compareScheduleItemsOverlap(selfOnly, selfOnly).status, 'confirmed');

  // Homeapp schedule grid endpoint fallback, arrangedList isolation, and empty/mixed guards.
  const homeappGridRow = {
    courseName: '计算机组成原理',
    courseCode: 'A1308000099',
    teachClassId: 'T99001',
    credit: '3.5',
    campusName: '浑南校区',
    placeName: '一舍101',
    weeksAndTeachers: '1-16周[理论]/张老师',
    dayOfWeek: 2,
    beginSection: 3,
    endSection: 4,
    beginTime: '10:00',
    endTime: '11:40',
    titleDetail: ['1-16周 星期二 第3-4节 张老师 浑南校区 一舍101']
  };
  const homeappNotArranged = [
    { courseName: '毕业设计（一）', courseCode: 'P001' },
    { courseName: '认识实习', courseCode: 'P002' },
    { courseName: '生产实习', courseCode: 'P003' }
  ];
  const homeappGridPayload = {
    code: '0',
    datas: {
      arrangedList: [homeappGridRow],
      notArrangeList: homeappNotArranged,
      practiceList: []
    }
  };
  assert.strictEqual(t.findArrangedScheduleList(homeappGridPayload).length, 1);
  const homeappInspected = t.inspectScheduleResponse({ status: 'fulfilled', value: homeappGridPayload }, 'grid');
  assert.strictEqual(homeappInspected.ok, true);
  assert.strictEqual(homeappInspected.rows.length, 1);
  assert.strictEqual(homeappInspected.rows[0].courseName, '计算机组成原理');

  const homeappReconciled = t.reconcileScheduleSources(
    null,
    { status: 'fulfilled', value: { datas: [{ courseName: '计算机组成原理', courseNo: 'A1308000099' }] } },
    { status: 'fulfilled', value: homeappGridPayload },
    '2026-12-13T10:00:00.000Z'
  );
  assert.strictEqual(homeappReconciled.scheduleSources.grid.status, 'fresh');
  assert.strictEqual(homeappReconciled.scheduleDetail.length, 1);
  assert.strictEqual(homeappReconciled.scheduleDetail[0].weekday, '星期二');
  assert.strictEqual(homeappReconciled.scheduleDetail[0].section, '第3-4节');
  assert.strictEqual(homeappReconciled.scheduleDetail[0].location, '一舍101');
  assert.strictEqual(homeappReconciled.scheduleDetail[0].campus, '浑南校区');
  assert.ok(homeappReconciled.scheduleDetail[0].time.includes('10:00-11:40'));

  const homeappEmptyGrid = t.inspectScheduleResponse({
    status: 'fulfilled',
    value: { code: '0', datas: { arrangedList: [], notArrangeList: homeappNotArranged, practiceList: [] } }
  }, 'grid');
  assert.deepStrictEqual(homeappEmptyGrid, { ok: true, rows: [], explicitEmpty: false });

  const mixedArrangedGrid = t.inspectScheduleResponse({
    status: 'fulfilled',
    value: { code: '0', datas: { arrangedList: [homeappGridRow, { courseName: '无节次实践课', courseCode: 'P004' }] } }
  }, 'grid');
  assert.strictEqual(mixedArrangedGrid.ok, true);
  assert.strictEqual(mixedArrangedGrid.rows.length, 1);

  const allInvalidGrid = t.inspectScheduleResponse({
    status: 'fulfilled',
    value: { code: '0', datas: { arrangedList: [{ courseName: '无排课字段课程', courseCode: 'P005' }] } }
  }, 'grid');
  assert.deepStrictEqual(allInvalidGrid, { ok: false, error: '网格格式无法识别' });

  const calledUrls = [];
  t.setRequestJson(async (url) => {
    calledUrls.push(String(url));
    if (String(url).includes('/homeapp/api/home/student/getMyScheduleDetail.do')) {
      return homeappGridPayload;
    }
    throw new Error('should not hit kbapp when homeapp GET succeeds');
  });
  const fromHomeGet = await t.postNativeScheduleDetail('2026-2027-1');
  assert.strictEqual(fromHomeGet, homeappGridPayload);
  assert.strictEqual(calledUrls.length, 1);
  assert.ok(calledUrls[0].includes('/homeapp/api/home/student/getMyScheduleDetail.do'));

  const postCalls = [];
  t.setRequestJson(async (url, opts = {}) => {
    postCalls.push({ url: String(url), method: opts.method || 'GET' });
    if (String(url).includes('/homeapp/api/home/student/getMyScheduleDetail.do') && (opts.method || 'GET') === 'GET') {
      throw new Error('GET disabled');
    }
    if (String(url).includes('/homeapp/api/home/student/getMyScheduleDetail.do') && opts.method === 'POST') {
      return homeappGridPayload;
    }
    throw new Error('unexpected kbapp fallback');
  });
  const fromHomePost = await t.postNativeScheduleDetail('2026-2027-1');
  assert.strictEqual(fromHomePost, homeappGridPayload);
  assert.deepStrictEqual(postCalls.map((item) => item.method), ['GET', 'POST']);

  const emptyHomePayload = { code: '0', datas: { arrangedList: [], notArrangeList: homeappNotArranged, practiceList: [] } };
  t.setRequestJson(async (url) => {
    if (String(url).includes('/homeapp/api/home/student/getMyScheduleDetail.do')) {
      return emptyHomePayload;
    }
    throw new Error('HTTP 403');
  });
  const emptyPreserved = await t.postNativeScheduleDetail('2026-2027-1');
  assert.strictEqual(emptyPreserved, emptyHomePayload);

  const fallbackCalls = [];
  const kbPayload = { datas: { getMyScheduleDetail: { arrangedList: [homeappGridRow] } } };
  t.setRequestJson(async (url) => {
    fallbackCalls.push(String(url));
    if (String(url).includes('/homeapp/')) throw new Error('homeapp unavailable');
    if (String(url).includes('/kbapp/api/wdkbcx/getMyScheduleDetail.do')) return kbPayload;
    throw new Error('HTTP 403');
  });
  const fromKbFallback = await t.postNativeScheduleDetail('2026-2027-1');
  assert.strictEqual(fromKbFallback, kbPayload);
  assert.ok(fallbackCalls.some((url) => url.includes('/kbapp/api/wdkbcx/getMyScheduleDetail.do')));
  t.resetRequestJson();

  // Automatic silent switch from empty-permission "本科生" role to "学生" role.
  const emptyUndergradCurrentUser = {
    code: '0',
    datas: {
      userGroups: [
        { roleId: '9841485e4e7c43d1a0a9309740eb177f', roleName: '学生', rzlbdm: '90001', currentRole: null, redirectUrl: null, appLists: [] },
        { roleId: '6f1f1cfda1394fcc97c45d6362d44e39', roleName: '本科生', rzlbdm: '90001', currentRole: true, redirectUrl: null, appLists: [] }
      ]
    }
  };
  assert.deepStrictEqual(t.preferredAcademicStudentRole(emptyUndergradCurrentUser), {
    fromRoleId: '6f1f1cfda1394fcc97c45d6362d44e39',
    fromRoleName: '本科生',
    toRoleId: '9841485e4e7c43d1a0a9309740eb177f',
    toRoleName: '学生'
  });
  assert.strictEqual(t.preferredAcademicStudentRole({
    datas: {
      userGroups: [
        { roleId: '9841485e4e7c43d1a0a9309740eb177f', roleName: '学生', currentRole: true, appLists: [] },
        { roleId: '6f1f1cfda1394fcc97c45d6362d44e39', roleName: '本科生', currentRole: null, appLists: [] }
      ]
    }
  }), null);
  assert.strictEqual(t.preferredAcademicStudentRole({
    datas: {
      userGroups: [
        { roleId: '9841485e4e7c43d1a0a9309740eb177f', roleName: '学生', currentRole: null, appLists: [] },
        { roleId: '6f1f1cfda1394fcc97c45d6362d44e39', roleName: '本科生', currentRole: true, appLists: [{ appName: '我的课表' }] }
      ]
    }
  }), null);
  assert.strictEqual(t.preferredAcademicStudentRole({
    datas: {
      userGroups: [
        { roleId: '9841485e4e7c43d1a0a9309740eb177f', roleName: '学生', currentRole: null, redirectUrl: 'https://other.neu.edu.cn/', appLists: [] },
        { roleId: '6f1f1cfda1394fcc97c45d6362d44e39', roleName: '本科生', currentRole: true, appLists: [] }
      ]
    }
  }), null);
  assert.strictEqual(t.preferredAcademicStudentRole({
    datas: {
      userGroups: [
        { roleId: '6f1f1cfda1394fcc97c45d6362d44e39', roleName: '本科生', currentRole: true, appLists: [] }
      ]
    }
  }), null);

  const roleSwitchRequests = [];
  t.resetAcademicStudentRoleCheck();
  t.setRequestJson(async (url, opts = {}) => {
    roleSwitchRequests.push({ url: String(url), method: opts.method || 'GET', body: opts.body || null });
    if (String(url).includes('/homeapp/api/home/changeAppRole.do')) {
      return { code: '0', datas: {} };
    }
    if (String(url).includes('/homeapp/api/home/currentUser.do')) {
      return emptyUndergradCurrentUser;
    }
    throw new Error('unexpected URL in role switch test');
  });
  const switched = await t.ensureAcademicStudentRole(emptyUndergradCurrentUser, { force: true });
  assert.strictEqual(switched.ok, true);
  assert.strictEqual(switched.switched, true);
  assert.strictEqual(switched.toRoleId, '9841485e4e7c43d1a0a9309740eb177f');
  assert.strictEqual(roleSwitchRequests.length, 1);
  assert.ok(roleSwitchRequests[0].url.includes('/homeapp/api/home/changeAppRole.do'));
  assert.strictEqual(roleSwitchRequests[0].method, 'POST');
  assert.deepStrictEqual(roleSwitchRequests[0].body, { appRole: '9841485e4e7c43d1a0a9309740eb177f' });

  const cachedCheck = await t.ensureAcademicStudentRole();
  assert.strictEqual(cachedCheck.cached, true);
  assert.strictEqual(roleSwitchRequests.length, 1, 'confirmed role check must not re-fetch inside cooldown');

  t.resetAcademicStudentRoleCheck();
  const forcedAfterReset = await t.ensureAcademicStudentRole();
  assert.strictEqual(forcedAfterReset.switched, true);
  assert.strictEqual(roleSwitchRequests.length, 3);

  t.setRequestJson(async () => {
    throw new Error('network error');
  });
  t.resetAcademicStudentRoleCheck();
  const failedGracefully = await t.ensureAcademicStudentRole(emptyUndergradCurrentUser, { force: true });
  assert.strictEqual(failedGracefully.ok, false);
  assert.strictEqual(failedGracefully.switched, false);
  t.resetAcademicStudentRoleCheck();
  t.resetRequestJson();

  // Restore the fixture used by the earlier audit assertions for callers that
  // inspect the state after this test file finishes.
  t.state.data = savedLocalState.data;
  t.state.termCode = savedLocalState.termCode;
  t.state.studentId = savedLocalState.studentId;
  t.state.localSchedule = savedLocalState.localSchedule;
  t.state.calendar = savedLocalState.calendar;
  t.state.campus = savedCampusState;
  t.state.localScheduleTransfer = savedTransferState;

  console.log('audit smoke tests: PASS');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
