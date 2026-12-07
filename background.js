// 后台脚本（Chrome/Edge 的 service worker）：让角标始终与暂停状态一致。
// 暂停状态可能来自本机 popup，也可能经云同步由页面脚本写入本地，统一监听本地存储即可。
// Firefox 不加载 service_worker，届时由 popup 负责更新角标。
importScripts('badge.js');

function refreshBadgeFromStorage() {
  chrome.storage.local.get(['paused'], (data) => updatePausedBadge(!!data.paused));
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.paused) {
    updatePausedBadge(!!changes.paused.newValue);
  }
});

chrome.runtime.onStartup.addListener(refreshBadgeFromStorage);
chrome.runtime.onInstalled.addListener(refreshBadgeFromStorage);
refreshBadgeFromStorage();
