const PAGE_SIZE = 500;
const ID_BATCH_SIZE = 100;

type PageResponse<T> = {
  data: T[] | null;
  error: unknown | null;
};

export async function fetchAllPages<T>(
  queryPage: (from: number, to: number) => PromiseLike<PageResponse<T>>,
): Promise<PageResponse<T>> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await queryPage(from, from + PAGE_SIZE - 1);
    if (error) return { data: null, error };
    const page = data ?? [];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return { data: rows, error: null };
  }
}

export async function fetchAllInIdBatches<T>(
  ids: readonly string[],
  queryPage: (
    batch: readonly string[],
    from: number,
    to: number,
  ) => PromiseLike<PageResponse<T>>,
): Promise<PageResponse<T>> {
  const rows: T[] = [];
  for (let index = 0; index < ids.length; index += ID_BATCH_SIZE) {
    const result = await fetchAllPages((from, to) =>
      queryPage(ids.slice(index, index + ID_BATCH_SIZE), from, to),
    );
    if (result.error) return result;
    rows.push(...(result.data ?? []));
  }
  return { data: rows, error: null };
}
