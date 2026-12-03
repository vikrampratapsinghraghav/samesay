import { describe, expect, it } from "vitest";
import { createMemoryBlockStore } from "../../data/memory-block-store.js";
import type { Person } from "../../data/profile-store.js";
import { createLogger } from "../../lib/logger.js";
import { createBlocks } from "./blocks.js";

const ME = "a2000000-0000-4000-8000-000000000001";
const ANNA = "b2000000-0000-4000-8000-000000000001";
const SAM = "c2000000-0000-4000-8000-000000000001";
const person = (id: string, name: string): Person => ({
  id,
  name,
  username: name.toLowerCase(),
  lang: "en",
  lastSeenAt: null,
});

function setup() {
  const logs: Record<string, unknown>[] = [];
  const all = [person(ME, "Vikram"), person(ANNA, "Anna"), person(SAM, "Sam")];
  const blocks = createBlocks({
    blocks: createMemoryBlockStore({ people: all.map((p) => p.id) }),
    profiles: { people: (ids) => Promise.resolve(all.filter((p) => ids.includes(p.id))) },
    logger: createLogger({
      level: "debug",
      write: (l) => logs.push(JSON.parse(l) as Record<string, unknown>),
    }),
  });
  return { blocks, logs };
}

describe("blocks", () => {
  it("blocks people and lists them, newest first", async () => {
    const { blocks } = setup();
    await blocks.block(ME, ANNA);
    await blocks.block(ME, SAM);
    await blocks.block(ME, ANNA);
    expect((await blocks.list(ME)).map((p) => p.name)).toEqual(["Sam", "Anna"]);
    expect(await blocks.list(ANNA)).toEqual([]);
  });

  it("unblocking removes them; unblocking twice is fine", async () => {
    const { blocks } = setup();
    await blocks.block(ME, ANNA);
    await blocks.unblock(ME, ANNA);
    await blocks.unblock(ME, ANNA);
    expect(await blocks.list(ME)).toEqual([]);
  });

  it("blocking yourself is 400, an unknown person 404", async () => {
    const { blocks } = setup();
    await expect(blocks.block(ME, ME)).rejects.toMatchObject({ status: 400 });
    await expect(blocks.block(ME, "f2000000-0000-4000-8000-000000000001")).rejects.toMatchObject({
      status: 404,
    });
  });

  it("logs block and unblock with ids only", async () => {
    const { blocks, logs } = setup();
    await blocks.block(ME, ANNA);
    await blocks.unblock(ME, ANNA);
    expect(logs.map((l) => [l["msg"], l["userId"], l["otherId"]])).toEqual([
      ["person blocked", ME, ANNA],
      ["person unblocked", ME, ANNA],
    ]);
  });
});
