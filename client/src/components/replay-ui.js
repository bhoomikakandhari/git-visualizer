export const languages = { en: 'English', hi: 'हिन्दी', 'zh-CN': '中文' };

const en = {
  repo: 'GitHub repository', ready: 'Replay ready', share: 'Copy share link', copied: 'Link copied',
  copyError: 'Could not copy the link', preview: 'GitHub repo preview', files: 'Files',
  contributions: 'Contributions', guide: 'Guide', back: 'Back', close: 'Close', readme: 'Read README',
  find: 'Find a file', filter: 'Hide build outputs and lockfiles', noFiles: 'No matching files in this frame.',
  first: 'First', previous: 'Previous', next: 'Next', latest: 'Latest', changes: 'File history',
  previousPage: 'Newer', nextPage: 'Older', noChanges: 'No changes in this frame yet.',
  play: 'Play', pause: 'Pause', timeline: 'Timeline', speed: 'Playback speed', zoomIn: 'Zoom in',
  zoomOut: 'Zoom out', reset: 'Fit map', map: 'Repository file and folder map',
  guideIntro: 'Git Visualizer turns a public GitHub repository into a replay of its history. Follow the timeline to see how its files and folders took shape, select a file to read its source at that point in time, or open Contributions to see who changed the repository and when.',
  owner: 'Repository owner', org: 'Organization', fileContent: 'Source at this commit',
  loadFile: 'Load file content', reloadFile: 'Reload content', github: 'Open on GitHub',
  loading: 'Loading…', emptyFile: '(empty file)', sourcePaused: 'Pause the replay to read source.',
  sourceMissing: 'This file does not exist at this commit or is not publicly accessible.',
  sourceRate: 'GitHub is limiting requests. Try later or open the file on GitHub.',
  sourceLarge: 'This file exceeds the 100 KB inline preview limit.',
  sourceBinary: 'This file is not supported UTF-8 text.', sourceError: 'Could not read the file from GitHub.',
  sourceLegacy: 'This replay has no exact commit reference. Re-import the repository for source previews.',
  unknown: 'Unknown contributor', folder: 'Folder', file: 'File', moreFiles: 'Show more files',
};

const hi = {
  repo: 'GitHub रिपॉज़िटरी', ready: 'रीप्ले तैयार', share: 'शेयर लिंक कॉपी करें', copied: 'लिंक कॉपी हो गया',
  copyError: 'लिंक कॉपी नहीं हो सका', preview: 'GitHub रिपॉज़िटरी प्रीव्यू', files: 'फ़ाइलें',
  contributions: 'योगदान', guide: 'गाइड', back: 'वापस', close: 'बंद करें', readme: 'README पढ़ें',
  find: 'फ़ाइल खोजें', filter: 'बिल्ड आउटपुट और लॉकफ़ाइलें छिपाएँ', noFiles: 'इस फ़्रेम में कोई फ़ाइल नहीं मिली।',
  first: 'पहला', previous: 'पिछला', next: 'अगला', latest: 'आख़िरी', changes: 'फ़ाइल का इतिहास',
  previousPage: 'नए बदलाव', nextPage: 'पुराने बदलाव', noChanges: 'इस फ़्रेम में अभी कोई बदलाव नहीं है।',
  play: 'चलाएँ', pause: 'रोकें', timeline: 'टाइमलाइन', speed: 'रीप्ले की गति', zoomIn: 'ज़ूम इन',
  zoomOut: 'ज़ूम आउट', reset: 'पूरा मैप दिखाएँ', map: 'रिपॉज़िटरी की फ़ाइलों और फ़ोल्डरों का मैप',
  guideIntro: 'Git Visualizer किसी सार्वजनिक GitHub रिपॉज़िटरी का इतिहास रीप्ले में दिखाता है। टाइमलाइन से देखें कि फ़ाइलें और फ़ोल्डर कैसे बदले। किसी फ़ाइल को चुनकर उस समय का सोर्स कोड पढ़ें, या योगदान में देखें कि किसने कब बदलाव किए।',
  owner: 'रिपॉज़िटरी का मालिक', org: 'संगठन', fileContent: 'इस कमिट का सोर्स',
  loadFile: 'सोर्स खोलें', reloadFile: 'फिर लोड करें', github: 'GitHub पर खोलें',
  loading: 'लोड हो रहा है…', emptyFile: '(खाली फ़ाइल)', sourcePaused: 'सोर्स पढ़ने के लिए रीप्ले रोकें।',
  sourceMissing: 'इस कमिट पर फ़ाइल मौजूद नहीं है या सार्वजनिक नहीं है।',
  sourceRate: 'GitHub ने अनुरोध सीमित किए हैं। बाद में कोशिश करें या GitHub पर खोलें।',
  sourceLarge: 'फ़ाइल 100 KB प्रीव्यू सीमा से बड़ी है।',
  sourceBinary: 'फ़ाइल समर्थित UTF-8 टेक्स्ट नहीं है।', sourceError: 'GitHub से फ़ाइल नहीं पढ़ सके।',
  sourceLegacy: 'इस रीप्ले में सटीक कमिट उपलब्ध नहीं है। सोर्स देखने के लिए रिपॉज़िटरी दोबारा इम्पोर्ट करें।',
  unknown: 'अज्ञात योगदानकर्ता', folder: 'फ़ोल्डर', file: 'फ़ाइल', moreFiles: 'और फ़ाइलें दिखाएँ',
};

const zh = {
  repo: 'GitHub 仓库', ready: '回放就绪', share: '复制分享链接', copied: '链接已复制',
  copyError: '无法复制链接', preview: 'GitHub 仓库预览', files: '文件',
  contributions: '贡献', guide: '指南', back: '返回', close: '关闭', readme: '阅读 README',
  find: '查找文件', filter: '隐藏构建产物和锁文件', noFiles: '当前帧未找到匹配的文件。',
  first: '最早', previous: '上一个', next: '下一个', latest: '最新', changes: '文件历史',
  previousPage: '较新', nextPage: '较早', noChanges: '当前帧暂无变更。',
  play: '播放', pause: '暂停', timeline: '时间轴', speed: '播放速度', zoomIn: '放大',
  zoomOut: '缩小', reset: '适应视图', map: '仓库文件和文件夹地图',
  guideIntro: 'Git Visualizer 将公开 GitHub 仓库的历史转换为回放。沿时间轴查看文件和文件夹的演变，选择文件可阅读对应提交的源码，打开贡献面板可以查看谁在何时进行了更改。',
  owner: '仓库所有者', org: '组织', fileContent: '此提交的源码',
  loadFile: '加载文件内容', reloadFile: '重新加载', github: '在 GitHub 打开',
  loading: '正在加载…', emptyFile: '（空文件）', sourcePaused: '请暂停回放以阅读源码。',
  sourceMissing: '这个文件在该提交中不存在，或不可公开访问。',
  sourceRate: 'GitHub 限制了请求。请稍后再试或在 GitHub 打开。',
  sourceLarge: '文件超出 100 KB 页内预览限制。',
  sourceBinary: '文件不属于支持的 UTF-8 文本。', sourceError: '无法从 GitHub 读取文件。',
  sourceLegacy: '此回放没有精确的提交引用。请重新导入仓库以预览源码。',
  unknown: '未知贡献者', folder: '文件夹', file: '文件', moreFiles: '显示更多文件',
};

const catalogs = { en, hi, 'zh-CN': zh };
export const replayCopy = (locale) => catalogs[locale] ?? en;
export const fileDate = (time, locale) =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(time * 1000));

export function availableFiles(inventory, currentFrame, query, hideGenerated, isGenerated) {
  const search = query.trim().toLowerCase();
  return inventory.filter(({ changed, path }) => changed <= currentFrame &&
    (!hideGenerated || !isGenerated(path)) && path.toLowerCase().includes(search));
}
