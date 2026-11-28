import { getSettings } from "../shared/settings";
import { speak } from "../voice/browser";
import { setIconState } from "./icon-state";
import { handleMenuClick, setUpMenu } from "./menu";

// Brief 02 replaces this fixed line with the page's text.
const TEST_LINE = "今天的新闻：城市的公园里开满了花，很多人来散步。";

chrome.runtime.onInstalled.addListener(() => void setUpMenu());
chrome.runtime.onStartup.addListener(() => void setUpMenu());
chrome.contextMenus.onClicked.addListener((info) => void handleMenuClick(info));

chrome.action.onClicked.addListener(async (tab) => {
  const { masterEnabled } = await getSettings();
  if (!masterEnabled) return;
  const tabId = tab.id ?? null;
  speak(TEST_LINE, "zh", {
    onStart: () => void setIconState(tabId, { kind: "speaking", language: "zh" }),
    onEnd: () => void setIconState(tabId, { kind: "idle" }),
    onError: (message) => void setIconState(tabId, { kind: "error", reason: message }),
  });
});

void logAvailableVoices();

async function logAvailableVoices(): Promise<void> {
  const voices = await chrome.tts.getVoices();
  const relevant = voices.filter((v) => v.lang?.startsWith("zh") || v.lang?.startsWith("id"));
  console.log("Voice: zh/id voices", relevant.map((v) => `${v.voiceName} (${v.lang})`));
}
