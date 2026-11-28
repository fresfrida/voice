import { getSettings, updateSettings } from "../shared/settings";
import { MENU_TITLES } from "../ui/tokens";
import { setLookEverywhere } from "./icon-state";
import { stopReading } from "./orchestrator";

const MASTER_SWITCH_ID = "voice-on";

/** Creates the icon's right-click menu and shows the master switch as it is stored. */
export async function setUpMenu(): Promise<void> {
  const { masterEnabled } = await getSettings();
  await chrome.contextMenus.removeAll();
  chrome.contextMenus.create({
    id: MASTER_SWITCH_ID,
    title: MENU_TITLES.masterSwitch,
    type: "checkbox",
    checked: masterEnabled,
    contexts: ["action"],
  });
  await setLookEverywhere(masterEnabled);
}

export async function handleMenuClick(info: chrome.contextMenus.OnClickData): Promise<void> {
  if (info.menuItemId !== MASTER_SWITCH_ID) return;
  const masterEnabled = info.checked === true;
  if (!masterEnabled) await stopReading();
  await updateSettings({ masterEnabled });
  await setLookEverywhere(masterEnabled);
}
