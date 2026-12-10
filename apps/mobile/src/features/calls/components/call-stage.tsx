import { StyleSheet, View } from "react-native";
import { usePorts } from "../../../platform/index.ts";
import { Avatar, RADIUS, SIZE, SPACE } from "../../../ui/index.ts";
import type { CallRoomView } from "../hooks/use-call-room.ts";

/** Their video full screen (or their picture while it's off), and yours in a corner. */
export function CallStage({ name, live }: { name: string; live: CallRoomView }) {
  const { Video } = usePorts().calls.media;
  const remote = live.remoteVideo ? live.room?.video("remote") : null;
  const local = live.camera ? live.room?.video("local") : null;
  return (
    <View style={StyleSheet.absoluteFill}>
      {remote ? (
        <Video source={remote} label={`${name}'s video`} style={StyleSheet.absoluteFill} />
      ) : (
        <View style={styles.center}>
          <Avatar name={name || "?"} size={SIZE.avatarCall} />
        </View>
      )}
      {local ? <Video source={local} label="Your video" mirror style={styles.pip} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingBottom: SPACE.s8 * 3 },
  pip: {
    position: "absolute",
    top: SPACE.s8 * 2,
    right: SPACE.s4,
    width: SIZE.pipWidth,
    height: SIZE.pipHeight,
    borderRadius: RADIUS.control,
    overflow: "hidden",
  },
});
