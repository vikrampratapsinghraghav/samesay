/**
 * __PASCAL__ use case.
 * Collaborators arrive as interfaces from domain/, data/ or services/ so tests can pass fakes.
 * Routes validate input with zod before calling this; never import routes, middleware,
 * config or another feature from here.
 */
export interface __PASCAL__Deps {
  now: () => Date;
}

export interface __PASCAL__Input {
  id: string;
}

export interface __PASCAL__Result {
  id: string;
  handledAt: string;
}

export function create__PASCAL__({ now }: __PASCAL__Deps) {
  return (input: __PASCAL__Input): Promise<__PASCAL__Result> =>
    Promise.resolve({ id: input.id, handledAt: now().toISOString() });
}
