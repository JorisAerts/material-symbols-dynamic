/** Runs `fn` over `items`, `size` at a time; results keep input order. */
export const inBatches = <T, R>(items: readonly T[], size: number, fn: (item: T) => Promise<R>): Promise<R[]> =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size)).reduce<
    Promise<R[]>
  >(
    (chain, batch) => chain.then((done) => Promise.all(batch.map((item) => fn(item))).then((r) => done.concat(r))),
    Promise.resolve([]),
  );
