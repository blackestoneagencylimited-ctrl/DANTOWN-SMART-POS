export async function fetchAllRows(buildQuery, pageSize = 1000) {
  const rows = [];

  for (let start = 0; ; start += pageSize) {
    const { data, error } = await buildQuery().range(start, start + pageSize - 1);
    if (error) throw error;

    rows.push(...(data || []));
    if (!data || data.length < pageSize) return rows;
  }
}
