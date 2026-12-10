import { CallButton, CallControls } from "../../../ui/index.ts";
import type { CallRoomView } from "../hooks/use-call-room.ts";

/** Mute, camera and flip (video calls), speaker, translation, and hang up. */
export function CallControlBar({
  live,
  video,
  onEnd,
}: {
  live: CallRoomView;
  video: boolean;
  onEnd: () => void;
}) {
  return (
    <CallControls>
      <CallButton
        icon={live.mic ? "mic" : "mic-off"}
        label="Mute"
        on={!live.mic}
        onPress={live.toggleMic}
      />
      {video ? (
        <CallButton
          icon={live.camera ? "videocam" : "videocam-off"}
          label="Camera off"
          on={!live.camera}
          onPress={live.toggleCamera}
        />
      ) : null}
      {video ? <CallButton icon="camera-reverse" label="Flip" onPress={live.flip} /> : null}
      <CallButton
        icon="volume-high"
        label="Speaker"
        on={live.speaker}
        onPress={live.toggleSpeaker}
      />
      <CallButton
        icon="language"
        label="Translate"
        on={live.translate}
        onPress={live.toggleTranslate}
      />
      <CallButton icon="call" label="End" end onPress={onEnd} />
    </CallControls>
  );
}
