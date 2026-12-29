/**
 * Lee todas las filas de una consulta por páginas. PostgREST devuelve como
 * máximo `max_rows` (1000) por petición y corta en silencio, así que una
 * consulta sin límite deja de ver filas en cuanto la tabla crece.
 *
 * `page(from, to)` debe aplicar `.range(from, to)` sobre una consulta con
 * orden estable (p. ej. por id).
 */
export async function fetchAllPages<T>(
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  size = 1000,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await page(from, from + size - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < size) return rows;
  }
}
