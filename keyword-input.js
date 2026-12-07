// 关键词标签输入框：标签和输入框在同一个框内。
// 回车或输入 | 提交，粘贴自动按 | 拆分，失焦自动提交；
// 空输入框按退格先选中最后一个标签，再按一次删除；空输入框按 Ctrl/⌘+A 选中全部标签，
// 再按退格或 Delete 全部删除；双击标签可放回输入框修改。

// 关键词状态：每类关键词保存为数组
const keywordState = {
  titleKeywords: [],
  sectionKeywords: [],
  upKeywords: [],
};

// 与 content.js 的解析规则一致：按中英文竖线拆分
function parseKeywordString(str) {
  if (!str) return [];
  // 兼容历史数据（| 分隔字符串）和可能的数组格式
  if (Array.isArray(str)) str = str.join("|");
  return String(str)
    .split(/[|｜]/)
    .map((k) => k.trim())
    .filter(Boolean)
    // 去重，避免旧数据里的重复词渲染出多个相同标签
    .filter((v, i, arr) => arr.indexOf(v) === i);
}

function joinKeywords(list) {
  return list.join("|");
}

function getKeywordInput(key) {
  return document.getElementById(`${key}Input`);
}

function getKeywordBox(key) {
  return document.getElementById(`${key}Tags`);
}

// content.js 匹配时不区分大小写，这里去重也不区分
function hasKeyword(key, word) {
  const lower = word.toLowerCase();
  return keywordState[key].some((k) => k.toLowerCase() === lower);
}

// ==================== 标签渲染 ====================
function createTag(key, word) {
  const tag = document.createElement("span");
  tag.className = "kw-tag";
  tag.dataset.word = word;
  tag.addEventListener("dblclick", () => editKeyword(key, word));

  const text = document.createElement("span");
  text.className = "kw-text";
  text.textContent = word;
  text.title = `${word}（双击修改）`;

  const removeBtn = document.createElement("button");
  removeBtn.type = "button";
  removeBtn.className = "kw-remove";
  removeBtn.textContent = "×";
  removeBtn.setAttribute("aria-label", `删除关键词 ${word}`);
  removeBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    removeKeyword(key, word);
  });

  tag.append(text, removeBtn);
  return tag;
}

// 重新渲染某一类关键词的标签，输入框始终排在最后
function renderTags(key) {
  const box = getKeywordBox(key);
  const input = getKeywordInput(key);
  box.querySelectorAll(".kw-tag").forEach((el) => el.remove());
  for (const word of keywordState[key]) {
    box.insertBefore(createTag(key, word), input);
  }
  input.placeholder = keywordState[key].length > 0 ? "回车添加" : input.dataset.placeholder;
  box.scrollTop = box.scrollHeight;
}

function setKeywords(key, value) {
  keywordState[key] = parseKeywordString(value);
  renderTags(key);
}

// 输入了已存在的关键词时，让对应标签闪烁提示
function flashTag(key, word) {
  const lower = word.toLowerCase();
  const tag = Array.from(getKeywordBox(key).querySelectorAll(".kw-tag"))
    .find((el) => el.dataset.word.toLowerCase() === lower);
  if (!tag) return;
  tag.classList.remove("flash");
  void tag.offsetWidth; // 强制重排，以便重复触发动画
  tag.classList.add("flash");
}

// ==================== 增删改 ====================
function addKeywords(key, text) {
  const words = parseKeywordString(text);
  const fresh = words.filter((w) => !hasKeyword(key, w));
  if (fresh.length > 0) {
    keywordState[key].push(...fresh);
    renderTags(key);
  }
  words.filter((w) => !fresh.includes(w)).forEach((w) => flashTag(key, w));
}

function removeKeywords(key, words) {
  keywordState[key] = keywordState[key].filter((k) => !words.includes(k));
  renderTags(key);
  getKeywordInput(key).focus();
}

function removeKeyword(key, word) {
  removeKeywords(key, [word]);
}

// 双击标签：把它放回输入框修改
function editKeyword(key, word) {
  const input = getKeywordInput(key);
  commitInput(key);
  removeKeyword(key, word);
  input.value = word;
  input.select();
}

function commitInput(key) {
  const input = getKeywordInput(key);
  addKeywords(key, input.value);
  input.value = "";
}

// 保存前把输入框里还没提交的内容一并收入，避免被丢弃
function flushPendingInputs() {
  Object.keys(keywordState).forEach(commitInput);
}

// ==================== 键盘交互 ====================
function clearSelectedTag(key) {
  getKeywordBox(key).querySelectorAll(".kw-tag.selected").forEach((el) => el.classList.remove("selected"));
}

function getSelectedWords(key) {
  return Array.from(getKeywordBox(key).querySelectorAll(".kw-tag.selected")).map((el) => el.dataset.word);
}

// 空输入框按退格 / Delete：有选中的标签就全部删除；
// 没有选中时，退格先选中最后一个标签，再按一次才删除，防止误删
function handleDelete(key, e) {
  if (getKeywordInput(key).value !== "") return;
  const selected = getSelectedWords(key);
  if (selected.length > 0) {
    e.preventDefault();
    removeKeywords(key, selected);
    return;
  }
  if (e.key !== "Backspace") return;
  const tags = getKeywordBox(key).querySelectorAll(".kw-tag");
  const last = tags[tags.length - 1];
  if (!last) return;
  e.preventDefault();
  last.classList.add("selected");
}

// 空输入框按 Ctrl/⌘+A：选中全部标签；输入框有文字时保持原生的全选文字
function handleSelectAll(key, e) {
  if (getKeywordInput(key).value !== "") return false;
  const tags = getKeywordBox(key).querySelectorAll(".kw-tag");
  if (tags.length === 0) return false;
  e.preventDefault();
  tags.forEach((el) => el.classList.add("selected"));
  return true;
}

const MODIFIER_KEYS = ["Control", "Meta", "Shift", "Alt"];

function handleKeydown(key, e) {
  // 中文输入法组字时的按键交给输入法处理
  if (e.isComposing || e.keyCode === 229) return;
  // 单独按下修饰键（如 Ctrl+A 里的 Ctrl）不取消已选中的标签
  if (MODIFIER_KEYS.includes(e.key)) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
    if (handleSelectAll(key, e)) return;
  } else if (e.key === "Backspace" || e.key === "Delete") {
    handleDelete(key, e);
    return;
  } else if (e.key === "Enter") {
    e.preventDefault();
    commitInput(key);
  }
  clearSelectedTag(key);
}

// 输入或粘贴的内容里出现 | 时立即拆分提交
function commitIfSeparator(key) {
  if (/[|｜]/.test(getKeywordInput(key).value)) commitInput(key);
}

function bindKeywordInput(key) {
  const input = getKeywordInput(key);
  const box = getKeywordBox(key);

  // 点击框内空白处也能聚焦输入框
  box.addEventListener("click", (e) => {
    if (e.target === box) input.focus();
  });
  input.addEventListener("keydown", (e) => handleKeydown(key, e));
  input.addEventListener("input", (e) => {
    if (!e.isComposing) commitIfSeparator(key);
  });
  input.addEventListener("compositionend", () => commitIfSeparator(key));
  input.addEventListener("blur", () => {
    commitInput(key);
    clearSelectedTag(key);
  });
}

function initKeywordInputs() {
  for (const key of Object.keys(keywordState)) {
    bindKeywordInput(key);
    renderTags(key);
  }
}
