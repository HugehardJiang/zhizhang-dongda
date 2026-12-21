const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

function createMoocHarness({ withAndroid = false } = {}) {
  const elements = new Map();
  const stored = new Map();
  let androidCache = '';
  let mockCsrf = 'test-csrf-token-123456';
  let mockFetchHandler = async () => ({ status: 200, body: '{}' });
  let savedMoocCreds = null;
  let autoLoginCalls = 0;

  function element(id = '') {
    return {
      id, value: '', innerHTML: '', textContent: '', hidden: false, disabled: false,
      dataset: {}, selectedOptions: [], children: [],
      classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
      addEventListener() {}, setAttribute() {}, removeAttribute() {},
      querySelector() { return null; }, querySelectorAll() { return []; },
      replaceChildren() {}, focus() {}, matches() { return false; }, closest() { return null; },
      animate() { return { finished: Promise.resolve(), cancel() {} }; },
      getAnimations() { return []; }
    };
  }

  const context = {
    console,
    URL,
    URLSearchParams,
    Blob,
    TextEncoder,
    TextDecoder,
    navigator: {},
    location: { href: withAndroid ? 'file:///android_asset/dashboard.html' : 'chrome-extension://test/dashboard.html' },
    setTimeout,
    clearTimeout,
    setInterval() {},
    clearInterval() {},
    addEventListener() {},
    localStorage: {
      getItem: (key) => (stored.has(key) ? stored.get(key) : null),
      setItem: (key, value) => stored.set(key, String(value)),
      removeItem: (key) => stored.delete(key)
    },
    document: {
      documentElement: element('root'),
      getElementById(id) {
        if (!elements.has(id)) elements.set(id, element(id));
        return elements.get(id);
      },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      createElement: () => element('')
    },
    fetch: async () => { throw new Error('unexpected global fetch'); }
  };

  if (withAndroid) {
    context.AndroidApi = {
      getMoocCsrfKey: () => mockCsrf,
      openMoocUrl: () => {},
      loadMoocCache: () => androidCache,
      saveMoocCache: (payload) => { androidCache = String(payload || ''); return true; },
      clearMoocCache: () => { androidCache = ''; },
      getMoocCredentialState: () => JSON.stringify({
        ok: true,
        hasSaved: Boolean(savedMoocCreds),
        maskedAccount: savedMoocCreds ? savedMoocCreds.maskedAccount : '',
        autoLogin: savedMoocCreds ? savedMoocCreds.autoLogin : true
      }),
      saveMoocCredentials: (account, password, autoLogin) => {
        const masked = /^1\d{10}$/.test(account) ? `${account.slice(0, 3)}****${account.slice(-4)}` : '***';
        savedMoocCreds = { account, password, maskedAccount: masked, autoLogin: Boolean(autoLogin) };
        return JSON.stringify({ ok: true, hasSaved: true, maskedAccount: masked, autoLogin: Boolean(autoLogin) });
      },
      clearMoocCredentials: () => { savedMoocCreds = null; return true; },
      startMoocAutoLogin: () => { autoLoginCalls += 1; },
      request: (requestId, method, url, body, headersJson) => {
        Promise.resolve(mockFetchHandler({ url, method, body, headers: JSON.parse(headersJson || '{}') }))
          .then((res) => context.__nativeApiResponse(requestId, res.status ?? 200, res.body ?? '{}'))
          .catch((err) => context.__nativeApiResponse(requestId, -1, err?.message || 'fail'));
      }
    };
  } else {
    context.chrome = {
      runtime: {
        lastError: null,
        sendMessage(msg, cb) {
          if (msg.type === 'mooc-get-csrf') {
            cb({ ok: true, csrfKey: mockCsrf });
            return;
          }
          if (msg.type === 'mooc-get-credential-state') {
            cb({
              ok: true,
              hasSaved: Boolean(savedMoocCreds),
              maskedAccount: savedMoocCreds ? savedMoocCreds.maskedAccount : '',
              autoLogin: savedMoocCreds ? savedMoocCreds.autoLogin : true
            });
            return;
          }
          if (msg.type === 'mooc-save-credentials') {
            const masked = /^1\d{10}$/.test(msg.account) ? `${msg.account.slice(0, 3)}****${msg.account.slice(-4)}` : '***';
            savedMoocCreds = { account: msg.account, password: msg.password, maskedAccount: masked, autoLogin: Boolean(msg.autoLogin) };
            cb({ ok: true, hasSaved: true, maskedAccount: masked, autoLogin: Boolean(msg.autoLogin) });
            return;
          }
          if (msg.type === 'mooc-clear-credentials') {
            savedMoocCreds = null;
            cb({ ok: true, hasSaved: false, maskedAccount: '', autoLogin: true });
            return;
          }
          if (msg.type === 'mooc-auto-login') {
            autoLoginCalls += 1;
            cb({ ok: false, challengeRequired: true, message: '挑战验证演示' });
            return;
          }
          if (msg.type === 'mooc-fetch') {
            Promise.resolve(mockFetchHandler(msg))
              .then((res) => cb({ ok: (res.status ?? 200) < 300, status: res.status ?? 200, text: res.body ?? '{}' }))
              .catch((err) => cb({ ok: false, status: -1, text: '', error: err?.message || 'fail' }));
            return;
          }
          cb({ ok: true });
        }
      }
    };
  }

  context.window = context;
  let code = fs.readFileSync(path.join(__dirname, '..', 'dashboard.js'), 'utf8');
  code = code.slice(0, code.lastIndexOf('bootstrapAccessNetworkFromStore();'));
  code += `
  globalThis.__moocTest = {
    state, MOOC_HOME_URL,
    moocMd5Hex, moocBuildAuthHeaders, isAllowedMoocReadOnlyUrl, isAllowedMoocSafeOpenUrl,
    moocSafeCourseListUrl, moocIsCourseActive, moocParseCoursePanels, moocExtractSpocOriginFromHtml,
    moocResolveSpocOrigins, moocBuildUnifiedCoursePlan, moocMakeTermTaskRecord, moocExtractTermTasks, moocMergeCourseTasks,
    moocNeedsLiveStatusFetch, moocApplyQuizStatus, moocApplyHomeworkStatus,
    moocClassifyTask, moocClassifyAndSortTasks, sanitizeMoocCachePayload,
    saveMoocCache, loadMoocCache, hydrateMoocCache, clearMoocCache,
    loadMoocCredentialState, saveMoocAccountCredentials, clearMoocAccountCredentials, triggerMoocAutoLogin,
    renderMoocAccountModal,
    queueMoocReminder, currentMoocReminder, acknowledgeCurrentMoocReminder,
    moocDeadlineReminderStage, setMoocTaskManualDone, toggleMoocTaskManualDone, readMoocManualDoneSet, moocHasManualDonePhase,
    renderMooc, renderMoocOverviewSection, renderMoocReminderModal, refreshMoocTasks,
    contentActionHandlers
  };`;
  vm.runInNewContext(code, context, { filename: 'dashboard.js' });

  return {
    m: context.__moocTest,
    stored,
    getAndroidCache: () => androidCache,
    getAutoLoginCalls: () => autoLoginCalls,
    setCsrf: (v) => { mockCsrf = v; },
    setMockFetch: (fn) => { mockFetchHandler = fn; }
  };
}

(async () => {
  const { m, stored, getAndroidCache, setCsrf, setMockFetch } = createMoocHarness({ withAndroid: true });

  // 1. RFC 1321 MD5 & Auth-Signature vectors
  assert.equal(m.moocMd5Hex(''), 'd41d8cd98f00b204e9800998ecf8427e');
  assert.equal(m.moocMd5Hex('hello'), '5d41402abc4b2a76b9719d911017c592');
  assert.equal(m.moocMd5Hex('message digest'), 'f96b697d7cb7938d525a2f31aaf161d0');
  const headers = m.moocBuildAuthHeaders('{"tid":123}', 'csrf-abc', 1796733000000, 4242);
  assert.equal(headers.System, 'v1');
  assert.equal(headers.Timestamp, '1796733000000');
  assert.equal(headers.Nonce, '4242');
  assert.equal(headers['edu-script-token'], 'csrf-abc');
  assert.match(headers['Auth-Signature'], /^[0-9A-F]{32}$/);

  // 2. Strict read-only & safe-open URL allowlists
  assert.equal(m.isAllowedMoocReadOnlyUrl('https://www.icourse163.org/web/j/mocQuizRpcBean.getOpenQuizInfo.rpc?csrfKey=x'), true);
  assert.equal(m.isAllowedMoocReadOnlyUrl('https://www.icourse163.org/spoc/learn/NEU-1486300165?tid=1488212467'), true);
  assert.equal(m.isAllowedMoocReadOnlyUrl('https://www.icourse163.org/web/j/mocQuizRpcBean.submitQuiz.rpc'), false);
  assert.equal(m.isAllowedMoocReadOnlyUrl('https://www.icourse163.org/web/j/mocQuizRpcBean.getOpenQuizPaper.rpc'), false);
  assert.equal(m.isAllowedMoocReadOnlyUrl('http://www.icourse163.org/home.htm'), false);
  assert.equal(m.isAllowedMoocReadOnlyUrl('https://evil.example/home.htm'), false);

  assert.equal(m.isAllowedMoocSafeOpenUrl('https://www.icourse163.org/spoc/learn/NEU-1486374162?tid=1488279445#/learn/testlist'), true);
  assert.equal(m.isAllowedMoocSafeOpenUrl('https://www.icourse163.org/mooc/learn/NEU-1002920013/assessments?tid=1488001444'), true);
  assert.equal(m.isAllowedMoocSafeOpenUrl('https://www.icourse163.org/spoc/learn/NEU-1486374162?tid=1488279445#/learn/quiz?id=1258634750'), false);
  assert.equal(m.isAllowedMoocSafeOpenUrl('https://www.icourse163.org/spoc/learn/NEU-1486374162?tid=1488279445#/learn/hw?id=1258697439'), false);

  // 3. SPOC origin HTML extraction (matches observed NEU physics/analog-circuits structure)
  const sampleSpocHtml = `
    <script>
      window.moocCourseCardDto = {
        id: "1001774015",
        currentTermId: "1488061441",
        schoolShortName: "NEU",
        name : "大学物理（热学、振动波、光学、近代物理）",
        mode : "0"
      };
    </script>`;
  const extractedOrigin = m.moocExtractSpocOriginFromHtml(sampleSpocHtml);
  assert.equal(extractedOrigin.originTermId, 1488061441);
  assert.equal(extractedOrigin.originCourseId, 1001774015);
  assert.equal(extractedOrigin.originCourseName, '大学物理（热学、振动波、光学、近代物理）');

  // 4. Ended course exclusion + SPOC/MOOC dual-term merge + quiz/homework edge cases
  const now = Date.now();
  const futureEnd = now + 30 * 86400 * 1000;
  const pastEnd = now - 60 * 86400 * 1000;

  assert.equal(m.moocIsCourseActive({ termId: 1, endTime: futureEnd }, now), true);
  assert.equal(m.moocIsCourseActive({ termId: 2, endTime: pastEnd }, now), false);

  // Mock full read-only RPC flow across active MOOC + SPOC + ended SPOC (大学物理一)
  const calledPaths = [];
  setMockFetch(async ({ url, body }) => {
    const parsed = new URL(url);
    calledPaths.push(parsed.pathname);
    // Safety invariant: never touch any quiz/homework submission or paper endpoint
    assert.ok(m.isAllowedMoocReadOnlyUrl(url), `unexpected non-allowlisted call: ${url}`);

    if (parsed.pathname === '/web/j/memberBean.getUserInfoWithCreate.rpc') {
      return { status: 200, body: JSON.stringify({ code: 0, result: { id: 1595010053, realName: 'SENSITIVE_NAME', email: 'secret@example.com' } }) };
    }
    if (parsed.pathname === '/web/j/learnerCourseRpcBean.getMyLearnedCoursePanelList.rpc') {
      const form = new URLSearchParams(body);
      assert.equal(form.get('type'), '10'); // Only ongoing courses!
      if (form.get('courseType') === '1') {
        return {
          status: 200,
          body: JSON.stringify({
            code: 0,
            result: {
              pagination: { pageIndex: 1, totlePageCount: 1 },
              result: [
                {
                  id: 1002920013, name: '模拟电子技术基础', shortName: '0807NEU061', mode: 0,
                  schoolPanel: { shortName: 'NEU', name: '东北大学' },
                  termPanel: { id: 1488001444, courseId: 1002920013, mode: 0, startTime: now - 86400000, endTime: futureEnd }
                },
                {
                  id: 1001774015, name: '大学物理（热学、振动波、光学、近代物理）', shortName: '0702NEU018', mode: 0,
                  schoolPanel: { shortName: 'NEU', name: '东北大学' },
                  termPanel: { id: 1488061441, courseId: 1001774015, mode: 0, startTime: now - 86400000, endTime: futureEnd }
                }
              ]
            }
          })
        };
      }
      return {
        status: 200,
        body: JSON.stringify({
          code: 0,
          result: {
            pagination: { pageIndex: 1, totlePageCount: 1 },
            result: [
              {
                id: 1486374162, name: '模拟电子技术基础', shortName: 'A1307000001S26X', mode: 10, courseType: 1,
                schoolPanel: { shortName: 'NEU', name: '东北大学' },
                termPanel: { id: 1488279445, courseId: 1486374162, mode: 10, fromTermId: 1488001444, startTime: now - 86400000, endTime: futureEnd }
              },
              {
                id: 1486300165, name: '大学物理（二）', shortName: 'A1502000016S26X', mode: 10, courseType: 1,
                schoolPanel: { shortName: 'NEU', name: '东北大学' },
                termPanel: { id: 1488212467, courseId: 1486300165, mode: 10, fromTermId: null, startTime: now - 86400000, endTime: futureEnd }
              },
              {
                id: 1474956162, name: '大学物理（一）', shortName: 'OLD_PHYSICS', mode: 10, courseType: 1,
                schoolPanel: { shortName: 'NEU', name: '东北大学' },
                termPanel: { id: 1476735472, courseId: 1474956162, mode: 10, fromTermId: null, startTime: pastEnd - 86400000, endTime: pastEnd }
              }
            ]
          }
        })
      };
    }
    if (parsed.pathname === '/spoc/learn/NEU-1486300165') {
      return { status: 200, body: sampleSpocHtml };
    }
    if (parsed.pathname === '/web/j/courseBean.getLastLearnedMocTermDto.rpc') {
      const tid = Number(new URLSearchParams(body).get('termId'));
      // Ended course 大学物理（一） must NEVER be queried!
      assert.notEqual(tid, 1476735472);
      if (tid === 1488279445) {
        return {
          status: 200,
          body: JSON.stringify({
            code: 0,
            result: {
              mocTermDto: {
                id: 1488279445,
                chapters: [
                  {
                    name: '线上学习任务',
                    homeworks: [
                      {
                        name: '集成运算放大器应用设计及仿真',
                        test: { id: 1258697439, name: '集成运算放大器应用设计及仿真', releaseTime: now - 86400000, deadline: now + 3600000 * 12, evaluateJudgeType: 2, evaluateScoreReleaseTime: now + 86400000 * 10 }
                      }
                    ]
                  }
                ]
              }
            }
          })
        };
      }
      if (tid === 1488001444) {
        return {
          status: 200,
          body: JSON.stringify({
            code: 0,
            result: {
              mocTermDto: {
                id: 1488001444,
                chapters: [
                  {
                    name: '第二章',
                    quizs: [
                      {
                        name: '第二章 测验',
                        test: { id: 1258634751, name: '第二章 测验', releaseTime: now - 86400000, deadline: now + 86400000 * 5, totalScore: 25 }
                      }
                    ]
                  }
                ]
              }
            }
          })
        };
      }
      if (tid === 1488212467) {
        return { status: 200, body: JSON.stringify({ code: 0, result: { mocTermDto: { id: 1488212467, chapters: [], exams: [] } } }) };
      }
      if (tid === 1488061441) {
        return {
          status: 200,
          body: JSON.stringify({
            code: 0,
            result: {
              mocTermDto: {
                id: 1488061441,
                chapters: [
                  {
                    name: '第十一周',
                    homeworks: [
                      {
                        name: '第十一周 狭义相对论 （Ⅱ）作业',
                        test: { id: 1258598642, name: '第十一周 狭义相对论 （Ⅱ）作业', releaseTime: now - 86400000 * 10, deadline: now - 3600000, evaluateJudgeType: 1, evaluateStart: now - 1800000, evaluateEnd: now + 3600000 * 10, evaluateScoreReleaseTime: now + 86400000 * 3 }
                      }
                    ]
                  },
                  {
                    name: '第十三周',
                    homeworks: [
                      {
                        name: '第十三周 量子力学作业',
                        test: { id: 1258598699, name: '第十三周 量子力学作业', releaseTime: now - 86400000, deadline: now + 3600000 * 20 }
                      }
                    ]
                  }
                ]
              }
            }
          })
        };
      }
    }
    if (parsed.pathname === '/web/j/mocQuizRpcBean.getOpenQuizInfo.rpc') {
      const payload = JSON.parse(body);
      if (payload.tid === 1258634751) {
        // Pitfall: targetAnswerform.score is 0 (invalid retry), while effectScore is 25.00!
        return {
          status: 200,
          body: JSON.stringify({
            code: 0,
            result: {
              tid: 1258634751,
              deadline: now + 86400000 * 5,
              effectScore: 25.00,
              totalScore: 25.0,
              usedTryCount: 1,
              totalTryCount: 2,
              targetAnswerform: { id: 999, score: 0.00, effectStatus: 0, submitType: 2 },
              ansformInfoList: [{ id: 888, score: 25.00, effectStatus: 10, submitTime: now - 3600000 }]
            }
          })
        };
      }
    }
    if (parsed.pathname === '/web/j/mocQuizRpcBean.getOpenHomeworkInfo.rpc') {
      const payload = JSON.parse(body);
      if (payload.tid === 1258697439) {
        return {
          status: 200,
          body: JSON.stringify({
            code: 0,
            result: {
              tid: 1258697439, aid: 3535937130, submitStatus: 2,
              deadline: now + 3600000 * 12, evaluateJudgeType: 2,
              evaluateScoreReleaseTime: now + 86400000 * 10, questionCount: 1, totalScore: 5
            }
          })
        };
      }
      if (payload.tid === 1258598642) {
        return {
          status: 200,
          body: JSON.stringify({
            code: 0,
            result: {
              tid: 1258598642, aid: 3566950480, submitStatus: 2,
              deadline: now - 3600000, evaluateJudgeType: 1,
              evaluateStart: now - 1800000, evaluateEnd: now + 3600000 * 10,
              evaluateScoreReleaseTime: now + 86400000 * 3
            }
          })
        };
      }
      if (payload.tid === 1258598699) {
        return {
          status: 200,
          body: JSON.stringify({
            code: 0,
            result: {
              tid: 1258598699, aid: null, submitStatus: null,
              deadline: now + 3600000 * 20, evaluateJudgeType: 1,
              evaluateStart: now + 86400000, evaluateEnd: now + 86400000 * 7
            }
          })
        };
      }
    }
    return { status: 404, body: '{}' };
  });

  const synced = await m.refreshMoocTasks({ manual: true, silent: true });
  assert.equal(synced, true);
  // Two unified courses (ended 大学物理（一） excluded, 2 MOOC origin entries merged into their SPOC counterparts)
  assert.equal(m.state.mooc.courses.length, 2);
  assert.ok(!m.state.mooc.courses.some((c) => c.courseId === 1474956162), 'ended course must be excluded');
  assert.equal(m.state.mooc.tasks.length, 4);

  const byTid = new Map(m.state.mooc.tasks.map((t) => [t.tid, t]));
  // SPOC overlaid task submitted before deadline -> done ('已提交·待批改'), not falsely todo
  assert.equal(byTid.get(1258697439).sourceKind, 'spoc');
  assert.equal(byTid.get(1258697439).submitted, true);
  // Verify quiz pitfall: targetAnswerform.score=0 does not hide effectScore=25
  assert.equal(byTid.get(1258634751).effectiveScore, 25);
  assert.equal(byTid.get(1258634751).submitted, true);
  assert.equal(byTid.get(1258634751).sourceKind, 'spoc-origin');
  // Physics peer review active
  assert.equal(m.moocClassifyTask(byTid.get(1258598642), now).statusKey, 'peer-review');
  // Unsubmitted Physics homework within 48h -> todo & urgent!
  const unsubmittedTodo = m.moocClassifyTask(byTid.get(1258598699), now);
  assert.equal(unsubmittedTodo.statusKey, 'todo');
  assert.equal(unsubmittedTodo.urgent, true);

  // Verify PII is NOT stored in Android/localStorage cache!
  assert.ok(!getAndroidCache().includes('SENSITIVE_NAME'));
  assert.ok(!getAndroidCache().includes('secret@example.com'));

  // 5. Reminder popup behavior & acknowledge
  m.state.view = 'overview';
  const rem = m.currentMoocReminder();
  assert.ok(rem && rem.rows.length >= 2, 'urgent & peer-review tasks should trigger reminder modal');
  const modalHtml = m.renderMoocReminderModal();
  assert.ok(modalHtml.includes('第十三周 量子力学作业'));
  m.acknowledgeCurrentMoocReminder();
  assert.equal(m.currentMoocReminder(), null, 'reminder should stay dismissed after acknowledge');

  // 6. Resilient caching across frequent MOOC session logouts
  setCsrf('');
  const h2 = createMoocHarness({ withAndroid: false });
  // Seed Chrome localStorage with cached MOOC data including an old ended course to verify auto-prune on hydration
  stored.set('zhizhang.moocCache.v1', getAndroidCache());
  // Actually inject an ended course into Chrome harness storage and test prune + logout resilience
  const stalePayload = JSON.parse(getAndroidCache());
  stalePayload.courses.push({
    courseId: 1474956162, termId: 1476735472, name: '大学物理（一）', isSpoc: true, endTime: Date.now() - 86400000
  });
  stalePayload.tasks.push({
    tid: 9999999, kind: 'quiz', courseId: 1474956162, termId: 1476735472, courseTermId: 1476735472,
    courseName: '大学物理（一）', title: '过期测验', deadline: Date.now() - 86400000
  });
  h2.stored.set('zhizhang.moocCache.v1', JSON.stringify(stalePayload));
  assert.equal(h2.m.hydrateMoocCache(now), true);
  assert.equal(h2.m.state.mooc.courses.length, 2, 'ended course in cache must be pruned immediately on hydrate');
  assert.ok(!h2.m.state.mooc.tasks.some((t) => t.tid === 9999999), 'tasks of ended course must be pruned');

  // Simulate session eviction during Chrome refresh -> cached data MUST be preserved!
  h2.setCsrf('');
  const loggedOutSync = await h2.m.refreshMoocTasks({ manual: true, silent: true });
  assert.equal(loggedOutSync, false);
  assert.equal(h2.m.state.mooc.authRequired, true);
  assert.equal(h2.m.state.mooc.fromCache, true);
  assert.equal(h2.m.state.mooc.tasks.length, 4, 'cached tasks must survive MOOC session eviction');
  const moocHtml = h2.m.renderMooc();
  assert.ok(moocHtml.includes('中国大学 MOOC 登录已过期'));
  assert.ok(moocHtml.includes('第十三周 量子力学作业'));
  assert.ok(!moocHtml.includes('#/learn/quiz'));
  assert.ok(!moocHtml.includes('#/learn/hw'));

  // 6b. Remembered MOOC credentials + single-shot auto-login on session expiry
  assert.equal(await h2.m.saveMoocAccountCredentials({ account: '13900001234', password: 'synthetic-test-password', autoLogin: true }), true);
  assert.equal(h2.m.state.moocAuth.hasSaved, true);
  assert.equal(h2.m.state.moocAuth.maskedAccount, '139****1234');
  assert.ok(!JSON.stringify(h2.m.state).includes('synthetic-test-password'), 'plaintext password must never live in JS state');
  h2.setCsrf('valid-csrf');
  h2.setMockFetch(async () => ({ status: 200, body: JSON.stringify({ code: -1 }) }));
  await h2.m.refreshMoocTasks({ manual: true, silent: true });
  await new Promise((r) => setTimeout(r, 25));
  assert.equal(h2.getAutoLoginCalls(), 1, 'auto-login triggers once on session expiry');
  await h2.m.refreshMoocTasks({ manual: true, silent: true });
  await new Promise((r) => setTimeout(r, 25));
  assert.equal(h2.getAutoLoginCalls(), 1, 'auto-login does not loop infinitely on failure');
  await h2.m.clearMoocAccountCredentials();
  assert.equal(h2.m.state.moocAuth.hasSaved, false);

  // 7. Static security invariants in manifest.json, background.js, MainActivity.java
  const rootDir = path.join(__dirname, '..');
  const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, 'manifest.json'), 'utf8'));
  assert.ok(manifest.permissions.includes('cookies'));
  assert.ok(manifest.host_permissions.includes('https://www.icourse163.org/*'));
  assert.ok(manifest.host_permissions.includes('https://dl.reg.163.com/*'));

  const bgSource = fs.readFileSync(path.join(rootDir, 'background.js'), 'utf8');
  assert.ok(bgSource.includes('isAllowedMoocReadOnlyUrl'));
  assert.ok(bgSource.includes('isAllowedMoocSafeOpenUrl'));
  assert.ok(bgSource.includes('NTESSTUDYSI'));
  assert.ok(bgSource.includes('mooc-save-credentials'));
  assert.ok(bgSource.includes('mooc-auto-login'));
  assert.ok(bgSource.includes('challengeRequired'));

  const javaSource = fs.readFileSync(path.join(rootDir, 'android/app/src/main/java/cn/neu/zhizhangdongda/MainActivity.java'), 'utf8');
  assert.ok(javaSource.includes('isAllowedMoocRequestUrl'));
  assert.ok(javaSource.includes('isAllowedMoocOpenUrl'));
  assert.ok(javaSource.includes('MOOC_DESKTOP_USER_AGENT'));
  assert.ok(javaSource.includes('MOOC_CREDENTIALS_KEY'));
  assert.ok(javaSource.includes('getMoocCredentialState'));
  assert.ok(javaSource.includes('loadMoocCache'));
  assert.ok(javaSource.includes('saveMoocCache'));
  assert.ok(javaSource.includes('if (!isMooc) {'));

  // 8. Unattempted quiz with effectScore=0 / userScore=0 must NOT be marked done
  const zeroTermQuiz = m.moocMakeTermTaskRecord(
    { name: '第十三周测验', test: { id: 7001, name: '第十三周 量子力学基础 (II) 单元测验', deadline: now + 86400000 * 3, totalScore: 10, userScore: 0 } },
    'quiz',
    { course: { courseId: 1001774015, termId: 1488212467, name: '大学物理（二）', isSpoc: true }, sourceKind: 'spoc-origin', chapterName: '第十三周' }
  );
  assert.equal(zeroTermQuiz.submitted, false, 'default userScore=0 before attempt must not mark quiz submitted');
  assert.equal(zeroTermQuiz.effectiveScore, null);
  assert.equal(zeroTermQuiz.statusVerified, false);

  const unattemptedInfoQuiz = m.moocApplyQuizStatus(zeroTermQuiz, {
    tid: 7001,
    deadline: now + 86400000 * 3,
    totalScore: 10,
    effectScore: 0,
    usedTryCount: 0,
    totalTryCount: 3,
    ansformInfoList: []
  });
  assert.equal(unattemptedInfoQuiz.submitted, false, 'usedTryCount=0 & effectScore=0 must remain unsubmitted');
  assert.equal(unattemptedInfoQuiz.effectiveScore, null);
  assert.equal(unattemptedInfoQuiz.statusVerified, true);
  const unattemptedClassified = m.moocClassifyTask(unattemptedInfoQuiz, now);
  assert.equal(unattemptedClassified.statusKey, 'todo');
  assert.notEqual(unattemptedClassified.statusLabel, '已得分 0/10');

  const submittedZeroQuiz = m.moocApplyQuizStatus(zeroTermQuiz, {
    tid: 7001,
    deadline: now + 86400000 * 3,
    totalScore: 10,
    effectScore: 0,
    usedTryCount: 1,
    totalTryCount: 3,
    ansformInfoList: [{ id: 555, score: 0, effectStatus: 10, submitTime: now - 3600000 }]
  });
  assert.equal(submittedZeroQuiz.submitted, true, 'quiz with usedTryCount=1 and valid answer must stay submitted');
  assert.equal(submittedZeroQuiz.effectiveScore, 0);
  const submittedZeroClassified = m.moocClassifyTask(submittedZeroQuiz, now);
  assert.equal(submittedZeroClassified.statusKey, 'done');
  assert.equal(submittedZeroClassified.statusLabel, '已得分 0/10');

  // Corrupted v1 cache self-heal: quiz with usedTryCount=0 & effectiveScore=0 & submitted=true heals on hydrate
  const hHeal = createMoocHarness({ withAndroid: false });
  hHeal.stored.set('zhizhang.moocCache.v1', JSON.stringify({
    version: 1,
    memberId: '1595010053',
    updatedAt: new Date(now).toISOString(),
    courses: [{ courseId: 1486300165, termId: 1488212467, name: '大学物理（二）', isSpoc: true, endTime: futureEnd }],
    tasks: [{
      tid: 7002, kind: 'quiz', courseId: 1486300165, termId: 1488212467, courseTermId: 1488212467,
      courseName: '大学物理（二）', title: '第十四周 量子力学基础 (III) 单元测验',
      deadline: now + 86400000 * 5, usedTryCount: 0, totalTryCount: 3,
      effectiveScore: 0, submitted: true, statusVerified: true
    }],
    spocOriginMap: {}
  }));
  assert.equal(hHeal.m.hydrateMoocCache(now), true);
  assert.equal(hHeal.m.state.mooc.tasks[0].submitted, false);
  assert.equal(hHeal.m.state.mooc.tasks[0].effectiveScore, null);
  assert.equal(hHeal.m.state.mooc.tasks[0].statusKey, 'todo');
  assert.equal(JSON.parse(hHeal.stored.get('zhizhang.moocCache.v1')).version, 2);

  // 9. UI visual polish checks: Home overview row button reset, clean heading, and disclosure markers
  m.state.mooc.courses = [{ courseId: 1486300165, termId: 1488212467, name: '大学物理（二）', isSpoc: true, endTime: futureEnd }];
  m.state.mooc.tasks = [unattemptedClassified];
  const overviewHtml = m.renderMoocOverviewSection();
  assert.ok(overviewHtml.includes('<h3>慕课测验与作业</h3>'));
  assert.ok(overviewHtml.includes('class="overview-list-row mooc-overview-row"'));

  const cssSource = fs.readFileSync(path.join(rootDir, 'dashboard.css'), 'utf8');
  assert.ok(cssSource.includes('button.overview-list-row'));
  assert.ok(cssSource.includes('background: transparent;'));
  assert.ok(cssSource.includes('border: 0;'));
  assert.ok(cssSource.includes('text-align: left;'));
  for (const cls of ['.mooc-task-group', '.ended-exams', '.course-records-details', '.course-detail-source', '.gpa-details', '.raw-details', '.local-schedule-inline', '.settings-help']) {
    assert.ok(cssSource.includes(cls), `dashboard.css must style ${cls}`);
  }
  assert.ok(cssSource.includes('> summary::-webkit-details-marker'));
  assert.ok(cssSource.includes('list-style: none;'));

  // 10. Deadline-first sorting (5-day peer-review ranks ABOVE 12-day quiz), 2d+1d staged reminders, and manual done
  const hOrder = createMoocHarness({ withAndroid: false });
  hOrder.m.state.view = 'mooc';
  hOrder.m.state.mooc.memberId = '555666';
  hOrder.m.state.mooc.courses = [
    { courseId: 1001, termId: 2001, name: '大学物理（二）', isSpoc: true, endTime: futureEnd },
    { courseId: 1002, termId: 2002, name: '模拟电子技术基础', isSpoc: true, endTime: futureEnd }
  ];
  const quiz12d = {
    tid: 8101, kind: 'quiz', courseId: 1001, termId: 2001, courseTermId: 2001,
    courseName: '大学物理（二）', title: '12天后截止测验',
    releaseTime: now - 86400000, deadline: now + 12 * 86400000,
    usedTryCount: 0, totalTryCount: 3, submitted: false, statusVerified: true
  };
  const peer5d = {
    tid: 8102, kind: 'homework', courseId: 1002, termId: 2002, courseTermId: 2002,
    courseName: '模拟电子技术基础', title: '5天后截止互评',
    releaseTime: now - 10 * 86400000, deadline: now - 86400000,
    evaluateJudgeType: 1, evaluateStart: now - 3600000, evaluateEnd: now + 5 * 86400000,
    submitted: true, statusVerified: true
  };
  const quiz2d = {
    tid: 8103, kind: 'quiz', courseId: 1002, termId: 2002, courseTermId: 2002,
    courseName: '模拟电子技术基础', title: '未知完成且2天内截止测验',
    releaseTime: now - 86400000, deadline: now + 36 * 3600000,
    usedTryCount: null, totalTryCount: 3, submitted: false, statusVerified: false
  };
  hOrder.m.state.mooc.tasks = hOrder.m.moocClassifyAndSortTasks([quiz12d, peer5d], now);
  assert.equal(hOrder.m.state.mooc.tasks[0].tid, 8102, '5-day peer-review must rank above 12-day quiz');
  assert.equal(hOrder.m.state.mooc.tasks[1].tid, 8101);
  const sortedOverview = hOrder.m.renderMoocOverviewSection();
  assert.ok(sortedOverview.indexOf('5天后截止互评') < sortedOverview.indexOf('12天后截止测验'), 'Home overview preview must also put soonest deadline first');

  // Seed baseline then advance across 2-day (<=48h) and 1-day (<=24h) staged reminders
  hOrder.m.state.mooc.tasks = [quiz2d];
  const initialQ = hOrder.m.queueMoocReminder('555666', [quiz2d], now - 5 * 86400000); // >48h when seeded -> goes into baseline.seen only
  assert.equal(initialQ.length, 0);
  // At remaining = 36h (within 2 days) -> triggers 2d reminder
  hOrder.m.queueMoocReminder('555666', [quiz2d], now);
  let remStage = hOrder.m.currentMoocReminder();
  assert.ok(remStage && remStage.rows.length === 1);
  assert.equal(remStage.rows[0].reminderStage, '2d');
  assert.equal(remStage.rows[0].reminderReason, '截止前 2 天提醒');
  const remModalHtml = hOrder.m.renderMoocReminderModal();
  assert.ok(remModalHtml.includes('data-action="mark-mooc-done-from-reminder"'));
  hOrder.m.acknowledgeCurrentMoocReminder();
  assert.equal(hOrder.m.currentMoocReminder(), null);

  // At remaining = 30h -> still in 2d window already acknowledged -> NO duplicate popup
  hOrder.m.queueMoocReminder('555666', [quiz2d], now + 6 * 3600000);
  assert.equal(hOrder.m.currentMoocReminder(), null);

  // At remaining = 18h (now + 18h, deadline is now + 36h) -> triggers 1d reminder!
  hOrder.m.queueMoocReminder('555666', [quiz2d], now + 18 * 3600000);
  remStage = hOrder.m.currentMoocReminder();
  assert.ok(remStage && remStage.rows.length === 1, '1-day reminder must fire even after 2-day reminder was acknowledged');
  assert.equal(remStage.rows[0].reminderStage, '1d');
  assert.equal(remStage.rows[0].reminderReason, '截止前 1 天提醒');
  hOrder.m.acknowledgeCurrentMoocReminder();
  assert.equal(hOrder.m.currentMoocReminder(), null);

  // Same 2d -> 1d escalation works for peer-review tasks too
  const peerTask = { ...peer5d, evaluateEnd: now + 36 * 3600000 };
  hOrder.m.queueMoocReminder('555666', [peerTask], now - 5 * 86400000);
  hOrder.m.acknowledgeCurrentMoocReminder(); // ack initial peer-review
  hOrder.m.queueMoocReminder('555666', [peerTask], now); // 36h left -> 2d stage
  assert.equal(hOrder.m.currentMoocReminder().rows[0].reminderReason, '互评不足 2 天');
  hOrder.m.acknowledgeCurrentMoocReminder();
  hOrder.m.queueMoocReminder('555666', [peerTask], now + 20 * 3600000); // 16h left -> 1d stage
  assert.equal(hOrder.m.currentMoocReminder().rows[0].reminderReason, '互评不足 1 天');
  hOrder.m.acknowledgeCurrentMoocReminder();

  // Manual completion mark & undo
  hOrder.m.saveMoocCache({ memberId: '555666', updatedAt: new Date(now).toISOString(), courses: hOrder.m.state.mooc.courses, tasks: [quiz12d, peer5d] }, now);
  hOrder.m.state.mooc.tasks = hOrder.m.moocClassifyAndSortTasks([quiz12d, peer5d], now);
  const moocBeforeDone = hOrder.m.renderMooc();
  assert.ok(moocBeforeDone.includes('data-action="toggle-mooc-manual-done"'));
  assert.ok(moocBeforeDone.includes('标为完成'));

  hOrder.m.toggleMoocTaskManualDone(8102); // manually mark peer5d as done
  assert.equal(hOrder.m.moocHasManualDonePhase(hOrder.m.readMoocManualDoneSet('555666'), 8102, 'peer-review'), true);
  const donePeer = hOrder.m.state.mooc.tasks.find((t) => t.tid === 8102);
  assert.equal(donePeer.statusKey, 'done');
  assert.equal(donePeer.manualDone, true);
  assert.ok(!hOrder.m.renderMooc().includes('5天后截止互评'), 'todo filter hides manually completed task');
  hOrder.m.state.mooc.filter = 'done';
  assert.ok(hOrder.m.renderMooc().includes('撤销完成'));

  // Manually done task stays done after cache re-hydration and no longer triggers reminders
  hOrder.m.hydrateMoocCache(now);
  assert.equal(hOrder.m.state.mooc.tasks.find((t) => t.tid === 8102).statusKey, 'done');
  assert.ok(!(hOrder.m.currentMoocReminder()?.rows || []).some((r) => r.tid === 8102));
  hOrder.m.acknowledgeCurrentMoocReminder();
  hOrder.m.queueMoocReminder('555666', [peerTask], now + 20 * 3600000);
  assert.equal(hOrder.m.currentMoocReminder(), null, 'manual done task suppresses future 2d/1d reminders');
  // Undo manual mark -> returns to peer-review
  hOrder.m.toggleMoocTaskManualDone(8102);
  assert.equal(hOrder.m.state.mooc.tasks.find((t) => t.tid === 8102).statusKey, 'peer-review');
  assert.equal(hOrder.m.state.mooc.tasks.find((t) => t.tid === 8102).manualDone, false);

  // 11. Phase-aware manual completion: marking homework done during submission phase MUST still resurface for peer-review!
  const hPhase = createMoocHarness({ withAndroid: false });
  hPhase.m.state.view = 'mooc';
  hPhase.m.state.mooc.memberId = 'phase-user';
  hPhase.m.state.mooc.courses = [{ courseId: 3001, termId: 4001, name: '大学物理（二）', isSpoc: true, endTime: futureEnd }];
  const hwTwoPhase = {
    tid: 9201,
    kind: 'homework',
    courseId: 3001,
    termId: 4001,
    courseTermId: 4001,
    courseName: '大学物理（二）',
    title: '分段互评作业',
    releaseTime: now - 86400000,
    deadline: now + 2 * 86400000,
    evaluateJudgeType: 1,
    evaluateStart: now + 3 * 86400000,
    evaluateEnd: now + 7 * 86400000,
    submitted: false,
    statusVerified: false
  };
  hPhase.m.state.mooc.tasks = hPhase.m.moocClassifyAndSortTasks([hwTwoPhase], now);
  assert.equal(hPhase.m.state.mooc.tasks[0].statusKey, 'todo');
  assert.equal(hPhase.m.state.mooc.tasks[0].manualPhase, 'submit');

  // User marks it submitted/done in submit stage
  hPhase.m.toggleMoocTaskManualDone(9201);
  let phaseSet = hPhase.m.readMoocManualDoneSet('phase-user');
  assert.equal(hPhase.m.moocHasManualDonePhase(phaseSet, 9201, 'submit'), true);
  assert.equal(hPhase.m.moocHasManualDonePhase(phaseSet, 9201, 'peer-review'), false);
  assert.equal(hPhase.m.state.mooc.tasks[0].statusKey, 'done');
  assert.equal(hPhase.m.state.mooc.tasks[0].statusLabel, '已标提交·待互评');

  // Advance clock into peer-review window (now + 4d): homework MUST resurface automatically!
  const peerWindowNow = now + 4 * 86400000;
  const resurfaced = hPhase.m.moocClassifyAndSortTasks([hwTwoPhase], peerWindowNow)[0];
  assert.equal(resurfaced.statusKey, 'peer-review', 'homework marked done in submit phase resurfaces when peer-review opens');
  assert.equal(resurfaced.manualDone, false);
  assert.equal(resurfaced.manualPhase, 'peer-review');
  assert.equal(resurfaced.statusLabel, '互评中（已提交）');

  // Peer-review reminders MUST still fire cleanly for this homework
  hPhase.m.queueMoocReminder('phase-user', [hwTwoPhase], now - 86400000);
  hPhase.m.acknowledgeCurrentMoocReminder();
  hPhase.m.queueMoocReminder('phase-user', [hwTwoPhase], now + 6 * 86400000); // 1d left in peer review
  assert.ok(hPhase.m.currentMoocReminder(), 'peer-review urgent reminder fires despite submit-stage manual done');
  assert.equal(hPhase.m.currentMoocReminder().rows[0].reminderStage, '1d');
  hPhase.m.acknowledgeCurrentMoocReminder();

  // Marking peer-review done leaves submit mark intact; undoing clears only peer-review
  const activePeerHw = {
    ...hwTwoPhase,
    deadline: now - 2 * 86400000,
    evaluateStart: now - 86400000,
    evaluateEnd: now + 3 * 86400000
  };
  hPhase.m.state.mooc.tasks = hPhase.m.moocClassifyAndSortTasks([activePeerHw], Date.now());
  hPhase.m.toggleMoocTaskManualDone(9201);
  phaseSet = hPhase.m.readMoocManualDoneSet('phase-user');
  assert.equal(hPhase.m.moocHasManualDonePhase(phaseSet, 9201, 'peer-review'), true);
  assert.equal(hPhase.m.state.mooc.tasks[0].statusLabel, '互评·手动完成');
  hPhase.m.toggleMoocTaskManualDone(9201);
  phaseSet = hPhase.m.readMoocManualDoneSet('phase-user');
  assert.equal(hPhase.m.moocHasManualDonePhase(phaseSet, 9201, 'submit'), true, 'undoing peer-review keeps submit mark');
  assert.equal(hPhase.m.moocHasManualDonePhase(phaseSet, 9201, 'peer-review'), false);

  // Backward compatibility: legacy numeric entry [9202] maps to submit ONLY
  hPhase.stored.set('zhizhang.moocManualDone.v1.legacy-user', JSON.stringify([9202]));
  const legacySet = hPhase.m.readMoocManualDoneSet('legacy-user');
  assert.equal(hPhase.m.moocHasManualDonePhase(legacySet, 9202, 'submit'), true);
  assert.equal(hPhase.m.moocHasManualDonePhase(legacySet, 9202, 'peer-review'), false);

  // MOOC redirect-loop recovery & silent background auto-login contract checks
  const manifestJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'manifest.json'), 'utf8'));
  assert.ok(manifestJson.host_permissions.includes('https://reg.icourse163.org/*'), 'manifest includes reg.icourse163.org');

  assert.match(bgSource, /async function clearStaleMoocCookies\(/);
  assert.match(bgSource, /#phoneipt/);
  assert.match(bgSource, /a\.tab0/);
  assert.match(bgSource, /a#submitBtn/);
  assert.match(bgSource, /a#dologin/);
  assert.match(bgSource, /reg\\\.icourse163\\\.org/);

  const mainJava = fs.readFileSync(path.join(rootDir, 'android/app/src/main/java/cn/neu/zhizhangdongda/MainActivity.java'), 'utf8');
  assert.match(mainJava, /private BackgroundLoginWebView moocWebView;/);
  assert.match(mainJava, /private void clearStaleMoocCookies\(/);
  const clearFnMatch = mainJava.match(/private void clearStaleMoocCookies\(\)\s*\{[\s\S]*?\n    \}/);
  assert.ok(clearFnMatch, 'clearStaleMoocCookies method body located');
  assert.doesNotMatch(clearFnMatch[0], /"https:\/\/[^"]*(neu\.edu\.cn|webvpn|jwxt|pass\.neu)/, 'clearStaleMoocCookies must never touch NEU school cookies');
  assert.match(mainJava, /ERROR_REDIRECT_LOOP/);
  assert.match(mainJava, /ERR_TOO_MANY_REDIRECTS/);
  assert.match(mainJava, /private final class MoocLoginBridge/);
  assert.match(mainJava, /public String consumeCredentials\(String nonce\)/);
  assert.match(mainJava, /moocAutofillNonce = "";/);
  assert.match(mainJava, /reg\.icourse163\.org/);
  assert.match(mainJava, /index_dl2_new\.html/);
  assert.match(mainJava, /private String buildMoocUrsInjectScript\(String fillNonce, String reportNonce, boolean isPhone\)/);
  assert.match(mainJava, /if \(moocPanel != null && moocViewerVisible && moocPanel\.getVisibility\(\) == View\.VISIBLE\)/);
  assert.doesNotMatch(mainJava, /buildMoocUrsInjectScript\([^)]*saved\.password/);

  console.log('mooc tasks tests: PASS');
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
