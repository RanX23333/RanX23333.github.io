const pair = (zh, en) => ({ zh, en });

export const EMAIL = 'Ran.Xu24@student.xjtlu.edu.cn';
// Set this to the confirmed public profile URL if it differs from the Pages owner.
export const GITHUB_PROFILE = 'https://github.com/RanX23333';

export const UI = {
  home: pair('我的小房间', 'My little room'),
  language: pair('选择语言', 'Choose language'),
  roomLabel: pair('等距微缩房间', 'Isometric miniature room'),
  navigation: pair('房间快捷导航', 'Room shortcuts'),
  loading: pair('正在布置房间…', 'Setting up the room…'),
  noScene: pair('3D 房间暂时无法加载。底部导航仍可打开所有内容。', 'The 3D room is unavailable. All sections are still accessible from the shortcuts below.'),
  campus: pair('西交利物浦大学 · 太仓', 'XJTLU · Taicang'),
  name: pair('许然', 'Ran Xu'),
  secondName: pair('Ran Xu', '许然'),
  degree: pair('数据科学与大数据技术 · 大三', 'Year 3 · Data Science & Big Data Technology'),
  explore: pair('从书桌开始', 'Start at the desk'),
  hint: pair('拖动旋转 · 滚动缩放', 'Drag to orbit · Scroll to zoom'),
  pressNight: pair('切换夜景', 'Switch to night'),
  pressDay: pair('切换白天', 'Switch to daylight'),
  night: pair('台灯亮了', 'Desk lamp on'),
  day: pair('早安，阳光', 'Daylight is back'),
  desk: pair('书桌', 'Desk'), vinyl: pair('唱机', 'Records'), piano: pair('钢琴', 'Piano'),
  sport: pair('运动', 'Sports'), diorama: pair('造景', 'Diorama'), lamp: pair('台灯', 'Lamp'),
  back: pair('返回房间', 'Back to the room'),
  deskTitle: pair('书桌上的事', 'At my desk'),
  deskLead: pair('这里是我在西浦做的科研、课程项目和实习记录。', 'Here are my research and course projects at XJTLU, along with notes from my internships.'),
  education: pair('西交利物浦大学（太仓校区）', 'Xi’an Jiaotong-Liverpool University · Taicang'),
  school: pair('人工智能与高级计算学院 · 数据科学与大数据技术本科（2024–2028）', 'School of AI and Advanced Computing · BEng in Data Science and Big Data Technology (2024–2028)'),
  gpa: pair('大二 GPA 3.73/4.0 · 院系前 25%', 'Year 2 GPA: 3.73/4.0 · Top 25% in my department'),
  deskTabs: pair('书桌内容', 'Desk sections'),
  experience: pair('实习与科研', 'Experience'), projects: pair('项目', 'Projects'), skills: pair('技能与校园', 'Skills & campus'),
  toolkit: pair('技术栈', 'Toolkit'), clubs: pair('社团', 'Campus societies'),
  vinylTitle: pair('鹿晗的三首歌', 'Three songs by Lu Han'),
  vinylLead: pair('选一首曲子，看看房间里的唱片转起来。', 'Pick a track and watch the record spin.'),
  artist: pair('鹿晗', 'Lu Han'), play: pair('播放', 'Play'), pause: pair('暂停', 'Pause'),
  openTrack: pair('在 YouTube 收听', 'Listen on YouTube'),
  loadingTrack: pair('正在连接 YouTube 播放器…', 'Connecting to the YouTube player…'),
  trackBlocked: pair('内嵌播放受限，可通过 YouTube 链接收听。', 'Embedded playback is unavailable. Use the YouTube link to listen.'),
  mediaNote: pair('播放由 YouTube 提供，取决于网络与地区。', 'Playback is provided by YouTube and depends on network and regional availability.'),
  pianoTitle: pair('弹两句钢琴', 'A little piano'),
  pianoLead: pair('可以从中央 C 弹到高一个八度的 C。', 'Try the notes from middle C to the C one octave higher.'),
  pianoHelp: pair('点击琴键，或按键盘 A S D F G H J K。', 'Click the keys or press A S D F G H J K.'),
  audioUnavailable: pair('当前浏览器无法发声。', 'Audio is unavailable in this browser.'),
  sportTitle: pair('泳道和健身垫', 'Laps and workouts'),
  sportLead: pair('课余我喜欢游泳，也参加西浦健身社。', 'Away from class, I enjoy swimming and take part in the XJTLU Fitness Club.'),
  swim: pair('游泳', 'Swimming'), swimBody: pair('我把泳池缩进了一个蓝色小盒子，给它加了泳道和入水梯。', 'I shrank the pool into a little blue box, with lane dividers and a ladder into the water.'),
  gym: pair('西浦健身社', 'XJTLU Fitness Club'), gymBody: pair('地板上摆了瑜伽垫和小哑铃，都是我平时健身会用到的。', 'I put a mat and tiny dumbbells on the floor to match the gear I use.'),
  dioramaTitle: pair('我的小小造景', 'My miniature scenes'),
  dioramaLead: pair('我喜欢造景贴纸。房间里的小盒子留给了小屋、小树和悬在上方的云。', 'I like miniature scene stickers. I saved the little case in this room for a house, a tree, and a cloud overhead.'),
  about: pair('关于我', 'About me'), aboutBody: pair('我是许然，在太仓校区读数据科学与大数据技术。想交流课程、项目或造景，欢迎给我发邮件。', 'I’m Ran Xu and I study Data Science and Big Data Technology on the Taicang campus. Feel free to email me about coursework, projects, or miniature scenes.'),
  copy: pair('复制校邮', 'Copy university email'), copied: pair('校邮已复制', 'Email copied'),
  copyFail: pair('可以选中邮箱地址手动复制', 'Select the address to copy it manually'),
  github: pair('GitHub 主页', 'GitHub profile'), githubHome: pair('访问 GitHub', 'Visit GitHub'),
};

export const EXPERIENCES = [
  {
    title: pair('携程上海总部 · 数据分析实习生', 'Trip.com Group, Shanghai HQ · Data Analysis Intern'),
    date: pair('2026.07–09', 'Jul–Sep 2026'),
    body: pair('我整合清洗了约 1,037 万条 Yelp 旅游商户多源记录，保留率超过 98.9%。筛出 68,175 家旅游商户，抽样一致率 95.5%，构建了 150,243 行 × 149 字段的特征宽表。用 30 万条评论训练情感模型，测试准确率 86.28%，Macro-F1 为 76.84%，负面类 F1 为 85.26%。另外完成 539 万条评论批量入库，以及约 9.85 万条覆盖五个维度的句子级方面情感记录。', 'I cleaned and integrated about 10.37 million multi-source Yelp tourism records, retaining over 98.9%. I identified 68,175 tourism businesses with 95.5% agreement in a sample audit and built a feature table with 150,243 rows and 149 fields. A sentiment model trained on 300,000 reviews reached 86.28% test accuracy, 76.84% macro-F1, and 85.26% negative-class F1. I also batch-loaded 5.39 million reviews and prepared about 98,500 sentence-level aspect sentiment records across five dimensions.'),
  },
  {
    title: pair('ASD 儿童长视频行为识别 · 算法研发助理', 'Long-video behaviour recognition for children with ASD · Algorithm Research Assistant'),
    date: pair('2026.09–至今 · 西浦实验室 / 无芯科技', 'Sep 2026–present · XJTLU lab / 无芯科技'),
    body: pair('我梳理了 12 类数据集和 20 篇文献，覆盖 ST-GCN++、X3D-S 和 YOLO 骨架时序方法。完成了 7 种代表性方法的对照、SSBD 事件级验证，以及 Qwen 复核。', 'I reviewed 12 categories of datasets and 20 papers, covering ST-GCN++, X3D-S, and YOLO-based skeleton sequences. I compared seven representative methods, ran event-level validation on SSBD, and cross-checked results with Qwen.'),
  },
  {
    title: pair('苏州鼎睿达自动化设备 · 数据运营助理', 'Suzhou Dingruida Automation Equipment · Data Operations Assistant'),
    date: pair('2025.12–2026.02', 'Dec 2025–Feb 2026'),
    body: pair('我整理了 50 多份客户档案、30 多份订单和 20 多份报价及报关资料，调用效率提升约 40%。我也协助处理海外业务的英文邮件。', 'I organised 50+ client files, 30+ orders and 20+ quotation and customs documents, improving retrieval efficiency by about 40%. I also helped handle English email for overseas business.'),
  },
];

export const PROJECTS = [
  { title: pair('SmartGo · 上海正大广场导览原型', 'SmartGo · Shanghai Super Brand Mall wayfinding'), body: pair('ENT207TC 项目。我参与制作了 B3 至 10F 共 13 层可编辑 SVG 地图，核对 38 组电梯楼梯与 164 个标记，核对结果零误差。Figma 原型包含 7 屏、57 项交互动作。', 'For ENT207TC, I helped build 13 editable SVG floor maps from B3 to 10F and checked 38 lift and staircase groups and 164 markers with zero discrepancies. The Figma prototype has seven screens and 57 interactions.'), tags: ['Figma', 'SVG'] },
  { title: pair('BlueMax AI · 大学生情绪支持原型', 'BlueMax AI · Student emotional support prototype'), body: pair('我担任组长。我们收集了 80 份有效问卷，并用 HTML、CSS 和 JavaScript 做了一个本地优先的网页原型。', 'I led the team. We collected 80 valid survey responses and built a local-first web prototype in HTML, CSS, and JavaScript.'), tags: ['HTML', 'CSS', 'JavaScript'] },
  { title: pair('2025 全国大学生数学建模竞赛 · 江苏省三等奖', '2025 CUMCM · Jiangsu Provincial Third Prize'), body: pair('C 题 NIPT。我参与 BMI 分组达标时点建模、测量误差敏感性分析与集成分类。', 'For Problem C on NIPT, I worked on timing models by BMI group, measurement-error sensitivity analysis, and ensemble classification.'), tags: ['NIPT', 'Ensemble Classification'] },
  { title: pair('CyberC 2025 · 数据分析竞赛', 'CyberC 2025 · Data Analysis Competition'), body: pair('围绕 999 个 Au₂₀ 金团簇做特征工程，比较了 6 类回归模型。', 'I engineered features for 999 Au₂₀ gold clusters and compared six types of regression models.'), tags: ['Feature Engineering', 'Regression'] },
  { title: pair('Douyin Skill Forge · 个人开源工具', 'Douyin Skill Forge · Personal open-source tool'), body: pair('我写了一个工具，把抖音收藏整理进 Obsidian，再把其中可复用的方法写成可执行的 Agent Skills。', 'I built a tool that files saved Douyin posts in Obsidian and turns reusable techniques into executable Agent Skills.'), tags: ['Obsidian', 'Agent Skills'] },
  { title: pair('CSI205TC · 网络与分布式计算', 'CSI205TC · Networking and Distributed Computing'), body: pair('课程作业涉及 Python TCP/UDP 视频流与抓包、纯 Python MapReduce、Hadoop 与 Spark 词频基准，以及 Spark MLlib。', 'My coursework covers Python TCP/UDP video streaming and packet captures, plain Python MapReduce, Hadoop–Spark word-count benchmarks, and Spark MLlib.'), tags: ['Wireshark', 'Hadoop', 'Apache Spark', 'MLlib'] },
];

export const TOOLS = ['Python', 'C++', 'SQL', 'PostgreSQL', 'SQLite', 'DBeaver', 'MATLAB', 'Hadoop / Spark', 'Figma', 'Pixso', 'LaTeX (Overleaf)', 'ChatGPT', 'Codex', 'Claude Code'];
export const CLUBS = [pair('CELN 联学探索社 · 学术部', 'CELN Collaborative Learning & Exploration Society · Academic Department'), pair('西浦健身社', 'XJTLU Fitness Club'), pair('AWC 小动物保护协会 · 行政部财务', 'AWC Animal Welfare Club · Administration and Finance')];

export const TRACKS = [
  {
    title: pair('1.1', '1.1'),
    mood: pair('写代码前', 'Before coding'),
    note: pair('准备写代码时，我常先听这一首。', 'I often put this on before I start coding.'),
    audio: '',
  },
  {
    title: pair('吹吹风', 'Catch the Breeze'),
    mood: pair('傍晚散步', 'Evening Walk'),
    note: pair('我常在太仓傍晚散步时循环听。', 'On repeat during breezy evening walks around Taicang.'),
    audio: '',
  },
  {
    title: pair('晚风', 'Evening Breeze'),
    mood: pair('深夜放松', 'Late Night'),
    note: pair('忙完一天，回房间开着台灯听。', 'I put this on when I get back to my room and switch on the lamp.'),
    audio: '',
  },
];

export const STICKERS = [
  { src: './assets/stickers/sticker2.jpg', title: pair('海洋鳐鱼街区', 'Ocean Manta City') },
  { src: './assets/stickers/sticker1.jpg', title: pair('冬日烟火街景', 'Winter Fireworks Street') },
  { src: './assets/stickers/sticker8.jpg', title: pair('十一月雪夜窗景', 'November Snow Window') },
  { src: './assets/stickers/sticker7.jpg', title: pair('海滨雨夜小镇', 'Rainy Coastal Town') },
  { src: './assets/stickers/sticker5.jpg', title: pair('深海科考站', 'Deep-Sea Research Lab') },
  { src: './assets/stickers/sticker6.jpg', title: pair('雪域藏式古城', 'Highland Sanctuary') },
  { src: './assets/stickers/sticker3.jpg', title: pair('银色哥特教堂', 'Silver Gothic Cathedral') },
  { src: './assets/stickers/sticker4.jpg', title: pair('哥特玫瑰病房', 'Gothic Rose Ward') },
];
