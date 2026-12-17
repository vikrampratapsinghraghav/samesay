import NetInfo, { type NetInfoState } from "@react-native-community/netinfo";

/** Whether the phone is online: listener is called now and on every change. */
export type NetworkPort = {
  onChange: (listener: (online: boolean) => void) => () => void;
};

/** Offline only when the phone says so for sure; unknown counts as online. */
export const isOffline = (state: Pick<NetInfoState, "isConnected" | "isInternetReachable">) =>
  state.isConnected === false || state.isInternetReachable === false;

export function createNetwork(
  info: Pick<typeof NetInfo, "addEventListener"> = NetInfo,
): NetworkPort {
  return {
    onChange: (listener) =>
      info.addEventListener((state) => {
        listener(!isOffline(state));
      }),
  };
}
