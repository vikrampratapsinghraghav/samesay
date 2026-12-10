import { createFakePorts } from "./fakes.ts";

describe("createFakePorts", () => {
  it("is online and does nothing by default", () => {
    const ports = createFakePorts();
    const seen: boolean[] = [];
    const stop = ports.network.onChange((online) => {
      seen.push(online);
    });
    stop();
    expect(seen).toEqual([true]);
    expect(() => {
      ports.haptics.tap();
    }).not.toThrow();
  });

  it("takes overrides", () => {
    const network = { onChange: () => () => undefined };
    expect(createFakePorts({ network }).network).toBe(network);
  });
});
