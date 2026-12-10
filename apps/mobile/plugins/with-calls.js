// Expo config plugin: what lock-screen ringing needs on iPhone (docs/adr/0004-callkit-voip-push.md).
// - Background modes: voip (PushKit wakes the app), audio (calls keep sound in the background),
//   remote-notification (message pushes).
// - Push entitlement comes from expo-notifications; this adds SamesayPushKit.m, which owns PushKit
//   and reports every VoIP push to CallKit natively.
const fs = require("node:fs");
const path = require("node:path");
const {
  IOSConfig,
  withDangerousMod,
  withInfoPlist,
  withXcodeProject,
} = require("expo/config-plugins");

const FILE = "SamesayPushKit.m";
const BACKGROUND_MODES = ["voip", "audio", "remote-notification"];

/** Adds the background modes calls and pushes need, keeping any others. */
function addBackgroundModes(infoPlist) {
  const modes = Array.isArray(infoPlist.UIBackgroundModes) ? infoPlist.UIBackgroundModes : [];
  for (const mode of BACKGROUND_MODES) if (!modes.includes(mode)) modes.push(mode);
  return { ...infoPlist, UIBackgroundModes: modes };
}

const withBackgroundModes = (config) =>
  withInfoPlist(config, (c) => {
    c.modResults = addBackgroundModes(c.modResults);
    return c;
  });

/** Copies the PushKit glue into the app target's folder. */
const withPushKitFile = (config) =>
  withDangerousMod(config, [
    "ios",
    (c) => {
      const target = path.join(c.modRequest.platformProjectRoot, c.modRequest.projectName, FILE);
      fs.copyFileSync(path.join(__dirname, "ios", FILE), target);
      return c;
    },
  ]);

/** Compiles it into the app target. */
const withPushKitSource = (config) =>
  withXcodeProject(config, (c) => {
    const group = c.modRequest.projectName;
    const filepath = `${group}/${FILE}`;
    if (!c.modResults.hasFile(filepath)) {
      IOSConfig.XcodeUtils.addBuildSourceFileToGroup({
        filepath,
        groupName: group,
        project: c.modResults,
      });
    }
    return c;
  });

const withCalls = (config) => withPushKitSource(withPushKitFile(withBackgroundModes(config)));

module.exports = withCalls;
module.exports.addBackgroundModes = addBackgroundModes;
