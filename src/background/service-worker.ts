import { getSettings } from "../shared/settings";
import { PLAYER_PORT_NAME, type PlayerCommand } from "../shared/types";
import { setLookEverywhere } from "./icon-state";
import { handleCommand, stopIfReading, togglePlayback } from "./orchestrator";
import { addPort, broadcast, removePort } from "./player-state";

const TOGGLE_PLAYBACK_COMMAND = "toggle-playback";

async function showMasterLook(): Promise<void> {
  const { masterEnabled } = await getSettings();
  await setLookEverywhere(masterEnabled);
}

chrome.runtime.onInstalled.addListener(() => void showMasterLook());
chrome.runtime.onStartup.addListener(() => void showMasterLook());

// The popup player connects, names its tab, and sends commands; state comes back on the same port.
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== PLAYER_PORT_NAME) return;
  port.onMessage.addListener(async (command: PlayerCommand) => {
    addPort(port, command.tabId);
    await handleCommand(command);
    await broadcast();
  });
  port.onDisconnect.addListener(() => removePort(port));
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === TOGGLE_PLAYBACK_COMMAND && tab?.id !== undefined) void togglePlayback(tab.id);
});

// Stop when the reading tab loads a new page or closes. status needs no "tabs" permission.
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === "loading") void stopIfReading(tabId);
});
chrome.tabs.onRemoved.addListener((tabId) => void stopIfReading(tabId));
