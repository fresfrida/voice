import { handleMenuClick, setUpMenu } from "./menu";
import { stopIfReading, toggleRead } from "./orchestrator";

chrome.runtime.onInstalled.addListener(() => void setUpMenu());
chrome.runtime.onStartup.addListener(() => void setUpMenu());
chrome.contextMenus.onClicked.addListener((info) => void handleMenuClick(info));
chrome.action.onClicked.addListener((tab) => void toggleRead(tab));

// Stop when the reading tab loads a new page or closes. status needs no "tabs" permission.
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === "loading") void stopIfReading(tabId);
});
chrome.tabs.onRemoved.addListener((tabId) => void stopIfReading(tabId));
