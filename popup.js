// popup 设置页：加载、保存与同步。关键词标签输入见 keyword-input.js

// ==================== 保存与加载 ====================
function collectSettings() {
  return {
    titleKeywords: joinKeywords(keywordState.titleKeywords),
    sectionKeywords: joinKeywords(keywordState.sectionKeywords),
    upKeywords: joinKeywords(keywordState.upKeywords),
    minDuration: document.getElementById("minDuration").value
      ? parseInt(document.getElementById("minDuration").value)
      : 0,
    cleanMode: document.getElementById("cleanMode").checked,
    paused: document.getElementById("paused").checked,
  };
}

function fillForm(data) {
  setKeywords("titleKeywords", data.titleKeywords);
  setKeywords("sectionKeywords", data.sectionKeywords);
  setKeywords("upKeywords", data.upKeywords);
  document.getElementById("minDuration").value = data.minDuration || "";
  document.getElementById("cleanMode").checked = !!data.cleanMode;
  setPaused(data.paused === true);
}

// 同步开关与角标；Firefox 没有后台脚本，角标靠这里更新
function setPaused(paused) {
  document.getElementById("paused").checked = paused;
  updatePausedBadge(paused);
}

function showStatus(text) {
  const status = document.getElementById("status");
  status.textContent = text;
  status.classList.add("show");
  setTimeout(() => status.classList.remove("show"), 2000);
}

const SYNC_BUSY_TEXT = "正在同步，请稍后重试";

// 设置加载完成前禁用会写入设置的控件，避免用空表单覆盖已有设置
function setFormReady(ready) {
  document.getElementById("save").disabled = !ready;
  document.getElementById("paused").disabled = !ready;
}

// 保存按钮点击事件处理
document.getElementById("save").addEventListener("click", async () => {
  try {
    flushPendingInputs();
    const saved = await window.syncManager.saveSettings(collectSettings());
    showStatus(saved ? "设置已保存并同步！" : SYNC_BUSY_TEXT);
    updateSyncStatus();
  } catch (error) {
    console.error("保存设置失败:", error);
    showStatus("保存失败，请重试");
  }
});

// 暂停屏蔽开关：只改写 paused 一项（与净化开关一致），不连带保存表单里未保存的关键词改动；
// content.js 通过 storage.onChanged 实时响应
document.getElementById("paused").addEventListener("change", async (e) => {
  const paused = e.target.checked;
  try {
    const currentSettings = await window.syncManager.loadLocalSettings();
    currentSettings.paused = paused;
    const saved = await window.syncManager.saveSettings(currentSettings);
    if (!saved) {
      setPaused(!paused);
      showStatus(SYNC_BUSY_TEXT);
      return;
    }
    updatePausedBadge(paused);
    showStatus(paused ? "已暂停屏蔽" : "已恢复屏蔽");
  } catch (error) {
    console.error("保存暂停状态失败:", error);
    chrome.storage.local.set({ paused });
    updatePausedBadge(paused);
  }
});

// 网页净化开关
document.getElementById("cleanMode").addEventListener("change", async (e) => {
  try {
    const currentSettings = await window.syncManager.loadLocalSettings();
    currentSettings.cleanMode = e.target.checked;
    const saved = await window.syncManager.saveSettings(currentSettings);
    if (!saved) {
      e.target.checked = !e.target.checked;
      showStatus(SYNC_BUSY_TEXT);
    }
  } catch (error) {
    console.error('保存开关状态失败:', error);
    // 回退到本地保存
    chrome.storage.local.set({ cleanMode: e.target.checked });
  }
});

// 页面加载时初始化
async function initializePopup() {
  try {
    // 初始化同步管理器
    await window.syncManager.getSyncEnabled();

    // 加载设置（会自动处理云端同步）
    const data = await window.syncManager.loadSettings();
    fillForm(data);
    updateSyncStatus();
  } catch (error) {
    console.error('初始化失败:', error);
    // 如果同步失败，回退到本地加载（await 保证表单填充完成后才解除禁用）
    fillForm(await window.syncManager.loadLocalSettings());
  }
}

// 更新同步状态显示
async function updateSyncStatus() {
  try {
    const status = await window.syncManager.getSyncStatus();
    const syncStatusElement = document.getElementById("syncStatus");
    if (syncStatusElement) {
      if (status.syncEnabled) {
        const lastSync = status.lastSyncTime ? new Date(status.lastSyncTime).toLocaleString() : '从未同步';
        syncStatusElement.innerHTML = `
          <div class="sync-info">
            <div>云端同步: <span class="sync-enabled">已启用</span><button type="button" id="manualSync" class="sync-link">手动同步</button></div>
            <div>本地版本: ${status.localVersion}</div>
            <div>云端版本: ${status.cloudVersion}</div>
            <div>最后同步: ${lastSync}</div>
          </div>
        `;
      } else {
        syncStatusElement.innerHTML = `
          <div class="sync-info">
            <div>云端同步: <span class="sync-disabled">已禁用</span></div>
          </div>
        `;
      }

      // 重新绑定手动同步按钮事件
      const manualSyncBtn = document.getElementById("manualSync");
      if (manualSyncBtn) {
        manualSyncBtn.addEventListener("click", handleManualSync);
      }
    }
  } catch (error) {
    console.error('更新同步状态失败:', error);
  }
}

// 同步开关事件处理
document.getElementById("syncEnabled").addEventListener("change", async (e) => {
  try {
    await window.syncManager.setSyncEnabled(e.target.checked);
    updateSyncStatus();
    showStatus(e.target.checked ? "云端同步已启用" : "云端同步已禁用");
  } catch (error) {
    console.error('切换同步状态失败:', error);
  }
});

// 手动同步事件处理函数
async function handleManualSync() {
  const button = document.getElementById("manualSync");
  if (!button) return;

  const originalText = button.textContent;

  try {
    button.disabled = true;
    button.textContent = "同步中...";

    await window.syncManager.manualSync();

    // 重新加载设置到表单
    const data = await window.syncManager.loadLocalSettings();
    fillForm(data);

    updateSyncStatus();
    showStatus("同步完成！");
  } catch (error) {
    console.error('手动同步失败:', error);
    showStatus("同步失败，请重试");
  } finally {
    button.disabled = false;
    button.textContent = originalText;
  }
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', async () => {
  initKeywordInputs();
  setFormReady(false);
  try {
    await initializePopup();
  } finally {
    setFormReady(true);
  }

  // 初始化同步开关状态
  const syncEnabled = await window.syncManager.getSyncEnabled();
  document.getElementById("syncEnabled").checked = syncEnabled;
});
