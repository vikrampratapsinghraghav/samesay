import { createShare } from "./share.ts";

describe("createShare", () => {
  it("opens the share sheet with the message and swallows failures", async () => {
    const share = jest.fn(() =>
      Promise.resolve({ action: "sharedAction", activityType: undefined }),
    );
    await createShare({ share }).share("Hi");
    expect(share).toHaveBeenCalledWith({ message: "Hi" });
    const failing = jest.fn(() => Promise.reject(new Error("no")));
    await expect(createShare({ share: failing }).share("Hi")).resolves.toBeUndefined();
  });
});
