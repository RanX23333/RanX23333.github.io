import {
  isMuted,
  playAudioUrl,
  playClick,
  playHover,
  playLampSwitch,
  playPianoNote,
  setMuted,
  startVinyl,
  stopVinyl,
} from './audio.js';
import { CLUBS, EMAIL, EXPERIENCES, GITHUB_PROFILE, PROJECTS, STICKERS, TOOLS, TRACKS, UI } from './data.js';
import { createRoom, loadCustomGlb } from './room.js';

// Expose Rodin .glb & custom audio hooks on window for easy extension
window.loadCustomGlb = loadCustomGlb;
window.playAudioUrl = playAudioUrl;

const PIANO_NOTES = [
  { label: 'C4', key: 'a', freq: 261.63 },
  { label: 'D4', key: 's', freq: 293.66 },
  { label: 'E4', key: 'd', freq: 329.63 },
  { label: 'F4', key: 'f', freq: 349.23 },
  { label: 'G4', key: 'g', freq: 392.0 },
  { label: 'A4', key: 'h', freq: 440.0 },
  { label: 'B4', key: 'j', freq: 493.88 },
  { label: 'C5', key: 'k', freq: 523.25 },
];

const root = document.documentElement;
const layout = document.querySelector('.layout');
const stage = document.getElementById('stage');
const sceneStatus = document.getElementById('scene-status');
const tooltip = document.getElementById('tooltip');
const drawer = document.getElementById('drawer');
const drawerScroll = document.getElementById('drawer-scroll');
const drawerEmblem = document.getElementById('drawer-emblem');
const drawerTitle = document.getElementById('drawer-title');
const drawerContent = document.getElementById('drawer-content');
const themeBtn = document.getElementById('theme');
const soundBtn = document.getElementById('sound');
const toastEl = document.getElementById('toast');
const dockButtons = document.querySelectorAll('.dock button[data-hotspot]');
const langButtons = document.querySelectorAll('.language button[data-lang]');

const safeGet = (key) => {
  try { return localStorage.getItem(key); } catch { return null; }
};
const safeSet = (key, val) => {
  try { localStorage.setItem(key, val); } catch { /* ignore restricted storage */ }
};

let lang = safeGet('xr-room-lang') === 'en' ? 'en' : 'zh';
let isNight = safeGet('xr-room-theme') === 'night';
let activeHotspot = null;
let activeCaseId = null;
let appleSlideIdx = 0;
let activeTrackIdx = 0;
let isVinylPlaying = false;
let userPausedVinyl = false;
let playRequestSeq = 0;
let autoStarted = false;
let lastHoveredId = null;
let drawerTimer = null;
let pianoDemoTimers = [];
let lightboxIdx = null;
let room = null;
let toastTimer = null;

const t = (key) => UI[key]?.[lang] ?? '';
const p = (pairObj) => pairObj?.[lang] ?? '';
const txt = (zh, en) => (lang === 'zh' ? zh : en);

function iconSvg(id) {
  return `<svg aria-hidden="true"><use href="#icon-${id}"/></svg>`;
}

function showToast(message) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('visible'), 2200);
}

/* -------------------- Sound Mute Control -------------------- */
function applyMuteUI() {
  const muted = isMuted();
  soundBtn?.setAttribute('aria-pressed', String(muted));
  soundBtn?.setAttribute('aria-label', muted ? txt('开启音效', 'Unmute sound') : txt('静音', 'Mute sound'));
}

soundBtn?.addEventListener('click', () => {
  const nextMuted = !isMuted();
  setMuted(nextMuted);
  applyMuteUI();
  if (!nextMuted) playClick();
  showToast(nextMuted ? txt('已静音', 'Sound muted') : txt('音效已开启', 'Sound on'));
});

/* -------------------- Theme (Day / Night synced with 3D Lamp) -------------------- */
function applyTheme(announce = false) {
  root.setAttribute('data-theme', isNight ? 'night' : 'day');
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', isNight ? '#151824' : '#FAF5EA');
  themeBtn?.setAttribute('aria-pressed', String(isNight));
  themeBtn?.setAttribute('aria-label', isNight ? t('pressDay') : t('pressNight'));
  room?.setNight(isNight);
  if (announce) {
    playLampSwitch(isNight);
    showToast(isNight ? t('night') : t('day'));
  }
}

function toggleTheme(announce = true) {
  isNight = !isNight;
  safeSet('xr-room-theme', isNight ? 'night' : 'day');
  applyTheme(announce);
}

themeBtn?.addEventListener('click', () => toggleTheme(true));

/* -------------------- Language (ZH / EN) -------------------- */
function applyLanguage() {
  root.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.title = lang === 'zh' ? '许然 · Ran Xu | 我的小房间' : 'Ran Xu · 许然 | My Little Room';

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const val = t(el.dataset.i18n);
    if (val) el.textContent = val;
  });

  document.querySelectorAll('[data-label]').forEach((el) => {
    const val = t(el.dataset.label);
    if (val) el.setAttribute('aria-label', val);
  });

  langButtons.forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.lang === lang));
  });

  themeBtn?.setAttribute('aria-label', isNight ? t('pressDay') : t('pressNight'));
  applyMuteUI();
  if (activeHotspot) renderDrawer(activeHotspot);
}

langButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (btn.dataset.lang === lang) return;
    playClick();
    lang = btn.dataset.lang;
    safeSet('xr-room-lang', lang);
    applyLanguage();
  });
});

/* -------------------- Smooth Hover Tooltip -------------------- */
function showTooltip(id, x, y) {
  if (!tooltip || !id) return;
  tooltip.textContent = t(id);
  tooltip.style.left = `${x}px`;
  tooltip.style.top = `${y - 16}px`;
  tooltip.hidden = false;
}

function hideTooltip() {
  if (tooltip) tooltip.hidden = true;
}

/* -------------------- Native In-Page Vinyl Playback (Built-in Lo-Fi Synth + Optional Local MP3) -------------------- */
async function playTrack(idx) {
  const reqId = ++playRequestSeq;
  activeTrackIdx = idx;
  userPausedVinyl = false;
  const track = TRACKS[idx];
  let started = false;
  if (track?.audio) {
    started = await playAudioUrl(track.audio);
  }
  if (reqId !== playRequestSeq || userPausedVinyl) return;
  if (!started) {
    try {
      started = Boolean(await startVinyl(idx));
    } catch {
      started = false;
    }
  }
  if (reqId !== playRequestSeq || userPausedVinyl) return;
  isVinylPlaying = started;
  room?.setRecordState(started ? 'playing' : 'paused');
  if (activeHotspot === 'vinyl') renderVinylSection();
}

function pauseTrack() {
  playRequestSeq += 1;
  userPausedVinyl = true;
  isVinylPlaying = false;
  stopVinyl();
  room?.setRecordState('paused');
  if (activeHotspot === 'vinyl') renderVinylSection();
}

function triggerAutoStart() {
  if (autoStarted || userPausedVinyl || isMuted()) return;
  autoStarted = true;
  playTrack(activeTrackIdx);
}

/* -------------------- Drawer Renderers -------------------- */
function bindCopyEmail(btnId) {
  document.getElementById(btnId)?.addEventListener('click', async () => {
    playClick();
    try {
      await navigator.clipboard.writeText(EMAIL);
      showToast(t('copied'));
    } catch {
      showToast(t('copyFail'));
    }
  });
}

/* -------------------- Bespoke SVG Visual Diagrams for Apple Story Cards -------------------- */
const DIAGRAMS = {
  cima: () => `
    <svg viewBox="0 0 420 155" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="14" y="12" width="392" height="131" rx="14" fill="var(--canvas)" stroke="var(--rule)"/>
      <text x="28" y="33" fill="var(--ink)" font-size="11.5" font-weight="700" letter-spacing=".04em">CIMA v11 · UPSTREAM &amp; PRISM</text>
      <text x="392" y="33" text-anchor="end" fill="var(--rose-deep)" font-size="10" font-weight="700">166 原片 · 8 类动作</text>
      <line x1="28" y1="42" x2="392" y2="42" stroke="var(--rule)"/>
      <rect x="26" y="54" width="84" height="50" rx="9" fill="#2e507718"/>
      <text x="68" y="74" text-anchor="middle" fill="var(--ink)" font-size="10.5" font-weight="700">YOLO26m</text>
      <text x="68" y="90" text-anchor="middle" fill="var(--muted)" font-size="9">人物定位·骨架</text>
      <path d="M113 79 h12" stroke="var(--muted)" stroke-width="1.4"/>
      <rect x="128" y="54" width="120" height="50" rx="9" fill="var(--hover)"/>
      <text x="188" y="74" text-anchor="middle" fill="var(--rose-deep)" font-size="10.5" font-weight="700">冻结 X3D-S + PCA</text>
      <text x="188" y="90" text-anchor="middle" fill="var(--muted)" font-size="9">整帧 + 手/头/脚局部</text>
      <path d="M251 79 h12" stroke="var(--muted)" stroke-width="1.4"/>
      <rect x="266" y="54" width="128" height="50" rx="9" fill="#2e5077"/>
      <text x="330" y="74" text-anchor="middle" fill="#fffaf1" font-size="10.5" font-weight="700">PRISM HSMM</text>
      <text x="330" y="90" text-anchor="middle" fill="#dce7f5" font-size="9">时序定位 · 人工复核</text>
      <text x="210" y="128" text-anchor="middle" fill="var(--muted)" font-size="9.5">UCF 方法筛选 → SSBD 三类定位 → StimASD 八类开发（4s 窗 / 1s 步长）</text>
    </svg>`,
  ctrip: () => `
    <svg viewBox="0 0 420 155" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="14" y="12" width="392" height="131" rx="14" fill="var(--canvas)" stroke="var(--rule)"/>
      <text x="28" y="34" fill="var(--ink)" font-size="11" font-weight="700">TRIP.COM DATA PIPELINE</text>
      <text x="392" y="34" text-anchor="end" fill="var(--rose-deep)" font-size="10.5" font-weight="700">Acc 86.28%</text>
      <line x1="28" y1="43" x2="392" y2="43" stroke="var(--rule)"/>
      <rect x="28" y="58" width="84" height="66" rx="10" fill="#2e507718"/>
      <text x="70" y="83" text-anchor="middle" fill="var(--ink)" font-size="13" font-weight="700">10.37M</text>
      <text x="70" y="100" text-anchor="middle" fill="var(--muted)" font-size="9.5">原始 JSONL</text>
      <path d="M116 91 h16" stroke="var(--muted)" stroke-width="1.5" marker-end="url(#arr)"/>
      <rect x="136" y="58" width="90" height="66" rx="10" fill="var(--hover)"/>
      <text x="181" y="83" text-anchor="middle" fill="var(--rose-deep)" font-size="13" font-weight="700">68,175</text>
      <text x="181" y="100" text-anchor="middle" fill="var(--muted)" font-size="9.5">149 字段宽表</text>
      <path d="M230 91 h16" stroke="var(--muted)" stroke-width="1.5"/>
      <rect x="250" y="58" width="142" height="66" rx="10" fill="#2e5077"/>
      <text x="321" y="81" text-anchor="middle" fill="#fffaf1" font-size="13" font-weight="700">5.39M 情感入库</text>
      <text x="321" y="99" text-anchor="middle" fill="#dce7f5" font-size="9.2">服务 · 环境 · 位置 · 性价比 · 产品</text>
    </svg>`,
  smartgo: () => `
    <svg viewBox="0 0 420 155" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="14" y="12" width="392" height="131" rx="14" fill="var(--canvas)" stroke="var(--rule)"/>
      <g transform="translate(36,30)">
        <polygon points="85,12 170,38 85,64 0,38" fill="#8caed440" stroke="var(--ink)" stroke-width="1.2"/>
        <polygon points="85,36 170,62 85,88 0,62" fill="#e6a4b448" stroke="var(--rose-deep)" stroke-width="1.2"/>
        <polygon points="85,60 170,86 85,112 0,86" fill="#dfc49e45" stroke="var(--ink)" stroke-width="1.2"/>
        <path d="M56 38 L85 50 L118 62 L85 84" fill="none" stroke="var(--rose-deep)" stroke-width="2" stroke-dasharray="4 3"/>
        <circle cx="56" cy="38" r="4" fill="var(--ink)"/>
        <circle cx="85" cy="84" r="4.5" fill="var(--rose-deep)"/>
      </g>
      <text x="235" y="48" fill="var(--ink)" font-size="13" font-weight="700">SmartGo · 正大广场</text>
      <text x="235" y="70" fill="var(--muted)" font-size="10.5">· B3–10F 共 13 层可编辑 SVG</text>
      <text x="235" y="90" fill="var(--muted)" font-size="10.5">· 38 组电梯楼梯 / 164 标记 0 误差</text>
      <text x="235" y="110" fill="var(--rose-deep)" font-size="10.5" font-weight="700">· Figma 7 屏 · 57 项交互跳转</text>
    </svg>`,
  modeling: () => `
    <svg viewBox="0 0 420 155" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="14" y="12" width="392" height="131" rx="14" fill="var(--canvas)" stroke="var(--rule)"/>
      <text x="28" y="34" fill="var(--ink)" font-size="11" font-weight="700">CUMCM 2025 · NIPT &amp; CYBERC Au₂₀</text>
      <line x1="36" y1="120" x2="215" y2="120" stroke="var(--rule)" stroke-width="1.2"/>
      <line x1="36" y1="48" x2="36" y2="120" stroke="var(--rule)" stroke-width="1.2"/>
      <path d="M38 112 Q85 92 130 68 T210 52" fill="none" stroke="var(--ink)" stroke-width="2.2"/>
      <path d="M38 116 Q95 104 145 86 T210 66" fill="none" stroke="var(--rose-deep)" stroke-width="2.2"/>
      <circle cx="130" cy="68" r="4" fill="var(--ink)"/>
      <circle cx="145" cy="86" r="4" fill="var(--rose-deep)"/>
      <text x="238" y="64" fill="var(--rose-deep)" font-size="12.5" font-weight="700">江苏省三等奖</text>
      <text x="238" y="84" fill="var(--muted)" font-size="10.5">BMI 分组达标时点 + 集成分类</text>
      <text x="238" y="106" fill="var(--muted)" font-size="10.5">999 个 Au₂₀ 金团簇 · 6 类回归</text>
    </svg>`,
  systems: () => `
    <svg viewBox="0 0 420 155" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="14" y="12" width="392" height="131" rx="14" fill="var(--canvas)" stroke="var(--rule)"/>
      <text x="28" y="34" fill="var(--ink)" font-size="11" font-weight="700">AI WORKFLOWS &amp; DISTRIBUTED SYSTEMS</text>
      <rect x="30" y="54" width="106" height="68" rx="10" fill="var(--hover)"/>
      <text x="83" y="82" text-anchor="middle" fill="var(--ink)" font-size="11.5" font-weight="700">Douyin Forge</text>
      <text x="83" y="100" text-anchor="middle" fill="var(--muted)" font-size="9.5">Obsidian + Skills</text>
      <rect x="157" y="54" width="106" height="68" rx="10" fill="#2e507718"/>
      <text x="210" y="82" text-anchor="middle" fill="var(--ink)" font-size="11.5" font-weight="700">BlueMax AI</text>
      <text x="210" y="100" text-anchor="middle" fill="var(--muted)" font-size="9.5">80 问卷 · 组长</text>
      <rect x="284" y="54" width="106" height="68" rx="10" fill="var(--hover)"/>
      <text x="337" y="82" text-anchor="middle" fill="var(--rose-deep)" font-size="11.5" font-weight="700">CSI205TC</text>
      <text x="337" y="100" text-anchor="middle" fill="var(--muted)" font-size="9.5">Socket · Spark</text>
    </svg>`,
};

/* -------------------- Structured Case Study Data (Ready for extra images/URLs) -------------------- */
function getStories() {
  const ghHref = GITHUB_PROFILE || 'https://github.com';
  return [
    {
      id: 'hero',
      isHero: true,
      kicker: 'XJTLU · TAICANG · 2024–2028',
      title: txt('许然 · Ran Xu', 'Ran Xu · 许然'),
      desc: txt(
        '我对计算机视觉和视频时序建模感兴趣。在 CIMA 儿童行为视频分析项目里，我参与数据调研与整理、UCF / SSBD / StimASD 多阶段实验、基于 YOLO + X3D 的动作识别、PRISM 时序处理和系统集成。',
        'I am interested in computer vision and modelling how actions unfold in video. On CIMA, I helped with data curation, UCF/SSBD/StimASD experiments, YOLO + X3D action recognition, PRISM temporal processing and system integration.'
      ),
      metrics: ['GPA 3.73/4.0', '10.37M+ records', txt('数模省三', 'CUMCM 3rd')],
      ghHref,
    },
    {
      id: 'cima',
      diagramImg: './assets/diagrams/cima-pipeline.svg',
      kicker: txt('CIMA 科研项目 · 视频动作识别与时序建模', 'CIMA RESEARCH · VIDEO ACTION RECOGNITION'),
      title: txt('CIMA · 儿童行为视频分析与上游识别', 'CIMA · Child Behavior Video Analysis'),
      desc: txt(
        '系统在视频里找出八类可能的动作及其时间范围，再经过时序处理和人工复核，生成可回看原片的观察记录与报告。',
        'The system locates possible events for 8 action classes in child behaviour videos. Temporal modelling and manual review produce reports linked to the source video.'
      ),
      metrics: ['166 原片 / 8 类动作', 'YOLO26m + X3D-S', 'PRISM HSMM'],
      caseStudy: {
        role: txt('参与方向：数据调研与整理 · 三阶段实验 · YOLO+X3D 上游识别 · PRISM 时序与系统集成', 'Role: Data Curation · 3-Stage Experiments · YOLO+X3D Upstream · PRISM & Integration'),
        diagrams: [
          { src: './assets/diagrams/cima-pipeline.svg', label: txt('CIMA v11 默认项目流程（点击放大）', 'CIMA v11 Default Pipeline (Click to zoom)') },
          { src: './assets/diagrams/cima-personal.svg', label: txt('我参与的工作（点击放大）', 'My contributions (Click to zoom)') },
        ],
        problem: txt(
          'CIMA 是一个面向儿童行为视频分析的研究项目。系统从视频中提取八类动作（挥臂、手指动作、撞头、自身转圈、踮脚走路、拍打自己、身体来回摇摆、咬手）候选及其时间范围，经过时序处理和人工复核，再生成可回溯的行为观察记录与资料报告。这些观察记录用于科研。',
          'CIMA is a research project for child behavior video analysis. It extracts 8-class action candidates and timestamps, applies temporal processing and human review, and generates traceable observation reports for research use.'
        ),
        approach: [
          txt('参与 UCF、SSBD 和 StimASD 多阶段实验，比较 RGB、骨架及融合路线，将评估从片段分类推进到动作事件的时间定位。', 'Participated in UCF, SSBD, and StimASD multi-stage experiments comparing RGB, skeleton, and fusion routes from clip classification to temporal event localization.'),
          txt('参与数据调研、视频与官方标注对齐、画质分层及异常处理；项目形成 166 条原片的本地 StimASD 集合（官方 376 段，异常处理后 371 段可读取区间），覆盖八类动作。', 'Aligned 166 local StimASD videos with 376 official segments (371 valid after anomaly handling), quality stratification, and unknown preservation.'),
          txt('参与 YOLO26m-pose 与冻结 X3D-S 结合的上游方案，融合完整画面及手、头、脚局部特征，完成 PCA 与八类分类头适配及候选事件输出。', 'Combined YOLO26m-pose with frozen X3D-S (full-frame + hand, head, and foot crops) and PCA heads for 8-class candidate generation.'),
          txt('参与 PRISM 相关时序处理（三类接入修正器 + PRISM HSMM，五类保留上游规则）和 v11 上下游集成，我也参与对齐原片时间轴、候选事件格式、人工复核和报告，便于从报告回查原片。', 'Contributed to PRISM HSMM temporal refinement and v11 end-to-end integration for traceable timestamps, human review, and reporting.'),
        ],
        results: [
          { v: '166 原片', k: txt('371 段有效标注', '371 Valid Segments') },
          { v: '8 类动作', k: txt('整帧 + 手/头/脚局部', 'Full + Part Crops') },
          { v: 'v11 集成', k: txt('上游组件与复核交接', 'Upstream & Review') },
        ],
      },
    },
    {
      id: 'ctrip',
      diagramImg: './assets/diagrams/ctrip-pipeline.svg',
      kicker: txt('上海携程总部 · 2026.07–09', 'TRIP.COM HQ · JUL–SEP 2026'),
      title: txt('旅游商户数据清洗与评论情感分析', '10M+ tourism records and review sentiment'),
      desc: txt(
        '使用 Yelp Open Dataset，清洗 1,037 万条多源记录，整理出 149 字段特征宽表，并对 539 万条评论做情感分类。五维口碑另在抽样评论上分析。',
        'Using the Yelp Open Dataset, I cleaned 10.37M records, built a 149-field feature table and scored 5.39M reviews for sentiment. I analysed 5 aspects on a separate review sample.'
      ),
      metrics: ['1,037 万记录', 'Acc 86.28%', '539 万评论'],
      caseStudy: {
        role: txt('数据分析实习生 · 上海携程总部（2026.07.06–2026.09.04）', 'Data Analysis Intern · Trip.com Group HQ (Jul–Sep 2026)'),
        diagrams: [
          { src: './assets/diagrams/ctrip-pipeline.svg', label: txt('数据清洗与情感分析流程（点击放大）', 'Data cleaning and sentiment analysis (Click to zoom)') },
          { src: './assets/diagrams/ctrip-metrics.svg', label: txt('核心评估指标与五维度方面情感（点击放大）', 'Model Metrics & 5-Aspect ABSA Breakdown (Click to zoom)') },
        ],
        problem: txt(
          '商户、评论、用户、打卡和图片数据中有重复、缺失、异常和跨表关联失败的问题。星级评分也很难说明哪项服务收到差评，或不同商户的口碑差在哪里。',
          'The JSONL tables had duplicate records, missing values and broken joins. Star ratings alone gave little detail about which aspects of service customers liked or disliked.'
        ),
        approach: [
          txt('多源清洗与入库：使用 Python 与 SQL 完成 6 类约 1,037 万条 JSONL 原始记录的解析、入库与质量核查，核心数据集清洗后保留率均达到 98.90% 以上。', 'Multi-source ETL: parsed and audited ~10.37M JSONL records across 6 tables in Python & SQL with ≥98.90% core retention.'),
          txt('商户筛选与特征宽表：结合旅游业务场景筛出 68,175 家旅游商户（人工抽样分类一致率 95.5%），整合商户、用户、时间与空间特征，形成 150,243 行 × 149 字段商户特征宽表。', 'Feature engineering: identified 68,175 tourism merchants (95.5% manual audit agreement) and built a 150,243 × 149 wide feature table.'),
          txt('情感建模与批量入库：以评论星级为弱标签，基于 30 万条评论训练 TF-IDF + 逻辑回归与朴素贝叶斯并做误差优化（测试准确率 86.28%、Macro-F1 76.84%、负面类 F1 85.26%），完成约 539 万条旅游评论批量情感分析入库，支持按商户、城市、业态与时间查询对比。', 'Sentiment modeling: trained TF-IDF + Logistic Regression on 300k reviews (86.28% accuracy, 85.26% negative F1) and batch-scored 5.39M reviews into queryable SQL storage.'),
          txt('五维度句子级方面情感（ABSA）：针对 2.4 万条分层抽样评论，围绕服务、环境、位置、性价比和产品五个维度产出约 9.85 万条句子级方面情感记录，并交付词典、结果表与分析报告。', 'Aspect-based sentiment: extracted ~98.5k sentence-level aspect records from 24k stratified reviews across Service, Ambience, Location, Value, and Product, delivering lexicons and reports.'),
        ],
        results: [
          { v: '1,037 万', k: txt('保留率 ≥ 98.9%', 'Retention ≥ 98.9%') },
          { v: '86.28%', k: txt('负面 F1 85.26%', 'Neg F1 85.26%') },
          { v: '539 万', k: txt('9.85 万五维 ABSA', '98.5k ABSA Records') },
        ],
      },
    },
    {
      id: 'smartgo',
      diagramImg: './assets/diagrams/smartgo-spatial.jpg',
      kicker: 'ENT207TC · DIGITAL STARTUP LAB · 9LONG',
      title: txt('SmartGo · 上海正大广场空间导览系统', 'SmartGo · Super Brand Mall Wayfinding'),
      desc: txt(
        '覆盖 B3–10F 共 13 层空间叠览与 3D/2D 跨楼层路线规划，连接顾客室内导览与商户客流分析。',
        '13-floor spatial explorer (B3–10F) and 3D/2D cross-floor navigation linking visitor wayfinding with merchant analytics.'
      ),
      metrics: ['13 层 SVG 叠览', '164 标记 0 误差', '57 项 Figma 交互'],
      caseStudy: {
        role: txt('地图数据整理 · 交互原型设计与功能验证 · 9Long 项目组（2026.09–至今）', 'Spatial Data · UX Prototyping & Verification · ENT207TC'),
        diagrams: [
          { src: './assets/diagrams/smartgo-spatial.jpg', label: txt('正大广场 13 层楼层叠览与电梯垂直坐标（点击放大）', '13-Floor Spatial Explorer & Lift Alignment (Click to zoom)') },
          { src: './assets/diagrams/smartgo-3dmap.jpg', label: txt('SmartGo 3D 跨楼层导航实景：1F→5F 换乘路线（点击放大）', '3D Cross-Floor Route View: 1F → 5F (Click to zoom)') },
          { src: './assets/diagrams/smartgo-route.jpg', label: txt('顾客端分步导航方案：始祖鸟 → 电梯 P3 → NewBalance（点击放大）', 'Step-by-Step Navigation Plan (Click to zoom)') },
        ],
        problem: txt(
          '大型商业综合体（如上海正大广场 B3–10F 共 13 层）中，顾客查到店名后仍常迷失在跨楼层换乘电梯与复杂动线里；运营端也缺乏将顾客寻路与客流、销售趋势打通的可视化工具。',
          'In 13-floor mega-malls like Shanghai Super Brand Mall, visitors struggle with vertical elevator transfers while operators lack unified traffic and navigation insights.'
        ),
        approach: [
          txt('13 层官方地图资产核对：整理导出覆盖 B3–B1 及 1–10 层的 13 层可编辑 SVG 地图，完成 38 组电梯/楼梯设施与 164 个楼层标记的官网一致性核对（不匹配数为 0），修正停靠层遗漏与标记重叠。', 'Exported 13 editable SVG floor maps (B3–10F) and verified 38 lift/staircase groups and 164 markers against official records with 0 mismatches.'),
          txt('产品原型与交互流程：推进 Figma 七屏英文长原型细化并配置 57 项交互跳转动作（0 缺失目标），梳理 Pixso 商户发现、路线偏好、跨层换乘导航与到达反馈全流程。', 'Refined 7 English Figma screens with 57 verified transitions and mapped end-to-end store discovery, transfer routing, and arrival feedback.'),
          txt('我协助团队制作演示网站，支持 3D/2D 地图、中英文切换和 13 层地图叠览，并整理运行截图、数据核对记录和阶段报告。', 'Supported the live bilingual 3D/2D web demo and compiled visual verification records and stage reports.'),
        ],
        results: [
          { v: '13 层', k: txt('B3–10F 可编辑 SVG', 'Editable SVG Maps') },
          { v: '0 误差', k: txt('38 设施 / 164 标记', '38 Lifts / 164 Markers') },
          { v: '57 项', k: txt('Figma 原型交互动作', 'Figma Interactions') },
        ],
      },
    },
    {
      id: 'modeling',
      diagramImg: './assets/diagrams/modeling-nipt.svg',
      kicker: txt('数模省三 · 竞赛与统计建模', 'COMPETITIONS · MATHEMATICAL MODELING'),
      title: txt('NIPT 时点优化 · Au₂₀ 预测 · 气温建模', 'NIPT Timing · Au₂₀ Clusters · Climate'),
      desc: txt(
        '2025 全国大学生数学建模竞赛 C 题获江苏省三等奖；CyberC 2025 完成 999 个金团簇 6 类回归对比，并完成 21 城 55 年气温建模。',
        'CUMCM 2025 Jiangsu 3rd Prize on NIPT timing optimization, 6-model regression on 999 Au₂₀ clusters, and 55-year US climate modeling.'
      ),
      metrics: [txt('江苏省三等奖', 'Jiangsu 3rd'), '999 Au₂₀', '21 城 55 年'],
      caseStudy: {
        role: txt('数学建模 · 特征工程 · LaTeX 论文撰写（2025.09–2025.11）', 'Mathematical Modeling · Feature Engineering · Overleaf (Sep–Nov 2025)'),
        diagrams: [
          { src: './assets/diagrams/modeling-nipt.svg', label: txt('CUMCM 2025 NIPT 分组优化 · CyberC Au₂₀ · DTS110 建模总览（点击放大）', 'CUMCM 2025 NIPT · CyberC Au₂₀ · DTS110 Modeling Overview (Click to zoom)') },
        ],
        problem: txt(
          '在临床无创产前检测（NIPT）中，统一检测孕周忽略孕妇个体 BMI 对胎儿 Y 染色体浓度达标时间的影响；在计算化学与气候统计场景中，则需要用可解释的数据驱动回归模型替代高成本计算并识别长期趋势。',
          'Uniform NIPT cutoffs ignore individual BMI effects on fetal DNA concentration, while quantum energy computation for Au₂₀ clusters and long-horizon climate analysis require interpretable, data-driven statistical models.'
        ),
        approach: [
          txt('CUMCM 2025 C 题（江苏省三等奖）：构建孕周—BMI—Y 染色体浓度多变量统计模型，按 BMI 区间分组求解最佳检测达标时点，完成测量误差敏感性分析与多模型加权集成分类，并负责 Overleaf LaTeX 论文排版与图表呈现。', 'CUMCM 2025 Problem C (Jiangsu 3rd Prize): Modeled gestational age, BMI, and Y-chromosome concentration, optimized BMI-grouped testing windows with error sensitivity analysis and weighted ensemble classification, and typeset the paper in Overleaf.'),
          txt('CyberC 2025 金团簇能量预测：基于 999 个 Au₂₀ 三维原子坐标样本构造原子间距离统计特征，比较 6 类回归模型的预测误差和泛化能力，并分析坐标局部扰动下的模型稳定性。', 'CyberC 2025 Au₂₀ Energy Prediction: Extracted interatomic distance features from 999 3D cluster structures, benchmarked 6 regression models, and evaluated robustness under local coordinate perturbations.'),
          txt('DTS110 美国 21 城气温建模（1961–2015）：清洗 55 年跨城市气象序列，构建线性回归与多项式模型分析不同纬度城市的长期升温趋势、季节波动与残差分布。', 'DTS110 US 21-City Climate Modeling (1961–2015): Cleaned 55-year multi-city temperature series and built regression models to quantify long-term warming trends, seasonality, and residual patterns.'),
        ],
        results: [
          { v: '省三等奖', k: txt('2025 全国数模 C 题', 'CUMCM 2025 Problem C') },
          { v: '999 × 6', k: txt('Au₂₀ 样本 × 回归对比', 'Au₂₀ Samples × Models') },
          { v: '21 城', k: txt('1961–2015 气温建模', '55-Year Climate Series') },
        ],
      },
    },
    {
      id: 'systems',
      diagramImg: './assets/diagrams/systems-forge.svg',
      kicker: txt('产品原型 · AI 工作流 · 分布式系统', 'PRODUCT · AI TOOLS · DISTRIBUTED SYSTEMS'),
      title: txt('Douyin Forge · BlueMax AI · CSI205TC', 'Douyin Forge · BlueMax AI · CSI205TC'),
      desc: txt(
        '我写了一个三阶段工具，把抖音收藏整理成 Agent Skills；也带队根据 80 份问卷做了情绪支持原型，并完成网络与分布式计算实验。',
        'I built a 3-stage tool for turning saved Douyin posts into Agent Skills, led a team that built a student emotional support prototype based on 80 surveys, and completed networking and distributed computing labs.'
      ),
      metrics: ['3 Agent Skills', '80 问卷·组长', 'Hadoop & Spark'],
      caseStudy: {
        role: txt('项目组长 / 独立开发者 · 2025–2026', 'Team Lead / Solo Developer · 2025–2026'),
        diagrams: [
          { src: './assets/diagrams/systems-forge.svg', label: txt('Douyin Skill Forge 三阶段流程和 BlueMax AI 原型（点击放大）', 'Douyin Skill Forge 3-Stage Pipeline & BlueMax AI Workflow (Click to zoom)') },
          { src: './assets/diagrams/systems-csi205.svg', label: txt('CSI205TC 抓包与 Hadoop/Spark 实验（点击放大）', 'CSI205TC Networking & Distributed Computing Lab Suite (Click to zoom)') },
        ],
        problem: txt(
          '我想把散落在抖音收藏里的 UI 和 AI 资料整理成能查找、能复用的内容。BlueMax AI 从学生问卷出发，做一个可在本地使用的情绪记录原型。课程实验则从协议抓包做起，逐步复现分布式计算任务。',
          'I wanted to organise saved UI and AI posts so I could find and reuse them. For BlueMax AI, we used student survey responses to design a check-in prototype that runs locally. The coursework covers packet capture and distributed computing.'
        ),
        approach: [
          txt('Douyin Skill Forge（独立开发）：用官方 douyin-open-cli 拉取并筛选收藏，再整理进本地交互看板和 Obsidian，最后把可复用的方法写成可执行的 Agent Skills。我做了 dy-ui-design、dy-vibe-coding 和 dy-prompt-craft 三个领域 Skill。', 'Douyin Skill Forge (Solo): I split the local workflow into 3 steps. I fetch and filter posts with the CLI, organise them in a dashboard and Obsidian, then turn reusable methods into executable Agent Skills. The resulting skills are dy-ui-design, dy-vibe-coding and dy-prompt-craft.'),
          txt('BlueMax AI 情绪支持原型（项目组长）：统筹团队分工与 80 份有效大学生问卷分析，将痛点提炼为本地优先、保护隐私的 HTML/CSS/JS 情绪自评与温和对话交互原型。', 'BlueMax AI Emotional Support Prototype (Team Lead): Led team coordination and analyzed 80 valid student surveys to build a local-first, privacy-preserving HTML/CSS/JS check-in and conversation prototype.'),
          txt('CSI205TC 网络与分布式计算（Q1–Q5）：独立完成 Python TCP/UDP 视频流与 Wireshark 抓包对比、GitHub Pages 3D 个人主页部署与 DNS/TCP/TLS 分析、纯 Python MapReduce、Hadoop vs. Spark 性能基准以及 Spark MLlib 机器学习实验。', 'CSI205TC Networking & Distributed Computing (Q1–Q5): Implemented Python TCP/UDP video streaming with Wireshark analysis, this 3D GitHub Pages site with DNS/TCP/TLS inspection, pure-Python MapReduce, Hadoop vs. Spark benchmarks, and Spark MLlib modeling.'),
        ],
        results: [
          { v: '3 个', k: txt('领域 Agent Skills', 'Agent Skills') },
          { v: '80 份', k: txt('BlueMax 有效调研问卷', 'BlueMax Valid Surveys') },
          { v: 'Q1–Q5', k: txt('网络与分布式实验全套', 'Networking and distributed computing labs') },
        ],
      },
    },
    {
      id: 'toolkit',
      isToolkit: true,
      kicker: txt('技能 · 运营实习 · 校园社团', 'TOOLKIT · OPS · CAMPUS'),
      title: txt('技术栈与校园经历', 'Toolkit & Campus Life'),
      desc: txt(
        '我平时写代码、处理数据，也做交互原型。在苏州鼎睿达做外贸数据运营实习时，整理档案后，资料查找效率提高约 40%。',
        'I write code, work with data and build interface prototypes. During my internship at Dingruida Automation, I reorganised records and improved retrieval efficiency by about 40%.'
      ),
      metrics: ['Python / SQL', 'Figma / LaTeX', '效率 +40%'],
    },
  ];
}

function openDiagramZoom(src, label) {
  document.getElementById('stickerLightbox')?.remove();
  const lb = document.createElement('div');
  lb.id = 'stickerLightbox';
  lb.className = 'lightbox';
  lb.innerHTML = `
    <div class="lightbox-inner">
      <img src="${src}" alt="${label}" style="background:#fff;padding:12px">
      <div class="lightbox-bar">
        <span>${label}</span>
        <button type="button" id="lbClose">✕</button>
      </div>
    </div>
  `;
  lb.addEventListener('click', (e) => {
    if (e.target === lb) closeLightbox();
  });
  document.body.appendChild(lb);
  lightboxIdx = 0;
  document.getElementById('lbClose')?.addEventListener('click', closeLightbox);
}

function closeCaseModal() {
  document.getElementById('caseModalBackdrop')?.remove();
  activeCaseId = null;
}

function syncRailToStory(storyId) {
  const stories = getStories();
  const idx = stories.findIndex((s) => s.id === storyId);
  if (idx < 0) return;
  appleSlideIdx = idx;
  const rail = document.getElementById('appleRail');
  const dotEls = drawerContent.querySelectorAll('.apple-dot');
  const card = rail?.children[idx];
  if (card && rail) {
    rail.scrollTo({ left: card.offsetLeft - 2, behavior: 'smooth' });
  }
  dotEls.forEach((d, i) => d.classList.toggle('active', i === idx));
}

function openCaseModal(storyId) {
  const stories = getStories();
  const caseStories = stories.filter((s) => s.caseStudy);
  const caseIdx = caseStories.findIndex((s) => s.id === storyId);
  const story = caseStories[caseIdx];
  if (!story) return;

  activeCaseId = story.id;
  syncRailToStory(story.id);

  const cs = story.caseStudy;
  let visualHtml = '';
  if (cs.diagrams?.length) {
    visualHtml = `<div class="case-visual-box">${cs.diagrams
      .map(
        (d, i) => `
        <button type="button" class="case-diagram-btn" data-zoom-idx="${i}">
          <img src="${d.src}" alt="${d.label}">
          <div class="case-diagram-cap"><span>${d.label}</span><span>↗</span></div>
        </button>`
      )
      .join('')}</div>`;
  } else if (story.diagram) {
    visualHtml = `<div class="case-visual-box">${DIAGRAMS[story.diagram]()}</div>`;
  }

  const prevStory = caseStories[caseIdx - 1] || null;
  const nextStory = caseStories[caseIdx + 1] || null;

  let backdrop = document.getElementById('caseModalBackdrop');
  const isNew = !backdrop;
  if (isNew) {
    backdrop = document.createElement('div');
    backdrop.id = 'caseModalBackdrop';
    backdrop.className = 'case-modal-backdrop';
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        playClick();
        closeCaseModal();
      }
    });
    document.body.appendChild(backdrop);
  }

  backdrop.innerHTML = `
    <div class="case-modal" role="dialog" aria-modal="true" aria-label="${story.title}">
      <div class="case-modal-bar">
        <button type="button" class="case-back" id="caseBackBtn">← ${txt('返回画廊', 'Back to Gallery')}</button>
        <div class="case-modal-nav">
          <button type="button" class="case-nav-btn" id="casePrevBtn" ${prevStory ? '' : 'disabled'}>‹ ${txt('上一个', 'Prev')}</button>
          <span class="case-nav-count">${caseIdx + 1} / ${caseStories.length}</span>
          <button type="button" class="case-nav-btn" id="caseNextBtn" ${nextStory ? '' : 'disabled'}>${txt('下一个', 'Next')} ›</button>
          <button type="button" class="case-close-btn" id="caseCloseBtn" aria-label="${txt('关闭详情', 'Close')}">✕</button>
        </div>
      </div>
      <div class="case-modal-scroll" id="caseModalScroll">
        <div class="case-view">
          <div>
            <span class="story-kicker">${story.kicker}</span>
            <h3 class="story-title" style="margin-top:4px;font-size:26px">${story.title}</h3>
            <p class="subtle" style="margin:6px 0 0;font-size:12.5px">${cs.role}</p>
          </div>
          ${visualHtml}
          <div class="case-metrics-grid">
            ${cs.results.map((r) => `<div class="case-metric"><strong>${r.v}</strong><span>${r.k}</span></div>`).join('')}
          </div>
          <div class="case-sec">
            <h4>${txt('项目背景', 'Project background')}</h4>
            <p>${cs.problem}</p>
          </div>
          <div class="case-sec">
            <h4>${txt('我做了什么', 'My contributions')}</h4>
            <ul class="case-list">${cs.approach.map((a) => `<li>${a}</li>`).join('')}</ul>
          </div>
        </div>
      </div>
    </div>
  `;

  const closeHandler = () => {
    playClick();
    closeCaseModal();
  };
  document.getElementById('caseBackBtn')?.addEventListener('click', closeHandler);
  document.getElementById('caseCloseBtn')?.addEventListener('click', closeHandler);

  if (prevStory) {
    document.getElementById('casePrevBtn')?.addEventListener('click', () => {
      playClick();
      openCaseModal(prevStory.id);
    });
  }
  if (nextStory) {
    document.getElementById('caseNextBtn')?.addEventListener('click', () => {
      playClick();
      openCaseModal(nextStory.id);
    });
  }

  backdrop.querySelectorAll('[data-zoom-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const d = cs.diagrams[Number(btn.dataset.zoomIdx)];
      if (d) {
        playClick();
        openDiagramZoom(d.src, d.label);
      }
    });
  });

  const scroller = document.getElementById('caseModalScroll');
  if (scroller) scroller.scrollTop = 0;
}

function renderDeskSection() {
  const stories = getStories();

  const cardsHtml = stories
    .map((s) => {
      if (s.isHero) {
        return `
          <article class="story-card is-hero-card">
            <div class="story-body" style="padding:26px 24px">
              <span class="story-kicker">${s.kicker}</span>
              <h3 class="story-title" style="font-size:32px;margin-top:6px">${s.title}</h3>
              <p class="story-desc" style="margin-top:6px">${s.desc}</p>
              <div class="story-mini-metrics" style="margin-top:14px">
                ${s.metrics.map((m) => `<span>${m}</span>`).join('')}
              </div>
              <div class="story-foot" style="border-top:1px solid var(--rule);margin-top:18px;padding-top:14px">
                <span class="email" style="font-size:12px;font-weight:600">${EMAIL}</span>
                <div class="contact-actions">
                  <button type="button" class="action primary" id="deskCopyEmail" style="min-height:34px;padding:0 12px">${iconSvg('copy')}<span>${txt('复制', 'Copy')}</span></button>
                  <a class="action" href="${s.ghHref}" target="_blank" rel="noopener noreferrer" style="min-height:34px;padding:0 12px"><span>GitHub</span>${iconSvg('arrow')}</a>
                </div>
              </div>
            </div>
          </article>`;
      }
      if (s.isToolkit) {
        return `
          <article class="story-card">
            <div class="story-body" style="padding:22px">
              <span class="story-kicker">${s.kicker}</span>
              <h3 class="story-title">${s.title}</h3>
              <dl class="spec-rows" style="margin:8px 0">
                <div class="spec-row" style="padding:8px 0"><dt>${txt('语言', 'Code')}</dt><dd>Python · C++ · SQL · HTML / CSS / JS</dd></div>
                <div class="spec-row" style="padding:8px 0"><dt>${txt('数据', 'Data')}</dt><dd>PostgreSQL · SQLite · MATLAB · Hadoop / Spark</dd></div>
                <div class="spec-row" style="padding:8px 0"><dt>${txt('设计', 'Design')}</dt><dd>Figma · Pixso · LaTeX (Overleaf) · VS Code</dd></div>
                <div class="spec-row" style="padding:8px 0"><dt>AI</dt><dd>ChatGPT · Codex · Claude Code</dd></div>
              </dl>
              <p class="story-desc" style="font-size:12px">· ${txt('苏州鼎睿达数据运营实习（50+ 档案 · 效率 +40%）', 'Dingruida Data Ops Intern (+40% efficiency)')}</p>
              <p class="story-desc" style="font-size:12px">· ${CLUBS.map((c) => p(c).split(' · ')[0]).join(' · ')}</p>
            </div>
          </article>`;
      }
      const cardVisual = s.diagramImg
        ? `<img src="${s.diagramImg}" alt="${s.title}">`
        : DIAGRAMS[s.diagram]();
      return `
        <article class="story-card is-clickable">
          <div class="story-visual" data-open-case="${s.id}" title="${txt('查看项目详情', 'View case study')}">${cardVisual}</div>
          <div class="story-body">
            <span class="story-kicker">${s.kicker}</span>
            <h3 class="story-title">${s.title}</h3>
            <p class="story-desc">${s.desc}</p>
            <div class="story-foot">
              <div class="story-mini-metrics">${s.metrics.map((m) => `<span>${m}</span>`).join('')}</div>
              <button type="button" class="story-plus" data-open-case="${s.id}" aria-label="${txt('查看详情', 'View details')}" title="${txt('查看项目详情', 'View case study')}">+</button>
            </div>
          </div>
        </article>`;
    })
    .join('');

  drawerContent.innerHTML = `
    <div class="apple-gallery-wrap">
      <div class="apple-rail" id="appleRail">${cardsHtml}</div>
      <div class="apple-controls">
        <div class="apple-dots" id="appleDots">
          ${stories.map((_, i) => `<button type="button" class="apple-dot ${i === appleSlideIdx ? 'active' : ''}" data-slide-to="${i}" aria-label="Slide ${i + 1}"></button>`).join('')}
        </div>
        <div class="apple-arrows">
          <button type="button" class="apple-arrow" id="applePrev" aria-label="${txt('上一张', 'Previous')}">‹</button>
          <button type="button" class="apple-arrow" id="appleNext" aria-label="${txt('下一张', 'Next')}">›</button>
        </div>
      </div>
    </div>
  `;

  const rail = document.getElementById('appleRail');
  const dotEls = drawerContent.querySelectorAll('.apple-dot');

  const scrollToSlide = (idx, instant = false) => {
    const clamped = Math.max(0, Math.min(stories.length - 1, idx));
    appleSlideIdx = clamped;
    const card = rail?.children[clamped];
    if (card && rail) {
      rail.scrollTo({ left: card.offsetLeft - 2, behavior: instant ? 'auto' : 'smooth' });
    }
    dotEls.forEach((d, i) => d.classList.toggle('active', i === clamped));
  };

  // Restore scroll position cleanly (e.g. after toggling language)
  if (appleSlideIdx > 0) {
    requestAnimationFrame(() => scrollToSlide(appleSlideIdx, true));
  }

  let scrollSyncTimer = null;
  rail?.addEventListener('scroll', () => {
    clearTimeout(scrollSyncTimer);
    scrollSyncTimer = setTimeout(() => {
      const cardW = (rail.children[0]?.offsetWidth || 380) + 14;
      const idx = Math.round(rail.scrollLeft / cardW);
      appleSlideIdx = Math.max(0, Math.min(stories.length - 1, idx));
      dotEls.forEach((d, i) => d.classList.toggle('active', i === appleSlideIdx));
    }, 60);
  }, { passive: true });

  dotEls.forEach((d) => {
    d.addEventListener('click', () => {
      playClick();
      scrollToSlide(Number(d.dataset.slideTo));
    });
  });

  document.getElementById('applePrev')?.addEventListener('click', () => {
    playClick();
    scrollToSlide(appleSlideIdx - 1);
  });
  document.getElementById('appleNext')?.addEventListener('click', () => {
    playClick();
    scrollToSlide(appleSlideIdx + 1);
  });

  drawerContent.querySelectorAll('[data-open-case]').forEach((el) => {
    el.addEventListener('click', () => {
      playClick();
      openCaseModal(el.dataset.openCase);
    });
  });

  bindCopyEmail('deskCopyEmail');

  // If a case modal was already open (e.g. user toggled 中/EN), refresh it in place
  if (activeCaseId) {
    openCaseModal(activeCaseId);
  }
}

function stopPianoDemo() {
  pianoDemoTimers.forEach((id) => clearTimeout(id));
  pianoDemoTimers = [];
}

function runPianoDemo(sequence) {
  stopPianoDemo();
  let delay = 0;
  sequence.forEach(([noteIdx, stepMs]) => {
    const timer = setTimeout(() => {
      const note = PIANO_NOTES[noteIdx];
      if (!note) return;
      const btn = drawerContent.querySelector(`.piano-key[data-note="${note.key}"]`);
      btn?.classList.add('pressed');
      setTimeout(() => btn?.classList.remove('pressed'), 200);
      playPianoNote(note.freq);
      room?.playKey(noteIdx);
    }, delay);
    pianoDemoTimers.push(timer);
    delay += stepMs;
  });
}

function openLightbox(idx) {
  lightboxIdx = idx;
  document.getElementById('stickerLightbox')?.remove();
  const item = STICKERS[idx];
  if (!item) return;
  const lb = document.createElement('div');
  lb.id = 'stickerLightbox';
  lb.className = 'lightbox';
  lb.innerHTML = `
    <div class="lightbox-inner">
      <img src="${item.src}" alt="${p(item.title)}">
      <div class="lightbox-bar">
        <button type="button" id="lbPrev">←</button>
        <span>${p(item.title)} · 0${idx + 1} / 0${STICKERS.length}</span>
        <button type="button" id="lbNext">→</button>
        <button type="button" id="lbClose">✕</button>
      </div>
    </div>
  `;
  lb.addEventListener('click', (e) => {
    if (e.target === lb) closeLightbox();
  });
  document.body.appendChild(lb);
  document.getElementById('lbPrev')?.addEventListener('click', () => openLightbox((idx - 1 + STICKERS.length) % STICKERS.length));
  document.getElementById('lbNext')?.addEventListener('click', () => openLightbox((idx + 1) % STICKERS.length));
  document.getElementById('lbClose')?.addEventListener('click', closeLightbox);
}

function closeLightbox() {
  lightboxIdx = null;
  document.getElementById('stickerLightbox')?.remove();
}

function renderVinylSection() {
  const current = TRACKS[activeTrackIdx];
  drawerContent.innerHTML = `
    <div class="vinyl-mini-head">
      <div class="vinyl-disc-ui ${isVinylPlaying ? 'spinning' : ''}" aria-hidden="true"></div>
      <div style="flex:1;min-width:0">
        <h3>${p(current.title)}<span class="wave-bars ${isVinylPlaying ? 'active' : ''}" aria-hidden="true"><i></i><i></i><i></i><i></i></span></h3>
        <p class="subtle" style="margin:0">${t('artist')} · ${p(current.mood)}</p>
      </div>
      <button type="button" class="action primary" id="vinylPlayBtn">
        ${iconSvg(isVinylPlaying ? 'pause' : 'play')}
        <span>${isVinylPlaying ? t('pause') : t('play')}</span>
      </button>
    </div>
    <ul class="track-list">
      ${TRACKS.map(
        (tr, idx) => `
        <li>
          <button type="button" class="track" data-track-idx="${idx}" aria-pressed="${idx === activeTrackIdx}">
            ${iconSvg(idx === activeTrackIdx && isVinylPlaying ? 'pause' : 'play')}
            <span style="flex:1;min-width:0">
              <strong>${p(tr.title)}</strong>
              <span class="track-note" style="display:block">${p(tr.note)}</span>
            </span>
            <span class="track-mood">${p(tr.mood)}</span>
          </button>
        </li>`
      ).join('')}
    </ul>
  `;

  drawerContent.querySelectorAll('[data-track-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.trackIdx);
      if (idx === activeTrackIdx && isVinylPlaying) pauseTrack();
      else playTrack(idx);
    });
  });

  document.getElementById('vinylPlayBtn')?.addEventListener('click', () => {
    if (isVinylPlaying) pauseTrack();
    else playTrack(activeTrackIdx);
  });
}

function renderPianoSection() {
  drawerContent.innerHTML = `
    <div class="demo-row">
      <button type="button" class="action primary" id="demoTwinkle">♪ ${txt('示范：小星星', 'Demo: Twinkle Star')}</button>
      <button type="button" class="action" id="demoCanon">♪ ${txt('示范：卡农片段', 'Demo: Canon Phrase')}</button>
    </div>
    <div class="piano-keys" role="group" aria-label="${t('piano')}">
      ${PIANO_NOTES.map(
        (n) => `<button type="button" class="piano-key" data-note="${n.key}" data-freq="${n.freq}">${n.label}</button>`
      ).join('')}
    </div>
    <p class="subtle" style="margin:0">${t('pianoHelp')}</p>
    <div class="piano-meta">
      <div><strong>${txt('偏爱曲风', 'Favorite Style')}</strong>${txt('轻柔纯音乐与抒情流行钢琴改编', 'Soft instrumental & pop-ballad piano')}</div>
      <div><strong>${txt('3D 钢琴', '3D piano')}</strong>${txt('按键时，房间里的 3D 琴键也会动。', 'The room piano keys move as you play.')}</div>
    </div>
  `;

  drawerContent.querySelectorAll('.piano-key').forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      stopPianoDemo();
      btn.classList.add('pressed');
      setTimeout(() => btn.classList.remove('pressed'), 180);
      playPianoNote(Number(btn.dataset.freq));
      room?.playKey(idx);
    });
  });

  document.getElementById('demoTwinkle')?.addEventListener('click', () => {
    runPianoDemo([[0,320],[0,320],[4,320],[4,320],[5,320],[5,320],[4,580],[3,320],[3,320],[2,320],[2,320],[1,320],[1,320],[0,500]]);
  });

  document.getElementById('demoCanon')?.addEventListener('click', () => {
    runPianoDemo([[2,380],[1,380],[0,380],[6,380],[5,380],[4,380],[5,380],[6,440],[7,600]]);
  });
}

function renderSportSection() {
  const days = [
    { d: 'M', cls: 'on' },
    { d: 'T', cls: '' },
    { d: 'W', cls: 'swim' },
    { d: 'T', cls: 'on' },
    { d: 'F', cls: '' },
    { d: 'S', cls: 'swim' },
    { d: 'S', cls: 'on' },
  ];
  drawerContent.innerHTML = `
    <div class="sport-split">
      <div class="sport-col">
        <h3>${t('swim')}</h3>
        <div class="metric-pills">
          <span>${txt('自由泳 / 蛙泳', 'Freestyle')}</span>
          <span>800–1000m</span>
        </div>
        <p>${txt('写代码卡住时，我喜欢去游几圈，专心换气，也让脑子歇一会儿。', 'When I get stuck on code, a few laps give me a break. I just focus on my breathing.')}</p>
      </div>
      <div class="sport-col">
        <h3>${t('gym')}</h3>
        <div class="metric-pills">
          <span>${txt('力量训练', 'Strength')}</span>
          <span>${txt('核心拉伸', 'Core')}</span>
        </div>
        <p>${txt('我参加西浦健身社，每周运动 3–4 次。', 'I’m in the XJTLU Fitness Club and train 3–4 times a week.')}</p>
      </div>
    </div>
    <div class="rhythm-bar">
      <span class="subtle" style="font-size:12px;font-weight:600">${txt('一周运动节奏（蓝=游泳 · 粉=健身）', 'Weekly Rhythm (Blue=Swim · Rose=Gym)')}</span>
      <div class="rhythm-days">
        ${days.map((x) => `<span class="r-day ${x.cls}"><i></i>${x.d}</span>`).join('')}
      </div>
    </div>
  `;
}

function renderDioramaSection() {
  const ghHref = GITHUB_PROFILE || 'https://github.com';
  const ghLabel = GITHUB_PROFILE ? t('github') : t('githubHome');

  drawerContent.innerHTML = `
    <p class="subtle" style="margin:0 0 12px">${txt('这是我拼贴的 8 幅微缩造景。点照片可以放大。', 'I made these 8 miniature scenes with stickers. Click a photo to enlarge it.')}</p>
    <div class="sticker-grid">
      ${STICKERS.map(
        (st, i) => `
        <button type="button" class="sticker-card" data-sticker-idx="${i}">
          <img src="${st.src}" alt="${p(st.title)}" loading="lazy">
          <div class="sticker-cap">${p(st.title)}<span>0${i + 1}</span></div>
        </button>`
      ).join('')}
    </div>
    <div class="contact-strip" style="border-top:1px solid var(--rule);padding-top:14px">
      <span class="email">${EMAIL}</span>
      <div class="contact-actions">
        <button type="button" class="action primary" id="copyEmailAction">
          ${iconSvg('copy')}
          <span>${t('copy')}</span>
        </button>
        <a class="action" href="${ghHref}" target="_blank" rel="noopener noreferrer">
          <span>${ghLabel}</span>
          ${iconSvg('arrow')}
        </a>
      </div>
    </div>
  `;
  drawerContent.querySelectorAll('[data-sticker-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playClick();
      openLightbox(Number(btn.dataset.stickerIdx));
    });
  });
  bindCopyEmail('copyEmailAction');
}

function renderDrawer(id) {
  const titleMap = {
    desk: 'deskTitle',
    vinyl: 'vinylTitle',
    piano: 'pianoTitle',
    sport: 'sportTitle',
    diorama: 'dioramaTitle',
  };
  const titleKey = titleMap[id];
  if (!titleKey) return;

  drawer.classList.toggle('is-desktop', id === 'desk');
  drawerEmblem.innerHTML = iconSvg(id);
  drawerTitle.textContent = t(titleKey);

  if (id === 'desk') renderDeskSection();
  if (id === 'vinyl') renderVinylSection();
  if (id === 'piano') renderPianoSection();
  if (id === 'sport') renderSportSection();
  if (id === 'diorama') renderDioramaSection();
}

/* -------------------- Hotspot Navigation (Camera First -> Drawer Stagger) -------------------- */
function openHotspot(id) {
  const wasClosed = !activeHotspot;
  activeHotspot = id;
  clearTimeout(drawerTimer);

  layout.classList.add('focused');
  dockButtons.forEach((btn) => btn.setAttribute('aria-current', String(btn.dataset.hotspot === id)));
  room?.focus(id);
  hideTooltip();

  const reveal = () => {
    renderDrawer(id);
    drawer.classList.add('open');
    drawer.removeAttribute('inert');
    drawerScroll.scrollTop = 0;
    drawerTitle?.focus({ preventScroll: true });
  };

  if (wasClosed) {
    // Let the 3D camera arc smoothly toward the object first, then glide the panel in
    drawerTimer = setTimeout(reveal, 240);
  } else {
    reveal();
  }
}

function closeDrawer() {
  clearTimeout(drawerTimer);
  stopPianoDemo();
  closeLightbox();
  closeCaseModal();
  activeHotspot = null;
  drawer.classList.remove('open', 'is-desktop');
  drawer.setAttribute('inert', '');
  layout.classList.remove('focused');
  dockButtons.forEach((btn) => btn.removeAttribute('aria-current'));
  room?.focus(null);
}

function handleHotspotSelect(id) {
  if (id === 'lamp') {
    toggleTheme(true);
    return;
  }
  playClick();
  if (activeHotspot === id) {
    closeDrawer();
  } else {
    openHotspot(id);
  }
}

document.querySelectorAll('[data-hotspot]').forEach((btn) => {
  btn.addEventListener('click', () => handleHotspotSelect(btn.dataset.hotspot));
  btn.addEventListener('mouseenter', () => playHover());
});

document.getElementById('home')?.addEventListener('click', () => {
  playClick();
  closeDrawer();
});
document.getElementById('back')?.addEventListener('click', () => {
  playClick();
  closeDrawer();
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && lightboxIdx !== null) {
    closeLightbox();
    return;
  }
  if (e.key === 'Escape' && activeCaseId) {
    playClick();
    closeCaseModal();
    return;
  }
  if (e.key === 'Escape' && activeHotspot) {
    playClick();
    closeDrawer();
    return;
  }
  if (activeCaseId && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    e.preventDefault();
    document.getElementById(e.key === 'ArrowRight' ? 'caseNextBtn' : 'casePrevBtn')?.click();
    return;
  }
  if (activeHotspot === 'desk' && !activeCaseId && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    e.preventDefault();
    document.getElementById(e.key === 'ArrowRight' ? 'appleNext' : 'applePrev')?.click();
    return;
  }
  if (activeHotspot === 'piano' && !e.metaKey && !e.ctrlKey && !e.altKey) {
    const idx = PIANO_NOTES.findIndex((n) => n.key === e.key.toLowerCase());
    if (idx >= 0) {
      const note = PIANO_NOTES[idx];
      const btn = drawerContent.querySelector(`.piano-key[data-note="${note.key}"]`);
      btn?.classList.add('pressed');
      setTimeout(() => btn?.classList.remove('pressed'), 180);
      playPianoNote(note.freq);
      room?.playKey(idx);
    }
  }
});

/* -------------------- Boot 3D Room -------------------- */
applyLanguage();

// Auto-start vinyl music smoothly on the user's very first pointer/key interaction
window.addEventListener('pointerdown', triggerAutoStart, { once: true, passive: true });
window.addEventListener('keydown', triggerAutoStart, { once: true, passive: true });

try {
  room = createRoom(stage, {
    onSelect: (id) => handleHotspotSelect(id),
    onHover: (id, event) => {
      if (id !== lastHoveredId) {
        lastHoveredId = id;
        if (id && !activeHotspot) playHover();
      }
      if (!id || !event || activeHotspot) {
        hideTooltip();
        return;
      }
      const rect = stage.getBoundingClientRect();
      showTooltip(id, event.clientX - rect.left, event.clientY - rect.top);
    },
    onFailure: () => {
      if (sceneStatus) {
        sceneStatus.textContent = t('noScene');
        sceneStatus.hidden = false;
      }
    },
  });
  if (sceneStatus) sceneStatus.hidden = true;
  applyTheme(false);
} catch {
  if (sceneStatus) {
    sceneStatus.textContent = t('noScene');
    sceneStatus.hidden = false;
  }
  applyTheme(false);
}
