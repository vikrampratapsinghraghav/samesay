import type { NetInfoState } from "@react-native-community/netinfo";
import { createNetwork, isOffline } from "./network.ts";

jest.mock("@react-native-community/netinfo", () => ({}));

describe("network", () => {
  it.each([
    [{ isConnected: false, isInternetReachable: null }, true],
    [{ isConnected: true, isInternetReachable: false }, true],
    [{ isConnected: true, isInternetReachable: null }, false],
    [{ isConnected: null, isInternetReachable: null }, false],
  ])("%j offline=%s", (state, offline) => {
    expect(isOffline(state)).toBe(offline);
  });

  it("tells listeners about changes", () => {
    let handler: ((s: NetInfoState) => void) | undefined;
    const unsubscribe = jest.fn();
    const network = createNetwork({
      addEventListener: (h) => {
        handler = h;
        return unsubscribe;
      },
    });
    const listener = jest.fn();
    const stop = network.onChange(listener);
    handler?.({
      isConnected: false,
      isInternetReachable: false,
    } as NetInfoState);
    expect(listener).toHaveBeenCalledWith(false);
    stop();
    expect(unsubscribe).toHaveBeenCalled();
  });
});
