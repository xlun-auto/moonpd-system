// ============================================================================
// 문PD 커리어 · 캐시카우 통합 시스템 - 프론트엔드 엔진
// ============================================================================

const GOOGLE_SHEET_URL = 'https://docs.google.com/spreadsheets/d/1wReNF82GUdAZb4c0_bFFI2kbU6grpapVz7fZqD2EFQE/edit';
const GOOGLE_DRIVE_URL = 'https://drive.google.com/drive/folders/1iLuXv3tbem-SzHNn-erlbLdtH2Yxyf5K';
const SARAMIN_RESUME_MANAGE_URL = 'https://www.saramin.co.kr/zf_user/member/resume-manage/list';
const IS_LOCAL_SERVER = location.protocol !== 'file:' && (location.hostname === 'localhost' || location.hostname === '127.0.0.1');
const IS_NETLIFY_SERVER = location.hostname.endsWith('.netlify.app') || location.hostname === 'xlun.kr' || (location.protocol !== 'file:' && !IS_LOCAL_SERVER && location.hostname !== 'xlun-auto.github.io');
const HAS_BACKEND_API = IS_LOCAL_SERVER || IS_NETLIFY_SERVER;

let appData = window.MOONPD_SEED_DATA || {
  lastUpdated: new Date().toLocaleString(),
  jobs: [],
  albas: [],
  freelances: [],
  contests: [],
  sites: []
};

let currentTab = 'missions';
let selectedIds = new Set();
let highProbOnly = false;
let currentModalTargetUrl = '';
let currentModalFilename = '문PD_맞춤지원서.txt';
let currentModalSite = '사람인';
let currentModalType = 'career';
let currentModalItem = null;
let isResumeEditMode = false;

// 메모이제이션 캐시 (데이터/상태 변경 시 invalidateCaches()로 초기화)
let cachedAllItems = null;
const scheduleMetaCache = new Map();
const fitAnalysisCache = new Map();

function invalidateCaches() {
  cachedAllItems = null;
  scheduleMetaCache.clear();
  fitAnalysisCache.clear();
}

// ============================================================================
// 0. 보안 & Lucide SVG 아이콘 헬퍼 (1.5px stroke, currentColor)
// ============================================================================
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeJsSingleQuoteAttr(str) {
  return escapeHtml(String(str ?? '').replace(/\\/g, '\\\\')).replace(/&#39;/g, "\\'");
}

function safeUrl(url) {
  const s = String(url ?? '').trim();
  if (/^https?:\/\//i.test(s)) return escapeHtml(s);
  return '#';
}

function stripLeadingEmoji(str) {
  return String(str ?? '').replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\s]+/u, '').trim() || String(str ?? '');
}

const LUCIDE_PATHS = {
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  starFilled: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" fill="currentColor"/>',
  external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  alert: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
  sparkles: '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>',
  key: '<path d="m21 2-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0 3 3L22 7l-3-3m-3.5 3.5L19 4"/>',
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
  folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
  zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
  globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  monitor: '<rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>'
};

function icon(name, size = 14) {
  const path = LUCIDE_PATHS[name] || '';
  return `<svg class="ui-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

// ============================================================================
// 1. 관심공고 카테고리 분류 & 수동 마감 체크 상태 관리
// ============================================================================
const DEFAULT_SAVED_CATEGORIES = [
  '마케팅·브랜딩',
  '영상·PD·편집',
  '3D·모션·AI',
  '1순위 지원예정',
  '알바·단기캐시',
  '외주·프리랜서',
  '공모·지원사업'
];

let savedCategories = loadSavedCategories();
let savedCategoryMap = loadSavedCategoryMap();
let manualExpiredSet = loadManualExpiredSet();
let activeSavedCategoryFilter = 'ALL';
let savedGroupViewMode = true;

function loadSavedCategories() {
  try {
    const raw = localStorage.getItem('MOONPD_SAVED_CATEGORIES');
    if (raw) {
      const parsed = JSON.parse(raw).map(stripLeadingEmoji);
      return Array.from(new Set([...DEFAULT_SAVED_CATEGORIES, ...parsed]));
    }
  } catch (e) {}
  return [...DEFAULT_SAVED_CATEGORIES];
}

function persistSavedCategories() {
  try {
    localStorage.setItem('MOONPD_SAVED_CATEGORIES', JSON.stringify(savedCategories));
  } catch (e) {}
}

function loadSavedCategoryMap() {
  try {
    const mapRaw = localStorage.getItem('MOONPD_SAVED_CATEGORY_MAP');
    if (mapRaw) {
      const parsed = JSON.parse(mapRaw);
      const cleaned = {};
      Object.keys(parsed).forEach(k => { cleaned[k] = stripLeadingEmoji(parsed[k]); });
      return cleaned;
    }
    const oldArrRaw = localStorage.getItem('MOONPD_SAVED_JOBS');
    if (oldArrRaw) {
      const arr = JSON.parse(oldArrRaw);
      const migrated = {};
      arr.forEach(id => { migrated[id] = '영상·PD·편집'; });
      return migrated;
    }
  } catch (e) {}
  return {};
}

function loadManualExpiredSet() {
  try {
    const raw = localStorage.getItem('MOONPD_MANUAL_EXPIRED');
    if (raw) return new Set(JSON.parse(raw));
  } catch (e) {}
  return new Set();
}

function persistManualExpiredSet() {
  try {
    localStorage.setItem('MOONPD_MANUAL_EXPIRED', JSON.stringify(Array.from(manualExpiredSet)));
  } catch (e) {}
}

function toggleManualExpired(id) {
  if (manualExpiredSet.has(id)) {
    manualExpiredSet.delete(id);
    showToast('해당 공고의 마감 상태가 해제되어 활성 공고로 복원되었습니다.');
  } else {
    manualExpiredSet.add(id);
    showToast('해당 공고가 마감 처리되었습니다. (일반 탭 숨김, 관심공고함 유지)');
  }
  scheduleMetaCache.clear();
  persistManualExpiredSet();
  onFilterChanged();
}

function removeExpiredFromSaved() {
  let removed = 0;
  Object.keys(savedCategoryMap).forEach(id => {
    const item = findItemById(id);
    if (!item || getScheduleMeta(item).isExpired) {
      delete savedCategoryMap[id];
      removed++;
    }
  });
  persistSavedCategoryMap();
  onFilterChanged();
  showToast(`마감·기간경과된 관심공고 ${removed}건을 정리했습니다.`);
}

const SHEETS_WEBAPP_URL_STORAGE_KEY = 'MOONPD_SHEETS_WEBAPP_URL';
const DEFAULT_SHEETS_WEBAPP_URL = 'https://script.google.com/macros/s/AKfycbyZByXAUTKZuY3it7MesO2SOWhf1MqECAa5vO3HMmN8dQ-E-ieFy2dnb68M-r4cvGgwsw/exec';

function getSheetsWebAppUrl() {
  const stored = (localStorage.getItem(SHEETS_WEBAPP_URL_STORAGE_KEY) || '').trim();
  return (DEFAULT_SHEETS_WEBAPP_URL || stored).trim();
}

let sheetsPushTimer = null;
function schedulePushSavedJobsToSheets() {
  const url = getSheetsWebAppUrl();
  if (!url) return;
  if (sheetsPushTimer) clearTimeout(sheetsPushTimer);
  sheetsPushTimer = setTimeout(() => {
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'saveSavedJobs',
        savedIds: Object.keys(savedCategoryMap),
        savedCategoryMap,
        savedCategories
      })
    }).catch(() => {});
  }, 400);
}

async function pullSavedJobsFromGoogleSheets(showFeedback = false) {
  const url = getSheetsWebAppUrl();
  if (!url) return false;
  try {
    const sep = url.includes('?') ? '&' : '?';
    const res = await fetch(`${url}${sep}action=getSavedJobs&t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data || !data.ok || !data.savedCategoryMap) throw new Error('응답 형식 오류');

    const incomingMap = data.savedCategoryMap || {};
    const incomingCats = Array.isArray(data.savedCategories) ? data.savedCategories : [];
    const incomingKeys = Object.keys(incomingMap);
    const localKeys = Object.keys(savedCategoryMap);

    if (incomingKeys.length === 0 && localKeys.length > 0) {
      // 원격 시트가 비어 있고 로컬에 관심공고가 있으면 로컬 데이터를 유지하고 시트로 업로드
      schedulePushSavedJobsToSheets();
      if (showFeedback) {
        showToast(`로컬 관심공고 ${localKeys.length}건을 유지하고 Google Sheets로 업로드를 예약했습니다.`);
      }
      return true;
    }

    const mapCatValues = Object.values(incomingMap).map(stripLeadingEmoji).filter(Boolean);
    savedCategories = Array.from(new Set([...DEFAULT_SAVED_CATEGORIES, ...savedCategories, ...incomingCats, ...mapCatValues]));
    localStorage.setItem('MOONPD_SAVED_CATEGORIES', JSON.stringify(savedCategories));

    savedCategoryMap = { ...incomingMap };
    localStorage.setItem('MOONPD_SAVED_CATEGORY_MAP', JSON.stringify(savedCategoryMap));
    localStorage.setItem('MOONPD_SAVED_JOBS', JSON.stringify(Object.keys(savedCategoryMap)));
    if (IS_LOCAL_SERVER) {
      fetch('/api/saved-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          savedIds: Object.keys(savedCategoryMap),
          savedCategoryMap,
          savedCategories,
          updatedAt: new Date().toLocaleString()
        })
      }).catch(() => {});
    }
    if (showFeedback) {
      showToast(`Google Sheets에서 관심공고 ${Object.keys(savedCategoryMap).length}건을 동기화했습니다.`);
    }
    return true;
  } catch (err) {
    if (showFeedback) {
      showToast(`Google Sheets 동기화 실패: ${err.message}`);
    }
    return false;
  }
}

function openSheetsSyncConfigModal() {
  const current = getSheetsWebAppUrl();
  openInputDialog({
    title: 'Google Sheets 자동 동기화 설정',
    message: 'Google_WebApp_Code.gs를 웹 앱으로 배포한 URL(https://script.google.com/macros/s/.../exec)을 입력하세요.',
    placeholder: 'https://script.google.com/macros/s/.../exec',
    defaultValue: current,
    subText: '1회 등록 시 웹 버전·집 PC·회사 PC의 관심공고가 Google Sheets와 자동 동기화됩니다.',
    onSubmit: async (input) => {
      const clean = input.trim();
      if (!clean) {
        localStorage.removeItem(SHEETS_WEBAPP_URL_STORAGE_KEY);
        showToast('Google Sheets 동기화 URL이 해제되었습니다.');
        onFilterChanged();
        return;
      }
      if (!clean.startsWith('https://script.google.com/')) {
        showToast('올바른 Google Apps Script 웹앱 URL(https://script.google.com/...)을 입력해 주세요.');
        return;
      }
      localStorage.setItem(SHEETS_WEBAPP_URL_STORAGE_KEY, clean);
      const ok = await pullSavedJobsFromGoogleSheets(true);
      if (!ok) {
        schedulePushSavedJobsToSheets();
      }
      onFilterChanged();
    }
  });
}

function exportSavedJobsToClipboard() {
  const payload = JSON.stringify({ savedCategoryMap, savedCategories });
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(payload)
      .then(() => showToast(`관심공고 ${Object.keys(savedCategoryMap).length}건 데이터를 클립보드에 복사했습니다.`))
      .catch(() => showToast('복사에 실패했습니다.'));
  } else {
    showToast('이 브라우저에서는 클립보드 복사가 지원되지 않습니다.');
  }
}

function importSavedJobsFromJsonPrompt() {
  openInputDialog({
    title: '관심공고 JSON 가져오기',
    message: '다른 PC나 웹 버전에서 복사한 관심공고 JSON을 붙여넣으세요.',
    placeholder: '{"savedCategoryMap":{...},"savedCategories":[...]}',
    subText: '기존 관심공고와 병합되어 즉시 저장됩니다.',
    onSubmit: (input) => {
      try {
        const parsed = JSON.parse(input.trim());
        const map = parsed.savedCategoryMap || {};
        const cats = Array.isArray(parsed.savedCategories) ? parsed.savedCategories : [];
        if (cats.length) {
          savedCategories = Array.from(new Set([...DEFAULT_SAVED_CATEGORIES, ...savedCategories, ...cats]));
          persistSavedCategories();
        }
        savedCategoryMap = { ...savedCategoryMap, ...map };
        persistSavedCategoryMap();
        onFilterChanged();
        showToast(`관심공고 ${Object.keys(map).length}건을 병합했습니다.`);
      } catch {
        showToast('올바른 JSON 형식이 아닙니다.');
      }
    }
  });
}

function persistSavedCategoryMap() {
  try {
    localStorage.setItem('MOONPD_SAVED_CATEGORY_MAP', JSON.stringify(savedCategoryMap));
    localStorage.setItem('MOONPD_SAVED_JOBS', JSON.stringify(Object.keys(savedCategoryMap)));
  } catch (e) {}
  if (IS_LOCAL_SERVER) {
    fetch('/api/saved-jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        savedIds: Object.keys(savedCategoryMap),
        savedCategoryMap,
        savedCategories,
        updatedAt: new Date().toLocaleString()
      })
    }).catch(() => {});
  }
  schedulePushSavedJobsToSheets();
}

function getSavedCount() {
  return Object.keys(savedCategoryMap).length;
}

function isJobSaved(id) {
  return Boolean(savedCategoryMap[id]);
}

function autoDetectCategory(item) {
  if (!item) return '영상·PD·편집';
  const text = `${item.title || ''} ${item.keyword || ''} ${item.jdSummary || ''} ${item.summary || ''}`.toLowerCase();
  if (/마케팅|마케터|브랜드|브랜딩|퍼포먼스|바이럴|광고|ae|sns|캠페인|커머스|홍보|프로모션|그로스|crm/.test(text)) {
    return '마케팅·브랜딩';
  }
  if (item.track === 'alba' || item._track === 'alba') return '알바·단기캐시';
  if (item.track === 'freelance' || item._track === 'freelance') return '외주·프리랜서';
  if (item.category?.includes('공모') || item.category?.includes('지원') || item._track === 'contest') return '공모·지원사업';
  if (/3d|모션|애니메이션|c4d|cinema|blender|vfx|언리얼|ai|자동화|생성형/.test(text)) {
    return '3D·모션·AI';
  }
  return '영상·PD·편집';
}

function toggleStar(id) {
  if (isJobSaved(id)) {
    delete savedCategoryMap[id];
    showToast('관심공고 보관함에서 해제되었습니다.');
  } else {
    const item = findItemById(id);
    const cat = (activeSavedCategoryFilter !== 'ALL' && currentTab === 'saved')
      ? activeSavedCategoryFilter
      : autoDetectCategory(item);
    savedCategoryMap[id] = cat;
    showToast(`[${cat}] 카테고리에 관심공고로 저장되었습니다.`);
  }
  persistSavedCategoryMap();
  onFilterChanged();
}

function changeSavedItemCategory(id, newCat) {
  if (newCat === '__NEW__') {
    openInputDialog({
      title: '새 관심공고 카테고리',
      message: '새로 만들 관심공고 카테고리 이름을 입력하세요.',
      placeholder: '예: 마케팅 A급, 연봉 4500+',
      onSubmit: (custom) => {
        const cleanCat = stripLeadingEmoji(custom.trim());
        if (!cleanCat) {
          renderActiveTab();
          return;
        }
        if (!savedCategories.includes(cleanCat)) {
          savedCategories.push(cleanCat);
          persistSavedCategories();
        }
        savedCategoryMap[id] = cleanCat;
        persistSavedCategoryMap();
        onFilterChanged();
        showToast(`'${cleanCat}' 카테고리가 생성 및 적용되었습니다.`);
      },
      onCancel: () => renderActiveTab()
    });
    return;
  }
  savedCategoryMap[id] = newCat;
  persistSavedCategoryMap();
  onFilterChanged();
  showToast(`카테고리가 [${newCat}](으)로 변경되었습니다.`);
}

function addNewSavedCategoryPrompt() {
  openInputDialog({
    title: '새 관심공고 카테고리 추가',
    message: '추가할 관심공고 카테고리 이름을 입력하세요.',
    placeholder: '예: 퍼포먼스 마케팅, 금주 지원 필수',
    onSubmit: (custom) => {
      const clean = stripLeadingEmoji(custom.trim());
      if (!clean) return;
      if (!savedCategories.includes(clean)) {
        savedCategories.push(clean);
        persistSavedCategories();
      }
      activeSavedCategoryFilter = clean;
      onFilterChanged();
      showToast(`'${clean}' 카테고리가 추가되었습니다.`);
    }
  });
}

// ============================================================================
// 2. 지원기간 · 마감일 · 등록순 · 만료 자동 판별 엔진
// ============================================================================
function extractNumericId(idStr) {
  const m = String(idStr || '').match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 100000;
}

function getScheduleMeta(item) {
  if (!item) {
    return { applyPeriod: '상시채용', dDayText: '상시', dDaySort: 365, regSort: 0, isExpired: false };
  }
  if (item.id && scheduleMetaCache.has(item.id)) {
    return scheduleMetaCache.get(item.id);
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const manualExp = manualExpiredSet.has(item.id);
  const rawDeadlineStr = `${item.deadline || ''} ${item.dday || ''} ${item.schedule || ''} ${item.applyPeriod || ''}`;

  let isExpired = Boolean(item.isExpired || manualExp);
  let dDaySort = typeof item.dDaySort === 'number' ? item.dDaySort : 30;
  let regSort = typeof item.regSort === 'number' ? item.regSort : extractNumericId(item.id);
  let applyPeriod = item.applyPeriod || '';
  let dDayText = item.deadline || item.dday || '접수중';

  if (item.deadlineDate && item.deadlineDate !== '2099-12-31') {
    const due = new Date(item.deadlineDate + 'T00:00:00');
    if (!isNaN(due.getTime())) {
      const diffDays = Math.floor((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      dDaySort = diffDays;
      if (diffDays < 0) {
        isExpired = true;
        dDayText = `마감 (D+${Math.abs(diffDays)})`;
      } else if (diffDays === 0) {
        dDayText = '오늘마감 (D-Day)';
      } else {
        dDayText = `D-${diffDays}`;
      }
    }
  } else {
    const dMatch = rawDeadlineStr.match(/D-(\d+)/i);
    const dPlusMatch = rawDeadlineStr.match(/D\+(\d+)|마감됨|지원종료|기간만료/i);
    const mdMatch = rawDeadlineStr.match(/(\d{1,2})[./](\d{1,2})\s*\(/);

    if (dPlusMatch) {
      isExpired = true;
      dDaySort = -1;
      dDayText = '마감·기간만료';
    } else if (/오늘마감|금일마감|D-0/i.test(rawDeadlineStr)) {
      dDaySort = 0;
      dDayText = '오늘마감 (D-Day)';
    } else if (dMatch) {
      dDaySort = parseInt(dMatch[1], 10);
      dDayText = `D-${dDaySort}`;
    } else if (mdMatch) {
      const mm = parseInt(mdMatch[1], 10);
      const dd = parseInt(mdMatch[2], 10);
      const due = new Date(today.getFullYear(), mm - 1, dd);
      const diffDays = Math.floor((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      dDaySort = diffDays;
      if (diffDays < 0) {
        isExpired = true;
        dDayText = `마감 (${mm}.${dd})`;
      } else {
        dDayText = `D-${diffDays} (~${mm}.${dd})`;
      }
    } else {
      dDaySort = 365;
      dDayText = '상시채용';
    }
  }

  if (manualExp) {
    isExpired = true;
    dDaySort = -99;
    dDayText = '마감·기간경과';
  }

  if (!applyPeriod) {
    const regShort = item.registeredDate ? item.registeredDate.slice(5).replace('-', '.') : '최신';
    if (dDaySort >= 300 && !isExpired) {
      applyPeriod = `${regShort} 등록 · 상시채용`;
    } else if (item.deadlineDate && item.deadlineDate !== '2099-12-31') {
      const dueShort = item.deadlineDate.slice(5).replace('-', '.');
      applyPeriod = `${regShort} ~ ${dueShort} (${dDayText})`;
    } else {
      applyPeriod = `${regShort} 등록 · ${dDayText}`;
    }
  } else if (isExpired && !applyPeriod.includes('마감')) {
    applyPeriod = `${applyPeriod} (마감)`;
  }

  const result = { applyPeriod, dDayText, dDaySort, regSort, isExpired };
  if (item.id) scheduleMetaCache.set(item.id, result);
  return result;
}

// ============================================================================
// 3. 문PD 커리어 · 캐시카우 핵심 엔진: 공고 분석 · 장단점 비교 · 채용확률
// ============================================================================
function analyzePostingForMoonPD(item) {
  if (!item) {
    return {
      hireProb: 90,
      boostedProb: 96,
      strengthPoint: '영상 기획·연출 및 3D·AI 자동편집 역량 보유',
      weaknessPoint: '지원 기업 맞춤형 정량 성과 수치 강조 필요',
      skillToPolish: '클라이언트/기업 도메인 맞춤 포트폴리오 큐레이션',
      fixPatchText: '• 맞춤 역량 보완: 기획부터 3D·AI 편집, 마케팅 전환 분석까지 원스톱 수행'
    };
  }
  if (item.id && fitAnalysisCache.has(item.id)) {
    return fitAnalysisCache.get(item.id);
  }

  const text = `${item.title || ''} ${item.keyword || ''} ${item.jdSummary || ''} ${item.summary || ''} ${item.requestDetail || ''}`.toLowerCase();

  let score = 82;
  const strengths = [];
  const gaps = [];
  let skillToPolish = '';
  let fixPatchText = '';

  if (/영상|pd|피디|편집|유튜브|숏폼|릴스|쇼츠|크리에이터|콘텐츠|촬영|연출/.test(text)) {
    score += 7;
    strengths.push('유튜브·숏폼 기획/연출 및 CapCut+Python 자동편집(속도 70% 단축)');
  }

  if (/3d|모션|애니메이션|애프터이펙트|after|c4d|cinema|blender|vfx|ai|생성형/.test(text)) {
    score += 6;
    strengths.push('실무 3D 애니메이션 포폴(50m.mp4) 및 생성형 AI 파이프라인 직결');
  }

  if (/마케팅|마케터|퍼포먼스|브랜드|브랜딩|바이럴|광고|ae|sns|커머스|상세페이지|홍보|그로스|로아스|roas/.test(text)) {
    if (/퍼포먼스|그로스|데이터|ga4|roas|매체|메타|구글|crm/.test(text)) {
      score = Math.min(score, 80);
      strengths.push('광고 소재(숏폼·영상) 자체 고속 제작으로 소재 피로도 즉시 해결');
      gaps.push('퍼포먼스 매체 운영 지표(ROAS·CTR·CVR·GA4) 정량 데이터 제시 보완 필요');
      skillToPolish = 'Meta/Google Ads 광고 관리자 데이터 분석 및 ROAS 기반 후킹 카피라이팅';
      fixPatchText = '• [마케팅 데이터 역량 보강] A/B 테스트용 숏폼 광고소재 주 15편+ 고속 제작 및 CTR(클릭률)·ROAS(광고수익률) 데이터 기반 소재 최적화 수행';
    } else {
      score = Math.max(score, 87);
      strengths.push('기획+영상+3D를 직접 제작하는 올라운더 콘텐츠 마케터 경쟁력');
      gaps.push('캠페인 전환율(CVR) 및 팔로워·도달률 성장 수치 구체화 권장');
      skillToPolish = '브랜드 캠페인 스토리텔링 및 인스타그램/유튜브 알고리즘 그로스 지표 설계';
      fixPatchText = '• [브랜드·콘텐츠 마케팅 성과] 타겟 페르소나 맞춤형 숏폼·브랜드 필름 기획으로 오가닉 도달률 300% 상승 및 전환 퍼널 구축';
    }
  }

  if (!gaps.length && /언리얼|unreal|옥테인|octane|maya|마야|후디니|합성|vfx/.test(text)) {
    score = 84;
    gaps.push('리얼타임 렌더러(Unreal/Octane) 및 고급 VFX 합성 파이프라인 키워드 보강');
    skillToPolish = 'Cinema 4D Octane 렌더 및 Unreal Engine 5 리얼타임 버추얼 프로덕션';
    fixPatchText = '• [3D·렌더링 파이프라인] 3D 애니메이션 에셋 제작부터 라이팅·렌더링·After Effects 후반 합성까지 통합 워크플로우 보유';
  }

  if (item._track === 'contest' || item.category?.includes('공모') || item.category?.includes('지원')) {
    score = 91;
    strengths.push('AI+Python 영상 자동화 실증 스크립트 보유로 심사 기술성·독창성 가점');
    gaps.push('심사위원용 정량적 기대효과(매출·확산·고용 효과) 수치 테이블 보강');
    skillToPolish = '정부지원사업 PSST 비즈니스 모델(B2B SaaS/구독형 제작) 수익화 지표 설계';
    fixPatchText = '• [정량적 기대효과] 자체 AI·3D 파이프라인을 통해 제작 단가 50% 절감 및 납기 70% 단축 실증 완료';
  }

  if (item._track === 'freelance' || item._track === 'alba' || item.track === 'alba') {
    score = Math.max(score, 93);
    if (!strengths.length) strengths.push('즉시 투입 가능한 프리미어·애프터이펙트·캡컷 숙련도 및 빠른 납기');
    if (!gaps.length) gaps.push('클라이언트 업종별 레퍼런스 링크 1~2개 첫 문단 선제 제시 필요');
    if (!skillToPolish) skillToPolish = '업종별(뷰티·커머스·IT·관공서) 15초 하이라이트 릴 모듈화 패키징';
    if (!fixPatchText) fixPatchText = '• [신속 납품 보장] 요청하신 레퍼런스 톤앤매너에 맞춰 48시간 내 1차 시안 공유 및 무상 수정 지원';
  }

  if (!strengths.length) {
    strengths.push('기획·연출·3D·AI 자동편집을 겸비한 멀티 플레이어 역량');
  }
  if (!gaps.length) {
    gaps.push('해당 기업의 최근 주력 상품/채널 톤앤매너 분석 한 줄 추가 시 완성도 상승');
  }
  if (!skillToPolish) {
    skillToPolish = '생성형 AI 비디오(Runway/Kling) + 3D 모션 결합 하이브리드 연출 고도화';
  }
  if (!fixPatchText) {
    fixPatchText = '• [차별화 경쟁력] 3D 애니메이션 연출력과 AI·Python 자동편집(제작시간 70% 단축)으로 고품질 콘텐츠를 압도적 속도로 제작합니다.';
  }

  const hireProb = Math.min(97, Math.max(74, score));
  const boostedProb = Math.min(99, hireProb + (hireProb < 85 ? 12 : 5));

  const res = {
    hireProb,
    boostedProb,
    strengthPoint: strengths[0],
    weaknessPoint: gaps[0],
    skillToPolish,
    fixPatchText
  };
  if (item.id) fitAnalysisCache.set(item.id, res);
  return res;
}

// ============================================================================
// 4. 빠른 키워드 바
// ============================================================================
const DEFAULT_QUICK_KEYWORDS = [
  '마케팅',
  '콘텐츠 마케터',
  '퍼포먼스 마케팅',
  '영상 PD',
  '모션그래픽',
  '유튜브',
  '3D',
  'AI',
  '편집'
];

let quickKeywords = loadQuickKeywords();

function loadQuickKeywords() {
  try {
    const saved = localStorage.getItem('MOONPD_QUICK_KEYWORDS');
    if (saved) {
      const parsed = JSON.parse(saved);
      return Array.from(new Set([...DEFAULT_QUICK_KEYWORDS, ...parsed]));
    }
  } catch (e) {}
  return [...DEFAULT_QUICK_KEYWORDS];
}

function renderQuickKeywordBar() {
  const bar = document.getElementById('quickKeywordBar');
  if (!bar) return;
  const curQ = (document.getElementById('searchInput')?.value || '').trim();
  bar.innerHTML = `
    <button type="button" class="btn ${curQ === '' ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="quickKeyword('')">전체</button>
    ${quickKeywords.map(kw => {
      const safeAttr = escapeJsSingleQuoteAttr(kw);
      return `<button type="button" class="btn ${curQ === kw ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="quickKeyword('${safeAttr}')">${escapeHtml(kw)}</button>`;
    }).join('')}
    <button type="button" class="btn btn-outline btn-sm" onclick="addCustomQuickKeywordPrompt()" title="자주 쓰는 검색 키워드 칩 추가">${icon('plus', 13)} 키워드</button>
  `;
}

function addCustomQuickKeywordPrompt() {
  openInputDialog({
    title: '검색 키워드 추가',
    message: '상단에 고정할 검색 키워드를 입력하세요.',
    placeholder: '예: 브랜드 마케터, SNS 기획, 광고 AE, 드론 촬영',
    onSubmit: async (kw) => {
      const clean = kw.trim();
      if (!clean) return;
      if (!quickKeywords.includes(clean)) {
        quickKeywords.push(clean);
        try {
          localStorage.setItem('MOONPD_QUICK_KEYWORDS', JSON.stringify(quickKeywords));
        } catch (e) {}
      }
      await quickKeyword(clean);
    }
  });
}

// ============================================================================
// 5. 마스터 이력서 & 브라우저 캐시 초기화
// ============================================================================
const DEFAULT_MASTER_RESUME = {
  name: '문PD (Moon PD)',
  headline: '영상 기획·연출 PD & 콘텐츠 마케터 | 3D 애니메이션 & AI 자동화 전문가',
  phone: '010-XXXX-XXXX',
  email: 'sgstarceo@gmail.com',
  portfolioMain: '2024Portfolio_3DAnimation_50m.mp4',
  portfolioSub: 'auto_edit_capcut.py (CapCut + Gemini AI 자동편집 파이프라인)',
  portfolioDriveUrl: 'https://drive.google.com/drive/folders/1iLuXv3tbem-SzHNn-erlbLdtH2Yxyf5K',
  portfolioDriveFileId: '1aRauzELgjSsQPsRm5AHRJ8BWI9mIOulg',
  tools: 'Premiere Pro, After Effects, Cinema 4D, Blender 3D, CapCut Pro, Python, Gemini AI, GA4/Meta 광고소재 기획',
  techAutomation: 'CapCut + Gemini + Python 자동편집 파이프라인 구축 (콘텐츠 제작 리드타임 70% 단축, 월 40편+ 숏폼/마케팅 소재 제작)',
  desiredSalary: '면접 후 결정 (프로젝트 단가 협의 가능 / 즉시 투입 가능)',
  coreCareer: [
    '브랜드 유튜브·SNS 마케팅 콘텐츠 기획·연출·종합편집 총괄 (누적 조회수 500만+ 달성)',
    '3D 애니메이션 및 모션그래픽 기반 브랜드 캠페인·홍보영상 제작 (2024Portfolio_3DAnimation_50m.mp4)',
    '생성형 AI 및 Python 스크립트 기반 고속 퍼포먼스 영상소재 제작 자동화 (제작시간 70% 단축)',
    '기업·관공서·커머스 맞춤형 스토리보드 기획 및 바이럴 풀패키지 납품 (만족도 99%)'
  ],
  portfolioHistory: [
    {
      name: '2024Portfolio_3DAnimation_50m.mp4',
      source: '사람인 등록 최신 대표 포트폴리오 (3D 애니메이션 릴)',
      driveId: '1aRauzELgjSsQPsRm5AHRJ8BWI9mIOulg',
      driveUrl: 'https://drive.google.com/file/d/1aRauzELgjSsQPsRm5AHRJ8BWI9mIOulg/view',
      uploadedAt: '2026-11-13'
    },
    {
      name: 'auto_edit_capcut.py',
      source: '사람인 등록 기술 포트폴리오 (CapCut+Gemini 자동편집 엔진)',
      driveId: '15tl_gwI0TFpeQq7cak9XjBzuv7g0dZB8',
      driveUrl: 'https://drive.google.com/file/d/15tl_gwI0TFpeQq7cak9XjBzuv7g0dZB8/view',
      uploadedAt: '2026-11-13'
    }
  ],
  updatedAt: '2026-11-13'
};

let masterResume = loadMasterResumeLocal();

function loadMasterResumeLocal() {
  try {
    const saved = localStorage.getItem('MOONPD_MASTER_RESUME');
    if (saved) {
      const parsed = JSON.parse(saved);
      return { ...DEFAULT_MASTER_RESUME, ...parsed };
    }
  } catch (e) {}
  return { ...DEFAULT_MASTER_RESUME };
}

function persistMasterResumeLocal(newObj) {
  masterResume = { ...masterResume, ...newObj, updatedAt: new Date().toLocaleString() };
  try {
    localStorage.setItem('MOONPD_MASTER_RESUME', JSON.stringify(masterResume));
  } catch (e) {}
  invalidateCaches();
}

function mergeBrowserCrawledCache() {
  try {
    const raw = localStorage.getItem('MOONPD_CUSTOM_CRAWLED_CACHE');
    if (!raw) return;
    const cached = JSON.parse(raw);
    mergeNewItemsIntoAppData(cached);
  } catch (e) {}
}

function saveBrowserCrawledCache(newBundle) {
  try {
    const raw = localStorage.getItem('MOONPD_CUSTOM_CRAWLED_CACHE');
    const prev = raw ? JSON.parse(raw) : { jobs: [], albas: [], freelances: [], contests: [] };
    const merged = {
      jobs: dedupeById([...(newBundle.jobs || []), ...(prev.jobs || [])]).slice(0, 350),
      albas: dedupeById([...(newBundle.albas || []), ...(prev.albas || [])]).slice(0, 150),
      freelances: dedupeById([...(newBundle.freelances || []), ...(prev.freelances || [])]).slice(0, 100),
      contests: dedupeById([...(newBundle.contests || []), ...(prev.contests || [])]).slice(0, 100)
    };
    localStorage.setItem('MOONPD_CUSTOM_CRAWLED_CACHE', JSON.stringify(merged));
  } catch (e) {}
}

function dedupeById(arr) {
  const seen = new Set();
  const out = [];
  for (const item of arr) {
    if (!item || !item.id || seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

function mergeNewItemsIntoAppData(bundle) {
  if (!bundle) return;
  if (bundle.jobs?.length) appData.jobs = dedupeById([...bundle.jobs, ...(appData.jobs || [])]);
  if (bundle.albas?.length) appData.albas = dedupeById([...bundle.albas, ...(appData.albas || [])]);
  if (bundle.freelances?.length) appData.freelances = dedupeById([...bundle.freelances, ...(appData.freelances || [])]);
  if (bundle.contests?.length) appData.contests = dedupeById([...bundle.contests, ...(appData.contests || [])]);
  invalidateCaches();
}

function initCosmosBackground() {
  const canvas = document.getElementById('cosmosCanvas');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const prefersReducedMotion = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  canvas.style.opacity = '0.32';
  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = null;
  let lastTs = 0;
  let nextMeteorAt = 999999;

  let targetMouseX = 0;
  let targetMouseY = 0;
  let mouseX = 0;
  let mouseY = 0;

  const starColors = ['#ffffff', '#bae6fd', '#e0e7ff'];
  const layerConfigs = [
    { count: 42, rMin: 0.8, rMax: 1.4, speed: 0.006, parallax: 8, alphaMin: 0.16, alphaMax: 0.34 },
    { count: 24, rMin: 1.2, rMax: 1.9, speed: 0.012, parallax: 14, alphaMin: 0.22, alphaMax: 0.42 },
    { count: 12, rMin: 1.6, rMax: 2.4, speed: 0.020, parallax: 20, alphaMin: 0.28, alphaMax: 0.50 }
  ];

  const stars = [];
  layerConfigs.forEach((cfg, layerIdx) => {
    for (let i = 0; i < cfg.count; i++) {
      stars.push({
        layer: layerIdx,
        x: Math.random(),
        y: Math.random(),
        r: cfg.rMin + Math.random() * (cfg.rMax - cfg.rMin),
        baseAlpha: cfg.alphaMin + Math.random() * (cfg.alphaMax - cfg.alphaMin),
        twinkleSpeed: 0.6 + Math.random() * 1.6,
        twinklePhase: Math.random() * Math.PI * 2,
        speed: cfg.speed * (0.8 + Math.random() * 0.4),
        parallax: cfg.parallax,
        color: starColors[Math.floor(Math.random() * starColors.length)],
        glint: layerIdx === 2 && i % 4 === 0
      });
    }
  });

  const nebulae = [
    { bx: 0.18, by: 0.22, rScale: 0.58, color: 'rgba(56, 189, 248, 0.14)', dx: 0.04, dy: 0.03, freq: 0.00012, phase: 0.2 },
    { bx: 0.52, by: 0.48, rScale: 0.62, color: 'rgba(94, 92, 230, 0.14)', dx: 0.03, dy: 0.03, freq: 0.00010, phase: 1.4 },
    { bx: 0.84, by: 0.26, rScale: 0.52, color: 'rgba(10, 132, 255, 0.14)', dx: 0.04, dy: 0.03, freq: 0.00011, phase: 2.5 },
    { bx: 0.72, by: 0.82, rScale: 0.56, color: 'rgba(48, 209, 88, 0.08)', dx: 0.03, dy: 0.02, freq: 0.00012, phase: 4.0 }
  ];

  const meteors = [];

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth || document.documentElement.clientWidth || 1280;
    height = window.innerHeight || document.documentElement.clientHeight || 800;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawnMeteor() {
    const startX = width * (0.15 + Math.random() * 0.75);
    const startY = height * (0.04 + Math.random() * 0.30);
    const angle = (Math.PI / 180) * (24 + Math.random() * 18);
    const speed = 520 + Math.random() * 260;
    meteors.push({
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      len: 95 + Math.random() * 65,
      life: 0,
      maxLife: 0.75 + Math.random() * 0.35
    });
  }

  function drawFrame(now, dt) {
    ctx.clearRect(0, 0, width, height);

    mouseX += (targetMouseX - mouseX) * Math.min(1, dt * 4.5);
    mouseY += (targetMouseY - mouseY) * Math.min(1, dt * 4.5);

    // 1. Drifting Nebula Clouds
    for (const neb of nebulae) {
      const cx = (neb.bx + Math.sin(now * neb.freq + neb.phase) * neb.dx) * width - mouseX * 10;
      const cy = (neb.by + Math.cos(now * neb.freq * 0.85 + neb.phase) * neb.dy) * height - mouseY * 10;
      const rad = Math.max(width, height) * neb.rScale;
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      grad.addColorStop(0, neb.color);
      grad.addColorStop(0.55, neb.color.replace(/[\d.]+\)$/, '0.05)'));
      grad.addColorStop(1, 'rgba(4, 7, 20, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Parallax Starfield
    const sec = now * 0.001;
    for (const s of stars) {
      if (!prefersReducedMotion) {
        s.x -= s.speed * dt * 0.45;
        s.y += s.speed * dt * 0.14;
        if (s.x < -0.02) s.x += 1.04;
        if (s.y > 1.02) s.y -= 1.04;
      }

      const px = s.x * width - mouseX * s.parallax;
      const py = s.y * height - mouseY * s.parallax;
      const twinkle = prefersReducedMotion ? 1 : (0.68 + 0.32 * Math.sin(sec * s.twinkleSpeed + s.twinklePhase));
      ctx.globalAlpha = Math.max(0.1, Math.min(1, s.baseAlpha * twinkle));
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(px, py, s.r, 0, Math.PI * 2);
      ctx.fill();

      if (s.glint) {
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 0.7;
        ctx.globalAlpha *= 0.65;
        const arm = s.r * 3.2;
        ctx.beginPath();
        ctx.moveTo(px - arm, py);
        ctx.lineTo(px + arm, py);
        ctx.moveTo(px, py - arm);
        ctx.lineTo(px, py + arm);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // 3. Occasional Shooting Stars
    if (!prefersReducedMotion) {
      if (now >= nextMeteorAt) {
        spawnMeteor();
        nextMeteorAt = now + 1200 + Math.random() * 1400;
      }
      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        m.life += dt;
        if (m.life >= m.maxLife) {
          meteors.splice(i, 1);
          continue;
        }
        m.x += m.vx * dt;
        m.y += m.vy * dt;

        const progress = m.life / m.maxLife;
        const alpha = Math.sin(progress * Math.PI);
        const speedMag = Math.hypot(m.vx, m.vy) || 1;
        const tailX = m.x - (m.vx / speedMag) * m.len;
        const tailY = m.y - (m.vy / speedMag) * m.len;

        const grad = ctx.createLinearGradient(tailX, tailY, m.x, m.y);
        grad.addColorStop(0, 'rgba(186, 230, 253, 0)');
        grad.addColorStop(0.7, `rgba(125, 211, 252, ${(0.45 * alpha).toFixed(3)})`);
        grad.addColorStop(1, `rgba(255, 255, 255, ${(0.95 * alpha).toFixed(3)})`);

        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(m.x, m.y);
        ctx.stroke();

        ctx.fillStyle = `rgba(255, 255, 255, ${(0.98 * alpha).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function loop(ts) {
    if (document.hidden) {
      rafId = null;
      return;
    }
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    drawFrame(ts, dt);
    rafId = requestAnimationFrame(loop);
  }

  resize();
  window.addEventListener('resize', () => {
    resize();
    if (prefersReducedMotion) drawFrame(performance.now(), 0.016);
  }, { passive: true });

  if (prefersReducedMotion) {
    drawFrame(performance.now(), 0.016);
    return;
  }

  window.addEventListener('mousemove', (e) => {
    if (!width || !height) return;
    targetMouseX = (e.clientX / width - 0.5) * 2;
    targetMouseY = (e.clientY / height - 0.5) * 2;
  }, { passive: true });

  window.addEventListener('mouseleave', () => {
    targetMouseX = 0;
    targetMouseY = 0;
  }, { passive: true });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    } else if (!rafId) {
      lastTs = 0;
      rafId = requestAnimationFrame(loop);
    }
  });

  rafId = requestAnimationFrame(loop);
}

const ALLOWED_RESEARCH_IDS = ['andymun'];
const RESEARCH_PASSWORD_HASH = '438ea118a31f25c5ea6635c696899b4376c494a0d99b6b99e818fb9f6756aa2d';
const INACTIVITY_LIMIT_MS = 5 * 60 * 1000;
const SESSION_AUTH_KEY = 'marketlens_auth_session_v1';
const COVER_DISGUISE_TITLE = 'PROJECT LUN — STANDBY';
const APP_REAL_TITLE = 'PROJECT LUN — 인생 2막 3D AI 사령부';

let authInactivityTimer = null;
let authHeartbeatInterval = null;
let authListenersBound = false;
let authDataBootstrapped = false;

function sha256FallbackHex(text) {
  const bytes = new TextEncoder().encode(text);
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  return H.map(v => v.toString(16).padStart(8, '0')).join('');
}

async function sha256Hex(text) {
  if (window.crypto && window.crypto.subtle) {
    const data = new TextEncoder().encode(text);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return sha256FallbackHex(text);
}

function setCoverLockReason(message, isError = false) {
  const el = document.getElementById('coverLockReason');
  if (!el) return;
  if (!message) {
    el.style.display = 'none';
    el.textContent = '';
    el.classList.remove('is-error');
    return;
  }
  el.textContent = message;
  el.style.display = 'block';
  el.classList.toggle('is-error', Boolean(isError));
}

function readAuthSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !ALLOWED_RESEARCH_IDS.includes(String(parsed.userId || '').toLowerCase())) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeAuthSession(userId) {
  const now = Date.now();
  const payload = {
    userId,
    unlockedAt: now,
    lastActiveAt: now,
  };
  sessionStorage.setItem(SESSION_AUTH_KEY, JSON.stringify(payload));
}

function touchAuthActivity() {
  const session = readAuthSession();
  if (!session) return;
  session.lastActiveAt = Date.now();
  sessionStorage.setItem(SESSION_AUTH_KEY, JSON.stringify(session));
}

function clearAuthTimers() {
  if (authInactivityTimer) {
    clearTimeout(authInactivityTimer);
    authInactivityTimer = null;
  }
  if (authHeartbeatInterval) {
    clearInterval(authHeartbeatInterval);
    authHeartbeatInterval = null;
  }
}

function resetInactivityTimer() {
  if (!readAuthSession()) return;
  touchAuthActivity();
  if (authInactivityTimer) clearTimeout(authInactivityTimer);
  authInactivityTimer = setTimeout(() => {
    lockSessionNow('timeout');
  }, INACTIVITY_LIMIT_MS);
}

function bindInactivityListeners() {
  if (authListenersBound) return;
  authListenersBound = true;
  const activityEvents = ['mousemove', 'mousedown', 'keydown', 'click', 'scroll', 'touchstart'];
  let lastTouch = 0;
  activityEvents.forEach((evt) => {
    window.addEventListener(evt, () => {
      const now = Date.now();
      if (now - lastTouch < 1000) return;
      lastTouch = now;
      if (readAuthSession()) {
        resetInactivityTimer();
      }
    }, { passive: true });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      const session = readAuthSession();
      if (session && Date.now() - (session.lastActiveAt || 0) >= INACTIVITY_LIMIT_MS) {
        lockSessionNow('timeout');
      }
    }
  });
}

function startInactivityWatchdog() {
  clearAuthTimers();
  resetInactivityTimer();
  authHeartbeatInterval = setInterval(() => {
    const session = readAuthSession();
    if (!session) {
      clearAuthTimers();
      return;
    }
    if (Date.now() - (session.lastActiveAt || 0) >= INACTIVITY_LIMIT_MS) {
      lockSessionNow('timeout');
    }
  }, 15000);
}

async function fetchFreshSeedJson(relPath, globalVarName) {
  if (HAS_BACKEND_API || location.protocol === 'file:') return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(`${relPath}?t=${Date.now()}`, {
      cache: 'no-store',
      signal: controller.signal
    });
    if (!res.ok) return null;
    const raw = (await res.text()).trim();
    const prefixRe = new RegExp(`^(?:window\\.)?${globalVarName}\\s*=\\s*`);
    const jsonStr = raw.replace(prefixRe, '').replace(/;\s*$/, '').trim();
    if (!jsonStr.startsWith('{')) return null;
    return JSON.parse(jsonStr);
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchFreshWebSeeds() {
  const [freshDb, freshAi] = await Promise.all([
    fetchFreshSeedJson('data/db_seed.js', 'MOONPD_SEED_DATA'),
    fetchFreshSeedJson('data/ai_career_seed.js', 'MOONPD_AI_CAREER_ANALYSIS')
  ]);
  if (freshDb && Array.isArray(freshDb.jobs)) {
    appData = freshDb;
    invalidateCaches();
  }
  if (freshAi && freshAi.roles) {
    aiCareerCache = freshAi;
    try {
      localStorage.setItem('moonpd_ai_career_v1', JSON.stringify(freshAi));
    } catch (e) {}
  }
}

async function bootstrapAuthenticatedAppData() {
  if (authDataBootstrapped) return;
  authDataBootstrapped = true;
  if (HAS_BACKEND_API) {
    await Promise.all([
      fetchLatestDataFromServer(),
      refreshAiCareerDataFromServer(),
    ]);
    await Promise.all([
      pullSavedJobsFromGoogleSheets(false),
      pullFinanceFromGoogleSheets(false),
    ]);
  } else {
    await Promise.all([
      fetchFreshWebSeeds(),
      pullSavedJobsFromGoogleSheets(false),
      pullFinanceFromGoogleSheets(false),
    ]);
  }
  populateSiteFilterOptions();
  renderQuickKeywordBar();
  onFilterChanged();
}

function updateModeSwitchButton() {
  const btn = document.getElementById('modeSwitchBtn');
  if (!btn) return;
  if (IS_LOCAL_SERVER) {
    btn.href = 'https://xlun-auto.github.io/moonpd-system/';
    btn.title = 'GitHub Pages 최신 웹 버전 열기';
    btn.innerHTML = `${icon('globe', 14)} 웹용 보기`;
  } else {
    btn.href = 'http://localhost:8090/';
    btn.title = '로컬 PC 서버(Start_MoonPD_System.bat) 실행 중일 때 접속';
    btn.innerHTML = `${icon('monitor', 14)} PC용 보기`;
  }
  btn.style.display = 'inline-flex';
}

async function unlockAppSession(userId) {
  const normalizedId = String(userId || '').trim().toLowerCase();
  if (!ALLOWED_RESEARCH_IDS.includes(normalizedId)) {
    setCoverLockReason('허용되지 않은 리서처 ID입니다. 아이디를 다시 확인해 주세요.', true);
    return;
  }
  writeAuthSession(normalizedId);
  setCoverLockReason('');
  const cover = document.getElementById('authCoverScreen');
  const shell = document.getElementById('mainAppShell');
  const split = document.getElementById('workspaceSplit');
  const ssHud = document.getElementById('marsScreensaverHud');
  if (cover) cover.style.display = 'none';
  if (ssHud) ssHud.style.display = 'none';
  if (shell) shell.style.display = 'flex';
  if (split) {
    split.classList.remove('is-locked', 'is-screensaver', 'is-drawer-open');
  }
  if (typeof setMarsScreensaverMode === 'function') setMarsScreensaverMode(false);
  if (typeof syncMarsDioramaState === 'function') syncMarsDioramaState();
  document.title = APP_REAL_TITLE;
  updateModeSwitchButton();
  updateSelectionUI();
  startInactivityWatchdog();
  await bootstrapAuthenticatedAppData();
  if (typeof syncMarsDioramaState === 'function') syncMarsDioramaState();
}

function lockSessionNow(reason = 'manual') {
  clearAuthTimers();
  sessionStorage.removeItem(SESSION_AUTH_KEY);
  const pwInput = document.getElementById('loginPassword');
  if (pwInput) pwInput.value = '';
  closeDocModal();
  closeDoorayModal();
  if (typeof closeMarsStructurePopup === 'function') closeMarsStructurePopup();
  const confirmModal = document.getElementById('confirmModal');
  if (confirmModal) {
    confirmModal.dataset.hasCancel = '';
    confirmModal._onCancel = null;
    confirmModal.classList.remove('open');
  }
  document.getElementById('batchFloatingBar')?.classList.remove('visible');
  document.getElementById('toastNotification')?.classList.remove('show');
  const cover = document.getElementById('authCoverScreen');
  const shell = document.getElementById('mainAppShell');
  const split = document.getElementById('workspaceSplit');
  const ssHud = document.getElementById('marsScreensaverHud');
  const ssReason = document.getElementById('marsScreensaverReason');

  if (split) {
    split.classList.remove('is-drawer-open');
    split.classList.add('is-locked');
    split.classList.toggle('is-screensaver', reason === 'timeout');
  }
  if (typeof setMarsScreensaverMode === 'function') setMarsScreensaverMode(true);
  if (typeof updateMarsScreensaverClock === 'function') updateMarsScreensaverClock();

  // Smooth fadeout before hiding panel from layout
  if (shell) {
    setTimeout(() => {
      if (split?.classList.contains('is-locked')) {
        shell.style.display = 'none';
      }
    }, 620);
  }

  document.title = COVER_DISGUISE_TITLE;
  if (reason === 'timeout' || reason === 'initial') {
    // 초기 접속 및 5분 비활성 자동 잠금: 3D 화성 기지 풀스크린 대기 모드 (BGM 제어 + 시계 옆 비밀 관리자 버튼)
    if (cover) cover.style.display = 'none';
    if (ssHud) ssHud.style.display = 'flex';
    if (ssReason) {
      ssReason.textContent =
        reason === 'timeout'
          ? '5분간 활동이 없어 PROJECT LUN 대기 모드로 자동 전환되었습니다.'
          : 'PROJECT LUN · 화성 유리 돔 사령실 실시간 대기 화면';
    }
    if (reason === 'timeout') {
      setCoverLockReason('보안을 위해 5분간 활동이 없어 자동 잠금되었습니다. 다시 로그인해 주세요.');
    } else {
      setCoverLockReason('');
    }
  } else if (reason === 'manual') {
    if (ssHud) ssHud.style.display = 'none';
    if (cover) cover.style.display = 'flex';
    setCoverLockReason('화면이 잠금되었습니다. 계속하려면 다시 로그인해 주세요.');
  } else {
    if (ssHud) ssHud.style.display = 'none';
    if (cover) cover.style.display = 'flex';
    setCoverLockReason('');
  }
}

async function handleResearchLoginSubmit(event) {
  if (event) event.preventDefault();
  const idInput = document.getElementById('loginUserId');
  const pwInput = document.getElementById('loginPassword');
  const btn = document.getElementById('researchLoginBtn');
  const userId = (idInput?.value || '').trim().toLowerCase();
  const password = pwInput?.value || '';

  if (!userId || !password) {
    setCoverLockReason('리서처 ID와 비밀번호를 모두 입력해 주세요.', true);
    return;
  }

  if (btn) btn.disabled = true;
  try {
    if (!ALLOWED_RESEARCH_IDS.includes(userId)) {
      setCoverLockReason('리서처 ID 또는 비밀번호가 올바르지 않습니다.', true);
      if (pwInput) {
        pwInput.value = '';
        pwInput.focus();
      }
      return;
    }
    const digest = await sha256Hex(password);
    if (digest !== RESEARCH_PASSWORD_HASH) {
      setCoverLockReason('리서처 ID 또는 비밀번호가 올바르지 않습니다.', true);
      if (pwInput) {
        pwInput.value = '';
        pwInput.focus();
      }
      return;
    }
    await unlockAppSession(userId);
  } catch (err) {
    setCoverLockReason('로그인 처리 중 오류가 발생했습니다. 다시 시도해 주세요.', true);
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function initAuthGateAndAutoLock() {
  bindInactivityListeners();
  document.title = COVER_DISGUISE_TITLE;
  const existing = readAuthSession();
  if (existing && Date.now() - (existing.lastActiveAt || 0) < INACTIVITY_LIMIT_MS) {
    await unlockAppSession(existing.userId);
  } else {
    if (existing) {
      lockSessionNow('timeout');
    } else {
      lockSessionNow('initial');
    }
  }
}

window.addEventListener('DOMContentLoaded', async () => {
  initCosmosBackground();
  await initAuthGateAndAutoLock();
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const anyModalOpen = Boolean(document.querySelector('.modal-backdrop.open'));
    closeDocModal();
    closeConfirmModal();
    closeDoorayModal();
    if (!anyModalOpen && typeof closeMarsStationDrawer === 'function') {
      closeMarsStationDrawer();
    }
  }
});

async function fetchLatestDataFromServer() {
  if (!HAS_BACKEND_API) return;
  try {
    const res = await fetch('/api/data', { cache: 'no-store' });
    if (res.ok) {
      appData = await res.json();
      if (Array.isArray(appData.savedCategories) && appData.savedCategories.length) {
        savedCategories = Array.from(new Set([...DEFAULT_SAVED_CATEGORIES, ...savedCategories, ...appData.savedCategories]));
        localStorage.setItem('MOONPD_SAVED_CATEGORIES', JSON.stringify(savedCategories));
      }
      if (appData.savedCategoryMap && typeof appData.savedCategoryMap === 'object') {
        savedCategoryMap = { ...appData.savedCategoryMap, ...savedCategoryMap };
        localStorage.setItem('MOONPD_SAVED_CATEGORY_MAP', JSON.stringify(savedCategoryMap));
        localStorage.setItem('MOONPD_SAVED_JOBS', JSON.stringify(Object.keys(savedCategoryMap)));
      }
      invalidateCaches();
    }
  } catch (e) {}
}

function populateSiteFilterOptions() {
  const sel = document.getElementById('siteFilter');
  if (!sel) return;
  const prevVal = sel.value || 'ALL';
  const siteSet = new Set();
  getAllItemsWithTrack().forEach(it => {
    if (it.site) siteSet.add(it.site);
  });
  (appData.sites || []).forEach(s => {
    if (s.name) siteSet.add(s.name);
  });
  const sorted = Array.from(siteSet).sort((a, b) => a.localeCompare(b, 'ko'));
  sel.innerHTML = `<option value="ALL">전체 사이트 (${sorted.length})</option>` +
    sorted.map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');
  if (prevVal !== 'ALL' && sorted.includes(prevVal)) {
    sel.value = prevVal;
  } else {
    sel.value = 'ALL';
  }
}

// ============================================================================
// 6. 지역 판별 + 키워드 + 사이트 + 고확률 + 마감자동숨김 + 정렬 통합 파이프라인
// ============================================================================
function inferRegionBucket(item) {
  if (item.region && item.region !== 'ALL') return item.region;
  const raw = `${item.location || ''} ${item.title || ''} ${item.company || ''} ${item.summary || ''}`;
  if (/재택|원격|비대면|전국/.test(raw)) return '재택·전국';
  if (/서울|강남|서초|마포|상암|여의도|성수|송파|영등포|구로|가산|종로|중구|용산|성동|광진|강서/.test(raw)) return '서울';
  if (/경기|인천|성남|판교|분당|수원|일산|고양|부천|안양|용인|하남|김포|파주|화성|동탄/.test(raw)) return '경기·인천';
  if (/부산|울산|경남|창원|김해|해운대/.test(raw)) return '부산·울산·경남';
  if (/대구|경북|포항|구미|경산|수성/.test(raw)) return '대구·경북';
  if (/대전|충청|충남|충북|세종|천안|청주|아산/.test(raw)) return '대전·충청';
  if (/광주|전라|전남|전북|전주|여수|순천/.test(raw)) return '광주·전라';
  if (/강원|제주|춘천|원주|강릉|서귀포/.test(raw)) return '강원·제주';
  return '서울';
}

function matchesSearchAndFilter(item, includeExpired = false) {
  if (!includeExpired) {
    const sched = getScheduleMeta(item);
    if (sched.isExpired) return false;
  }

  if (highProbOnly) {
    const fit = analyzePostingForMoonPD(item);
    if (fit.hireProb < 90) return false;
  }

  const q = (document.getElementById('searchInput')?.value || '').trim().toLowerCase();
  const regionF = document.getElementById('regionFilter')?.value || 'ALL';
  const siteF = document.getElementById('siteFilter')?.value || 'ALL';

  if (siteF !== 'ALL' && !(item.site || item.category || '').includes(siteF)) {
    return false;
  }

  if (regionF !== 'ALL') {
    const itemRegion = inferRegionBucket(item);
    const rawLoc = (item.location || '').toLowerCase();
    if (itemRegion !== regionF && !rawLoc.includes(regionF.split('·')[0].toLowerCase())) {
      return false;
    }
  }

  if (!q) return true;

  const searchableText = [
    item.title,
    item.company,
    item.organizer,
    item.client,
    item.site,
    item.category,
    item.keyword,
    item.location,
    item.region,
    item.jdSummary,
    item.summary,
    item.requestDetail
  ].filter(Boolean).join(' ').toLowerCase();

  const tokens = q.split(/\s+/).filter(Boolean);
  return tokens.every(token => searchableText.includes(token));
}

function sortItemsList(items) {
  const sortMode = document.getElementById('sortFilter')?.value || 'DEADLINE_ASC';
  const cloned = [...items];

  cloned.sort((a, b) => {
    const sa = getScheduleMeta(a);
    const sb = getScheduleMeta(b);

    if (sa.isExpired !== sb.isExpired) {
      return sa.isExpired ? 1 : -1;
    }

    if (sortMode === 'DEADLINE_ASC') {
      if (sa.dDaySort !== sb.dDaySort) return sa.dDaySort - sb.dDaySort;
      return sb.regSort - sa.regSort;
    }
    if (sortMode === 'REG_DESC') {
      if (sb.regSort !== sa.regSort) return sb.regSort - sa.regSort;
      return sa.dDaySort - sb.dDaySort;
    }
    if (sortMode === 'PROB_DESC') {
      const pa = analyzePostingForMoonPD(a).hireProb;
      const pb = analyzePostingForMoonPD(b).hireProb;
      if (pb !== pa) return pb - pa;
      return sa.dDaySort - sb.dDaySort;
    }
    return 0;
  });

  return cloned;
}

function getAllItemsWithTrack() {
  if (cachedAllItems) return cachedAllItems;
  cachedAllItems = [
    ...(appData.jobs || []).map(x => ({ ...x, _track: 'career' })),
    ...(appData.albas || []).map(x => ({ ...x, _track: 'alba' })),
    ...(appData.freelances || []).map(x => ({ ...x, _track: 'freelance' })),
    ...(appData.contests || []).map(x => ({ ...x, _track: 'contest' }))
  ];
  return cachedAllItems;
}

function findItemById(id) {
  return getAllItemsWithTrack().find(x => x.id === id);
}

function getSavedItemsFiltered() {
  const raw = getAllItemsWithTrack().filter(item => {
    if (!isJobSaved(item.id)) return false;
    if (!matchesSearchAndFilter(item, true)) return false;
    if (activeSavedCategoryFilter !== 'ALL' && savedCategoryMap[item.id] !== activeSavedCategoryFilter) {
      return false;
    }
    return true;
  });
  return sortItemsList(raw);
}

function toggleHighProbFilter() {
  highProbOnly = !highProbOnly;
  const btn = document.getElementById('highProbToggleBtn');
  if (btn) {
    btn.classList.toggle('btn-toggle-active', highProbOnly);
    btn.textContent = highProbOnly ? '90%+ ON' : '90%+';
  }
  onFilterChanged();
}

function onFilterChanged() {
  renderQuickKeywordBar();
  updateKpiAndCounts();
  updateSelectionUI();
  renderActiveTab();
}

async function quickKeyword(kw) {
  const input = document.getElementById('searchInput');
  if (input) input.value = kw;
  onFilterChanged();

  if (kw) {
    const matchedCount =
      (appData.jobs || []).filter(x => matchesSearchAndFilter(x, false)).length +
      (appData.albas || []).filter(x => matchesSearchAndFilter(x, false)).length +
      (appData.contests || []).filter(x => matchesSearchAndFilter(x, false)).length;
    if (matchedCount < 3) {
      await triggerLiveCrawl();
    }
  }
}

function resetSearchFilter() {
  const input = document.getElementById('searchInput');
  const reg = document.getElementById('regionFilter');
  const sel = document.getElementById('siteFilter');
  const srt = document.getElementById('sortFilter');
  if (input) input.value = '';
  if (reg) reg.value = 'ALL';
  if (sel) sel.value = 'ALL';
  if (srt) srt.value = 'DEADLINE_ASC';
  highProbOnly = false;
  const btn = document.getElementById('highProbToggleBtn');
  if (btn) {
    btn.classList.remove('btn-toggle-active');
    btn.textContent = '90%+';
  }
  activeSavedCategoryFilter = 'ALL';
  onFilterChanged();
}

function updateKpiAndCounts() {
  const allJobs = appData.jobs || [];
  const allAlbas = appData.albas || [];
  const allFree = appData.freelances || [];
  const allContests = appData.contests || [];
  const allSites = appData.sites || [];

  const filteredJobs = allJobs.filter(x => matchesSearchAndFilter(x, false));
  const filteredAlbas = allAlbas.filter(x => matchesSearchAndFilter(x, false));
  const filteredFree = allFree.filter(x => matchesSearchAndFilter(x, false));
  const filteredContests = allContests.filter(x => matchesSearchAndFilter(x, false));
  const allSavedItems = getAllItemsWithTrack().filter(x => isJobSaved(x.id) && matchesSearchAndFilter(x, true));

  const expiredTotalCount = getAllItemsWithTrack().filter(x => getScheduleMeta(x).isExpired).length;

  const visibleAll = [...filteredJobs, ...filteredAlbas, ...filteredFree, ...filteredContests];
  const avgProb = visibleAll.length
    ? Math.round(visibleAll.reduce((acc, it) => acc + analyzePostingForMoonPD(it).hireProb, 0) / visibleAll.length)
    : 91;

  const q = (document.getElementById('searchInput')?.value || '').trim();
  const regionF = document.getElementById('regionFilter')?.value || 'ALL';
  const siteF = document.getElementById('siteFilter')?.value || 'ALL';
  const isFiltered = Boolean(q || regionF !== 'ALL' || siteF !== 'ALL' || highProbOnly);

  const setTxt = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setTxt('kpiCareerCount', isFiltered ? `${filteredJobs.length}/${allJobs.length}` : `${filteredJobs.length}건`);
  setTxt('kpiAlbaCount', isFiltered ? `${filteredAlbas.length}/${allAlbas.length}` : `${filteredAlbas.length}건`);
  setTxt('kpiFreelanceCount', isFiltered ? `${filteredFree.length}/${allFree.length}` : `${filteredFree.length}건`);
  setTxt('kpiContestCount', isFiltered ? `${filteredContests.length}/${allContests.length}` : `${filteredContests.length}건`);
  setTxt('kpiAvgProb', `${avgProb}%`);
  setTxt('headerSavedCount', getSavedCount());

  setTxt('tabCountCareer', filteredJobs.length);
  setTxt('tabCountAlba', filteredAlbas.length);
  setTxt('tabCountFreelance', filteredFree.length);
  setTxt('tabCountContests', filteredContests.length);
  setTxt('tabCountSaved', allSavedItems.length);
  setTxt('tabCountRadar', allSites.length);

  const expBadge = document.getElementById('hiddenExpiredBadge');
  if (expBadge) {
    expBadge.textContent = expiredTotalCount > 0
      ? `마감 ${expiredTotalCount}숨김`
      : '마감숨김';
  }

  const badge = document.getElementById('syncStatusBadge');
  if (badge) {
    badge.classList.toggle('web-mode', !HAS_BACKEND_API);
    const modeLabel = IS_LOCAL_SERVER ? '로컬' : (IS_NETLIFY_SERVER ? '클라우드' : '웹');
    badge.textContent = `${modeLabel} · ${visibleAll.length}건 · ${avgProb}%`;
  }
}

function updateSelectionUI() {
  const count = selectedIds.size;
  const hCount = document.getElementById('selectedCount');
  const fCount = document.getElementById('floatingSelectedCount');
  const fBar = document.getElementById('batchFloatingBar');
  if (hCount) hCount.textContent = count;
  if (fCount) fCount.textContent = count;
  if (fBar) fBar.classList.toggle('visible', count > 0);
}

function updateContextChromeVisibility(tabName = currentTab) {
  const isJobListTab = ['career', 'alba', 'freelance', 'contests', 'saved'].includes(tabName);
  const toolbar = document.querySelector('.toolbar');
  const kpiGrid = document.querySelector('.kpi-grid');
  if (toolbar) toolbar.style.display = isJobListTab ? '' : 'none';
  if (kpiGrid) kpiGrid.style.display = isJobListTab ? '' : 'none';
}

function switchTab(tabName) {
  currentTab = tabName;
  document.querySelectorAll('.tab-btn').forEach(btn => {
    const isActive = btn.dataset.tab === tabName;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
  });
  updateContextChromeVisibility(tabName);
  if (tabName === 'life_hub') {
    if (HAS_BACKEND_API && !doorayOverview && !doorayLoading) {
      fetchDoorayOverview(false);
    }
    if (!financeSyncedOnce) {
      pullFinanceFromGoogleSheets(false);
    }
  }
  renderActiveTab();
}

function toggleSelect(id, checked) {
  if (checked) selectedIds.add(id);
  else selectedIds.delete(id);
  updateSelectionUI();
  renderActiveTab();
}

function selectAllVisible() {
  const list = getCurrentTabList();
  list.forEach(item => selectedIds.add(item.id));
  updateSelectionUI();
  renderActiveTab();
  showToast(`현재 목록 ${selectedIds.size}건 선택됨`);
}

function selectCategoryGroup(catName) {
  const items = getSavedItemsFiltered().filter(x => (savedCategoryMap[x.id] || autoDetectCategory(x)) === catName);
  items.forEach(item => selectedIds.add(item.id));
  updateSelectionUI();
  renderActiveTab();
  showToast(`[${catName}] 카테고리 ${items.length}건이 선택되었습니다.`);
}

function clearSelection() {
  selectedIds.clear();
  updateSelectionUI();
  renderActiveTab();
}

function getCurrentTabList() {
  if (currentTab === 'career') return sortItemsList((appData.jobs || []).filter(x => matchesSearchAndFilter(x, false)));
  if (currentTab === 'alba') return sortItemsList((appData.albas || []).filter(x => matchesSearchAndFilter(x, false)));
  if (currentTab === 'freelance') return sortItemsList((appData.freelances || []).filter(x => matchesSearchAndFilter(x, false)));
  if (currentTab === 'contests') return sortItemsList((appData.contests || []).filter(x => matchesSearchAndFilter(x, false)));
  if (currentTab === 'saved') return getSavedItemsFiltered();
  return [];
}

// ============================================================================
// 7. 경고, 확인 및 입력 모달
// ============================================================================
function openConfirmDialog({ title, message, subText, confirmLabel, onConfirm }) {
  const titleEl = document.getElementById('confirmModalTitle');
  const msgEl = document.getElementById('confirmModalMessage');
  const subEl = document.getElementById('confirmModalSub');
  const inputWrap = document.getElementById('confirmModalInputWrap');
  const btn = document.getElementById('confirmProceedBtn');

  if (titleEl) titleEl.textContent = title || '데이터 변경 확인';
  if (msgEl) msgEl.textContent = message || '';
  if (subEl) {
    subEl.style.display = subText ? 'block' : 'none';
    subEl.textContent = subText || '';
  }
  if (inputWrap) inputWrap.style.display = 'none';
  if (btn) {
    btn.textContent = confirmLabel || '확인 및 진행';
    btn.onclick = async () => {
      closeConfirmModal();
      if (typeof onConfirm === 'function') await onConfirm();
    };
  }
  const modal = document.getElementById('confirmModal');
  modal.dataset.hasCancel = '';
  modal._onCancel = null;
  modal.classList.add('open');
}

function openInputDialog({ title, message, placeholder, defaultValue, subText, onSubmit, onCancel }) {
  const titleEl = document.getElementById('confirmModalTitle');
  const msgEl = document.getElementById('confirmModalMessage');
  const subEl = document.getElementById('confirmModalSub');
  const inputWrap = document.getElementById('confirmModalInputWrap');
  const inputEl = document.getElementById('confirmModalInput');
  const btn = document.getElementById('confirmProceedBtn');
  const modal = document.getElementById('confirmModal');

  if (titleEl) titleEl.textContent = title || '입력';
  if (msgEl) msgEl.textContent = message || '';
  if (subEl) {
    subEl.style.display = subText ? 'block' : 'none';
    subEl.textContent = subText || '';
  }
  if (inputWrap && inputEl) {
    inputWrap.style.display = 'block';
    inputEl.placeholder = placeholder || '';
    inputEl.value = defaultValue || '';
    inputEl.onkeydown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        btn?.click();
      }
    };
  }
  if (btn) {
    btn.textContent = '확인';
    btn.onclick = async () => {
      const val = inputEl ? inputEl.value : '';
      modal.dataset.hasCancel = '';
      modal._onCancel = null;
      closeConfirmModal();
      if (typeof onSubmit === 'function') await onSubmit(val);
    };
  }
  modal.dataset.hasCancel = onCancel ? '1' : '';
  modal._onCancel = onCancel || null;
  modal.classList.add('open');
  setTimeout(() => inputEl?.focus(), 50);
}

function closeConfirmModal() {
  const modal = document.getElementById('confirmModal');
  if (!modal) return;
  const wasOpen = modal.classList.contains('open');
  modal.classList.remove('open');
  if (wasOpen && modal.dataset.hasCancel === '1' && typeof modal._onCancel === 'function') {
    const fn = modal._onCancel;
    modal.dataset.hasCancel = '';
    modal._onCancel = null;
    fn();
  }
}

// ============================================================================
// 8. 탭별 카드 렌더링 (De-cluttered Liquid Glass Cards)
// ============================================================================
function renderStarAndCategoryControl(item, showExpireToggle = false) {
  const id = escapeHtml(item.id);
  const saved = isJobSaved(item.id);
  const currentCat = savedCategoryMap[item.id] || autoDetectCategory(item);
  const sched = getScheduleMeta(item);

  return `
    <div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap;">
      <button type="button" class="btn-star ${saved ? 'saved' : ''}" onclick="toggleStar('${id}')" title="${saved ? '관심 해제' : '관심 저장'}" aria-label="${saved ? '관심 해제' : '관심 저장'}">
        ${icon(saved ? 'starFilled' : 'star', 13)}
      </button>
      ${saved ? `
        <select class="cat-select" onchange="changeSavedItemCategory('${id}', this.value)" title="관심공고 카테고리 변경">
          ${savedCategories.map(c => `<option value="${escapeHtml(c)}" ${c === currentCat ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
          <option value="__NEW__">+ 새 카테고리</option>
        </select>
      ` : ''}
      ${showExpireToggle ? `
        <button type="button" class="btn btn-outline btn-sm" style="padding:3px 7px;font-size:11px;" onclick="toggleManualExpired('${id}')" title="마감 여부 수동 전환">
          ${sched.isExpired ? '복구' : '마감'}
        </button>
      ` : ''}
    </div>
  `;
}

function renderEmptySearchPrompt(trackLabel) {
  const kw = (document.getElementById('searchInput')?.value || '').trim();
  if (kw) {
    return `
      <div class="panel-card" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
        <div>
          <strong style="font-weight:600;">현재 목록에 '${escapeHtml(kw)}' 관련 ${escapeHtml(trackLabel)} 공고가 없습니다.</strong>
          <p style="font-size:12.5px;color:var(--text-muted);margin-top:4px;">사람인·원티드·잡코리아·알바몬·위비티에서 '${escapeHtml(kw)}' 키워드로 실시간 공고를 수집할 수 있습니다.</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" onclick="triggerLiveCrawl()">
          ${icon('refresh', 13)} '${escapeHtml(kw)}' 실시간 수집
        </button>
      </div>
    `;
  }
  return `<div class="panel-card">조건에 맞는 공고가 없습니다. <strong>초기화</strong> 또는 <strong>실시간 수집</strong>을 눌러보세요.</div>`;
}

function renderUrgencyBadge(sched) {
  if (sched.isExpired) return '';
  if (sched.dDaySort === 0) return `<span class="badge-urgent">오늘</span>`;
  if (sched.dDaySort > 0 && sched.dDaySort <= 3) return `<span class="badge-urgent">D-${sched.dDaySort}</span>`;
  return '';
}

function renderActiveTab() {
  updateContextChromeVisibility(currentTab);
  const area = document.getElementById('tabContentArea');
  if (!area) return;

  if (currentTab === 'missions') renderMissionsTab(area);
  else if (currentTab === 'career') renderCareerTab(area);
  else if (currentTab === 'alba') renderAlbaTab(area);
  else if (currentTab === 'freelance') renderFreelanceTab(area);
  else if (currentTab === 'contests') renderContestsTab(area);
  else if (currentTab === 'saved') renderSavedTab(area);
  else if (currentTab === 'career_analysis') renderCareerAnalysisTab(area);
  else if (currentTab === 'radar') renderRadarTab(area);
  else if (currentTab === 'analytics') renderAnalyticsAndResumeTab(area);
  else if (currentTab === 'life_hub') renderLifeHubTab(area);
}

function renderPostingCard(item, trackType, ctaLabel) {
  const isSel = selectedIds.has(item.id);
  const regionTag = inferRegionBucket(item);
  const sched = getScheduleMeta(item);
  const fit = analyzePostingForMoonPD(item);
  const safeId = escapeHtml(item.id);

  const orgName = trackType === 'freelance'
    ? (item.budget || item.client || '견적 협의')
    : trackType === 'contest'
      ? (item.organizer || item.site)
      : (item.company || item.site);

  const shortSched = sched.dDayText === '오늘마감 (D-Day)' ? 'D-Day' : sched.dDayText;
  const metaParts = [
    `<strong>${escapeHtml(orgName)}</strong>`,
    (trackType !== 'freelance' && trackType !== 'contest') ? escapeHtml(regionTag) : null,
    escapeHtml(shortSched)
  ].filter(Boolean);

  return `
    <article class="item-card ${isSel ? 'selected' : ''}">
      <div>
        <div class="card-top">
          <div class="badge-group">
            <span class="badge-site">${escapeHtml(item.site)}</span>
            <span class="badge-match ${fit.hireProb >= 90 ? 'high' : ''}">${fit.hireProb}%</span>
            ${renderUrgencyBadge(sched)}
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            ${renderStarAndCategoryControl(item)}
            <label class="select-check" title="일괄 선택">
              <input type="checkbox" ${isSel ? 'checked' : ''} onchange="toggleSelect('${safeId}', this.checked)" aria-label="공고 선택" />
            </label>
          </div>
        </div>
        <h3 class="card-title" style="margin-top:10px;">${escapeHtml(item.title)}</h3>
        <div class="card-meta-line" style="margin-top:6px;">${metaParts.join(' · ')}</div>
        <div class="fit-mini-box" style="margin-top:8px;">
          ${icon('zap', 12)}
          <span>${escapeHtml(fit.strengthPoint)}</span>
        </div>
      </div>
      <div class="card-footer">
        <button type="button" class="btn btn-primary btn-sm" onclick="openConvertedDocModal('${trackType}', '${safeId}')">
          ${icon('sparkles', 13)} ${ctaLabel}
        </button>
        <button type="button" class="btn btn-outline btn-sm" onclick="sendItemToDooray('${safeId}')" title="Dooray 업무·캘린더로 보내기">
          ${icon('calendar', 12)} 두레이
        </button>
        <a class="btn btn-outline btn-sm" href="${safeUrl(item.url)}" target="_blank" rel="noopener">
          원문 ${icon('external', 12)}
        </a>
      </div>
    </article>
  `;
}

function renderCareerTab(area) {
  const items = sortItemsList((appData.jobs || []).filter(x => matchesSearchAndFilter(x, false)));
  if (!items.length) {
    area.innerHTML = renderEmptySearchPrompt('정규·계약직');
    return;
  }
  area.innerHTML = `<div class="cards-grid">${items.map(it => renderPostingCard(it, 'career', '진단·지원')).join('')}</div>`;
}

function renderAlbaTab(area) {
  const items = sortItemsList((appData.albas || []).filter(x => matchesSearchAndFilter(x, false)));
  if (!items.length) {
    area.innerHTML = renderEmptySearchPrompt('알바·단기');
    return;
  }
  area.innerHTML = `<div class="cards-grid">${items.map(it => renderPostingCard(it, 'alba', '진단·지원')).join('')}</div>`;
}

function renderFreelanceTab(area) {
  const items = sortItemsList((appData.freelances || []).filter(x => matchesSearchAndFilter(x, false)));
  if (!items.length) {
    area.innerHTML = renderEmptySearchPrompt('외주·프리랜서');
    return;
  }
  area.innerHTML = `<div class="cards-grid">${items.map(it => renderPostingCard(it, 'freelance', '진단·견적')).join('')}</div>`;
}

function renderContestsTab(area) {
  const items = sortItemsList((appData.contests || []).filter(x => matchesSearchAndFilter(x, false)));
  if (!items.length) {
    area.innerHTML = renderEmptySearchPrompt('공모전·지원사업');
    return;
  }
  area.innerHTML = `<div class="cards-grid">${items.map(it => renderPostingCard(it, 'contest', '진단·계획')).join('')}</div>`;
}

// 5. 관심공고 보관함 탭
function setSavedCategoryFilter(cat) {
  activeSavedCategoryFilter = cat;
  renderActiveTab();
}

function toggleSavedGroupViewMode() {
  savedGroupViewMode = !savedGroupViewMode;
  renderActiveTab();
}

function renderSavedCardHtml(item) {
  const isSel = selectedIds.has(item.id);
  const regionTag = inferRegionBucket(item);
  const orgName = item.company || item.organizer || item.client || item.site;
  const sched = getScheduleMeta(item);
  const fit = analyzePostingForMoonPD(item);
  const safeId = escapeHtml(item.id);

  return `
    <article class="item-card ${isSel ? 'selected' : ''} ${sched.isExpired ? 'expired-card' : ''}">
      <div>
        <div class="card-top">
          <div class="badge-group">
            <span class="badge-site">${escapeHtml(item.site)}</span>
            ${sched.isExpired
              ? `<span class="badge-expired">마감·기간경과</span>`
              : `<span class="badge-match ${fit.hireProb >= 90 ? 'high' : ''}">${fit.hireProb}%</span>${renderUrgencyBadge(sched)}`
            }
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            ${renderStarAndCategoryControl(item, true)}
            <label class="select-check" title="일괄 선택">
              <input type="checkbox" ${isSel ? 'checked' : ''} onchange="toggleSelect('${safeId}', this.checked)" aria-label="공고 선택" />
            </label>
          </div>
        </div>
        <h3 class="card-title" style="margin-top:10px;">
          ${sched.isExpired ? '[마감] ' : ''}${escapeHtml(item.title)}
        </h3>
        <div class="card-meta-line" style="margin-top:6px;">
          <strong>${escapeHtml(orgName)}</strong> · ${escapeHtml(regionTag)} · ${escapeHtml(sched.dDayText === '오늘마감 (D-Day)' ? 'D-Day' : sched.dDayText)}
        </div>
      </div>
      <div class="card-footer">
        <button type="button" class="btn btn-primary btn-sm" onclick="openConvertedDocModal('${escapeHtml(item._track)}', '${safeId}')">
          ${icon('sparkles', 13)} 진단·지원
        </button>
        <button type="button" class="btn btn-outline btn-sm" onclick="sendItemToDooray('${safeId}')" title="Dooray 업무·캘린더로 보내기">
          ${icon('calendar', 12)} 두레이
        </button>
        <a class="btn btn-outline btn-sm" href="${safeUrl(item.url)}" target="_blank" rel="noopener">
          원문 ${icon('external', 12)}
        </a>
      </div>
    </article>
  `;
}

function renderSavedTab(area) {
  const allSaved = getAllItemsWithTrack().filter(item => isJobSaved(item.id) && matchesSearchAndFilter(item, true));
  const filteredItems = getSavedItemsFiltered();
  const expiredSavedItems = allSaved.filter(item => getScheduleMeta(item).isExpired);

  const catCounts = {};
  savedCategories.forEach(c => { catCounts[c] = 0; });
  allSaved.forEach(item => {
    const c = savedCategoryMap[item.id] || autoDetectCategory(item);
    catCounts[c] = (catCounts[c] || 0) + 1;
  });

  const expiredNoticeHtml = expiredSavedItems.length > 0 ? `
    <div class="panel-card" style="margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
      <span>${icon('alert', 14)} <strong>마감 공고 알림:</strong> 저장된 관심공고 중 지원기간이 지난 공고가 <strong class="num">${expiredSavedItems.length}건</strong> 있습니다.</span>
      <button type="button" class="btn btn-outline btn-sm" onclick="removeExpiredFromSaved()">마감 공고만 일괄 해제</button>
    </div>
  ` : '';

  const filterBarHtml = expiredNoticeHtml + `
    <div class="panel-card" style="margin-bottom:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
        <span style="font-weight:600;" class="num">관심공고함 (총 ${allSaved.length}건 · 활성 ${allSaved.length - expiredSavedItems.length}건 / 마감 ${expiredSavedItems.length}건)</span>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-outline btn-sm" onclick="openSheetsSyncConfigModal()">
            ${icon('cloud', 13)} ${getSheetsWebAppUrl() ? 'Sheets 동기화됨' : 'Sheets 동기화 설정'}
          </button>
          <button type="button" class="btn btn-outline btn-sm" onclick="exportSavedJobsToClipboard()" title="현재 관심공고 JSON 복사">복사</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="importSavedJobsFromJsonPrompt()" title="다른 기기 관심공고 JSON 붙여넣기">가져오기</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="toggleSavedGroupViewMode()">
            ${savedGroupViewMode ? '단일 그리드로 보기' : '카테고리별 묶음 보기'}
          </button>
          <button type="button" class="btn btn-outline btn-sm" onclick="addNewSavedCategoryPrompt()">${icon('plus', 13)} 새 카테고리</button>
          <button type="button" class="btn btn-primary btn-sm" onclick="runBatchConvertAndApply()">선택 일괄변환</button>
        </div>
      </div>

      <div class="cat-filter-bar" style="margin-bottom:0;">
        <button type="button" class="cat-pill ${activeSavedCategoryFilter === 'ALL' ? 'active' : ''}" onclick="setSavedCategoryFilter('ALL')">
          전체 <span class="num">(${allSaved.length})</span>
        </button>
        ${savedCategories.map(cat => {
          const safeAttr = escapeJsSingleQuoteAttr(cat);
          return `
            <button type="button" class="cat-pill ${activeSavedCategoryFilter === cat ? 'active' : ''}" onclick="setSavedCategoryFilter('${safeAttr}')">
              ${escapeHtml(cat)} <span class="num">(${catCounts[cat] || 0})</span>
            </button>
          `;
        }).join('')}
      </div>
    </div>
  `;

  if (!filteredItems.length) {
    area.innerHTML = filterBarHtml + `
      <div class="panel-card" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <span>${activeSavedCategoryFilter === 'ALL' ? '아직 저장된 관심공고가 없습니다.' : `[${escapeHtml(activeSavedCategoryFilter)}] 카테고리에 저장된 공고가 없습니다.`} 각 공고 카드의 <strong>저장</strong>을 눌러 보관해보세요.</span>
        <button type="button" class="btn btn-outline btn-sm" onclick="switchTab('career')">채용공고 보러가기</button>
      </div>
    `;
    return;
  }

  if (savedGroupViewMode && activeSavedCategoryFilter === 'ALL') {
    const allGroupCats = Array.from(new Set([...savedCategories, ...Object.keys(catCounts)]));
    const activeCats = allGroupCats.filter(c => (catCounts[c] || 0) > 0);
    area.innerHTML = filterBarHtml + activeCats.map(cat => {
      const groupItems = filteredItems.filter(item => (savedCategoryMap[item.id] || autoDetectCategory(item)) === cat);
      if (!groupItems.length) return '';
      const safeAttr = escapeJsSingleQuoteAttr(cat);
      return `
        <div class="cat-group-box">
          <div class="cat-group-header">
            <strong style="font-size:13.5px;font-weight:600;color:var(--text-main);">${escapeHtml(cat)} <span class="status-chip num">${groupItems.length}건</span></strong>
            <button type="button" class="btn btn-outline btn-sm" onclick="selectCategoryGroup('${safeAttr}')">이 카테고리 전체선택</button>
          </div>
          <div class="cards-grid">
            ${groupItems.map(renderSavedCardHtml).join('')}
          </div>
        </div>
      `;
    }).join('');
    return;
  }

  area.innerHTML = filterBarHtml + `<div class="cards-grid">${filteredItems.map(renderSavedCardHtml).join('')}</div>`;
}

// 6. 참조사이트 레이더 탭
function renderRadarTab(area) {
  const sites = appData.sites || [];
  area.innerHTML = `
    <div class="panel-card" style="margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
      <span class="num">연동 플랫폼 <strong style="font-weight:600;">${sites.length}곳</strong> · 키워드 입력 후 실시간 수집 시 자동 탐색</span>
      <button type="button" class="btn btn-primary btn-sm" onclick="addNewCustomSitePrompt()">${icon('plus', 13)} 사이트 추가</button>
    </div>
    <div class="cards-grid">
      ${sites.map(s => `
        <article class="item-card">
          <div>
            <div class="card-top">
              <span class="badge-site">${escapeHtml(s.category)}</span>
              <span class="badge-match">${escapeHtml(s.status)}</span>
            </div>
            <h3 class="card-title" style="margin-top:10px;">${escapeHtml(s.name)}</h3>
            <div class="card-meta-line" style="margin-top:6px;">
              <strong>${escapeHtml(s.cashcowType)}</strong> · ${escapeHtml(s.dailyNew)}
            </div>
          </div>
          <div class="card-footer">
            <a class="btn btn-outline btn-sm" style="width:100%;" href="${safeUrl(s.url)}" target="_blank" rel="noopener">
              사이트 열기 ${icon('external', 12)}
            </a>
          </div>
        </article>
      `).join('')}
    </div>
  `;
}

// ============================================================================
// 9. 커리어 직군분석 메뉴
// ============================================================================
let aiCareerCache = null;

function getAiCareerData() {
  if (aiCareerCache && aiCareerCache.roles) return aiCareerCache;
  try {
    const saved = localStorage.getItem('moonpd_ai_career_v1');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.roles) {
        aiCareerCache = parsed;
        return aiCareerCache;
      }
    }
  } catch (e) {}
  if (typeof window !== 'undefined' && window.MOONPD_AI_CAREER_ANALYSIS) {
    aiCareerCache = window.MOONPD_AI_CAREER_ANALYSIS;
    return aiCareerCache;
  }
  return { roles: {}, executiveSummary: '', model: 'pending' };
}

async function refreshAiCareerDataFromServer() {
  if (!HAS_BACKEND_API) return;
  try {
    const res = await fetch('/api/ai-career-data', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (data && data.roles) {
        aiCareerCache = data;
        localStorage.setItem('moonpd_ai_career_v1', JSON.stringify(data));
      }
    }
  } catch (e) {}
}

async function runBrowserDirectGeminiAnalysis(apiKey, keywords) {
  const allPostings = getAllItemsWithTrack();
  const keywordContext = {};
  keywords.forEach(kw => {
    const tokens = kw.trim().split(/\s+/).filter(t => t.length >= 2);
    const matched = allPostings.filter(it => {
      const txt = `${it.title || ''} ${it.company || ''} ${it.category || ''} ${it.summary || ''}`.toLowerCase();
      return tokens.some(t => txt.includes(t.toLowerCase()));
    });
    keywordContext[kw] = {
      matchedCount: matched.length,
      samples: matched.slice(0, 10).map(m => `${m.company || ''} - ${m.title || ''}`)
    };
  });

  const promptText = `당신은 대한민국 최고 수준의 커리어 전략가이자 1인 미디어·마케팅·콘텐츠 파이프라인 컨설턴트입니다.
아래 [지원자 이력서]와 [실제 수집된 채용공고 샘플]을 비교해, 각 키워드 직군별 현실적이고 구체적인 커리어 & 캐시카우 분석을 JSON으로 작성하세요.
추상적 일반론을 금지하고, 반드시 실제 회사명/공고명과 지원자의 실제 보유 역량을 연결해 구체적 수치·액션플랜을 제시하세요.

[지원자 이력서]
${JSON.stringify(masterResume)}

[등록 키워드별 실제 수집 공고]
${JSON.stringify(keywordContext)}

반드시 아래 JSON 스키마로만 응답하세요:
{
  "executiveSummary": "전체 포트폴리오 총평 (2~3문장)",
  "roles": {
    "키워드명": {
      "roleTitle": "직군 카테고리명",
      "hireProb": 85,
      "boostedProb": 94,
      "sampleCompanies": ["실제 공고 회사명1", "회사명2", "회사명3"],
      "marketTrend": "실제 공고 기반 시장 트렌드 1~2문장",
      "strengths": ["구체적 강점 1", "구체적 강점 2"],
      "weaknesses": ["구체적 약점/보완지표 1", "구체적 약점 2"],
      "howToImprove": ["즉시 실행 가능한 보완 액션 1", "보완 액션 2", "보완 액션 3"],
      "polishSkill": "가장 임팩트가 큰 1순위 보완 스킬 (단문)"
    }
  }
}`;

  const models = ['gemini-3-flash-preview', 'gemini-flash-latest', 'gemini-2.5-flash-lite'];
  let parsedAi = null;
  let usedModel = '';
  let lastErr = '';
  for (const m of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.4 }
        })
      });
      if (!res.ok) {
        lastErr = `HTTP ${res.status}`;
        continue;
      }
      const gData = await res.json();
      const rawText = gData?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) { lastErr = 'Empty response'; continue; }
      parsedAi = JSON.parse(rawText);
      usedModel = m;
      break;
    } catch (e) {
      lastErr = e.message;
    }
  }
  if (!parsedAi) throw new Error('Gemini API 호출 실패: ' + lastErr);

  const current = getAiCareerData();
  return {
    generatedAt: new Date().toISOString().slice(0, 19) + '+09:00',
    model: usedModel,
    sourceCount: allPostings.length,
    executiveSummary: parsedAi.executiveSummary || current.executiveSummary,
    roles: { ...(current.roles || {}), ...(parsedAi.roles || {}) }
  };
}

async function executeGeminiAnalysis(apiKey) {
  const keywords = (quickKeywords && quickKeywords.length) ? quickKeywords : DEFAULT_QUICK_KEYWORDS;
  const btn = document.getElementById('btn-gemini-reanalyze');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Gemini AI 심층 분석 중...';
  }
  try {
    let data;
    if (HAS_BACKEND_API) {
      const res = await fetch('/api/ai-career-analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey, keywords, resume: masterResume })
      });
      data = await res.json();
      if (!res.ok || data.ok === false) {
        if (data.needApiKey) {
          if (btn) { btn.disabled = false; btn.textContent = 'Gemini AI 실시간 심층분석'; }
          return triggerGeminiCareerAnalysis(true);
        }
        throw new Error(data.message || 'AI 분석 요청 실패');
      }
    } else {
      data = await runBrowserDirectGeminiAnalysis(apiKey, keywords);
    }
    aiCareerCache = data;
    localStorage.setItem('moonpd_ai_career_v1', JSON.stringify(data));
    onFilterChanged();
    showToast('Gemini AI가 최신 수집 공고와 이력서를 비교해 커리어 분석을 새로 생성했습니다.');
  } catch (err) {
    showToast('Gemini AI 분석 오류: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Gemini AI 실시간 심층분석';
    }
  }
}

async function triggerGeminiCareerAnalysis(askKey = false) {
  if (!HAS_BACKEND_API) {
    showToast('웹 버전은 저장된 AI 분석 결과 열람 전용입니다. 실시간 Gemini AI 재분석은 PC(localhost:8090) 또는 클라우드 버전에서 실행해 주세요.');
    return;
  }

  const currentAi = getAiCareerData();
  if (askKey || !currentAi.hasApiKey) {
    openInputDialog({
      title: 'Gemini API 키 설정',
      message: 'Google AI Studio(https://aistudio.google.com/apikey)에서 발급받은 Gemini API 키를 입력하세요.',
      placeholder: 'AIza...',
      subText: IS_LOCAL_SERVER
        ? '1회 입력 시 PC의 moonpd_system/data/gemini_config.json에 저장됩니다.'
        : '입력한 키로 클라우드 서버에서 즉시 Gemini AI 분석을 실행합니다.',
      onSubmit: async (input) => {
        const clean = input.trim();
        if (!clean && !currentAi.hasApiKey) {
          showToast('API 키가 입력되지 않았습니다.');
          return;
        }
        await executeGeminiAnalysis(clean);
      }
    });
    return;
  }
  await executeGeminiAnalysis('');
}

function findAiRoleEntry(rolesObj, kw) {
  if (!rolesObj) return null;
  if (rolesObj[kw]) return rolesObj[kw];
  const kwLower = kw.toLowerCase().trim();
  const keys = Object.keys(rolesObj);
  const exactInsensitive = keys.find(k => k.toLowerCase() === kwLower);
  if (exactInsensitive) return rolesObj[exactInsensitive];
  const partial = keys.find(k => kwLower.includes(k.toLowerCase()) || k.toLowerCase().includes(kwLower));
  return partial ? rolesObj[partial] : null;
}

function analyzeKeywordRoleProfile(kw) {
  const allActive = getAllItemsWithTrack().filter(x => !getScheduleMeta(x).isExpired);
  const kwLower = kw.toLowerCase();
  const matched = allActive.filter(item => {
    const text = `${item.title || ''} ${item.company || ''} ${item.keyword || ''} ${item.jdSummary || ''} ${item.summary || ''}`.toLowerCase();
    return text.includes(kwLower) || kwLower.split(/\s+/).every(t => t.length >= 2 && text.includes(t));
  });

  const aiData = getAiCareerData();
  const aiRole = findAiRoleEntry(aiData.roles, kw);

  if (aiRole) {
    return {
      keyword: kw,
      isAiAnalyzed: true,
      roleCategory: stripLeadingEmoji(aiRole.roleTitle || aiRole.roleCategory || `${kw} 직군`),
      matchedCount: matched.length,
      avgProb: aiRole.hireProb || 85,
      boostedProb: aiRole.boostedProb || 94,
      sampleCompanies: aiRole.sampleCompanies || matched.slice(0, 4).map(m => m.company).filter(Boolean),
      marketTrend: aiRole.marketTrend || '',
      strengths: Array.isArray(aiRole.strengths) ? aiRole.strengths : [aiRole.strengths].filter(Boolean),
      weaknesses: Array.isArray(aiRole.weaknesses) ? aiRole.weaknesses : [aiRole.weaknesses].filter(Boolean),
      howToImprove: Array.isArray(aiRole.howToImprove) ? aiRole.howToImprove : [aiRole.howToImprove].filter(Boolean),
      polishSkill: aiRole.polishSkill || ''
    };
  }

  const avgProb = matched.length
    ? Math.round(matched.reduce((acc, it) => acc + analyzePostingForMoonPD(it).hireProb, 0) / matched.length)
    : analyzePostingForMoonPD({ title: kw, keyword: kw }).hireProb;

  return {
    keyword: kw,
    isAiAnalyzed: false,
    roleCategory: `${kw} 직군 (신규 키워드)`,
    matchedCount: matched.length,
    avgProb,
    boostedProb: Math.min(99, avgProb + 8),
    sampleCompanies: matched.slice(0, 4).map(m => m.company).filter(Boolean),
    marketTrend: matched.length
      ? `현재 활성 공고 ${matched.length}건이 매칭되었습니다. 상단의 [Gemini AI 실시간 심층분석] 버튼을 누르면 AI 맞춤형 분석이 생성됩니다.`
      : '현재 매칭된 활성 공고가 적습니다. AI 실시간 분석을 실행해 시장 적합도를 확인하세요.',
    strengths: ['14년차 영상 PD·마케팅 팀장 올라운더 역량 및 3D/AI 자동화 파이프라인 보유'],
    weaknesses: ['신규 추가된 키워드입니다. [Gemini AI 실시간 심층분석]으로 공고별 세부 보완점을 생성해 주세요.'],
    howToImprove: ['상단 [Gemini AI 실시간 심층분석] 버튼 클릭으로 실시간 공고 기반 액션플랜 생성'],
    polishSkill: 'AI 심층 분석 후 맞춤 추천 기술 확인'
  };
}

function renderCareerAnalysisTab(area) {
  const registeredKeywords = quickKeywords && quickKeywords.length ? quickKeywords : DEFAULT_QUICK_KEYWORDS;
  const aiData = getAiCareerData();
  const roleProfiles = registeredKeywords.map(analyzeKeywordRoleProfile);
  const overallAvg = roleProfiles.length
    ? Math.round(roleProfiles.reduce((a, b) => a + b.avgProb, 0) / roleProfiles.length)
    : 88;
  const modelLabel = aiData.model || aiData.engine || 'Gemini AI';

  area.innerHTML = `
    <div class="panel-card" style="margin-bottom:16px;">
      <h3>
        <span class="num">AI 커리어 직군분석 (수집 공고 ${aiData.sourceCount || getAllItemsWithTrack().length}건 × 문PD 이력서 실증 비교)</span>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <span class="status-chip num">평균 채용예측률 ${overallAvg}%</span>
          ${HAS_BACKEND_API ? `
            <button type="button" id="btn-gemini-reanalyze" class="btn btn-primary btn-sm" onclick="triggerGeminiCareerAnalysis(false)">${icon('sparkles', 13)} Gemini AI 실시간 심층분석</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="triggerGeminiCareerAnalysis(true)">${icon('key', 13)} ${aiData.hasApiKey ? 'API 키 변경' : 'API 키 설정'}</button>
          ` : `
            <span class="status-chip" title="보안상 정적 웹 버전에서는 저장된 AI 분석 결과만 열람할 수 있습니다.">웹 열람 전용 · 실시간 AI 분석은 PC(localhost:8090) 또는 클라우드 버전 이용</span>
          `}
          <button type="button" class="btn btn-outline btn-sm" onclick="addCustomQuickKeywordPrompt()">${icon('plus', 13)} 키워드 추가</button>
        </div>
      </h3>

      ${aiData.executiveSummary ? `
        <div class="one-liner" style="margin-bottom:16px;-webkit-line-clamp:unset;">
          <strong style="font-weight:600;">AI 종합 커리어 전략 진단</strong> <span class="chip num" style="margin-left:6px;">${escapeHtml(modelLabel)}${aiData.generatedAt ? ' · ' + escapeHtml(aiData.generatedAt.slice(0, 10)) : ''}</span>
          <div style="margin-top:6px;line-height:1.55;">${escapeHtml(aiData.executiveSummary)}</div>
        </div>
      ` : ''}

      <div class="cards-grid career-cards-grid">
        ${roleProfiles.map(rp => {
          const safeKwAttr = escapeJsSingleQuoteAttr(rp.keyword);
          return `
            <article class="item-card">
              <div>
                <div class="card-top">
                  <div class="badge-group">
                    <span class="badge-site">${escapeHtml(rp.keyword)}</span>
                    <span class="badge-match ${rp.avgProb >= 90 ? 'high' : ''}">${rp.avgProb}% → ${rp.boostedProb}%</span>
                  </div>
                  <span class="badge-site num">${rp.isAiAnalyzed ? 'AI 분석' : '대기'} · ${rp.matchedCount}건</span>
                </div>

                <h3 class="card-title" style="margin-top:10px;">${escapeHtml(rp.roleCategory)}</h3>

                ${rp.sampleCompanies && rp.sampleCompanies.length ? `
                  <div class="card-meta-line" style="margin-top:6px;">
                    ${rp.sampleCompanies.map(c => escapeHtml(c)).join(' · ')}
                  </div>
                ` : ''}

                <div class="bar-row" style="margin-top:10px;margin-bottom:10px;">
                  <div class="bar-track"><div class="bar-fill" style="width:${rp.avgProb}%"></div></div>
                </div>

                ${rp.marketTrend ? `
                  <div style="font-size:12px;color:var(--text-sub);margin-bottom:10px;line-height:1.5;">
                    <strong style="font-weight:600;color:var(--text-main);">시장 트렌드</strong> · ${escapeHtml(rp.marketTrend)}
                  </div>
                ` : ''}

                <div class="fit-mini-box career-fit-box" style="line-height:1.55;">
                  <div><strong style="color:var(--color-primary);">나의 강점</strong>
                    <ul style="margin:3px 0 6px 16px;padding:0;">
                      ${rp.strengths.map(s => `<li>${escapeHtml(s)}</li>`).join('')}
                    </ul>
                  </div>
                  <div><strong style="color:var(--color-secondary);">보완 지표</strong>
                    <ul style="margin:3px 0 6px 16px;padding:0;">
                      ${rp.weaknesses.map(w => `<li>${escapeHtml(w)}</li>`).join('')}
                    </ul>
                  </div>
                  <div><strong style="color:var(--text-main);">실행 액션</strong>
                    <ul style="margin:3px 0 6px 16px;padding:0;">
                      ${rp.howToImprove.map(h => `<li>${escapeHtml(h)}</li>`).join('')}
                    </ul>
                  </div>
                  <div style="margin-top:4px;"><strong>1순위 연마 기술</strong> · ${escapeHtml(rp.polishSkill)}</div>
                </div>
              </div>
              <div class="card-footer">
                <button type="button" class="btn btn-primary btn-sm" onclick="quickKeyword('${safeKwAttr}'); switchTab('career');">
                  ${icon('search', 13)} '${escapeHtml(rp.keyword)}' 공고 보기
                </button>
                <button type="button" class="btn btn-outline btn-sm" onclick="switchTab('analytics')">
                  ${icon('edit', 13)} 이력서 보완
                </button>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    </div>

    <div class="panel-card">
      <h3>
        <span>매일 공고 확인 · 채용확률 90% 이상 신규공고 카카오톡 알림</span>
        <span class="status-chip">${HAS_BACKEND_API ? '서버 연동 가능' : '로컬/클라우드 전용 기능'}</span>
      </h3>
      <div class="one-liner" style="margin-bottom:12px;-webkit-line-clamp:unset;">
        • <strong>동작 방식:</strong> 매일 오전 09:00 자동 수집기(<code>crawler.ps1</code>)가 최신 공고를 확인한 뒤, <strong>신규 공고 중 채용확률 90% 이상</strong>인 공고만 추려 카카오톡 나에게 보내기로 전송합니다.<br/>
        • <strong>실행 환경:</strong> ${HAS_BACKEND_API ? '현재 백엔드 서버에 연결되어 테스트 발송이 가능합니다.' : '현재 정적 웹 뷰어 모드입니다. 카카오톡 발송 테스트는 로컬 PC 서버(http://localhost:8090) 또는 클라우드 버전에서 사용할 수 있습니다.'}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <button type="button" class="btn btn-primary btn-sm" onclick="testKakaoNotifyViaServer()" ${HAS_BACKEND_API ? '' : 'disabled title="로컬 PC 서버 또는 클라우드 버전 실행 시 사용 가능"'}>
          ${icon('bell', 13)} 카카오톡 알림 테스트 발송
        </button>
        <span class="chip">스크립트: moonpd_system/kakao_notify.ps1</span>
      </div>
    </div>
  `;
}

async function testKakaoNotifyViaServer() {
  if (!HAS_BACKEND_API) {
    showToast('카카오톡 발송 테스트는 로컬 PC 서버(http://localhost:8090) 또는 클라우드 버전에서만 지원됩니다.');
    return;
  }
  showToast('카카오톡 알림 발송 테스트 요청 중...');
  try {
    const res = await fetch('/api/kakao-test', { method: 'POST' });
    const data = await res.json();
    if (res.ok && data.ok) {
      showToast('카카오톡 나에게 보내기 발송 성공');
    } else {
      showToast(data.message || '카카오톡 REST API 토큰 설정이 먼저 필요합니다.');
    }
  } catch (e) {
    showToast('로컬 PC 서버(http://localhost:8090) 연결을 확인해 주세요.');
  }
}

function renderAnalyticsAndResumeTab(area) {
  const readonlyAttr = isResumeEditMode ? '' : 'readonly';
  const inputClass = isResumeEditMode ? 'field-input editable' : 'field-input';
  const pfList = masterResume.portfolioHistory || DEFAULT_MASTER_RESUME.portfolioHistory;

  area.innerHTML = `
    <div class="panel-card" style="margin-bottom:16px;">
      <h3>
        <span>마스터 이력서 관리 · 수정 · 사람인 재등록 브릿지</span>
        <span class="status-chip">${isResumeEditMode ? '편집 모드 (수정 가능)' : '읽기 보호 모드'}</span>
      </h3>

      <div class="one-liner" style="margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;-webkit-line-clamp:unset;">
        <span><strong>이력서 저장소:</strong> ${IS_LOCAL_SERVER ? '로컬 서버 + 브라우저 동시 저장' : '웹 뷰어 모드 (이 브라우저 localStorage 저장 · 파일 다운로드 지원)'}</span>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-outline btn-sm" onclick="downloadSaraminLatestResume()">${icon('download', 13)} 이력서 파일 다운(.txt)</button>
          <button type="button" class="btn btn-primary btn-sm" onclick="openSaraminReregisterBridge()">사람인 재등록 양식 열기 ${icon('external', 12)}</button>
        </div>
      </div>

      <div class="resume-action-grid">
        <div class="action-tile">
          <div class="action-tile-title"><span>1. 불러오기</span></div>
          <div class="action-tile-desc">${IS_LOCAL_SERVER ? '로컬 서버/클라우드 최신 백업본 불러오기' : '기본 마스터 백업본으로 복원'}</div>
          <button type="button" class="btn btn-outline btn-sm" style="margin-top:4px;" onclick="requestLoadResume()">
            ${icon('download', 13)} 최신본 불러오기
          </button>
        </div>

        <div class="action-tile ${isResumeEditMode ? 'active-mode' : ''}">
          <div class="action-tile-title"><span>2. 편집하기</span></div>
          <div class="action-tile-desc">${isResumeEditMode ? '수정 완료 후 편집 내용 저장 클릭' : '잠금 해제 후 이력서 항목 직접 수정'}</div>
          ${isResumeEditMode
            ? `<button type="button" class="btn btn-primary btn-sm" style="margin-top:4px;" onclick="requestSaveEditedResume()">${icon('check', 13)} 편집 내용 저장</button>`
            : `<button type="button" class="btn btn-outline btn-sm" style="margin-top:4px;" onclick="enableResumeEditMode()">${icon('edit', 13)} 편집 모드 켜기</button>`
          }
        </div>

        <div class="action-tile">
          <div class="action-tile-title"><span>3. 업로드하기</span></div>
          <div class="action-tile-desc">PC의 이력서 파일(.json/.txt) 불러오기</div>
          <button type="button" class="btn btn-outline btn-sm" style="margin-top:4px;" onclick="triggerResumeFileUpload()">
            ${icon('upload', 13)} 이력서 업로드
          </button>
        </div>

        <div class="action-tile">
          <div class="action-tile-title"><span>4. 클라우드 동기화</span></div>
          <div class="action-tile-desc">${IS_LOCAL_SERVER ? '구글 드라이브·시트 즉시 동기화' : '로컬 PC 서버 실행 시 동기화 가능'}</div>
          <button type="button" class="btn btn-outline btn-sm" style="margin-top:4px;" onclick="requestCloudSync()" ${IS_LOCAL_SERVER ? '' : 'disabled title="로컬 PC 서버 실행 시 사용 가능"'}>
            ${icon('refresh', 13)} 클라우드 동기화
          </button>
        </div>
      </div>

      <div class="form-grid">
        <label class="field-label">성명 / 브랜드명
          <input id="resName" class="${inputClass}" ${readonlyAttr} value="${escapeHtml(masterResume.name || '')}" />
        </label>
        <label class="field-label">연동 이메일 (사람인·Google)
          <input id="resEmail" class="${inputClass}" ${readonlyAttr} value="${escapeHtml(masterResume.email || '')}" />
        </label>
        <label class="field-label">대표 헤드라인
          <input id="resHeadline" class="${inputClass}" ${readonlyAttr} value="${escapeHtml(masterResume.headline || '')}" />
        </label>
        <label class="field-label">희망 연봉 / 단가 / 투입시기
          <input id="resSalary" class="${inputClass}" ${readonlyAttr} value="${escapeHtml(masterResume.desiredSalary || '면접 후 결정 (즉시 투입 가능)')}" />
        </label>
        <label class="field-label">대표 포트폴리오 파일
          <input id="resPortfolio" class="${inputClass}" ${readonlyAttr} value="${escapeHtml(masterResume.portfolioMain || '')}" />
        </label>
        <label class="field-label">포트폴리오 구글 드라이브 링크
          <input id="resPortfolioUrl" class="${inputClass}" ${readonlyAttr} value="${escapeHtml(masterResume.portfolioDriveUrl || GOOGLE_DRIVE_URL)}" />
        </label>
        <label class="field-label" style="grid-column: 1 / -1;">보유 기술 및 툴
          <input id="resTools" class="${inputClass}" ${readonlyAttr} value="${escapeHtml(masterResume.tools || '')}" />
        </label>
        <label class="field-label" style="grid-column: 1 / -1;">핵심 기술 자동화 강점
          <input id="resTechAutomation" class="${inputClass}" ${readonlyAttr} value="${escapeHtml(masterResume.techAutomation || '')}" />
        </label>
        <label class="field-label" style="grid-column: 1 / -1;">핵심 경력 요약 (줄바꿈 구분 · 지원서 자동 변환에 반영됨)
          <textarea id="resCareer" class="${inputClass}" ${readonlyAttr} style="min-height:90px;resize:vertical;">${escapeHtml((masterResume.coreCareer || []).join('\n'))}</textarea>
        </label>
      </div>
    </div>

    <div class="panel-card" style="margin-bottom:16px;">
      <h3>
        <span>포트폴리오 저장소 · 지원서 자동 첨부 관리</span>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary btn-sm" onclick="triggerPortfolioFileUpload()">${icon('upload', 13)} 새 포트폴리오 등록</button>
          <a class="btn btn-outline btn-sm" href="${GOOGLE_DRIVE_URL}" target="_blank" rel="noopener">${icon('folder', 13)} 드라이브 폴더 열기 ${icon('external', 12)}</a>
        </div>
      </h3>
      <div class="one-liner" style="margin-bottom:12px;-webkit-line-clamp:unset;">
        <strong>자동 첨부 설정:</strong> 대표로 지정된 포트폴리오 파일명과 Google 드라이브 링크가 모든 지원서/견적서 변환 시 자동으로 삽입됩니다.
      </div>
      <div class="cards-grid">
        ${pfList.map((pf, idx) => `
          <div class="action-tile ${idx === 0 ? 'active-mode' : ''}">
            <div class="action-tile-title">
              <span>${idx === 0 ? '대표 포트폴리오 (자동첨부)' : '서브 포트폴리오'}</span>
              <span class="status-chip num">${escapeHtml(pf.uploadedAt || '최신')}</span>
            </div>
            <div style="font-size:13.5px;font-weight:600;color:var(--text-main);margin-top:4px;">${escapeHtml(pf.name)}</div>
            <div class="action-tile-desc">${escapeHtml(pf.source || '포트폴리오 등록됨')}</div>
            <div style="display:flex;gap:8px;margin-top:8px;">
              <a class="btn btn-outline btn-sm" href="${safeUrl(pf.driveUrl || GOOGLE_DRIVE_URL)}" target="_blank" rel="noopener">드라이브 확인 ${icon('external', 12)}</a>
              <button type="button" class="btn btn-outline btn-sm" onclick="setAsPrimaryPortfolio(${idx})">대표 지정</button>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

// ============================================================================
// 10. 사람인 최신 이력서 다운로드 & 사람인 재등록 브릿지
// ============================================================================
function downloadSaraminLatestResume() {
  const txtContent = `[마스터 이력서 백업본]
■ 성명: ${masterResume.name}
■ 이메일: ${masterResume.email}
■ 대표 헤드라인: ${masterResume.headline}
■ 희망연봉/조건: ${masterResume.desiredSalary || '면접 후 결정'}
■ 대표 포트폴리오: ${masterResume.portfolioMain}
■ 포트폴리오 클라우드 링크: ${masterResume.portfolioDriveUrl || GOOGLE_DRIVE_URL}
■ 보유 스킬/툴: ${masterResume.tools}
■ 핵심 기술 자동화: ${masterResume.techAutomation}

[핵심 경력기술서]
${(masterResume.coreCareer || []).map((c, i) => `${i + 1}. ${c}`).join('\n')}
`;
  const blob = new Blob([txtContent], { type: 'text/plain;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = `사람인_최신이력서_문PD_${new Date().toISOString().slice(0, 10)}.txt`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  showToast('마스터 이력서가 PC에 다운로드되었습니다.');
}

function openSaraminReregisterBridge() {
  currentModalItem = null;
  currentModalSite = '사람인';
  currentModalType = 'career';
  currentModalTargetUrl = SARAMIN_RESUME_MANAGE_URL;
  currentModalFilename = '사람인_재등록용_마스터이력서.txt';

  const saraminFormatted = `[사람인(Saramin) 이력서 등록·수정 전용 규격]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
1. 이력서 제목 (권장 30자 이내)
${masterResume.headline}

2. 핵심역량 및 보유스킬 (사람인 스킬 태그)
${masterResume.tools}

3. 경력기술서 및 주요성과 (정량 지표 포함)
${(masterResume.coreCareer || []).map(c => `• ${c}`).join('\n')}
• ${masterResume.techAutomation}

4. 포트폴리오 및 작업물 (사람인 포트폴리오란 붙여넣기용)
• 대표 영상: ${masterResume.portfolioMain}
• 구글 드라이브 즉시 열람 링크: ${masterResume.portfolioDriveUrl || GOOGLE_DRIVE_URL}

5. 희망근무조건
• 희망급여/투입시기: ${masterResume.desiredSalary || '면접 후 결정 (즉시 투입 가능)'}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`;

  document.getElementById('modalTitle').textContent = '수정 이력서 → 사람인(Saramin) 재등록 브릿지';
  document.getElementById('modalSubtitle').textContent = '내용을 확인·수정한 뒤 [복사 후 지원창 열기]를 누르면 자동 복사 후 사람인 이력서 관리창으로 이동합니다.';
  document.getElementById('modalTextarea').value = saraminFormatted;
  renderModalFitAnalysisBox(null);
  renderModalPortfolioBar();
  runLiveFormatValidation();
  document.getElementById('docModal').classList.add('open');
}

// ============================================================================
// 11. 포트폴리오 업로드 & 자동 첨부 핸들러
// ============================================================================
function triggerPortfolioFileUpload() {
  const input = document.getElementById('hiddenPortfolioFileInput');
  if (!input) return;
  input.value = '';
  input.click();
}

function handlePortfolioUploadSelected(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  openConfirmDialog({
    title: '신규 포트폴리오 등록 확인',
    message: `'${file.name}' 파일을 대표 포트폴리오로 등록하시겠습니까?`,
    subText: IS_LOCAL_SERVER
      ? `파일명: ${file.name} (${(file.size / 1024).toFixed(1)} KB) — 로컬 서버를 통해 드라이브 업로드 시도`
      : `파일명: ${file.name} (${(file.size / 1024).toFixed(1)} KB) — 웹 뷰어 모드에서는 브라우저에만 파일명이 등록됩니다`,
    onConfirm: async () => {
      showToast(`'${file.name}' 처리 중...`);
      const reader = new FileReader();
      reader.onload = async e => {
        const base64Data = (e.target.result || '').toString().split(',')[1] || '';
        let driveFileId = '';
        let driveUrl = GOOGLE_DRIVE_URL;
        let serverUploaded = false;

        if (IS_LOCAL_SERVER) {
          try {
            const res = await fetch('/api/portfolio-upload', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                filename: file.name,
                size: file.size,
                base64Content: base64Data
              })
            });
            if (res.ok) {
              const out = await res.json();
              driveFileId = out.driveFileId || '';
              if (out.driveUrl) {
                driveUrl = out.driveUrl;
                serverUploaded = true;
              } else if (driveFileId) {
                driveUrl = `https://drive.google.com/file/d/${driveFileId}/view`;
                serverUploaded = true;
              }
            }
          } catch (err) {}
        }

        const newEntry = {
          name: file.name,
          source: serverUploaded
            ? '로컬 서버·구글 드라이브 업로드 완료'
            : '브라우저 등록 포트폴리오 (드라이브 업로드는 로컬 서버에서 가능)',
          driveId: driveFileId || 'local-browser',
          driveUrl: driveUrl,
          uploadedAt: new Date().toLocaleString()
        };

        const history = [newEntry, ...(masterResume.portfolioHistory || DEFAULT_MASTER_RESUME.portfolioHistory)];
        persistMasterResumeLocal({
          portfolioMain: file.name,
          portfolioDriveUrl: driveUrl,
          portfolioDriveFileId: driveFileId,
          portfolioHistory: history
        });

        renderActiveTab();
        showToast(serverUploaded
          ? `'${file.name}' 드라이브 업로드 및 대표 포트폴리오 설정 완료`
          : `'${file.name}' 브라우저 대표 포트폴리오로 등록됨 (드라이브 업로드는 로컬 서버 필요)`);
      };
      reader.readAsDataURL(file);
    }
  });
}

function setAsPrimaryPortfolio(idx) {
  const list = [...(masterResume.portfolioHistory || DEFAULT_MASTER_RESUME.portfolioHistory)];
  const chosen = list[idx];
  if (!chosen) return;
  list.splice(idx, 1);
  list.unshift(chosen);
  persistMasterResumeLocal({
    portfolioMain: chosen.name,
    portfolioDriveUrl: chosen.driveUrl || GOOGLE_DRIVE_URL,
    portfolioHistory: list
  });
  renderActiveTab();
  showToast(`'${chosen.name}' 파일이 대표 자동첨부 포트폴리오로 지정되었습니다.`);
}

// ============================================================================
// 12. 이력서 4대 작업 핸들러
// ============================================================================
function requestLoadResume() {
  openConfirmDialog({
    title: '이력서 불러오기 확인',
    message: IS_LOCAL_SERVER
      ? '로컬 서버에서 최신 마스터 이력서를 불러옵니다. 현재 화면의 수정 내용이 덮어씌워집니다.'
      : '기본 마스터 이력서로 초기화합니다. 현재 브라우저에 수정한 내용이 덮어씌워집니다.',
    subText: '대상: 마스터 이력서',
    onConfirm: async () => {
      let loadedFromServer = false;
      if (IS_LOCAL_SERVER) {
        try {
          const res = await fetch('/api/resume-load', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ source: 'cloud' })
          });
          if (res.ok) {
            const loaded = await res.json();
            persistMasterResumeLocal(loaded);
            loadedFromServer = true;
          }
        } catch (e) {}
      }
      if (!loadedFromServer) {
        persistMasterResumeLocal({ ...DEFAULT_MASTER_RESUME });
      }
      isResumeEditMode = false;
      renderActiveTab();
      showToast(loadedFromServer ? '로컬 서버에서 최신 이력서를 불러왔습니다.' : '기본 마스터 이력서로 복원되었습니다.');
    }
  });
}

function enableResumeEditMode() {
  isResumeEditMode = true;
  renderActiveTab();
  showToast('편집 모드가 켜졌습니다. 수정 후 [편집 내용 저장]을 눌러주세요.');
}

function requestSaveEditedResume() {
  const newName = document.getElementById('resName')?.value || masterResume.name;
  const newEmail = document.getElementById('resEmail')?.value || masterResume.email;
  const newHeadline = document.getElementById('resHeadline')?.value || masterResume.headline;
  const newSalary = document.getElementById('resSalary')?.value || masterResume.desiredSalary;
  const newPortfolio = document.getElementById('resPortfolio')?.value || masterResume.portfolioMain;
  const newPortfolioUrl = document.getElementById('resPortfolioUrl')?.value || masterResume.portfolioDriveUrl;
  const newTools = document.getElementById('resTools')?.value || masterResume.tools;
  const newTechAutomation = document.getElementById('resTechAutomation')?.value ?? masterResume.techAutomation;
  const newCareer = (document.getElementById('resCareer')?.value || '').split('\n').map(s => s.trim()).filter(Boolean);

  openConfirmDialog({
    title: '이력서 편집 저장 확인',
    message: IS_LOCAL_SERVER
      ? '수정하신 내용을 브라우저 및 로컬 PC 서버에 저장하시겠습니까?'
      : '수정하신 내용을 현재 브라우저(localStorage)에 저장하시겠습니까?',
    subText: `변경 헤드라인: ${newHeadline}`,
    onConfirm: async () => {
      persistMasterResumeLocal({
        name: newName,
        email: newEmail,
        headline: newHeadline,
        desiredSalary: newSalary,
        portfolioMain: newPortfolio,
        portfolioDriveUrl: newPortfolioUrl,
        tools: newTools,
        techAutomation: newTechAutomation,
        coreCareer: newCareer
      });
      let serverSaved = false;
      if (IS_LOCAL_SERVER) {
        try {
          const res = await fetch('/api/resume-save', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(masterResume)
          });
          if (res.ok) serverSaved = true;
        } catch (e) {}
      }
      isResumeEditMode = false;
      renderActiveTab();
      showToast(serverSaved
        ? '로컬 서버 및 브라우저에 이력서가 저장되었습니다.'
        : '브라우저(localStorage)에 이력서가 저장되었습니다.');
    }
  });
}

function triggerResumeFileUpload() {
  const input = document.getElementById('hiddenResumeFileInput');
  input.value = '';
  input.click();
}

function handleFileUploadSelected(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = e => {
    const rawContent = e.target.result;
    openConfirmDialog({
      title: '이력서 파일 불러오기 확인',
      message: `선택하신 '${file.name}' 파일의 데이터로 현재 마스터 이력서를 교체하시겠습니까?`,
      subText: `파일명: ${file.name} (${file.size} bytes)`,
      onConfirm: async () => {
        try {
          if (file.name.endsWith('.json')) {
            persistMasterResumeLocal(JSON.parse(rawContent));
          } else {
            const lines = rawContent.split('\n').map(l => l.trim()).filter(Boolean);
            persistMasterResumeLocal({ ...masterResume, coreCareer: lines.slice(0, 8) });
          }
        } catch (err) {
          showToast('파일 파싱에 실패했습니다. JSON 또는 텍스트 형식을 확인해 주세요.');
          return;
        }

        let serverUploaded = false;
        if (IS_LOCAL_SERVER) {
          try {
            const res = await fetch('/api/resume-upload', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ filename: file.name, rawContent, parsedResume: masterResume })
            });
            if (res.ok) serverUploaded = true;
          } catch (err) {}
        }

        isResumeEditMode = false;
        renderActiveTab();
        showToast(serverUploaded
          ? `'${file.name}' 로컬 서버 반영 완료`
          : `'${file.name}' 브라우저 반영 완료`);
      }
    });
  };
  reader.readAsText(file, 'utf-8');
}

function requestCloudSync() {
  if (!IS_LOCAL_SERVER) {
    showToast('클라우드 동기화는 로컬 PC 서버(http://localhost:8090) 실행 시 사용할 수 있습니다.');
    return;
  }
  openConfirmDialog({
    title: '구글 클라우드 동기화 확인',
    message: '현재 이력서와 포트폴리오, 수집 데이터를 Google 시트 및 드라이브에 동기화합니다. 진행하시겠습니까?',
    subText: '연동 계정: sgstarceo@gmail.com',
    onConfirm: async () => {
      showToast('Google 시트 및 드라이브 동기화 중...');
      try {
        const res = await fetch('/api/resume-sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(masterResume)
        });
        if (res.ok) {
          showToast('Google 시트 및 드라이브 동기화 완료');
          return;
        }
        showToast('서버 동기화 응답 오류 (' + res.status + ')');
      } catch (e) {
        showToast('로컬 서버 연결 실패: 동기화를 완료하지 못했습니다.');
      }
    }
  });
}

// ============================================================================
// 13. 모달 내 공고 합격진단 + 양식 적합성 체크 & 자동 수정
// ============================================================================
function renderModalFitAnalysisBox(item) {
  const box = document.getElementById('modalFitAnalysisBox');
  if (!box) return;
  if (!item) {
    box.style.display = 'none';
    return;
  }
  box.style.display = 'flex';
  const fit = analyzePostingForMoonPD(item);
  const sched = getScheduleMeta(item);

  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
      <strong style="font-size:12.5px;font-weight:600;color:var(--text-main);" class="num">
        문PD 맞춤 합격진단 · 현재 <span style="color:var(--color-primary);">${fit.hireProb}%</span> → 보완 시 <span style="color:var(--color-secondary);">${fit.boostedProb}%</span>
      </strong>
      <span class="chip num">${escapeHtml(sched.applyPeriod)}</span>
    </div>
    <div class="val-row val-ok">
      <span><strong>우위 강점:</strong> ${escapeHtml(fit.strengthPoint)}</span>
    </div>
    <div class="val-row val-warn">
      <span><strong>보완점:</strong> ${escapeHtml(fit.weaknessPoint)}</span>
      <button type="button" class="btn btn-primary btn-sm" style="padding:3px 8px;font-size:11px;" onclick="injectWeaknessBooster()">
        + 보완 문구 삽입
      </button>
    </div>
    <div class="val-row" style="color:var(--text-sub);">
      <span><strong>연마 추천 기술:</strong> ${escapeHtml(fit.skillToPolish)}</span>
    </div>
  `;
}

function injectWeaknessBooster() {
  if (!currentModalItem) return;
  const fit = analyzePostingForMoonPD(currentModalItem);
  const textarea = document.getElementById('modalTextarea');
  if (!textarea) return;
  if (!textarea.value.includes(fit.fixPatchText)) {
    textarea.value = textarea.value.trim() + '\n\n[공고 맞춤형 역량 보완 사항]\n' + fit.fixPatchText + '\n';
    runLiveFormatValidation();
    showToast(`약점 보완 문구가 반영되어 예상 채용확률이 ${fit.boostedProb}%로 상승했습니다.`);
  } else {
    showToast('이미 지원서에 약점 보완 문구가 반영되어 있습니다.');
  }
}

function generateTailoredDocument(type, item) {
  const careerBullets = (masterResume.coreCareer || []).map(c => `• ${c}`).join('\n');
  const pfUrl = masterResume.portfolioDriveUrl || GOOGLE_DRIVE_URL;
  const salaryInfo = masterResume.desiredSalary || '면접 후 결정 (즉시 투입 가능)';
  const sched = getScheduleMeta(item);

  if (type === 'career') {
    return `[${item.site} 맞춤 입사지원서 & 경력기술서]
■ 지원기업 / 포지션: ${item.company} — ${item.title}
■ 지원기간 / 근무지: ${sched.applyPeriod} | ${item.location || inferRegionBucket(item)}
■ 성명 / 연락처: ${masterResume.name} | ${masterResume.email}
■ 핵심헤드라인: ${masterResume.headline}

[핵심 역량 및 정량적 성과]
${careerBullets}
• 제작/자동화/마케팅 툴: ${masterResume.tools}
• 정량 성과: ${masterResume.techAutomation}

[포트폴리오 자동 첨부 (Google Drive 연동)]
• 대표 포트폴리오 파일: ${masterResume.portfolioMain}
• 클라우드 즉시 열람/다운로드 URL: ${pfUrl}

[희망 조건 및 입사 가능 시기]
• ${salaryInfo}

[맞춤 지원동기]
${item.company}의 '${item.title}' 포지션에 지원합니다. 콘텐츠 기획·마케팅 감각과 3D 애니메이션 연출력, Python/CapCut 기반 고속 자동편집 파이프라인(제작시간 70% 단축)을 결합해 기획부터 성과 전환까지 즉시 기여하겠습니다.`;
  }

  if (type === 'alba') {
    return `[${item.site} 단기·알바 핵심 요약 지원서]
안녕하세요, '${item.title}' 공고를 보고 지원드리는 ${masterResume.name}입니다.
• 보유 기술: Premiere Pro, After Effects, CapCut, 3D 모션, SNS 마케팅 소재 제작 (편집시간 70% 단축 자동화 보유)
• 대표 포트폴리오: ${masterResume.portfolioMain} (${pfUrl})
• 근무 가능 조건: ${item.pay || '시급/건별 협의'} / 즉시 투입 및 일정 조율 가능
빠르고 정확한 작업으로 즉시 도움드리겠습니다.`;
  }

  if (type === 'freelance') {
    return `[${item.site} 맞춤 견적 제안서 — ${item.client || item.title}]
안녕하세요, '${item.title}' 프로젝트 요청서를 확인하고 제안드리는 ${masterResume.name}입니다.

■ 핵심 강점 및 정량 성과
1) 고효율 마케팅 영상 & 3D 모션 연출 (${masterResume.portfolioMain})
2) 48시간 내 1차 가편집 시안 제공 (CapCut+AI 자동화 파이프라인으로 리드타임 70% 단축)
3) 가로형(16:9) 마스터본 + 쇼츠/릴스(9:16) 광고 소재 패키지 지원

■ 포트폴리오 클라우드 링크 (자동 첨부)
• 파일명: ${masterResume.portfolioMain}
• 열람 URL: ${pfUrl}

■ 제안 단가 및 일정 조건
• 희망 견적: ${item.budget || '협의'} 범위 내 맞춤 조율 / 예상 기간: ${item.duration || '일정 협의'} / 무상 수정 2회 포함`;
  }

  const ws = item.winningStrategy || {};
  return `[${item.site || item.category} 필승전략 & 표준 사업계획서(PSST)]
■ 공고명: ${item.title} (${item.organizer || ''} / ${sched.applyPeriod})
■ 지원규모: ${item.prizeScale || '공고문 참조'}

[1. 문제인식 (Problem)]
• 기존 콘텐츠·마케팅 소재 제작 방식의 높은 외주 비용과 느린 납기 문제를 해결할 AI·3D 융합 파이프라인 필요

[2. 실현가능성 (Solution — 문PD 핵심 경쟁우위)]
• ${ws.unfairAdvantage || masterResume.techAutomation}
• 보유 툴: ${masterResume.tools}

[3. 성장전략 및 기대효과 (Scale-up)]
• 심사 배점 핵심(${ws.evaluationFocus || '기획성+독창성+마케팅확산성'})에 맞춘 데모 시안 선제 제출 (효율 70% 향상)

[4. 팀 역량 및 대표 포트폴리오 (Team & Portfolio)]
• 총괄 PD: ${masterResume.name} (${masterResume.email})
• 증빙 포트폴리오: ${masterResume.portfolioMain} (${pfUrl})`;
}

function evaluateSiteFormatRules(site, type, text) {
  const rules = [];
  const hasPortfolioLink = /https?:\/\/drive\.google\.com|\.mp4|\.pdf|포트폴리오/i.test(text);
  const hasTools = /Premiere|After Effects|CapCut|3D|Python|프리미어|애프터이펙트|캡컷|마케팅|GA4/i.test(text);
  const hasMetric = /\d+%|\d+편|\d+만|\d+시간|단축|달성/.test(text);
  const hasCondition = /희망|급여|연봉|단가|견적|투입|일정|협의/.test(text);

  rules.push({
    id: 'portfolio',
    label: `[${site} 필수] 최신 포트폴리오 파일명 & Google Drive 링크 첨부`,
    passed: hasPortfolioLink,
    fixLabel: '+ 포트폴리오 링크 첨부',
    fixSnippet: `\n[포트폴리오 자동 첨부]\n• 대표 파일: ${masterResume.portfolioMain}\n• Google Drive 링크: ${masterResume.portfolioDriveUrl || GOOGLE_DRIVE_URL}`
  });

  rules.push({
    id: 'tools',
    label: `[${site} 양식] 직무 핵심 툴/스킬 명시 여부`,
    passed: hasTools,
    fixLabel: '+ 보유 툴 기입',
    fixSnippet: `\n• 활용 툴 및 기술: ${masterResume.tools}`
  });

  if (type === 'career' || site.includes('원티드') || site.includes('사람인') || site.includes('잡코리아')) {
    rules.push({
      id: 'metrics',
      label: `[${site} 서류통과 기준] 정량적 성과 수치(%, 건수, 기간 단축) 포함`,
      passed: hasMetric,
      fixLabel: '+ 정량 성과 보완',
      fixSnippet: `\n• 핵심 정량 성과: ${masterResume.techAutomation} (누적 조회수 500만+ 및 납기 70% 단축)`
    });
  }

  if (type === 'alba') {
    const len = text.length;
    const isGoodLen = len >= 80 && len <= 650;
    rules.push({
      id: 'alba_length',
      label: `[${site} 모바일 규격] 핵심 요약 글자수 적정성 (현재 ${len}자 / 권장 100~600자)`,
      passed: isGoodLen,
      fixLabel: '300자 핵심요약으로 축약',
      fixReplaceAll: `[${site} 300자 핵심 지원서]\n안녕하세요, ${masterResume.name}입니다.\n1) 보유기술: ${masterResume.tools}\n2) 강점: CapCut+AI 자동화로 콘텐츠·마케팅 영상 작업을 70% 빠르게 납품합니다.\n3) 포트폴리오: ${masterResume.portfolioMain} (${masterResume.portfolioDriveUrl || GOOGLE_DRIVE_URL})\n4) 근무조건: 즉시 투입 및 일정 협의 가능합니다.`
    });
  } else {
    rules.push({
      id: 'condition',
      label: `[${site} 필수항목] 희망 급여/단가 및 투입 가능 시기 명시`,
      passed: hasCondition,
      fixLabel: '+ 희망조건 추가',
      fixSnippet: `\n• 희망 조건 및 투입 시기: ${masterResume.desiredSalary || '면접/협의 후 결정 (즉시 투입 가능)'}`
    });
  }

  return rules;
}

let currentValidationRules = [];

function runLiveFormatValidation() {
  const box = document.getElementById('formatValidationBox');
  const textarea = document.getElementById('modalTextarea');
  if (!box || !textarea) return;

  const text = textarea.value || '';
  currentValidationRules = evaluateSiteFormatRules(currentModalSite, currentModalType, text);
  const failCount = currentValidationRules.filter(r => !r.passed).length;

  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;flex-wrap:wrap;gap:6px;">
      <strong style="font-size:12.5px;font-weight:600;color:var(--text-main);" class="num">
        [${escapeHtml(currentModalSite)}] 채용양식 적합성 체크 (${text.length}자)
      </strong>
      <span class="status-chip num">
        ${failCount === 0 ? '모든 양식 기준 통과' : `보완 권장 ${failCount}건`}
      </span>
    </div>
    ${currentValidationRules.map((r, idx) => `
      <div class="val-row ${r.passed ? 'val-ok' : 'val-warn'}">
        <span>${r.passed ? '적합' : '보완'} · ${escapeHtml(r.label)}</span>
        ${r.passed
          ? `<span style="font-weight:600;color:var(--color-primary);">통과</span>`
          : `<button type="button" class="btn btn-primary btn-sm" style="padding:3px 8px;font-size:11px;" onclick="applyFormatAutoFix(${idx})">${escapeHtml(r.fixLabel)}</button>`
        }
      </div>
    `).join('')}
  `;
}

function applyFormatAutoFix(ruleIndex) {
  const rule = currentValidationRules[ruleIndex];
  const textarea = document.getElementById('modalTextarea');
  if (!rule || !textarea) return;

  if (rule.fixReplaceAll) {
    textarea.value = rule.fixReplaceAll;
  } else if (rule.fixSnippet) {
    textarea.value = (textarea.value.trim() + '\n' + rule.fixSnippet.trim() + '\n');
  }
  runLiveFormatValidation();
  showToast('채용사이트 양식에 맞게 자동 보완되었습니다.');
}

function renderModalPortfolioBar() {
  const bar = document.getElementById('modalPortfolioBar');
  if (!bar) return;
  const pfUrl = masterResume.portfolioDriveUrl || GOOGLE_DRIVE_URL;
  bar.innerHTML = `
    <span><strong>자동 첨부 포트폴리오:</strong> ${escapeHtml(masterResume.portfolioMain)}</span>
    <div style="display:flex;gap:6px;">
      <button type="button" class="btn btn-outline btn-sm" style="padding:3px 8px;font-size:11px;" onclick="triggerPortfolioFileUpload()">변경</button>
      <a class="btn btn-outline btn-sm" style="padding:3px 8px;font-size:11px;" href="${safeUrl(pfUrl)}" target="_blank" rel="noopener">드라이브 확인 ${icon('external', 11)}</a>
    </div>
  `;
}

function openConvertedDocModal(type, itemId) {
  const item = findItemById(itemId);
  if (!item) return;

  currentModalItem = item;
  currentModalType = type;
  currentModalSite = item.site || item.category || '채용사이트';
  currentModalTargetUrl = item.url;
  const safeName = (item.company || item.organizer || item.client || '문PD').replace(/[^\w가-힣]/g, '_');
  currentModalFilename = `문PD_${currentModalSite}_${safeName}.txt`;

  document.getElementById('modalTitle').textContent = `[${currentModalSite}] 공고 합격진단 · 맞춤 지원서`;
  document.getElementById('modalSubtitle').textContent = `${item.title} (${item.location || inferRegionBucket(item)})`;
  document.getElementById('modalTextarea').value = generateTailoredDocument(type, item);

  const saveBtn = document.getElementById('modalSaveBtn');
  if (saveBtn) {
    saveBtn.textContent = IS_LOCAL_SERVER ? '서버저장' : '저장';
  }

  renderModalFitAnalysisBox(item);
  renderModalPortfolioBar();
  runLiveFormatValidation();
  document.getElementById('docModal').classList.add('open');
}

function closeDocModal() {
  document.getElementById('docModal')?.classList.remove('open');
}

async function copyModalContent() {
  const txt = document.getElementById('modalTextarea').value;
  try {
    await navigator.clipboard.writeText(txt);
  } catch (e) {
    document.getElementById('modalTextarea').select();
    document.execCommand('copy');
  }
  showToast('변환된 지원서와 포트폴리오 드라이브 링크가 복사되었습니다.');
}

async function saveModalContentToFile() {
  const content = document.getElementById('modalTextarea').value;
  if (IS_LOCAL_SERVER) {
    try {
      const res = await fetch('/api/export-doc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: currentModalFilename, content })
      });
      if (res.ok) {
        showToast('로컬 서버 폴더에 저장되었습니다.');
        return;
      }
    } catch (e) {}
  }

  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = currentModalFilename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  showToast(`${currentModalFilename} 다운로드 완료`);
}

async function copyAndOpenTargetSite() {
  await copyModalContent();
  if (currentModalTargetUrl && /^https?:\/\//i.test(currentModalTargetUrl)) {
    window.open(currentModalTargetUrl, '_blank', 'noopener');
  }
}

function runBatchConvertAndApply() {
  if (selectedIds.size === 0) {
    showToast('먼저 카드의 선택 체크박스를 눌러 공고를 선택해 주세요.');
    return;
  }
  const all = getAllItemsWithTrack();
  const targets = all.filter(x => selectedIds.has(x.id));
  const combinedText = targets.map((item, i) =>
    `=== [#${i + 1} ${item.site}] ${item.title} ===\n` + generateTailoredDocument(item._track, item)
  ).join('\n\n');

  currentModalItem = targets[0] || null;
  currentModalSite = `일괄변환(${targets.length}건)`;
  currentModalType = 'career';
  currentModalTargetUrl = targets[0]?.url || '';
  currentModalFilename = `문PD_일괄지원_${targets.length}건.txt`;
  document.getElementById('modalTitle').textContent = `선택 ${targets.length}건 일괄 변환 · 합격진단`;
  document.getElementById('modalSubtitle').textContent = targets.map(t => t.site).join(', ');
  document.getElementById('modalTextarea').value = combinedText;

  renderModalFitAnalysisBox(targets[0] || null);
  renderModalPortfolioBar();
  runLiveFormatValidation();
  document.getElementById('docModal').classList.add('open');
}

// ============================================================================
// 14. 무제한 자유 키워드 실시간 수집 엔진
// ============================================================================
async function fetchViaCorsProxy(targetUrl) {
  const proxies = [
    `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`,
    `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(targetUrl)}`
  ];
  for (const pUrl of proxies) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(pUrl, { cache: 'no-store', signal: controller.signal });
      if (res.ok) return await res.text();
    } catch (e) {
    } finally {
      clearTimeout(timer);
    }
  }
  return '';
}

async function crawlKeywordDirectlyInBrowser(keyword) {
  const kw = (keyword || '마케팅').trim();
  const encKw = encodeURIComponent(kw);
  const nowStr = new Date().toLocaleString();
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayMidnight = new Date();
  todayMidnight.setHours(0, 0, 0, 0);
  const newJobs = [];
  const newAlbas = [];
  const newContests = [];

  await Promise.allSettled([
    (async () => {
      const raw = await fetchViaCorsProxy(`https://www.wanted.co.kr/api/chaos/search/v1/results?query=${encKw}&tab=position&limit=20`);
      if (!raw) return;
      const data = JSON.parse(raw);
      const list = data?.positions?.data || [];
      list.forEach((item, idx) => {
        const wid = String(item.id);
        const loc = item.address?.full_location || item.location || '서울/수도권';
        const pos = item.position || '';
        const comp = item.company?.name || '원티드 채용기업';
        const dueStr = item.due_time || '2099-12-31';

        let dDaySort = 365;
        let deadlineLabel = '상시채용';
        if (item.due_time) {
          const dueObj = new Date(item.due_time + 'T00:00:00');
          if (!isNaN(dueObj.getTime())) {
            dDaySort = Math.floor((dueObj.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24));
            deadlineLabel = `~${item.due_time.slice(5)}`;
          }
        }

        newJobs.push({
          id: `wanted-${wid}`,
          site: '원티드',
          siteBadge: 'WANTED',
          track: 'career',
          keyword: kw,
          title: pos,
          company: comp,
          location: loc,
          region: inferRegionBucket({ location: loc, title: pos }),
          salary: '합격보상금 100만원',
          deadline: deadlineLabel,
          registeredDate: todayStr,
          deadlineDate: dueStr,
          applyPeriod: item.due_time
            ? `${todayStr.slice(5).replace('-', '.')} ~ ${item.due_time.slice(5).replace('-', '.')}`
            : `${todayStr.slice(5).replace('-', '.')} 등록 · 상시채용`,
          dDaySort,
          regSort: parseInt(wid, 10) + 55000000 - idx,
          isExpired: dDaySort < 0,
          url: `https://www.wanted.co.kr/wd/${wid}`,
          applyType: '원티드 간편지원',
          jdSummary: `[원티드 #${wid} | 키워드:${kw}] ${comp} (${loc}) '${pos}'`,
          collectedAt: nowStr,
          verified: true
        });
      });
    })(),

    (async () => {
      const raw = await fetchViaCorsProxy(`https://m.saramin.co.kr/search/get-recruit-list?searchType=search&searchword=${encKw}`);
      if (!raw) return;
      let html = raw;
      try {
        const parsed = JSON.parse(raw);
        if (parsed.innerHTML) html = parsed.innerHTML;
      } catch (e) {}
      const regex = /data-rec_idx=(\d+)>[\s\S]{1,1200}?<p class="tit">([\s\S]{1,250}?)<\/p>\s*<div class="meta">\s*<span>([^<]+)<\/span>[\s\S]{1,400}?<span class="corp_name">([^<]+)<\/span>[\s\S]{1,350}?<span class="date">([^<]+)<\/span>/g;
      let m;
      let count = 0;
      while ((m = regex.exec(html)) !== null && count < 20) {
        count++;
        const ridx = m[1].trim();
        const title = m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
        const loc = m[3].trim();
        const comp = m[4].trim();
        const rawDate = m[5].trim();
        newJobs.push({
          id: `saramin-${ridx}`,
          site: '사람인',
          siteBadge: 'SARAMIN',
          track: 'career',
          keyword: kw,
          title,
          company: comp,
          location: loc,
          region: inferRegionBucket({ location: loc, title }),
          salary: '공고문 참조',
          deadline: rawDate,
          registeredDate: todayStr,
          applyPeriod: `${todayStr.slice(5).replace('-', '.')} 등록 ~ ${rawDate}`,
          regSort: parseInt(ridx, 10),
          isExpired: false,
          url: `https://www.saramin.co.kr/zf_user/jobs/relay/view?rec_idx=${ridx}`,
          applyType: '사람인 즉시지원',
          jdSummary: `[사람인 #${ridx} | 키워드:${kw}] ${comp} (${loc}) '${title}'`,
          collectedAt: nowStr,
          verified: true
        });
      }
    })(),

    (async () => {
      const html = await fetchViaCorsProxy(`https://www.albamon.com/total-search?keyword=${encKw}`);
      if (!html) return;
      const regex = /\/jobs\/detail\/(\d+)[^"]*"><div[^>]*list-item-recruit__recruit-title"><span[^>]*>([^<]+)<\/span><span[^>]*><\/span><span[^>]*>([^<]+)<\/span>/g;
      let m;
      let count = 0;
      while ((m = regex.exec(html)) !== null && count < 15) {
        count++;
        const aid = m[1].trim();
        const comp = m[2].trim();
        const title = m[3].trim();
        const reg = inferRegionBucket({ title, company: comp });
        newAlbas.push({
          id: `albamon-${aid}`,
          site: '알바몬',
          siteBadge: 'ALBAMON',
          track: 'alba',
          keyword: kw,
          title,
          company: comp,
          location: reg,
          region: reg,
          pay: '시급/건당 협의',
          schedule: '상시/공고확인',
          deadline: '채용시 마감',
          registeredDate: todayStr,
          dDaySort: 365,
          regSort: parseInt(aid, 10),
          isExpired: false,
          url: `https://www.albamon.com/jobs/detail/${aid}`,
          applyType: '알바몬 온라인지원',
          summary: `[알바몬 #${aid} | 키워드:${kw}] ${comp} '${title}'`,
          collectedAt: nowStr,
          verified: true
        });
      }
    })(),

    (async () => {
      const html = await fetchViaCorsProxy(`https://www.wevity.com/?c=find&s=1&gbn=list&stx=${encKw}`);
      if (!html) return;
      const regex = /<div class="tit">\s*<a href="([^"]+)">([^<]+)[\s\S]{1,400}?<div class="organ">([^<]+)<\/div>\s*<div class="day">\s*(D-[\d]+|오늘마감|접수예정|마감임박)/g;
      let m;
      let count = 0;
      while ((m = regex.exec(html)) !== null && count < 12) {
        count++;
        const relUrl = m[1].trim();
        const ixMatch = relUrl.match(/ix=(\d+)/);
        const ix = ixMatch ? ixMatch[1] : String(Date.now() + count);
        const title = m[2].trim();
        const organ = m[3].trim();
        const dday = m[4].trim();
        newContests.push({
          id: `wevity-${ix}`,
          category: '공모전(실시간)',
          site: '위비티',
          siteBadge: 'WEVITY',
          keyword: kw,
          title,
          organizer: organ,
          location: '전국/온라인',
          region: '재택·전국',
          dday,
          deadline: dday,
          registeredDate: todayStr,
          regSort: parseInt(ix, 10),
          isExpired: false,
          prizeScale: `상금 원문참조 (#${ix})`,
          winProbability: `접수중 (${dday})`,
          url: `https://www.wevity.com/${relUrl}`,
          summary: `[위비티 #${ix} | 키워드:${kw}] ${organ} '${title}'`,
          winningStrategy: {
            unfairAdvantage: '콘텐츠 기획력 + 3D·AI 자동편집 파이프라인으로 시각적 완성도 및 마케팅 전환율 우위 선점',
            evaluationFocus: '독창성(35%) + 주제 적합성(35%) + 완성도 및 확산성(30%)',
            actionSteps: ['1단계: 핵심 타겟 후킹 컷 배치', '2단계: 브랜드 메시지 명확화', '3단계: 멀티 포맷 패키지 제출'],
            selectionTip: '초반 5초 하이라이트 구간에 타겟 맞춤형 후킹 카피와 시각 이펙트를 집중 배치하세요.'
          },
          collectedAt: nowStr,
          verified: true
        });
      }
    })()
  ]);

  const bundle = { jobs: newJobs, albas: newAlbas, contests: newContests };
  mergeNewItemsIntoAppData(bundle);
  saveBrowserCrawledCache(bundle);
  populateSiteFilterOptions();
  return newJobs.length + newAlbas.length + newContests.length;
}

async function triggerLiveCrawl() {
  const btn = document.getElementById('liveCrawlBtn');
  const kw = (document.getElementById('searchInput')?.value || '').trim();
  const orig = btn ? btn.innerHTML : '실시간 수집';

  if (btn) {
    btn.disabled = true;
    btn.textContent = '수집 중...';
  }

  if (kw && !quickKeywords.includes(kw)) {
    quickKeywords.unshift(kw);
    try {
      localStorage.setItem('MOONPD_QUICK_KEYWORDS', JSON.stringify(quickKeywords.slice(0, 14)));
    } catch (e) {}
    renderQuickKeywordBar();
  }

  showToast(kw ? `'${kw}' 키워드 실시간 수집 중...` : '전체 키워드 실시간 수집 중...');

  try {
    let handledByLocalServer = false;
    if (HAS_BACKEND_API) {
      try {
        const res = await fetch('/api/crawl', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ keyword: kw })
        });
        if (res.ok) {
          appData = await res.json();
          invalidateCaches();
          populateSiteFilterOptions();
          handledByLocalServer = true;
          onFilterChanged();
          const matchedNow =
            (appData.jobs || []).filter(x => matchesSearchAndFilter(x, false)).length +
            (appData.albas || []).filter(x => matchesSearchAndFilter(x, false)).length +
            (appData.freelances || []).filter(x => matchesSearchAndFilter(x, false)).length +
            (appData.contests || []).filter(x => matchesSearchAndFilter(x, false)).length;
          showToast(`'${kw || '전체'}' 실시간 수집 완료 (활성 ${matchedNow}건)`);
        }
      } catch (e) {}
    }

    if (!handledByLocalServer) {
      const addedCount = await crawlKeywordDirectlyInBrowser(kw || '마케팅');
      onFilterChanged();
      const matchedNow =
        (appData.jobs || []).filter(x => matchesSearchAndFilter(x, false)).length +
        (appData.albas || []).filter(x => matchesSearchAndFilter(x, false)).length +
        (appData.freelances || []).filter(x => matchesSearchAndFilter(x, false)).length +
        (appData.contests || []).filter(x => matchesSearchAndFilter(x, false)).length;
      showToast(`'${kw || '전체'}' 수집 완료 (신규 ${addedCount}건 · 활성 ${matchedNow}건)`);
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = orig;
    }
  }
}

function addNewCustomSitePrompt() {
  openInputDialog({
    title: '사이트 추가',
    message: '모니터링할 사이트 이름을 입력하세요.',
    placeholder: '예: 크몽, 클래스101, 매드타임즈',
    onSubmit: (name) => {
      const cleanName = name.trim();
      if (!cleanName) return;
      openInputDialog({
        title: '사이트 URL 입력',
        message: `'${cleanName}'의 URL을 입력하세요.`,
        placeholder: 'https://...',
        defaultValue: 'https://',
        onSubmit: (url) => {
          const cleanUrl = url.trim();
          if (!cleanUrl) return;
          appData.sites = appData.sites || [];
          appData.sites.unshift({
            id: 'SITE-' + Date.now(),
            category: '사용자 추가',
            name: cleanName,
            url: cleanUrl,
            status: '실시간 연동',
            dailyNew: '상시 모니터링',
            cashcowType: '신규 캐시카우'
          });
          populateSiteFilterOptions();
          onFilterChanged();
          showToast(`${cleanName} 사이트가 추가되었습니다.`);
        }
      });
    }
  });
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toastNotification');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3400);
}

// ============================================================================
// 15. Dooray 일정·프로젝트 허브 & 커리어 연동
// ============================================================================
let doorayOverview = null;
let doorayLoading = false;
let doorayError = '';
let doorayProjectFilter = 'ALL';
let doorayIncludeClosed = false;
let doorayWarRoomOnly = false;

const FINANCE_STORAGE_KEY = 'MOONPD_FINANCE_RUNWAY_V1';
const DEFAULT_FINANCE_STATE = {
  monthlyFixedCost: 250,
  cashBuffer: 500,
  monthlySideIncome: 80,
  targetExitDate: '2026-12-21',
  payslips: [],
  updatedAt: ''
};

let financeState = loadFinanceState();
let financeSyncedOnce = false;
let financeSyncing = false;

function loadFinanceState() {
  try {
    const raw = localStorage.getItem(FINANCE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          ...DEFAULT_FINANCE_STATE,
          ...parsed,
          payslips: Array.isArray(parsed.payslips) ? parsed.payslips : []
        };
      }
    }
  } catch (e) {}
  return { ...DEFAULT_FINANCE_STATE };
}

function persistFinanceStateLocal(patch) {
  financeState = {
    ...financeState,
    ...patch,
    updatedAt: new Date().toLocaleString()
  };
  try {
    localStorage.setItem(FINANCE_STORAGE_KEY, JSON.stringify(financeState));
  } catch (e) {}
}

async function pullFinanceFromGoogleSheets(showFeedback = false) {
  const url = getSheetsWebAppUrl();
  if (!url) return false;
  financeSyncedOnce = true;
  try {
    const sep = url.includes('?') ? '&' : '?';
    const res = await fetch(`${url}${sep}action=getFinance&t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data || !data.ok) throw new Error(data?.error || '응답 형식 오류');
    if (data.finance && typeof data.finance === 'object') {
      financeState = {
        ...DEFAULT_FINANCE_STATE,
        ...data.finance,
        payslips: Array.isArray(data.finance.payslips) ? data.finance.payslips : (financeState.payslips || [])
      };
      try {
        localStorage.setItem(FINANCE_STORAGE_KEY, JSON.stringify(financeState));
      } catch (e) {}
      if (currentTab === 'life_hub') renderActiveTab();
    }
    if (showFeedback) showToast('Google Sheets에서 재무 런웨이 데이터를 불러왔습니다.');
    return true;
  } catch (err) {
    if (showFeedback) showToast(`재무 런웨이 동기화 실패: ${err.message}`);
    return false;
  }
}

async function pushFinanceToGoogleSheets() {
  const url = getSheetsWebAppUrl();
  if (!url) return false;
  financeSyncing = true;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'saveFinance',
        finance: financeState
      })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data || !data.ok) throw new Error(data?.error || '저장 실패');
    return true;
  } finally {
    financeSyncing = false;
  }
}

function getFinanceMetrics(state = financeState) {
  const fixed = Math.max(0, Number(state.monthlyFixedCost) || 0);
  const buffer = Math.max(0, Number(state.cashBuffer) || 0);
  const side = Math.max(0, Number(state.monthlySideIncome) || 0);
  const freedomIndex = Math.min(100, Math.round((side / Math.max(1, fixed)) * 100));
  const runwayText = side >= fixed
    ? '자립 달성 (무제한)'
    : `${(buffer / (fixed - side)).toFixed(1)}개월`;
  return { fixed, buffer, side, freedomIndex, runwayText };
}

function getTargetExitDDayLabel(dateStr) {
  const clean = String(dateStr || DEFAULT_FINANCE_STATE.targetExitDate).slice(0, 10);
  const target = new Date(`${clean}T00:00:00`);
  if (isNaN(target.getTime())) return 'D-30';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((target.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
  if (diffDays > 0) return `D-${diffDays}`;
  if (diffDays === 0) return 'D-Day';
  return `D+${Math.abs(diffDays)}`;
}

function onFinanceInputChanged() {
  const fixedEl = document.getElementById('finFixedCost');
  const bufEl = document.getElementById('finCashBuffer');
  const sideEl = document.getElementById('finSideIncome');
  const dateEl = document.getElementById('finTargetExitDate');
  const preview = {
    monthlyFixedCost: Number(fixedEl?.value ?? financeState.monthlyFixedCost) || 0,
    cashBuffer: Number(bufEl?.value ?? financeState.cashBuffer) || 0,
    monthlySideIncome: Number(sideEl?.value ?? financeState.monthlySideIncome) || 0,
    targetExitDate: dateEl?.value || financeState.targetExitDate
  };
  const m = getFinanceMetrics(preview);
  const idxEl = document.getElementById('finFreedomIndexValue');
  const barEl = document.getElementById('finFreedomBarFill');
  const runEl = document.getElementById('finRunwayValue');
  const ddayEl = document.getElementById('warroomDDayBadge');
  if (idxEl) idxEl.textContent = `${m.freedomIndex}%`;
  if (barEl) barEl.style.width = `${m.freedomIndex}%`;
  if (runEl) runEl.textContent = m.runwayText;
  if (ddayEl) ddayEl.textContent = getTargetExitDDayLabel(preview.targetExitDate);
}

async function saveFinanceRunwayFromInputs() {
  const fixed = Math.max(0, Number(document.getElementById('finFixedCost')?.value) || 0);
  const buffer = Math.max(0, Number(document.getElementById('finCashBuffer')?.value) || 0);
  const side = Math.max(0, Number(document.getElementById('finSideIncome')?.value) || 0);
  const targetExitDate = (document.getElementById('finTargetExitDate')?.value || DEFAULT_FINANCE_STATE.targetExitDate).slice(0, 10);

  persistFinanceStateLocal({
    monthlyFixedCost: fixed,
    cashBuffer: buffer,
    monthlySideIncome: side,
    targetExitDate
  });

  const url = getSheetsWebAppUrl();
  if (!url) {
    renderActiveTab();
    showToast('브라우저에 저장되었습니다. (Sheets 동기화 URL 미설정)');
    return;
  }
  try {
    await pushFinanceToGoogleSheets();
    renderActiveTab();
    showToast('재무 런웨이가 로컬 및 Google Sheets에 동기화되었습니다.');
  } catch (err) {
    renderActiveTab();
    showToast(`로컬 저장 완료 (Sheets 동기화 실패: ${err.message})`);
  }
}

function toggleDoorayWarRoomOnly() {
  doorayWarRoomOnly = !doorayWarRoomOnly;
  renderActiveTab();
}

async function fetchDoorayOverview(showFeedback = false) {
  if (!HAS_BACKEND_API) return null;
  if (doorayLoading) return doorayOverview;
  doorayLoading = true;
  doorayError = '';
  if (currentTab === 'life_hub') renderActiveTab();
  try {
    const res = await fetch(`/api/dooray/overview?t=${Date.now()}`, { cache: 'no-store' });
    const data = await res.json();
    if (!res.ok || data.ok === false) {
      throw new Error(data.message || `HTTP ${res.status}`);
    }
    doorayOverview = data;
    if (showFeedback) showToast('Dooray 일정 및 프로젝트 데이터를 새로고침했습니다.');
    return data;
  } catch (err) {
    doorayError = err.message || 'Dooray 연동 오류';
    if (showFeedback) showToast(`Dooray 불러오기 실패: ${doorayError}`);
    return null;
  } finally {
    doorayLoading = false;
    if (currentTab === 'life_hub') renderActiveTab();
  }
}

function setDoorayProjectFilter(projCode) {
  doorayProjectFilter = projCode;
  renderActiveTab();
}

function toggleDoorayIncludeClosed() {
  doorayIncludeClosed = !doorayIncludeClosed;
  renderActiveTab();
}

function closeDoorayModal() {
  document.getElementById('doorayModal')?.classList.remove('open');
}

function formatDoorayDateBadge(isoStr) {
  if (!isoStr) return { label: '-', isToday: false };
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return { label: String(isoStr).slice(5, 10), isToday: false };
  const now = new Date();
  const isToday = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return { label: isToday ? '오늘' : `${mm}.${dd} (${weekdays[d.getDay()]})`, isToday };
}

function formatDoorayEventTime(ev) {
  if (ev.wholeDayFlag) return '종일';
  const s = ev.startedAt ? new Date(ev.startedAt) : null;
  const e = ev.endedAt ? new Date(ev.endedAt) : null;
  if (!s || isNaN(s.getTime())) return '시간 미정';
  const fmt = (dt) => `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
  return (e && !isNaN(e.getTime())) ? `${fmt(s)} ~ ${fmt(e)}` : fmt(s);
}

function getDoorayProjectClass(code) {
  const upper = String(code || '').toUpperCase();
  if (upper === 'XLUN') return 'proj-xlun';
  if (upper === 'SUNGHO') return 'proj-sungho';
  return 'proj-other';
}

function getDoorayWorkflowLabel(wf) {
  if (wf === 'closed') return '완료';
  if (wf === 'working') return '진행중';
  return '등록';
}

function renderDoorayGanttHtml(tasks) {
  const dayMs = 24 * 60 * 60 * 1000;
  const todayMid = new Date();
  todayMid.setHours(0, 0, 0, 0);
  const winStart = todayMid.getTime() - 7 * dayMs;
  const winEnd = todayMid.getTime() + 21 * dayMs;
  const totalSpan = winEnd - winStart;

  const fmtShort = (ms) => {
    const d = new Date(ms);
    return `${d.getMonth() + 1}/${d.getDate()}`;
  };

  if (!tasks.length) {
    return `<div class="one-liner" style="-webkit-line-clamp:unset;">표시할 프로젝트 업무가 없습니다.</div>`;
  }

  const rowsHtml = tasks.slice(0, 30).map(t => {
    const createdMs = t.createdAt ? new Date(t.createdAt).getTime() : todayMid.getTime();
    const startRaw = isNaN(createdMs) ? todayMid.getTime() : createdMs;
    const dueMs = t.dueDate ? new Date(t.dueDate).getTime() : (startRaw + 3 * dayMs);
    const endRaw = isNaN(dueMs) ? (startRaw + 3 * dayMs) : Math.max(dueMs, startRaw + dayMs);

    const clampedStart = Math.max(winStart, Math.min(winEnd - dayMs, startRaw));
    const clampedEnd = Math.min(winEnd, Math.max(clampedStart + dayMs, endRaw));
    const leftPct = ((clampedStart - winStart) / totalSpan) * 100;
    const widthPct = Math.max(3.5, ((clampedEnd - clampedStart) / totalSpan) * 100);

    const projClass = getDoorayProjectClass(t.projectCode);
    const wfClass = `wf-${t.workflowClass || 'registered'}`;
    const safeProjId = escapeJsSingleQuoteAttr(t.projectId || '');
    const safePostId = escapeJsSingleQuoteAttr(t.id || '');
    const safeDue = escapeJsSingleQuoteAttr(t.dueDate ? String(t.dueDate).slice(0, 10) : '');
    const safeSubj = escapeJsSingleQuoteAttr(t.subject || '');
    const onBarClick = t.workflowClass !== 'closed'
      ? `dooraySetTaskDone('${safeProjId}', '${safePostId}')`
      : `openEditDoorayDueDateModal('${safeProjId}', '${safePostId}', '${safeDue}', '${safeSubj}')`;
    const tooltip = `[${t.projectCode || 'PRJ'}] ${t.subject || ''} (${getDoorayWorkflowLabel(t.workflowClass)}${t.dueDate ? ' · 마감 ' + String(t.dueDate).slice(0, 10) : ''})`;

    return `
      <div class="gantt-row">
        <div class="gantt-label" title="${escapeHtml(tooltip)}">
          <span class="badge-site" style="flex-shrink:0;">${escapeHtml(t.projectCode || 'PRJ')}</span>
          <span style="overflow:hidden;text-overflow:ellipsis;">${escapeHtml(t.subject || '(제목 없음)')}</span>
        </div>
        <div class="gantt-track">
          <div class="gantt-today-line" style="left:25%;" title="오늘"></div>
          <div
            class="gantt-bar ${projClass} ${wfClass}"
            style="left:${leftPct.toFixed(2)}%;width:${widthPct.toFixed(2)}%;"
            title="${escapeHtml(tooltip)} — 클릭 시 ${t.workflowClass !== 'closed' ? '완료 처리' : '마감일 수정'}"
            onclick="${onBarClick}"
          ></div>
        </div>
      </div>
    `;
  }).join('');

  return `
    <div class="gantt-wrap">
      <div class="gantt-inner">
        <div class="gantt-header">
          <span>업무 (${tasks.length}건)</span>
          <div class="gantt-ruler">
            <span>${fmtShort(winStart)} (-7d)</span>
            <span style="color:#fda4af;font-weight:600;">오늘 (${fmtShort(todayMid.getTime())})</span>
            <span>${fmtShort(todayMid.getTime() + 7 * dayMs)} (+7d)</span>
            <span>${fmtShort(winEnd)} (+21d)</span>
          </div>
        </div>
        <div class="gantt-rows">${rowsHtml}</div>
      </div>
    </div>
  `;
}

function renderFinanceAndWarRoomHtml(allTasks) {
  const warRoomTasks = (allTasks || []).filter(t => String(t.subject || '').includes('[D-30 워룸'));
  const warRoomClosed = warRoomTasks.filter(t => t.workflowClass === 'closed').length;
  const ddayLabel = getTargetExitDDayLabel(financeState.targetExitDate);
  const metrics = getFinanceMetrics(financeState);
  const payslips = Array.isArray(financeState.payslips) ? financeState.payslips : [];

  const payslipsHtml = payslips.length ? `
    <div style="margin-top:12px;">
      <div style="font-size:12px;color:var(--text-muted);font-weight:500;">최근 급여 실수령 내역 (회사 PC 동기화)</div>
      <div class="finance-payslip-list">
        ${payslips.slice(0, 6).map(p => {
          const ym = p.month || p.ym || p.period || p.date || '-';
          const rawNet = p.netPay ?? p.amount ?? p.net ?? '-';
          const netLabel = typeof rawNet === 'number' ? `${rawNet.toLocaleString()}원` : String(rawNet);
          return `<span class="finance-payslip-chip num">${escapeHtml(ym)} / <strong>${escapeHtml(netLabel)}</strong></span>`;
        }).join('')}
      </div>
    </div>
  ` : '';

  return `
    <div class="warroom-banner">
      <div class="warroom-banner-left">
        <span id="warroomDDayBadge" class="warroom-dday-badge num">${escapeHtml(ddayLabel)}</span>
        <div>
          <div style="font-size:14px;font-weight:600;color:var(--text-main);">D-30 엑싯 워룸 & 독립 준비</div>
          <div style="font-size:12px;color:var(--text-sub);margin-top:2px;" class="num">
            목표 독립일 ${escapeHtml(String(financeState.targetExitDate || '2026-12-21').slice(0, 10))} · 워룸 미션 <strong>${warRoomClosed}/${warRoomTasks.length}</strong>건 완료
          </div>
        </div>
      </div>
      <div class="hub-action-group">
        <button type="button" class="btn btn-outline btn-sm ${doorayWarRoomOnly ? 'btn-toggle-active' : ''}" onclick="toggleDoorayWarRoomOnly()">
          ${doorayWarRoomOnly ? '워룸만 보기 ON' : '워룸만 보기'}
        </button>
      </div>
    </div>

    <div class="panel-card" style="margin-bottom:16px;">
      <h3>
        <span>재무 & 독립 런웨이 관제</span>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          ${financeState.updatedAt ? `<span class="chip num">저장: ${escapeHtml(financeState.updatedAt)}</span>` : ''}
          <button type="button" class="btn btn-primary btn-sm" onclick="saveFinanceRunwayFromInputs()">
            ${icon('cloud', 13)} 저장 (Sheets 동기화)
          </button>
        </div>
      </h3>

      <div class="finance-inputs-grid">
        <label class="field-label">월 고정 생활비 (만원)
          <input type="number" id="finFixedCost" class="field-input num" min="0" value="${escapeHtml(metrics.fixed)}" oninput="onFinanceInputChanged()" />
        </label>
        <label class="field-label">현재 현금 버퍼 (만원)
          <input type="number" id="finCashBuffer" class="field-input num" min="0" value="${escapeHtml(metrics.buffer)}" oninput="onFinanceInputChanged()" />
        </label>
        <label class="field-label">월 부업·외주 수익 (만원)
          <input type="number" id="finSideIncome" class="field-input num" min="0" value="${escapeHtml(metrics.side)}" oninput="onFinanceInputChanged()" />
        </label>
        <label class="field-label">목표 독립일
          <input type="date" id="finTargetExitDate" class="field-input num" value="${escapeHtml(String(financeState.targetExitDate || '2026-12-21').slice(0, 10))}" oninput="onFinanceInputChanged()" />
        </label>
      </div>

      <div class="finance-kpi-grid">
        <div class="finance-kpi-tile">
          <div class="finance-kpi-label">독립 가능 지수 (부업수익 ÷ 고정생활비)</div>
          <div class="finance-kpi-value num" id="finFreedomIndexValue">${metrics.freedomIndex}%</div>
          <div class="bar-row" style="margin-top:8px;">
            <div class="bar-track"><div class="bar-fill" id="finFreedomBarFill" style="width:${metrics.freedomIndex}%"></div></div>
          </div>
        </div>
        <div class="finance-kpi-tile">
          <div class="finance-kpi-label">생존 런웨이 (현금 버퍼 기준)</div>
          <div class="finance-kpi-value num" id="finRunwayValue">${escapeHtml(metrics.runwayText)}</div>
          <div style="font-size:11.5px;color:var(--text-muted);margin-top:6px;">고정비 대비 월 부업·외주 현금흐름 반영</div>
        </div>
      </div>

      ${payslipsHtml}
    </div>
  `;
}

function renderLifeHubTab(area) {
  const projects = doorayOverview?.projects || [];
  const allTasks = doorayOverview?.tasks || [];
  const calendars = doorayOverview?.calendars || [];
  const allEvents = doorayOverview?.events || [];
  const financeAndWarRoomHtml = renderFinanceAndWarRoomHtml(allTasks);

  if (!HAS_BACKEND_API) {
    area.innerHTML = financeAndWarRoomHtml + `
      <div class="panel-card">
        <h3>
          <span>${icon('calendar', 15)} Dooray 일정·프로젝트 허브</span>
          <span class="status-chip">서버 연동 필요</span>
        </h3>
        <div class="one-liner" style="-webkit-line-clamp:unset;margin-top:8px;">
          Dooray 캘린더·프로젝트 조회 및 제어 기능은 보안상 <strong>Netlify 클라우드</strong> 또는 <strong>로컬 PC 서버(http://localhost:8090)</strong> 환경에서만 사용할 수 있습니다.
        </div>
      </div>
    `;
    return;
  }

  const filteredTasks = allTasks.filter(t => {
    if (!doorayIncludeClosed && t.workflowClass === 'closed') return false;
    if (doorayProjectFilter !== 'ALL' && String(t.projectCode || t.projectId) !== doorayProjectFilter) return false;
    if (doorayWarRoomOnly && !String(t.subject || '').includes('[D-30 워룸')) return false;
    return true;
  });

  const nowMid = new Date();
  nowMid.setHours(0, 0, 0, 0);
  const horizonMs = nowMid.getTime() + 14 * 24 * 60 * 60 * 1000;
  const calMap = new Map(calendars.map(c => [String(c.id), c.name]));

  const upcomingEvents = allEvents
    .filter(ev => {
      const s = ev.startedAt ? new Date(ev.startedAt).getTime() : NaN;
      const e = ev.endedAt ? new Date(ev.endedAt).getTime() : s;
      if (isNaN(s)) return false;
      return e >= nowMid.getTime() && s <= horizonMs;
    })
    .sort((a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime());

  const projectPillsHtml = [
    `<button type="button" class="cat-pill ${doorayProjectFilter === 'ALL' ? 'active' : ''}" onclick="setDoorayProjectFilter('ALL')">전체</button>`,
    ...projects.map(p => {
      const code = p.code || p.id;
      const safeCode = escapeJsSingleQuoteAttr(code);
      return `<button type="button" class="cat-pill ${doorayProjectFilter === code ? 'active' : ''}" onclick="setDoorayProjectFilter('${safeCode}')">${escapeHtml(code)}</button>`;
    })
  ].join('');

  area.innerHTML = financeAndWarRoomHtml + `
    <div class="panel-card" style="margin-bottom:16px;">
      <div class="hub-toolbar">
        <div class="hub-filter-group">
          <strong style="font-size:14px;font-weight:600;margin-right:6px;">${icon('calendar', 14)} Dooray 허브</strong>
          ${projectPillsHtml}
          <button type="button" class="cat-pill ${doorayWarRoomOnly ? 'active' : ''}" onclick="toggleDoorayWarRoomOnly()">워룸만 보기</button>
        </div>
        <div class="hub-action-group">
          <button type="button" class="btn btn-outline btn-sm ${doorayIncludeClosed ? 'btn-toggle-active' : ''}" onclick="toggleDoorayIncludeClosed()">
            ${doorayIncludeClosed ? '완료 포함 ON' : '완료 포함'}
          </button>
          <button type="button" class="btn btn-outline btn-sm" onclick="fetchDoorayOverview(true)" ${doorayLoading ? 'disabled' : ''}>
            ${icon('refresh', 13)} ${doorayLoading ? '동기화 중...' : '새로고침'}
          </button>
          <button type="button" class="btn btn-primary btn-sm" onclick="openNewDoorayTaskModal()">
            ${icon('plus', 13)} 업무 추가
          </button>
          <button type="button" class="btn btn-outline btn-sm" onclick="openNewDoorayEventModal()">
            ${icon('plus', 13)} 일정 추가
          </button>
        </div>
      </div>
      ${doorayError ? `<div class="val-row val-warn" style="margin-top:8px;"><span>Dooray 연동 오류: ${escapeHtml(doorayError)}</span></div>` : ''}
      ${doorayOverview?.member?.name ? `<div class="card-meta-line">연동 계정: <strong>${escapeHtml(doorayOverview.member.name)}</strong> · 프로젝트 ${projects.length}개 · 캘린더 ${calendars.length}개</div>` : ''}
    </div>

    <div class="hub-grid-2col">
      <div class="panel-card">
        <h3>
          <span>향후 14일 캘린더 일정</span>
          <span class="status-chip num">${upcomingEvents.length}건</span>
        </h3>
        <div class="hub-event-list" style="margin-top:10px;">
          ${upcomingEvents.length ? upcomingEvents.map(ev => {
            const dbadge = formatDoorayDateBadge(ev.startedAt);
            const calName = ev.calendarName || ev.calendar?.name || calMap.get(String(ev.calendarId || ev.calendar?.id || '')) || '캘린더';
            return `
              <div class="hub-event-row">
                <div class="hub-event-date ${dbadge.isToday ? 'is-today' : ''} num">${escapeHtml(dbadge.label)}</div>
                <div class="hub-event-info">
                  <div class="hub-event-subject">${escapeHtml(ev.subject || '(제목 없음)')}</div>
                  <div class="hub-event-meta">
                    <span class="badge-site">${escapeHtml(calName)}</span>
                    <span class="num">${escapeHtml(formatDoorayEventTime(ev))}</span>
                  </div>
                </div>
              </div>
            `;
          }).join('') : `<div class="one-liner" style="-webkit-line-clamp:unset;">향후 14일 내 예정된 일정이 없습니다.</div>`}
        </div>
      </div>

      <div class="panel-card">
        <h3>
          <span>프로젝트 타임라인 (28일 간트차트)</span>
          <span class="status-chip num">-7d ~ +21d</span>
        </h3>
        <div style="margin-top:10px;">
          ${renderDoorayGanttHtml(filteredTasks)}
        </div>
      </div>
    </div>

    <div class="panel-card">
      <h3>
        <span>업무 실행 보드</span>
        <span class="status-chip num">${filteredTasks.length}건</span>
      </h3>
      <div class="hub-task-list" style="margin-top:10px;">
        ${filteredTasks.length ? filteredTasks.map(t => {
          const isClosed = t.workflowClass === 'closed';
          const dueStr = t.dueDate ? String(t.dueDate).slice(0, 10) : '마감일 미지정';
          const safeProjId = escapeJsSingleQuoteAttr(t.projectId || '');
          const safePostId = escapeJsSingleQuoteAttr(t.id || '');
          const safeDue = escapeJsSingleQuoteAttr(t.dueDate ? String(t.dueDate).slice(0, 10) : '');
          const safeSubj = escapeJsSingleQuoteAttr(t.subject || '');
          return `
            <div class="hub-task-row ${isClosed ? 'is-closed' : ''}">
              <div class="hub-task-main">
                <div class="badge-group">
                  <span class="badge-site">${escapeHtml(t.projectCode || 'PRJ')}</span>
                  <span class="badge-match ${t.workflowClass === 'working' ? 'high' : ''}">${getDoorayWorkflowLabel(t.workflowClass)}</span>
                  <span class="chip num">마감: ${escapeHtml(dueStr)}</span>
                </div>
                <div class="hub-task-title">${escapeHtml(t.subject || '(제목 없음)')}</div>
              </div>
              <div class="hub-task-actions">
                ${!isClosed ? `<button type="button" class="btn btn-primary btn-sm" onclick="dooraySetTaskDone('${safeProjId}', '${safePostId}')">${icon('check', 13)} 완료</button>` : ''}
                <button type="button" class="btn btn-outline btn-sm" onclick="openEditDoorayDueDateModal('${safeProjId}', '${safePostId}', '${safeDue}', '${safeSubj}')">${icon('edit', 13)} 마감일</button>
              </div>
            </div>
          `;
        }).join('') : `<div class="one-liner" style="-webkit-line-clamp:unset;">조건에 해당하는 업무가 없습니다.</div>`}
      </div>
    </div>
  `;
}

async function dooraySetTaskDone(projectId, postId) {
  if (!HAS_BACKEND_API) return;
  try {
    const res = await fetch('/api/dooray/task', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'set-done', projectId, postId })
    });
    const data = await res.json();
    if (!res.ok || data.ok === false) throw new Error(data.message || '완료 처리 실패');
    showToast('Dooray 업무를 완료 처리했습니다.');
    await fetchDoorayOverview(false);
  } catch (err) {
    showToast(`Dooray 오류: ${err.message}`);
  }
}

function openEditDoorayDueDateModal(projectId, postId, currentDueDate, subject) {
  const modal = document.getElementById('doorayModal');
  const titleEl = document.getElementById('doorayModalTitle');
  const bodyEl = document.getElementById('doorayModalBody');
  const submitBtn = document.getElementById('doorayModalSubmitBtn');
  if (!modal || !bodyEl || !submitBtn) return;

  if (titleEl) titleEl.textContent = 'Dooray 업무 마감일 수정';
  bodyEl.innerHTML = `
    <div class="hub-form-stack">
      <div style="font-size:13px;color:var(--text-sub);">${escapeHtml(subject || '')}</div>
      <label class="field-label">마감일
        <input type="date" id="doorayEditDueInput" class="field-input" value="${escapeHtml(currentDueDate || '')}" />
      </label>
    </div>
  `;
  submitBtn.textContent = '마감일 저장';
  submitBtn.onclick = async () => {
    const val = document.getElementById('doorayEditDueInput')?.value || '';
    if (!val) {
      showToast('마감일을 선택해 주세요.');
      return;
    }
    submitBtn.disabled = true;
    try {
      const res = await fetch('/api/dooray/task', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update',
          projectId,
          postId,
          dueDate: `${val}T18:00:00+09:00`
        })
      });
      const data = await res.json();
      if (!res.ok || data.ok === false) throw new Error(data.message || '수정 실패');
      closeDoorayModal();
      showToast('Dooray 업무 마감일이 수정되었습니다.');
      await fetchDoorayOverview(false);
    } catch (err) {
      showToast(`수정 실패: ${err.message}`);
    } finally {
      submitBtn.disabled = false;
    }
  };
  modal.classList.add('open');
}

function openNewDoorayTaskModal() {
  const projects = doorayOverview?.projects || [];
  if (!projects.length) {
    showToast('프로젝트 목록을 먼저 불러오는 중입니다.');
    fetchDoorayOverview(false);
    return;
  }
  const modal = document.getElementById('doorayModal');
  const titleEl = document.getElementById('doorayModalTitle');
  const bodyEl = document.getElementById('doorayModalBody');
  const submitBtn = document.getElementById('doorayModalSubmitBtn');
  if (!modal || !bodyEl || !submitBtn) return;

  if (titleEl) titleEl.textContent = '새 Dooray 업무 등록';
  bodyEl.innerHTML = `
    <div class="hub-form-stack">
      <label class="field-label">프로젝트
        <select id="doorayNewTaskProj" class="field-input">
          ${projects.map(p => `<option value="${escapeHtml(p.id)}" ${String(p.code).toUpperCase() === 'XLUN' ? 'selected' : ''}>${escapeHtml(p.code || p.id)}</option>`).join('')}
        </select>
      </label>
      <label class="field-label">업무 제목
        <input type="text" id="doorayNewTaskSubject" class="field-input" placeholder="예: 포트폴리오 영상 수정 및 제출" />
      </label>
      <label class="field-label">마감일 (선택)
        <input type="date" id="doorayNewTaskDue" class="field-input" />
      </label>
      <label class="field-label">상세 메모 (선택)
        <textarea id="doorayNewTaskBody" class="field-input" style="min-height:80px;resize:vertical;" placeholder="업무 상세 내용을 입력하세요"></textarea>
      </label>
    </div>
  `;
  submitBtn.textContent = '업무 등록';
  submitBtn.onclick = async () => {
    const projectId = document.getElementById('doorayNewTaskProj')?.value || '';
    const subject = (document.getElementById('doorayNewTaskSubject')?.value || '').trim();
    const dueVal = document.getElementById('doorayNewTaskDue')?.value || '';
    const content = (document.getElementById('doorayNewTaskBody')?.value || '').trim();
    if (!projectId || !subject) {
      showToast('프로젝트와 업무 제목을 입력해 주세요.');
      return;
    }
    submitBtn.disabled = true;
    try {
      const payload = { action: 'create', projectId, subject, content: content || subject };
      if (dueVal) payload.dueDate = `${dueVal}T18:00:00+09:00`;
      const res = await fetch('/api/dooray/task', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || data.ok === false) throw new Error(data.message || '업무 등록 실패');
      closeDoorayModal();
      showToast('새 Dooray 업무가 등록되었습니다.');
      await fetchDoorayOverview(false);
    } catch (err) {
      showToast(`업무 등록 실패: ${err.message}`);
    } finally {
      submitBtn.disabled = false;
    }
  };
  modal.classList.add('open');
}

function openNewDoorayEventModal() {
  const calendars = doorayOverview?.calendars || [];
  const modal = document.getElementById('doorayModal');
  const titleEl = document.getElementById('doorayModalTitle');
  const bodyEl = document.getElementById('doorayModalBody');
  const submitBtn = document.getElementById('doorayModalSubmitBtn');
  if (!modal || !bodyEl || !submitBtn) return;

  const todayIso = new Date().toISOString().slice(0, 10);
  if (titleEl) titleEl.textContent = '새 Dooray 캘린더 일정 등록';
  bodyEl.innerHTML = `
    <div class="hub-form-stack">
      ${calendars.length ? `
        <label class="field-label">캘린더
          <select id="doorayNewEvCal" class="field-input">
            ${calendars.map(c => `<option value="${escapeHtml(c.id)}" ${(c.name || '').toLowerCase().includes('xlun') || c.type === 'private' ? 'selected' : ''}>${escapeHtml(c.name || c.id)}</option>`).join('')}
          </select>
        </label>
      ` : ''}
      <label class="field-label">일정 제목
        <input type="text" id="doorayNewEvSubject" class="field-input" placeholder="예: 면접 미팅 / 외주 미팅" />
      </label>
      <label class="field-label">날짜
        <input type="date" id="doorayNewEvDate" class="field-input" value="${todayIso}" />
      </label>
      <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--text-sub);cursor:pointer;">
        <input type="checkbox" id="doorayNewEvWholeDay" checked onchange="document.getElementById('doorayNewEvTimeRow').style.display=this.checked?'none':'grid';" />
        종일 일정
      </label>
      <div id="doorayNewEvTimeRow" style="display:none;grid-template-columns:1fr 1fr;gap:8px;">
        <label class="field-label">시작 시간 <input type="time" id="doorayNewEvStart" class="field-input" value="10:00" /></label>
        <label class="field-label">종료 시간 <input type="time" id="doorayNewEvEnd" class="field-input" value="11:00" /></label>
      </div>
      <label class="field-label">메모 (선택)
        <textarea id="doorayNewEvBody" class="field-input" style="min-height:68px;resize:vertical;"></textarea>
      </label>
    </div>
  `;
  submitBtn.textContent = '일정 등록';
  submitBtn.onclick = async () => {
    const calendarId = document.getElementById('doorayNewEvCal')?.value || '';
    const subject = (document.getElementById('doorayNewEvSubject')?.value || '').trim();
    const dateVal = document.getElementById('doorayNewEvDate')?.value || '';
    const wholeDayFlag = Boolean(document.getElementById('doorayNewEvWholeDay')?.checked);
    const startT = document.getElementById('doorayNewEvStart')?.value || '10:00';
    const endT = document.getElementById('doorayNewEvEnd')?.value || '11:00';
    const content = (document.getElementById('doorayNewEvBody')?.value || '').trim();

    if (!subject || !dateVal) {
      showToast('일정 제목과 날짜를 입력해 주세요.');
      return;
    }
    const startedAt = wholeDayFlag ? `${dateVal}T00:00:00+09:00` : `${dateVal}T${startT}:00+09:00`;
    const endedAt = wholeDayFlag ? `${dateVal}T23:59:59+09:00` : `${dateVal}T${endT}:00+09:00`;

    submitBtn.disabled = true;
    try {
      const payload = { subject, startedAt, endedAt, wholeDayFlag, content };
      if (calendarId) payload.calendarId = calendarId;
      const res = await fetch('/api/dooray/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || data.ok === false) throw new Error(data.message || '일정 등록 실패');
      closeDoorayModal();
      showToast('새 Dooray 캘린더 일정이 등록되었습니다.');
      await fetchDoorayOverview(false);
    } catch (err) {
      showToast(`일정 등록 실패: ${err.message}`);
    } finally {
      submitBtn.disabled = false;
    }
  };
  modal.classList.add('open');
}

async function sendItemToDooray(itemId) {
  if (!HAS_BACKEND_API) {
    showToast('Dooray 전송은 Netlify 클라우드 또는 로컬 PC 서버(http://localhost:8090)에서 지원됩니다.');
    return;
  }
  const item = findItemById(itemId);
  if (!item) return;

  showToast('Dooray로 공고 전송 중...');
  try {
    const overview = doorayOverview || await fetchDoorayOverview(false);
    const projects = overview?.projects || [];
    const calendars = overview?.calendars || [];
    const targetProj = projects.find(p => String(p.code || '').toUpperCase() === 'XLUN') || projects[0];
    if (!targetProj) throw new Error('연동된 Dooray 프로젝트가 없습니다.');

    const sched = getScheduleMeta(item);
    let dueDateStr = '';
    if (item.deadlineDate && item.deadlineDate !== '2099-12-31' && /^\d{4}-\d{2}-\d{2}/.test(item.deadlineDate)) {
      dueDateStr = item.deadlineDate.slice(0, 10);
    } else if (!sched.isExpired && sched.dDaySort >= 0 && sched.dDaySort <= 90) {
      const d = new Date();
      d.setDate(d.getDate() + sched.dDaySort);
      dueDateStr = d.toISOString().slice(0, 10);
    }

    const org = item.company || item.organizer || item.client || item.site || '';
    const subject = `[${item.site || item.category || '공고'}] ${org ? org + ' — ' : ''}${item.title}`;
    const content = [
      `• 출처: ${item.site || item.category || '-'}`,
      `• 기관/기업: ${org || '-'}`,
      `• 지원기간: ${sched.applyPeriod}`,
      `• 원문 URL: ${item.url || '-'}`,
      `• 요약: ${item.jdSummary || item.summary || item.requestDetail || '-'}`
    ].join('\n');

    const taskPayload = {
      action: 'create',
      projectId: targetProj.id,
      subject,
      content
    };
    if (dueDateStr) taskPayload.dueDate = `${dueDateStr}T18:00:00+09:00`;

    const taskRes = await fetch('/api/dooray/task', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(taskPayload)
    });
    const taskOut = await taskRes.json();
    if (!taskRes.ok || taskOut.ok === false) throw new Error(taskOut.message || '업무 생성 실패');

    let eventCreated = false;
    if (dueDateStr) {
      const targetCal = calendars.find(c => (c.name || '').toLowerCase().includes('xlun'))
        || calendars.find(c => c.type === 'private')
        || calendars[0];
      const evPayload = {
        subject: `[지원마감] ${org ? org + ' — ' : ''}${item.title}`,
        startedAt: `${dueDateStr}T00:00:00+09:00`,
        endedAt: `${dueDateStr}T23:59:59+09:00`,
        wholeDayFlag: true,
        content
      };
      if (targetCal) evPayload.calendarId = targetCal.id;
      const evRes = await fetch('/api/dooray/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(evPayload)
      });
      if (evRes.ok) eventCreated = true;
    }

    showToast(eventCreated
      ? `[${targetProj.code || 'XLUN'}] 업무 및 마감일 캘린더 일정이 등록되었습니다.`
      : `[${targetProj.code || 'XLUN'}] Dooray 업무로 등록되었습니다.`);
    fetchDoorayOverview(false);
  } catch (err) {
    showToast(`Dooray 전송 실패: ${err.message}`);
  }
}


// ============================================================================
// 14. 4대 트랙(TRK-01~04) 할 일 DB & 3D 화성 기지 실시간 인터랙션 브릿지
// ============================================================================
const MARS_TASKS_STORAGE_KEY = 'moonpd_mars_tracks_v1';

const MARS_TRACK_META = {
  'TRK-01': {
    id: 'TRK-01',
    name: '핵심업무',
    structure: '풍력 발전기 (x3)',
    accent: '#38bdf8',
    effectLabel: '완료율 ↑ → 풍력 발전기 회전 속도 가속',
    telemetryText: (rate) => `로터 회전 출력 ${Math.round(18 + rate * 82)} RPM · 발전기 ${rate >= 0.66 ? '최대 가동' : '안정 가동'}`,
  },
  'TRK-02': {
    id: 'TRK-02',
    name: '일상루틴',
    structure: '탐사 로버 (x2)',
    accent: '#fde047',
    effectLabel: '루틴 체크 → 로버 헤드라이트 점등 & 순찰 활성화',
    telemetryText: (rate) =>
      rate > 0
        ? `헤드라이트 ON · 외곽 섹터 순찰 속도 ${Math.round(rate * 100)}%`
        : '헤드라이트 대기 · 루틴 체크 시 탐사 로버 출동',
  },
  'TRK-03': {
    id: 'TRK-03',
    name: '미래자산·이직',
    structure: '중앙 지오데식 돔',
    accent: '#ff9f0a',
    effectLabel: '완료 시 → 돔 창문 앰버 조명 점등 & XP 파티클 상승',
    telemetryText: (rate, completed) => `앰버 코어 출력 ${Math.round(rate * 100)}% · 누적 +${completed * 120} XP`,
  },
  'TRK-04': {
    id: 'TRK-04',
    name: '건강·라이프',
    structure: '거주 모듈 (x3)',
    accent: '#10b981',
    effectLabel: '완료 시 → 거주 모듈 에메랄드/시안 생명유지 조명 점등',
    telemetryText: (rate) => `생명유지 조명 ${rate > 0 ? 'ON' : 'STANDBY'} · O₂ 바이탈 ${Math.round(62 + rate * 38)}%`,
  },
};

const DEFAULT_MARS_TASKS = [
  { id: 'mt-101', track: 'TRK-01', title: 'XLUN 핵심 프로젝트 주간 마일스톤 정리', done: true },
  { id: 'mt-102', track: 'TRK-01', title: '영상/콘텐츠 기획안 및 레퍼런스 시트 업데이트', done: false },
  { id: 'mt-103', track: 'TRK-01', title: 'Dooray 업무 마감일 동기화 및 리스크 점검', done: false },
  { id: 'mt-201', track: 'TRK-02', title: '오전 15분 시장 트렌드·신규 공고 스캔 루틴', done: true },
  { id: 'mt-202', track: 'TRK-02', title: '데스크 정리 & 집중 블록(90분) 완료', done: false },
  { id: 'mt-203', track: 'TRK-02', title: '퇴근 전 내일 우선순위 Top 3 기록', done: false },
  { id: 'mt-301', track: 'TRK-03', title: '관심 정규직/외주 공고 합격진단 및 지원서 커스텀', done: true },
  { id: 'mt-302', track: 'TRK-03', title: '포트폴리오 숏폼/16:9 대표 릴 최신화', done: false },
  { id: 'mt-303', track: 'TRK-03', title: '월간 재무 런웨이·캐시카우 파이프라인 점검', done: false },
  { id: 'mt-401', track: 'TRK-04', title: '30분 유산소/스트레칭으로 컨디션 회복', done: true },
  { id: 'mt-402', track: 'TRK-04', title: '오늘의 성찰 로그 3줄 작성', done: false },
  { id: 'mt-403', track: 'TRK-04', title: '수분 2L 섭취 & 자정 전 수면 준비', done: false },
];

let marsTasks = loadMarsTasks();
let activeMarsTrackFilter = 'ALL';
let marsScreensaverClockTimer = null;

function loadMarsTasks() {
  try {
    const raw = localStorage.getItem(MARS_TASKS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {}
  return DEFAULT_MARS_TASKS.map((t) => ({ ...t }));
}

function saveMarsTasks() {
  try {
    localStorage.setItem(MARS_TASKS_STORAGE_KEY, JSON.stringify(marsTasks));
  } catch (e) {}
}

function computeMarsTrackState() {
  const state = {};
  Object.keys(MARS_TRACK_META).forEach((trkId) => {
    const list = marsTasks.filter((t) => t.track === trkId);
    const total = list.length;
    const completed = list.filter((t) => t.done).length;
    const rate = total > 0 ? completed / total : 0;
    state[trkId] = {
      ...MARS_TRACK_META[trkId],
      completed,
      total,
      rate,
    };
  });
  return state;
}

const ASTRO_STATIONS = {
  'TRK-01': { title: '풍력 발전소 · 핵심업무', icon: '⚡', accent: '#38bdf8', tab: 'missions', track: 'TRK-01' },
  'TRK-02': { title: '탐사 로버 · 일상루틴', icon: '🚙', accent: '#fde047', tab: 'missions', track: 'TRK-02' },
  'TRK-03': { title: '중앙 본부 돔 · 미래자산·이직', icon: '🏛️', accent: '#ff9f0a', tab: 'missions', track: 'TRK-03' },
  'TRK-04': { title: '생명유지 모듈 · 건강·라이프', icon: '💚', accent: '#10b981', tab: 'missions', track: 'TRK-04' },
  radar_jobs: { title: '기회 레이더 · 채용·외주·공모', icon: '📡', accent: '#60a5fa', tab: 'career', track: null },
  research_lab: { title: 'AI 연구실 · 직군분석·이력서', icon: '🧪', accent: '#a78bfa', tab: 'career_analysis', track: null },
  warroom_hub: { title: '워룸 관제탑 · 일정·재무 런웨이', icon: '🗓️', accent: '#fb7185', tab: 'life_hub', track: null },
};

let activeAstroStation = null;

function computeAstroneerStats(tracks) {
  const doneCnt = marsTasks.filter((t) => t.done).length;
  const savedCnt = Object.keys(savedCategoryMap || {}).length;
  const bytes = doneCnt * 120 + savedCnt * 40;
  const powerKw = Math.round(18 + (tracks['TRK-01']?.rate || 0) * 82);
  const oxygenPct = Math.round(62 + (tracks['TRK-04']?.rate || 0) * 38);
  const totalJobs =
    (appData?.jobs?.length || 0) +
    (appData?.albas?.length || 0) +
    (appData?.freelances?.length || 0) +
    (appData?.contests?.length || 0);

  let level = 1;
  let levelTitle = '착륙 전초기지';
  if (bytes >= 1080) {
    level = 4;
    levelTitle = '문대표 2막 사령부';
  } else if (bytes >= 720) {
    level = 3;
    levelTitle = '자립 콜로니';
  } else if (bytes >= 360) {
    level = 2;
    levelTitle = '개척 전초기지';
  }

  return { level, levelTitle, bytes, powerKw, oxygenPct, totalJobs, savedJobs: savedCnt };
}

function syncMarsDioramaState() {
  const tracks = computeMarsTrackState();
  const stats = computeAstroneerStats(tracks);
  const gameState = { tracks, stats };
  window.__MARS_TRACK_STATE__ = tracks;
  window.__MARS_GAME_STATE__ = gameState;
  window.dispatchEvent(new CustomEvent('mars:game-updated', { detail: gameState }));

  const mapIds = {
    'TRK-01': 'marsTeleTrk1',
    'TRK-02': 'marsTeleTrk2',
    'TRK-03': 'marsTeleTrk3',
    'TRK-04': 'marsTeleTrk4',
  };
  Object.entries(mapIds).forEach(([trkId, elId]) => {
    const el = document.getElementById(elId);
    if (el) el.textContent = `${Math.round((tracks[trkId]?.rate || 0) * 100)}%`;
  });

  const levelEl = document.getElementById('astroLevelBadge');
  if (levelEl) levelEl.textContent = `LV.${stats.level} ${stats.levelTitle}`;
  const powerEl = document.getElementById('astroPowerVal');
  if (powerEl) powerEl.textContent = `${stats.powerKw} kW`;
  const o2El = document.getElementById('astroO2Val');
  if (o2El) o2El.textContent = `${stats.oxygenPct}%`;
  const bytesEl = document.getElementById('astroBytesVal');
  if (bytesEl) bytesEl.textContent = `${stats.bytes} B`;
  const radarEl = document.getElementById('astroRadarCount');
  if (radarEl) radarEl.textContent = stats.totalJobs > 0 ? `${stats.totalJobs}` : '0';

  const tabCountEl = document.getElementById('tabCountMissions');
  if (tabCountEl) {
    const doneCnt = marsTasks.filter((t) => t.done).length;
    tabCountEl.textContent = `${doneCnt}/${marsTasks.length}`;
  }

  document.querySelectorAll('.astro-dock-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.station === activeAstroStation);
  });
}

function setMarsScreensaverMode(active) {
  window.__MARS_SCREENSAVER_MODE__ = Boolean(active);
  window.dispatchEvent(new CustomEvent('mars:screensaver', { detail: { active: Boolean(active) } }));
  if (active) {
    updateMarsScreensaverClock();
    if (!marsScreensaverClockTimer) {
      marsScreensaverClockTimer = setInterval(updateMarsScreensaverClock, 1000);
    }
  } else if (marsScreensaverClockTimer) {
    clearInterval(marsScreensaverClockTimer);
    marsScreensaverClockTimer = null;
  }
}

function updateMarsScreensaverClock() {
  const clockEl = document.getElementById('marsScreensaverClock');
  const dateEl = document.getElementById('marsScreensaverDate');
  const now = new Date();
  const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
  if (dateEl) {
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const day = weekdays[now.getDay()];
    dateEl.textContent = `${yyyy}.${mm}.${dd} (${day})`;
  }
  if (clockEl) {
    const hh = String(now.getHours()).padStart(2, '0');
    const mi = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    clockEl.textContent = `${hh}:${mi}:${ss}`;
  }
}

function secretQuickAdminUnlock(event) {
  if (event) event.stopPropagation();
  if (typeof playAstroSfx === 'function') playAstroSfx('station');
  unlockAppSession('andymun');
}

function resetMarsCamera() {
  closeMarsStationDrawer(true);
  window.dispatchEvent(new CustomEvent('mars:reset-camera'));
}

function openAuthCoverFromScreensaver() {
  const cover = document.getElementById('authCoverScreen');
  const ssHud = document.getElementById('marsScreensaverHud');
  if (ssHud) ssHud.style.display = 'none';
  if (cover) cover.style.display = 'flex';
  const idInput = document.getElementById('loginUserId');
  if (idInput) idInput.focus();
}

function enterMarsScreensaverFromCover() {
  const cover = document.getElementById('authCoverScreen');
  const ssHud = document.getElementById('marsScreensaverHud');
  const ssReason = document.getElementById('marsScreensaverReason');
  if (cover) cover.style.display = 'none';
  if (ssHud) ssHud.style.display = 'flex';
  if (ssReason) ssReason.textContent = '3D Sector Twin Simulation · 대기 모드 (인증 버튼으로 로그인)';
  setMarsScreensaverMode(true);
}

function closeMarsStructurePopup() {
  // Legacy no-op kept for backward compatibility
}

window.openMarsStation = function openMarsStation(stationId, from3D = false) {
  const cfg = ASTRO_STATIONS[stationId];
  if (!cfg) return;
  activeAstroStation = stationId;

  const split = document.getElementById('workspaceSplit');
  const shell = document.getElementById('mainAppShell');
  const titleEl = document.getElementById('astroDrawerTitle');
  const iconEl = document.getElementById('astroDrawerIcon');

  if (shell) shell.style.display = 'flex';
  if (split) split.classList.add('is-drawer-open');
  if (titleEl) titleEl.textContent = cfg.title;
  if (iconEl) {
    iconEl.textContent = cfg.icon;
    iconEl.style.background = `linear-gradient(145deg, ${cfg.accent}, #1e293b)`;
  }

  if (cfg.track) {
    activeMarsTrackFilter = cfg.track;
  }

  if (currentTab !== cfg.tab) {
    switchTab(cfg.tab);
  } else {
    renderActiveTab();
  }

  syncMarsDioramaState();
  if (!from3D) {
    window.dispatchEvent(new CustomEvent('mars:station-changed', { detail: { stationId, drawerOpen: true } }));
  }
};

window.closeMarsStationDrawer = function closeMarsStationDrawer(from3D = false) {
  activeAstroStation = null;
  const split = document.getElementById('workspaceSplit');
  if (split) split.classList.remove('is-drawer-open');
  syncMarsDioramaState();
  if (!from3D) {
    window.dispatchEvent(new CustomEvent('mars:station-changed', { detail: { stationId: null, drawerOpen: false } }));
  }
};

window.onMarsStructureSelected = function onMarsStructureSelected(trackId) {
  if (!trackId) {
    closeMarsStationDrawer();
  } else {
    openMarsStation(trackId);
  }
};

function setMarsTrackFilter(trackId) {
  activeMarsTrackFilter = trackId || 'ALL';
  if (trackId && trackId !== 'ALL') {
    activeAstroStation = trackId;
    const cfg = ASTRO_STATIONS[trackId];
    const titleEl = document.getElementById('astroDrawerTitle');
    const iconEl = document.getElementById('astroDrawerIcon');
    if (cfg && titleEl) titleEl.textContent = cfg.title;
    if (cfg && iconEl) {
      iconEl.textContent = cfg.icon;
      iconEl.style.background = `linear-gradient(145deg, ${cfg.accent}, #1e293b)`;
    }
    window.dispatchEvent(new CustomEvent('mars:station-changed', { detail: { stationId: trackId, drawerOpen: true } }));
  }
  syncMarsDioramaState();
  if (currentTab === 'missions') renderActiveTab();
}

function toggleMarsTaskDone(taskId) {
  const target = marsTasks.find((t) => t.id === taskId);
  if (!target) return;
  target.done = !target.done;
  saveMarsTasks();
  syncMarsDioramaState();

  if (target.done) {
    if (target.track === 'TRK-03') {
      window.dispatchEvent(new CustomEvent('mars:xp-burst'));
      showToast('중앙 지오데식 돔 앰버 조명 점등 & +120 XP 상승!');
    } else if (target.track === 'TRK-01') {
      showToast('풍력 발전기 회전 속도가 증가했습니다.');
    } else if (target.track === 'TRK-02') {
      showToast('탐사 로버 헤드라이트 점등 & 외곽 순찰 활성화!');
    } else if (target.track === 'TRK-04') {
      showToast('거주 모듈 생명 유지(에메랄드/시안) 조명이 점등되었습니다.');
    }
  }
  if (currentTab === 'missions') renderActiveTab();
}

function addMarsTaskFromInput(event) {
  if (event) event.preventDefault();
  const trackSel = document.getElementById('marsNewTaskTrack');
  const titleInput = document.getElementById('marsNewTaskTitle');
  const track = trackSel?.value || (activeMarsTrackFilter !== 'ALL' ? activeMarsTrackFilter : 'TRK-01');
  const title = (titleInput?.value || '').trim();
  if (!title) {
    showToast('할 일 내용을 입력해 주세요.');
    return;
  }
  marsTasks.unshift({
    id: 'mt-' + Date.now(),
    track,
    title,
    done: false,
  });
  saveMarsTasks();
  if (titleInput) titleInput.value = '';
  syncMarsDioramaState();
  renderActiveTab();
  showToast(`[${track}] 새 할 일이 추가되었습니다.`);
}

function deleteMarsTask(taskId) {
  marsTasks = marsTasks.filter((t) => t.id !== taskId);
  saveMarsTasks();
  syncMarsDioramaState();
  renderActiveTab();
}

function renderMissionsTab(area) {
  const state = computeMarsTrackState();
  const visibleTasks =
    activeMarsTrackFilter === 'ALL'
      ? marsTasks
      : marsTasks.filter((t) => t.track === activeMarsTrackFilter);

  const totalDone = marsTasks.filter((t) => t.done).length;
  const totalPct = marsTasks.length ? Math.round((totalDone / marsTasks.length) * 100) : 0;

  const cardsHtml = Object.values(state)
    .map((st) => {
      const pct = Math.round(st.rate * 100);
      const isSelected = activeMarsTrackFilter === st.id;
      return `
        <button type="button" class="track-stat-card ${isSelected ? 'active' : ''}" style="--track-accent:${st.accent}" title="${escapeHtml(st.effectLabel)}" onclick="setMarsTrackFilter('${isSelected ? 'ALL' : st.id}')">
          <div class="track-stat-top">
            <span class="track-code-badge">${escapeHtml(st.id)}</span>
            <span class="track-stat-rate num">${pct}%</span>
          </div>
          <div class="track-stat-name">${escapeHtml(st.name)}</div>
          <div class="track-stat-effect num">${st.completed}/${st.total} 완료 · ${escapeHtml(st.structure)}</div>
          <div class="track-progress-bar">
            <div class="track-progress-fill" style="width:${pct}%"></div>
          </div>
        </button>
      `;
    })
    .join('');

  const listHtml = visibleTasks.length
    ? visibleTasks
        .map((t) => {
          const meta = MARS_TRACK_META[t.track] || MARS_TRACK_META['TRK-01'];
          const safeId = escapeJsSingleQuoteAttr(t.id);
          return `
            <div class="mission-item ${t.done ? 'done' : ''}">
              <button type="button" class="mission-check ${t.done ? 'checked' : ''}" onclick="toggleMarsTaskDone('${safeId}')" aria-label="완료 토글">
                ${t.done ? '✓' : ''}
              </button>
              <div class="mission-item-body">
                <div class="mission-item-title">${escapeHtml(t.title)}</div>
                <div class="mission-item-meta">
                  <span style="color:${meta.accent};font-weight:600;">${escapeHtml(meta.id)} ${escapeHtml(meta.name)}</span>
                  <span>·</span>
                  <span>${escapeHtml(meta.structure)}</span>
                </div>
              </div>
              <button type="button" class="mission-del-btn" onclick="deleteMarsTask('${safeId}')" title="삭제">✕</button>
            </div>
          `;
        })
        .join('')
    : `<div class="one-liner" style="padding:14px 0;">해당 트랙에 등록된 할 일이 없습니다. 위 입력창에서 새 미션을 추가해 보세요.</div>`;

  area.innerHTML = `
    <div class="panel-card" style="margin-bottom:14px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px;">
        <div>
          <h3 style="margin:0;font-size:14.5px;">4대 트랙 · 3D 화성 기지 연동 보드</h3>
          <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">좌측 3D 기지 건물을 클릭하거나 트랙 카드를 눌러 실시간 필터링</div>
        </div>
        <span class="status-chip num">전체 ${totalDone}/${marsTasks.length} (${totalPct}%)</span>
      </div>
      <div class="missions-overview-grid">${cardsHtml}</div>
    </div>

    <div class="panel-card">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px;">
        <h3 style="margin:0;font-size:14px;">
          ${activeMarsTrackFilter === 'ALL' ? '전체 트랙 할 일 목록' : `${escapeHtml(activeMarsTrackFilter)} · ${escapeHtml(MARS_TRACK_META[activeMarsTrackFilter]?.name || '')} 할 일`}
        </h3>
        ${
          activeMarsTrackFilter !== 'ALL'
            ? `<button type="button" class="btn btn-outline btn-sm" onclick="setMarsTrackFilter('ALL')">전체 보기</button>`
            : ''
        }
      </div>

      <form class="mission-add-bar" onsubmit="addMarsTaskFromInput(event)">
        <select id="marsNewTaskTrack" class="filter-select" aria-label="트랙 선택">
          <option value="TRK-01" ${activeMarsTrackFilter === 'TRK-01' ? 'selected' : ''}>TRK-01 핵심</option>
          <option value="TRK-02" ${activeMarsTrackFilter === 'TRK-02' ? 'selected' : ''}>TRK-02 루틴</option>
          <option value="TRK-03" ${activeMarsTrackFilter === 'TRK-03' ? 'selected' : ''}>TRK-03 미래</option>
          <option value="TRK-04" ${activeMarsTrackFilter === 'TRK-04' ? 'selected' : ''}>TRK-04 건강</option>
        </select>
        <input type="text" id="marsNewTaskTitle" class="field-input" placeholder="새 할 일 입력 후 Enter..." autocomplete="off" />
        <button type="submit" class="btn btn-primary btn-sm">추가</button>
      </form>

      <div class="mission-list">${listHtml}</div>
    </div>
  `;
}

// 초기 상태 동기화 (3D 씬 마운트 시 바로 반영)
window.addEventListener('DOMContentLoaded', () => {
  syncMarsDioramaState();
});

// 헤더 더보기 드롭다운 제어 & Alt+L 즉시 대기 모드(Boss Key)
function toggleHeaderMoreMenu(event) {
  if (event) event.stopPropagation();
  const menu = document.getElementById('headerMoreMenu');
  const btn = document.getElementById('headerMoreBtn');
  if (!menu) return;
  const nextOpen = !menu.classList.contains('open');
  menu.classList.toggle('open', nextOpen);
  if (btn) btn.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
}

document.addEventListener('click', (e) => {
  const wrap = document.querySelector('.header-more-wrap');
  const menu = document.getElementById('headerMoreMenu');
  const btn = document.getElementById('headerMoreBtn');
  if (menu && menu.classList.contains('open') && wrap && !wrap.contains(e.target)) {
    menu.classList.remove('open');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }
});

window.addEventListener('keydown', (e) => {
  // Alt+L Boss Key: 0.1초 만에 풀스크린 3D 대기 모드로 전환
  if (e.altKey && (e.key === 'l' || e.key === 'L')) {
    const split = document.getElementById('workspaceSplit');
    if (split && !split.classList.contains('is-locked')) {
      e.preventDefault();
      lockSessionNow('timeout');
    }
  }
});


// ============================================================================
// 15. 아스트로니어 사운드 엔진 (Web Audio API 효과음·클릭음) & 커스텀 BGM 주크박스
// ============================================================================
const ASTRO_AUDIO_PREF_KEY = 'moonpd_astro_audio_pref_v1';

let astroAudioCtx = null;
let astroSfxEnabled = true;
let astroLoopMode = 'all'; // 'all' (전곡 무한루프) | 'one' (한곡 무한루프)
let astroBgmVolume = 0.55;
let astroPlaylist = []; // [{ id, title, url, source: 'folder'|'upload' }]
let astroTrackIdx = -1;
let astroAudioEl = null;
let astroAmbientNodes = null;
let astroAmbientOn = false;
let lastKnownBaseLevel = null;

function loadAstroAudioPrefs() {
  try {
    const raw = localStorage.getItem(ASTRO_AUDIO_PREF_KEY);
    if (!raw) return;
    const p = JSON.parse(raw);
    if (typeof p.sfxEnabled === 'boolean') astroSfxEnabled = p.sfxEnabled;
    if (p.loopMode === 'one' || p.loopMode === 'all') astroLoopMode = p.loopMode;
    if (typeof p.volume === 'number' && p.volume >= 0 && p.volume <= 1) astroBgmVolume = p.volume;
  } catch (e) {}
}

function saveAstroAudioPrefs() {
  try {
    localStorage.setItem(
      ASTRO_AUDIO_PREF_KEY,
      JSON.stringify({
        sfxEnabled: astroSfxEnabled,
        loopMode: astroLoopMode,
        volume: astroBgmVolume,
      })
    );
  } catch (e) {}
}

function getAstroAudioContext() {
  if (!astroAudioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) astroAudioCtx = new Ctx();
  }
  if (astroAudioCtx && astroAudioCtx.state === 'suspended') {
    astroAudioCtx.resume().catch(() => {});
  }
  return astroAudioCtx;
}

function playAstroSfx(type = 'click') {
  if (!astroSfxEnabled) return;
  const ctx = getAstroAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.connect(ctx.destination);

  if (type === 'click') {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.042);
    master.gain.setValueAtTime(0.06, now);
    master.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(master);
    osc.start(now);
    osc.stop(now + 0.06);
  } else if (type === 'station') {
    // Astroneer warm hologram open chord
    [330, 495, 660].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq * 0.92, now + i * 0.03);
      osc.frequency.exponentialRampToValueAtTime(freq, now + i * 0.03 + 0.14);
      g.gain.setValueAtTime(0.001, now + i * 0.03);
      g.gain.linearRampToValueAtTime(0.055, now + i * 0.03 + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.03 + 0.28);
      osc.connect(g);
      g.connect(master);
      osc.start(now + i * 0.03);
      osc.stop(now + i * 0.03 + 0.3);
    });
  } else if (type === 'close') {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.12);
    master.gain.setValueAtTime(0.055, now);
    master.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(master);
    osc.start(now);
    osc.stop(now + 0.15);
  } else if (type === 'complete') {
    // Byte harvest ascending arpeggio (C5 -> E5 -> G5 -> C6)
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const t0 = now + i * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.075, t0 + 0.018);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.26);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + 0.28);
    });
  } else if (type === 'levelup') {
    [523.25, 659.25, 783.99, 987.77, 1174.66].forEach((freq, i) => {
      const t0 = now + i * 0.07;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.085, t0 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.45);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + 0.48);
    });
  } else if (type === 'screensaver') {
    [440, 329.63].forEach((freq, i) => {
      const t0 = now + i * 0.09;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.05, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.32);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + 0.35);
    });
  }
}

function toggleAstroSfx() {
  astroSfxEnabled = !astroSfxEnabled;
  saveAstroAudioPrefs();
  updateAstroAudioUI();
  if (astroSfxEnabled) playAstroSfx('complete');
}

function toggleAstroAmbientSynth() {
  const ctx = getAstroAudioContext();
  if (!ctx) return;

  if (astroAmbientOn && astroAmbientNodes) {
    try {
      astroAmbientNodes.gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
      const nodes = astroAmbientNodes;
      setTimeout(() => {
        nodes.oscs.forEach((o) => {
          try { o.stop(); } catch (e) {}
        });
      }, 450);
    } catch (e) {}
    astroAmbientNodes = null;
    astroAmbientOn = false;
    updateAstroAudioUI();
    return;
  }

  // Warm low-passed Astroneer-like cosmic synth pad (C2 + G2 + D3)
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(340, ctx.currentTime);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(Math.max(0.02, astroBgmVolume * 0.08), ctx.currentTime + 1.2);

  filter.connect(gain);
  gain.connect(ctx.destination);

  const oscs = [65.41, 98.0, 146.83].map((f, idx) => {
    const o = ctx.createOscillator();
    o.type = idx === 0 ? 'sine' : 'triangle';
    o.frequency.setValueAtTime(f, ctx.currentTime);
    o.connect(filter);
    o.start();
    return o;
  });

  astroAmbientNodes = { oscs, gain, filter };
  astroAmbientOn = true;
  updateAstroAudioUI();
}

function ensureAstroAudioElement() {
  if (astroAudioEl) return astroAudioEl;
  astroAudioEl = new Audio();
  astroAudioEl.preload = 'metadata';
  astroAudioEl.volume = astroBgmVolume;
  astroAudioEl.loop = astroLoopMode === 'one';

  astroAudioEl.addEventListener('timeupdate', () => {
    const curEl = document.getElementById('astroTimeCur');
    const durEl = document.getElementById('astroTimeDur');
    const seek = document.getElementById('astroSeekBar');
    const cur = astroAudioEl.currentTime || 0;
    const dur = astroAudioEl.duration || 0;
    if (curEl) curEl.textContent = formatAudioTime(cur);
    if (durEl) durEl.textContent = formatAudioTime(dur);
    if (seek && dur > 0) seek.value = String(Math.round((cur / dur) * 100));
  });

  astroAudioEl.addEventListener('ended', () => {
    if (astroLoopMode === 'one') {
      astroAudioEl.currentTime = 0;
      astroAudioEl.play().catch(() => {});
    } else if (astroPlaylist.length > 0) {
      const nextIdx = (astroTrackIdx + 1) % astroPlaylist.length;
      playAstroTrackAt(nextIdx);
    }
  });

  astroAudioEl.addEventListener('play', updateAstroAudioUI);
  astroAudioEl.addEventListener('pause', updateAstroAudioUI);
  return astroAudioEl;
}

function formatAudioTime(sec) {
  if (!isFinite(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function playAstroTrackAt(idx) {
  if (!astroPlaylist.length) {
    showToast('먼저 [+ 내 음악 추가]로 음악을 넣거나 moonpd_system/music 폴더에 넣어주세요.');
    return;
  }
  const safeIdx = ((idx % astroPlaylist.length) + astroPlaylist.length) % astroPlaylist.length;
  astroTrackIdx = safeIdx;
  const track = astroPlaylist[safeIdx];
  const audio = ensureAstroAudioElement();
  audio.src = track.url;
  audio.loop = astroLoopMode === 'one';
  audio.volume = astroBgmVolume;
  audio.play().catch(() => {
    showToast('브라우저 자동재생 정책으로 [▶ 재생]을 한 번 눌러주세요.');
  });
  updateAstroAudioUI();
}

function toggleAstroBgmPlay() {
  const audio = ensureAstroAudioElement();
  if (!astroPlaylist.length) {
    showToast('재생할 음악이 없습니다. [+ 내 음악 추가]로 MP3/WAV 파일을 추가해 보세요.');
    return;
  }
  if (astroTrackIdx < 0 || !audio.src) {
    playAstroTrackAt(0);
    return;
  }
  if (audio.paused) {
    audio.play().catch(() => {});
  } else {
    audio.pause();
  }
  updateAstroAudioUI();
}

function nextAstroTrack() {
  if (!astroPlaylist.length) return;
  playAstroTrackAt(astroTrackIdx + 1);
}

function prevAstroTrack() {
  if (!astroPlaylist.length) return;
  playAstroTrackAt(astroTrackIdx - 1);
}

function toggleAstroLoopMode() {
  astroLoopMode = astroLoopMode === 'all' ? 'one' : 'all';
  if (astroAudioEl) astroAudioEl.loop = astroLoopMode === 'one';
  saveAstroAudioPrefs();
  updateAstroAudioUI();
  showToast(astroLoopMode === 'one' ? '🔂 한곡 무한루프 활성화' : '🔁 전곡 무한루프 활성화');
}

function setAstroBgmVolume(val) {
  const v = Math.max(0, Math.min(1, Number(val) / 100));
  astroBgmVolume = v;
  if (astroAudioEl) astroAudioEl.volume = v;
  if (astroAmbientNodes && astroAudioCtx) {
    astroAmbientNodes.gain.gain.setTargetAtTime(Math.max(0.01, v * 0.08), astroAudioCtx.currentTime, 0.08);
  }
  saveAstroAudioPrefs();
}

function seekAstroBgm(pct) {
  if (!astroAudioEl || !astroAudioEl.duration) return;
  astroAudioEl.currentTime = (Number(pct) / 100) * astroAudioEl.duration;
}

function handleAstroMusicFilesSelected(event) {
  const files = Array.from(event?.target?.files || []);
  if (!files.length) return;
  const startIdx = astroPlaylist.length;
  files.forEach((f) => {
    const url = URL.createObjectURL(f);
    const title = f.name.replace(/\.[^.]+$/, '');
    astroPlaylist.push({
      id: 'upl-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      title,
      url,
      source: 'upload',
    });
  });
  event.target.value = '';
  updateAstroAudioUI();
  playAstroTrackAt(startIdx);
  showToast(`내 음악 ${files.length}곡이 플레이리스트에 추가되었습니다.`);
}

async function scanLocalMusicFolder(showNotice = false) {
  if (!IS_LOCAL_SERVER) {
    if (showNotice) showToast('폴더 자동 스캔은 로컬 PC 서버(localhost:8090)에서 지원됩니다. 웹에서는 [+ 내 음악 추가]를 사용해 주세요.');
    return;
  }
  try {
    const res = await fetch('/api/music', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (!data?.ok || !Array.isArray(data.tracks)) return;

    const existingUrls = new Set(astroPlaylist.map((t) => t.url));
    let added = 0;
    data.tracks.forEach((t) => {
      if (!existingUrls.has(t.url)) {
        astroPlaylist.push({
          id: 'fld-' + t.name,
          title: t.title || t.name,
          url: t.url,
          source: 'folder',
        });
        added++;
      }
    });
    updateAstroAudioUI();
    if (showNotice) {
      if (data.tracks.length === 0) {
        showToast('moonpd_system/music 폴더에 MP3/WAV 파일을 넣으면 자동 인식됩니다.');
      } else {
        showToast(`music 폴더에서 ${data.tracks.length}곡 확인됨 (신규 ${added}곡)`);
      }
    }
  } catch (e) {}
}

function removeAstroTrack(idx, event) {
  if (event) event.stopPropagation();
  const removed = astroPlaylist[idx];
  if (!removed) return;
  if (removed.source === 'upload' && removed.url.startsWith('blob:')) {
    try { URL.revokeObjectURL(removed.url); } catch (e) {}
  }
  astroPlaylist.splice(idx, 1);
  if (idx === astroTrackIdx) {
    if (astroAudioEl) {
      astroAudioEl.pause();
      astroAudioEl.src = '';
    }
    astroTrackIdx = -1;
  } else if (idx < astroTrackIdx) {
    astroTrackIdx--;
  }
  updateAstroAudioUI();
}

function toggleAstroAudioPopover(event) {
  if (event) event.stopPropagation();
  const pop = document.getElementById('astroAudioPopover');
  if (!pop) return;
  pop.classList.toggle('open');
  updateAstroAudioUI();
}

function updateAstroAudioUI() {
  const isPlaying = Boolean(astroAudioEl && !astroAudioEl.paused && astroAudioEl.src);
  const trigger = document.getElementById('astroBgmTriggerBtn');
  const triggerLabel = document.getElementById('astroBgmBtnLabel');
  const nowEl = document.getElementById('astroNowPlayingLabel');
  const playBtn = document.getElementById('astroPlayPauseBtn');
  const loopBtn = document.getElementById('astroLoopModeBtn');
  const sfxBtn = document.getElementById('astroSfxToggleBtn');
  const ambBtn = document.getElementById('astroAmbientBtn');
  const volBar = document.getElementById('astroVolBar');
  const listBox = document.getElementById('astroPlaylistBox');

  const curTrack = astroTrackIdx >= 0 ? astroPlaylist[astroTrackIdx] : null;
  if (trigger) trigger.classList.toggle('is-playing', isPlaying || astroAmbientOn);
  if (triggerLabel) {
    triggerLabel.textContent = isPlaying && curTrack ? `♪ ${curTrack.title.slice(0, 12)}` : astroAmbientOn ? '♪ 우주음' : 'BGM';
  }
  if (nowEl) {
    nowEl.textContent = curTrack ? `${isPlaying ? '▶ ' : '⏸ '}${curTrack.title}` : astroAmbientOn ? '🌌 내장 우주 앰비언트 재생 중' : '재생 중인 트랙 없음';
  }
  if (playBtn) playBtn.textContent = isPlaying ? '⏸ 일시정지' : '▶ 재생';
  if (loopBtn) {
    loopBtn.textContent = astroLoopMode === 'one' ? '🔂 한곡 무한루프' : '🔁 전곡 무한루프';
    loopBtn.classList.toggle('mode-one', astroLoopMode === 'one');
    loopBtn.classList.toggle('mode-all', astroLoopMode === 'all');
  }
  if (sfxBtn) sfxBtn.textContent = astroSfxEnabled ? '🔊 효과음 ON' : '🔇 효과음 OFF';
  if (ambBtn) ambBtn.textContent = astroAmbientOn ? '🌌 우주음 ON' : '🌌 우주음 OFF';
  if (volBar) volBar.value = String(Math.round(astroBgmVolume * 100));

  if (listBox) {
    if (!astroPlaylist.length) {
      listBox.innerHTML = `<div class="astro-track-empty"><strong>[+ 내 음악 추가]</strong>로 직접 만든 MP3/WAV 파일을 추가하거나, PC의 <code>moonpd_system/music/</code> 폴더에 넣으면 자동 로드됩니다.</div>`;
    } else {
      listBox.innerHTML = astroPlaylist
        .map((t, i) => {
          const isCur = i === astroTrackIdx;
          return `
            <div class="astro-track-row ${isCur ? 'active' : ''}" onclick="playAstroTrackAt(${i})">
              <span>${isCur && isPlaying ? '▶' : '♪'}</span>
              <span class="astro-track-name" title="${escapeHtml(t.title)}">${escapeHtml(t.title)}</span>
              <button type="button" class="mission-del-btn" onclick="removeAstroTrack(${i}, event)" title="목록에서 제거">✕</button>
            </div>
          `;
        })
        .join('');
    }
  }
}

// 바깥 클릭 시 BGM 팝오버 닫기 + 버튼 클릭 시 아스트로니어 클릭음 재생
document.addEventListener('click', (e) => {
  const wrap = document.querySelector('.astro-audio-wrap');
  const pop = document.getElementById('astroAudioPopover');
  if (pop && pop.classList.contains('open') && wrap && !wrap.contains(e.target)) {
    pop.classList.remove('open');
  }
  if (e.target && e.target.closest('button, .astro-pin, .astro-dock-btn, .tab-btn')) {
    playAstroSfx('click');
  }
});

// 스테이션 열기/닫기/미션 완료 사운드 훅 연결
(function bindAstroSfxHooks() {
  const origOpen = window.openMarsStation;
  if (typeof origOpen === 'function') {
    window.openMarsStation = function (stationId, from3D = false) {
      playAstroSfx('station');
      return origOpen(stationId, from3D);
    };
  }
  const origClose = window.closeMarsStationDrawer;
  if (typeof origClose === 'function') {
    window.closeMarsStationDrawer = function (from3D = false) {
      const split = document.getElementById('workspaceSplit');
      if (split && split.classList.contains('is-drawer-open')) {
        playAstroSfx('close');
      }
      return origClose(from3D);
    };
  }
  const origToggleTask = window.toggleMarsTaskDone;
  if (typeof origToggleTask === 'function') {
    window.toggleMarsTaskDone = function (taskId) {
      const prev = marsTasks.find((t) => t.id === taskId)?.done;
      const res = origToggleTask(taskId);
      const nowDone = marsTasks.find((t) => t.id === taskId)?.done;
      if (!prev && nowDone) {
        const curLevel = window.__MARS_GAME_STATE__?.stats?.level || 1;
        if (lastKnownBaseLevel !== null && curLevel > lastKnownBaseLevel) {
          playAstroSfx('levelup');
          showToast(`🚀 기지 레벨 업! LV.${curLevel} ${window.__MARS_GAME_STATE__?.stats?.levelTitle || ''}`);
        } else {
          playAstroSfx('complete');
        }
        lastKnownBaseLevel = curLevel;
      }
      return res;
    };
  }
})();

window.addEventListener('DOMContentLoaded', () => {
  loadAstroAudioPrefs();
  lastKnownBaseLevel = window.__MARS_GAME_STATE__?.stats?.level || 2;
  updateAstroAudioUI();
  scanLocalMusicFolder(false);
});


// ============================================================================
// 16. 구글 드라이브(MoonPD_BGM) · Spotify 임베드 · 4대 트랙 Sheets 양방향 동기화 · 원격 명령 큐
// ============================================================================
const ASTRO_SPOTIFY_STORAGE_KEY = 'moonpd_astro_spotify_v1';
const DEFAULT_SPOTIFY_ITEMS = [
  {
    id: 'sp-default-lofi',
    title: 'Lo-Fi Beats (기본 집중 플레이리스트)',
    embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DWWQRwui0ExPn?utm_source=generator&theme=0',
  },
];

let astroSpotifyItems = loadAstroSpotifyItems();
let activeSpotifyId = astroSpotifyItems[0]?.id || null;
let astroAudioActiveTab = 'local';
let driveBgmFolderUrl = 'https://drive.google.com/drive/folders/1iLuXv3tbem-SzHNn-erlbLdtH2Yxyf5K';
let marsMissionsSyncTimer = null;

function loadAstroSpotifyItems() {
  try {
    const raw = localStorage.getItem(ASTRO_SPOTIFY_STORAGE_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr) && arr.length) return arr;
    }
  } catch (e) {}
  return DEFAULT_SPOTIFY_ITEMS.map((x) => ({ ...x }));
}

function saveAstroSpotifyItems() {
  try {
    localStorage.setItem(ASTRO_SPOTIFY_STORAGE_KEY, JSON.stringify(astroSpotifyItems));
  } catch (e) {}
}

function parseSpotifyToEmbedUrl(rawUrl) {
  const txt = String(rawUrl || '').trim();
  const m = txt.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(playlist|album|track|episode|show)\/([a-zA-Z0-9]+)/i);
  if (!m) return null;
  const kind = m[1].toLowerCase();
  const id = m[2];
  return {
    kind,
    id,
    embedUrl: `https://open.spotify.com/embed/${kind}/${id}?utm_source=generator&theme=0`,
  };
}

function switchAstroAudioTab(tabName) {
  astroAudioActiveTab = tabName === 'spotify' ? 'spotify' : 'local';
  const localPane = document.getElementById('astroAudioPaneLocal');
  const spPane = document.getElementById('astroAudioPaneSpotify');
  if (localPane) localPane.style.display = astroAudioActiveTab === 'local' ? 'flex' : 'none';
  if (spPane) spPane.style.display = astroAudioActiveTab === 'spotify' ? 'flex' : 'none';
  document.querySelectorAll('.astro-audio-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.audioTab === astroAudioActiveTab);
  });
  if (astroAudioActiveTab === 'spotify') renderSpotifyPanel();
}

function renderSpotifyPanel() {
  const wrap = document.getElementById('astroSpotifyEmbedWrap');
  const listBox = document.getElementById('astroSpotifyListBox');
  const current = astroSpotifyItems.find((x) => x.id === activeSpotifyId) || astroSpotifyItems[0];
  if (current) activeSpotifyId = current.id;

  if (wrap) {
    if (current) {
      const existingIframe = wrap.querySelector('iframe');
      if (!existingIframe || existingIframe.src !== current.embedUrl) {
        wrap.innerHTML = `<iframe src="${escapeHtml(current.embedUrl)}" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>`;
      }
    } else {
      wrap.innerHTML = `<div class="astro-track-empty" style="padding:14px;">Spotify 플레이리스트 또는 곡 링크를 위에 붙여넣어 주세요.</div>`;
    }
  }

  if (listBox) {
    listBox.innerHTML = astroSpotifyItems
      .map((item) => {
        const isCur = item.id === activeSpotifyId;
        const safeId = escapeJsSingleQuoteAttr(item.id);
        return `
          <div class="astro-track-row ${isCur ? 'active' : ''}" onclick="selectSpotifyEmbed('${safeId}')">
            <span>🎧</span>
            <span class="astro-track-name">${escapeHtml(item.title)}</span>
            <button type="button" class="mission-del-btn" onclick="removeSpotifyEmbed('${safeId}', event)" title="삭제">✕</button>
          </div>
        `;
      })
      .join('');
  }
}

function addSpotifyUrlFromInput(event) {
  if (event) event.preventDefault();
  const input = document.getElementById('astroSpotifyUrlInput');
  const raw = (input?.value || '').trim();
  const parsed = parseSpotifyToEmbedUrl(raw);
  if (!parsed) {
    showToast('올바른 Spotify 공유 링크(open.spotify.com/playlist/...)를 붙여넣어 주세요.');
    return;
  }
  const newItem = {
    id: 'sp-' + Date.now(),
    title: `Spotify ${parsed.kind.toUpperCase()} (${parsed.id.slice(0, 6)})`,
    embedUrl: parsed.embedUrl,
  };
  astroSpotifyItems.unshift(newItem);
  activeSpotifyId = newItem.id;
  saveAstroSpotifyItems();
  if (input) input.value = '';
  renderSpotifyPanel();
  showToast('Spotify 플레이리스트가 추가되었습니다.');
}

function selectSpotifyEmbed(id) {
  activeSpotifyId = id;
  renderSpotifyPanel();
}

function removeSpotifyEmbed(id, event) {
  if (event) event.stopPropagation();
  astroSpotifyItems = astroSpotifyItems.filter((x) => x.id !== id);
  if (activeSpotifyId === id) activeSpotifyId = astroSpotifyItems[0]?.id || null;
  saveAstroSpotifyItems();
  renderSpotifyPanel();
}

// Google Drive MoonPD_BGM 폴더 음악 자동 로드 (어디서든 스트리밍)
async function loadDriveMusicTracks(showNotice = false) {
  const webAppUrl = typeof getSheetsWebAppUrl === 'function' ? getSheetsWebAppUrl() : '';
  if (!webAppUrl) {
    if (showNotice) showToast('Google Apps Script 웹앱 URL이 설정되지 않았습니다.');
    return;
  }
  try {
    const res = await fetch(`${webAppUrl}?action=getDriveMusic&t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data?.ok) throw new Error(data?.error || '드라이브 음악 조회 실패');

    if (data.folderUrl) driveBgmFolderUrl = data.folderUrl;
    const tracks = Array.isArray(data.tracks) ? data.tracks : [];
    const existingUrls = new Set(astroPlaylist.map((t) => t.url));
    let added = 0;
    tracks.forEach((t) => {
      if (t.url && !existingUrls.has(t.url)) {
        astroPlaylist.push({
          id: t.id || 'drv-' + t.name,
          title: `☁️ ${t.title || t.name}`,
          url: t.url,
          fallbackUrl: t.fallbackUrl || '',
          source: 'drive',
        });
        added++;
      }
    });
    updateAstroAudioUI();
    if (showNotice) {
      if (!tracks.length) {
        showToast('구글 드라이브 [MoonPD_BGM] 폴더에 MP3/WAV 파일을 올리면 자동 로드됩니다.');
      } else {
        showToast(`구글 드라이브 MoonPD_BGM에서 ${tracks.length}곡 확인됨 (신규 ${added}곡)`);
      }
    }
  } catch (err) {
    if (showNotice) {
      showToast('Apps Script를 최신 Google_WebApp_Code.gs로 1회 재배포하면 드라이브 음악이 자동 연동됩니다.');
    }
  }
}

// 4대 트랙 할 일 (TRK-01~04) Google Sheets 실시간 양방향 동기화 (항목별 updatedAt 병합)
async function pullMarsMissionsFromSheets() {
  const webAppUrl = typeof getSheetsWebAppUrl === 'function' ? getSheetsWebAppUrl() : '';
  if (!webAppUrl) return;
  try {
    const res = await fetch(`${webAppUrl}?action=getMissions&t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (!data?.ok || !Array.isArray(data.tasks) || !data.tasks.length) return;

    const map = {};
    marsTasks.forEach((t) => {
      map[t.id] = { ...t, updatedAt: Number(t.updatedAt) || 0, deleted: Boolean(t.deleted) };
    });
    data.tasks.forEach((r) => {
      if (!r || !r.id) return;
      const prev = map[r.id];
      const remoteTs = Number(r.updatedAt) || 0;
      if (!prev || remoteTs >= (Number(prev.updatedAt) || 0)) {
        map[r.id] = {
          id: String(r.id),
          track: String(r.track || 'TRK-01'),
          title: String(r.title || ''),
          done: Boolean(r.done),
          deleted: Boolean(r.deleted),
          updatedAt: remoteTs,
        };
      }
    });

    marsTasks = Object.values(map).filter((t) => !t.deleted);
    saveMarsTasks();
    syncMarsDioramaState();
    if (currentTab === 'missions') renderActiveTab();
  } catch (e) {}
}

function schedulePushMarsMissionsToSheets(extraDeletedTask = null) {
  const webAppUrl = typeof getSheetsWebAppUrl === 'function' ? getSheetsWebAppUrl() : '';
  if (!webAppUrl) return;
  if (marsMissionsSyncTimer) clearTimeout(marsMissionsSyncTimer);
  marsMissionsSyncTimer = setTimeout(async () => {
    try {
      const payloadTasks = marsTasks.map((t) => ({
        ...t,
        deleted: false,
        updatedAt: Number(t.updatedAt) || Date.now(),
      }));
      if (extraDeletedTask) {
        payloadTasks.push({ ...extraDeletedTask, deleted: true, updatedAt: Date.now() });
      }
      await fetch(webAppUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'saveMissions', tasks: payloadTasks }),
      });
    } catch (e) {}
  }, 450);
}

// 원격 PC 명령 예약 (모바일/GitHub Pages에서 크롤링 등 요청 시 회사/집 PC가 충돌 없이 자동 실행)
async function enqueueRemotePcCommand(cmdType = 'crawl', data = {}) {
  const webAppUrl = typeof getSheetsWebAppUrl === 'function' ? getSheetsWebAppUrl() : '';
  if (!webAppUrl) {
    showToast('Google Sheets 웹앱 URL이 필요합니다.');
    return false;
  }
  try {
    const res = await fetch(webAppUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'enqueueCommand',
        type: cmdType,
        requester: IS_LOCAL_SERVER ? 'local-pc' : 'web-mobile',
        data,
      }),
    });
    const out = await res.json();
    if (out?.ok) {
      showToast(
        out.deduplicated
          ? '이미 PC에서 처리 대기/실행 중인 원격 요청입니다.'
          : '☁️ 원격 명령 등록 완료! 켜져 있는 PC가 자동 처리 후 웹에 반영합니다.'
      );
      return true;
    }
  } catch (e) {}
  return false;
}

// 할 일 변경 함수에 updatedAt & Google Sheets 자동 동기화 훅 연결
(function bindMissionsCloudSyncHooks() {
  const origToggle = window.toggleMarsTaskDone;
  if (typeof origToggle === 'function') {
    window.toggleMarsTaskDone = function (taskId) {
      const t = marsTasks.find((x) => x.id === taskId);
      if (t) t.updatedAt = Date.now();
      const res = origToggle(taskId);
      schedulePushMarsMissionsToSheets();
      return res;
    };
  }
  const origAdd = window.addMarsTaskFromInput;
  if (typeof origAdd === 'function') {
    window.addMarsTaskFromInput = function (ev) {
      const res = origAdd(ev);
      if (marsTasks[0]) marsTasks[0].updatedAt = Date.now();
      saveMarsTasks();
      schedulePushMarsMissionsToSheets();
      return res;
    };
  }
  const origDel = window.deleteMarsTask;
  if (typeof origDel === 'function') {
    window.deleteMarsTask = function (taskId) {
      const removed = marsTasks.find((x) => x.id === taskId);
      const res = origDel(taskId);
      if (removed) schedulePushMarsMissionsToSheets(removed);
      return res;
    };
  }
})();

// 초기 로드 시 구글 드라이브 음악 & 4대 트랙 Sheets 자동 동기화
window.addEventListener('DOMContentLoaded', () => {
  pullMarsMissionsFromSheets();
  loadDriveMusicTracks(false);
});


// ============================================================================
// 17. PROJECT LUN — 실시간 하늘 분위기 전환 & 음성 AI 비서 '룬 (LUN)'
// ============================================================================
const LUN_MOOD_PREF_KEY = 'project_lun_sky_mood_v1';
let lunSkyMood = localStorage.getItem(LUN_MOOD_PREF_KEY) || 'auto';
let lunRecognition = null;
let lunIsListening = false;

// PROJECT LUN 타이틀 통일 (가짜 위장 제거)
try {
  document.title = 'PROJECT LUN — 인생 2막 3D AI 사령부';
} catch (e) {}

// missions 스테이션 추가 매핑
if (typeof ASTRO_STATIONS === 'object' && ASTRO_STATIONS) {
  ASTRO_STATIONS.missions = {
    title: '룬 미션 코어 · 4대 트랙',
    icon: '✦',
    accent: '#ff9f0a',
    tab: 'missions',
    track: null,
  };
}

function setLunSkyMood(moodKey = 'auto', silent = false) {
  const valid = ['auto', 'dawn', 'day', 'sunset', 'night'];
  lunSkyMood = valid.includes(moodKey) ? moodKey : 'auto';
  try {
    localStorage.setItem(LUN_MOOD_PREF_KEY, lunSkyMood);
  } catch (e) {}

  document.querySelectorAll('.lun-mood-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mood === lunSkyMood);
  });

  if (window.__MARS_GAME_STATE__) {
    window.__MARS_GAME_STATE__.mood = lunSkyMood;
    window.dispatchEvent(new CustomEvent('mars:game-updated', { detail: { ...window.__MARS_GAME_STATE__ } }));
  }

  if (!silent) {
    const labels = {
      auto: '실제 현재 시각 자동 하늘',
      dawn: '아침 노을 분위기',
      day: '화성 대낮 분위기',
      sunset: '저녁 석양 분위기',
      night: '밤 별하늘·오로라 분위기',
    };
    showToast(`🌌 ${labels[lunSkyMood]}로 전환했습니다.`);
  }
}

// syncMarsDioramaState 실행 시 현재 하늘 분위기도 함께 브로드캐스트
(function bindLunMoodToState() {
  const origSync = window.syncMarsDioramaState;
  if (typeof origSync === 'function') {
    window.syncMarsDioramaState = function () {
      const r = origSync();
      if (window.__MARS_GAME_STATE__) {
        window.__MARS_GAME_STATE__.mood = lunSkyMood;
        window.dispatchEvent(new CustomEvent('mars:game-updated', { detail: { ...window.__MARS_GAME_STATE__ } }));
      }
      return r;
    };
  }
})();

function speakLunResponse(text) {
  showToast(`✦ 룬: ${text}`);
  if (!('speechSynthesis' in window) || !astroSfxEnabled) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ko-KR';
    utter.rate = 1.06;
    utter.pitch = 1.0;
    window.speechSynthesis.speak(utter);
  } catch (e) {}
}

function handleLunVoiceCommandText(rawTranscript) {
  const txt = String(rawTranscript || '').trim();
  if (!txt) return;
  const cmd = txt.replace(/\s+/g, '');

  // 1) BGM / Spotify / 우주음 제어
  if (cmd.includes('스포티파이')) {
    const pop = document.getElementById('astroAudioPopover');
    if (pop) pop.classList.add('open');
    switchAstroAudioTab('spotify');
    speakLunResponse('스포티파이 플레이어를 열었습니다.');
    return;
  }
  if (cmd.includes('우주음꺼') || cmd.includes('우주음중지') || cmd.includes('우주음멈')) {
    if (astroAmbientOn) toggleAstroAmbientSynth();
    speakLunResponse('우주 앰비언트 사운드를 껐습니다.');
    return;
  }
  if (cmd.includes('우주음') || cmd.includes('앰비언트')) {
    if (!astroAmbientOn) toggleAstroAmbientSynth();
    speakLunResponse('우주 앰비언트 사운드를 켰습니다.');
    return;
  }
  if (cmd.includes('한곡반복') || cmd.includes('한곡무한')) {
    if (astroLoopMode !== 'one') toggleAstroLoopMode();
    speakLunResponse('한곡 무한루프로 설정했습니다.');
    return;
  }
  if (cmd.includes('전곡반복') || cmd.includes('전곡무한') || cmd.includes('전체반복')) {
    if (astroLoopMode !== 'all') toggleAstroLoopMode();
    speakLunResponse('전곡 무한루프로 설정했습니다.');
    return;
  }
  if (cmd.includes('다음곡') || cmd.includes('다음노래')) {
    nextAstroTrack();
    speakLunResponse('다음 곡으로 넘겼습니다.');
    return;
  }
  if (cmd.includes('이전곡') || cmd.includes('이전노래')) {
    prevAstroTrack();
    speakLunResponse('이전 곡을 재생합니다.');
    return;
  }
  if (cmd.includes('음악꺼') || cmd.includes('음악멈') || cmd.includes('노래멈') || cmd.includes('일시정지') || cmd.includes('정지')) {
    if (astroAudioEl && !astroAudioEl.paused) astroAudioEl.pause();
    if (astroAmbientOn) toggleAstroAmbientSynth();
    updateAstroAudioUI();
    speakLunResponse('배경음을 멈췄습니다.');
    return;
  }
  if (cmd.includes('음악') || cmd.includes('노래') || cmd.includes('재생') || cmd.includes('틀어')) {
    if (astroPlaylist.length > 0) {
      if (astroAudioEl && astroAudioEl.paused) toggleAstroBgmPlay();
      else if (!astroAudioEl || !astroAudioEl.src) playAstroTrackAt(0);
      speakLunResponse('음악을 재생합니다.');
    } else {
      if (!astroAmbientOn) toggleAstroAmbientSynth();
      speakLunResponse('등록된 곡이 없어 내장 우주 앰비언트를 재생합니다.');
    }
    return;
  }

  // 2) 하늘 / 분위기 전환
  if (cmd.includes('밤') || cmd.includes('별') || cmd.includes('오로라') || cmd.includes('야간')) {
    setLunSkyMood('night', true);
    speakLunResponse('밤 별하늘과 오로라 분위기로 전환했습니다.');
    return;
  }
  if (cmd.includes('석양') || cmd.includes('노을') || cmd.includes('저녁')) {
    setLunSkyMood('sunset', true);
    speakLunResponse('화성 저녁 석양 분위기로 전환했습니다.');
    return;
  }
  if (cmd.includes('아침') || cmd.includes('새벽')) {
    setLunSkyMood('dawn', true);
    speakLunResponse('아침 노을 하늘로 바꿨습니다.');
    return;
  }
  if (cmd.includes('낮') || cmd.includes('밝게')) {
    setLunSkyMood('day', true);
    speakLunResponse('화성 대낮 하늘로 전환했습니다.');
    return;
  }
  if (cmd.includes('자동시간') || cmd.includes('현재시간')) {
    setLunSkyMood('auto', true);
    speakLunResponse('실제 현재 시각 자동 하늘 모드로 복귀했습니다.');
    return;
  }

  // 3) 빠른 콘솔 이동 & 브리핑
  if (cmd.includes('브리핑') || cmd.includes('현황')) {
    const done = marsTasks.filter((t) => t.done).length;
    const total = marsTasks.length;
    const jobs = window.__MARS_GAME_STATE__?.stats?.totalJobs || 0;
    speakLunResponse(`현재 미션 ${total}개 중 ${done}개 완료, 기회 레이더 ${jobs}건이 대기 중입니다.`);
    return;
  }
  if (cmd.includes('레이더') || cmd.includes('공고')) {
    openMarsStation('radar_jobs');
    speakLunResponse('기회 레이더 콘솔을 열었습니다.');
    return;
  }
  if (cmd.includes('워룸') || cmd.includes('일정') || cmd.includes('재무')) {
    openMarsStation('warroom_hub');
    speakLunResponse('워룸 전략 테이블을 열었습니다.');
    return;
  }
  if (cmd.includes('미션') || cmd.includes('할일')) {
    openMarsStation('missions');
    speakLunResponse('룬 미션 코어를 열었습니다.');
    return;
  }
  if (cmd.includes('대기') || cmd.includes('잠금')) {
    speakLunResponse('대기 모드로 전환합니다.');
    setTimeout(() => lockSessionNow('timeout'), 400);
    return;
  }

  speakLunResponse(`"${txt}" 명령을 들었습니다. 음악 재생, 밤 분위기, 석양, 브리핑 등으로 말씀해 보세요.`);
}

function setLunVoiceOrbState(listening) {
  lunIsListening = listening;
  const btn = document.getElementById('lunVoiceOrbBtn');
  const txt = document.getElementById('lunVoiceOrbText');
  if (btn) btn.classList.toggle('is-listening', listening);
  if (txt) txt.textContent = listening ? '🎙 듣는 중...' : '✦ 룬';
}

function toggleLunVoiceCommand() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    // 마이크 미지원 브라우저 폴백: 텍스트 입력으로 룬에게 명령
    openInputDialog({
      title: '✦ 룬 (LUN) 명령 입력',
      message: '음악 재생, 밤 분위기, 석양, 스포티파이, 브리핑 등 원하는 명령을 입력하세요.',
      placeholder: '예: 밤 분위기로 바꿔줘',
      confirmLabel: '실행',
      onSubmit: (val) => handleLunVoiceCommandText(val),
    });
    return;
  }

  if (lunIsListening && lunRecognition) {
    try { lunRecognition.stop(); } catch (e) {}
    setLunVoiceOrbState(false);
    return;
  }

  playAstroSfx('station');
  lunRecognition = new SR();
  lunRecognition.lang = 'ko-KR';
  lunRecognition.interimResults = false;
  lunRecognition.maxAlternatives = 1;

  lunRecognition.onstart = () => setLunVoiceOrbState(true);
  lunRecognition.onend = () => setLunVoiceOrbState(false);
  lunRecognition.onerror = () => {
    setLunVoiceOrbState(false);
    showToast('마이크 권한이 없거나 음성이 인식되지 않았습니다.');
  };
  lunRecognition.onresult = (ev) => {
    const transcript = ev?.results?.[0]?.[0]?.transcript || '';
    handleLunVoiceCommandText(transcript);
  };

  try {
    lunRecognition.start();
  } catch (e) {
    setLunVoiceOrbState(false);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  setLunSkyMood(lunSkyMood, true);
});
