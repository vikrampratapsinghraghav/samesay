import { useCall, useCallAction, useConversations, useServices } from "@samesay/core";
import type { PublicCall } from "@samesay/contracts";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { endActionFor } from "../../../app-shell/index.ts";
import { usePorts } from "../../../platform/index.ts";
import { Avatar, Banner, Button, Loading, Screen, SIZE, SPACE, Text } from "../../../ui/index.ts";
import { CallControlBar } from "../components/call-control-bar.tsx";
import { CallStage } from "../components/call-stage.tsx";
import { CaptionCard } from "../components/caption-card.tsx";
import { useCallRoom, type CallRoomView } from "../hooks/use-call-room.ts";
import { useElapsed } from "../hooks/use-elapsed.ts";
import { callStatus, isLive } from "../model/call-words.ts";

const LOAD_FAILED = "Couldn't load this call. Check your connection and try again.";

/** In a call: their video or picture, live captions, and the controls; how it ended after. */
export function CallScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const call = useCall(id);
  const name =
    useConversations().data?.find((c) => c.id === call.data?.conversationId)?.other.name ?? "";
  const back = () => {
    router.back();
  };
  if (!call.data) {
    return (
      <Screen background="callBg">
        {call.isError ? (
          <Banner kind="error" message={LOAD_FAILED} />
        ) : (
          <Loading label="Connecting" />
        )}
        <Button label="Close" variant="secondary" onPress={back} />
      </Screen>
    );
  }
  if (!isLive(call.data)) return <CallEnded call={call.data} name={name} onBack={back} />;
  return <LiveCall call={call.data} name={name} />;
}

function LiveCall({ call, name }: { call: PublicCall; name: string }) {
  const { auth } = useServices();
  const { callKit } = usePorts().calls;
  const live = useCallRoom(call);
  const action = useCallAction(call.id);
  const elapsed = useElapsed(call.answeredAt);
  const me = auth.userId();
  const end = () => {
    const next = me ? endActionFor(call, me) : null;
    if (next) action.mutate(next);
    callKit.end(call.id);
  };
  return (
    <Screen background="callBg" padded={false}>
      <CallStage name={name} live={live} />
      <View style={styles.top} accessible accessibilityRole="header">
        <Text variant="title" tone="onCall" align="center">
          {name}
        </Text>
        <Text variant="secondary" tone="onCall" align="center">
          {callStatus({ call, me, elapsed, room: live.state })}
        </Text>
      </View>
      <View style={styles.bottom}>
        <Notices live={live} />
        {live.caption ? (
          <CaptionCard caption={live.caption} speaker={captionSpeaker(live, me, name)} />
        ) : null}
        <CallControlBar live={live} video={call.type === "video"} onEnd={end} />
      </View>
    </Screen>
  );
}

const captionSpeaker = (live: CallRoomView, me: string | null, name: string) =>
  live.caption?.speaker === me ? "You" : name;

function Notices({ live }: { live: CallRoomView }) {
  const failure = live.error ?? (live.state === "ended" ? "The call dropped." : null);
  if (failure) {
    return (
      <View style={styles.notice}>
        <Banner kind="error" message={failure} />
        <Button label="Try again" variant="secondary" onPress={live.retry} />
      </View>
    );
  }
  return live.notice ? <Banner message={live.notice} /> : null;
}

function CallEnded({ call, name, onBack }: { call: PublicCall; name: string; onBack: () => void }) {
  const { auth } = useServices();
  return (
    <Screen background="callBg">
      <View style={styles.ended}>
        <Avatar name={name || "?"} size={SIZE.avatarCall} />
        <Text variant="title" tone="onCall" align="center">
          {name}
        </Text>
        <View accessibilityRole="text" accessibilityLiveRegion="polite">
          <Text variant="secondary" tone="onCall" align="center">
            {callStatus({ call, me: auth.userId(), elapsed: null, room: "ended" })}
          </Text>
        </View>
      </View>
      <Button label="Back to chat" variant="secondary" icon="chatbubble-outline" onPress={onBack} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { paddingTop: SPACE.s6, paddingHorizontal: SPACE.s5, gap: SPACE.s1 },
  bottom: {
    marginTop: "auto",
    paddingHorizontal: SPACE.s4,
    paddingBottom: SPACE.s4,
    gap: SPACE.s4,
  },
  notice: { gap: SPACE.s2 },
  ended: { flex: 1, alignItems: "center", justifyContent: "center", gap: SPACE.s3 },
});
