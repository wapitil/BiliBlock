// 扩展图标角标：暂停屏蔽时显示"停"。
// 由后台脚本（Chrome/Edge）和 popup（所有浏览器，包括不加载 service_worker 的 Firefox）共用。
function updatePausedBadge(paused) {
  if (!chrome.action) return;
  chrome.action.setBadgeText({ text: paused ? '停' : '' });
  if (paused) chrome.action.setBadgeBackgroundColor({ color: '#80868b' });
}
