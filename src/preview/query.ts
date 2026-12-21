import { placeholderImage } from './seed';
import {
  assertTable,
  deleteWhere,
  insertRow,
  latency,
  parseList,
  PgError,
  pgErrorPayload,
  type PgErrorPayload,
  rows,
  sleep,
  updateWhere,
  type RowPredicate,
} from './store';
import type { AnyRow, TableName } from './types';

type Result = { data: unknown; error: PgErrorPayload | null };
type Mode = 'many' | 'single' | 'maybe';
type Kind = 'select' | 'insert' | 'update' | 'delete';

const valuesEqual = (cell: unknown, wanted: unknown): boolean =>
  wanted === null ? cell == null : cell != null && String(cell) === String(wanted);

function compareCells(a: unknown, b: unknown, ascending: boolean): number {
  if (a == null || b == null) {
    if (a == null && b == null) return 0;
    if (a == null) return ascending ? 1 : -1;
    return ascending ? -1 : 1;
  }
  const x = a as string | number;
  const y = b as string | number;
  const direction = x < y ? -1 : x > y ? 1 : 0;
  return ascending ? direction : -direction;
}

function project(row: AnyRow, columns: string): AnyRow {
  if (columns.includes('(')) throw new Error(`design preview: embedded select is not supported: ${columns}`);
  const names = columns
    .split(',')
    .map(column => column.trim())
    .filter(column => column.length > 0);
  if (names.length === 0 || names.includes('*')) return { ...row };
  return Object.fromEntries(names.map(name => [name, row[name]]));
}

class Query implements PromiseLike<Result> {
  private kind: Kind = 'select';
  private columns = '*';
  private returning = false;
  private readonly predicates: RowPredicate[] = [];
  private readonly orders: Array<{ column: string; ascending: boolean }> = [];
  private limitTo: number | null = null;
  private mode: Mode = 'many';
  private body: AnyRow | AnyRow[] = {};

  constructor(private readonly table: TableName) {}

  select(columns = '*'): this {
    this.columns = columns;
    if (this.kind !== 'select') this.returning = true;
    return this;
  }

  insert(values: AnyRow | AnyRow[]): this {
    this.kind = 'insert';
    this.body = values;
    return this;
  }

  update(patch: AnyRow): this {
    this.kind = 'update';
    this.body = patch;
    return this;
  }

  delete(): this {
    this.kind = 'delete';
    return this;
  }

  eq(column: string, value: unknown): this {
    this.predicates.push(row => valuesEqual(row[column], value));
    return this;
  }

  neq(column: string, value: unknown): this {
    this.predicates.push(row => row[column] != null && !valuesEqual(row[column], value));
    return this;
  }

  in(column: string, values: unknown[]): this {
    this.predicates.push(row => values.some(value => valuesEqual(row[column], value)));
    return this;
  }

  not(column: string, operator: string, value: unknown): this {
    if (operator === 'in') {
      const list = parseList(String(value));
      this.predicates.push(row => !list.some(item => valuesEqual(row[column], item)));
    } else if (operator === 'eq') {
      this.predicates.push(row => !valuesEqual(row[column], value));
    } else {
      throw new Error(`design preview: unsupported .not() operator "${operator}"`);
    }
    return this;
  }

  gt(column: string, value: unknown): this {
    this.predicates.push(row => row[column] != null && compareCells(row[column], value, true) > 0);
    return this;
  }

  lt(column: string, value: unknown): this {
    this.predicates.push(row => row[column] != null && compareCells(row[column], value, true) < 0);
    return this;
  }

  order(column: string, options: { ascending?: boolean } = {}): this {
    this.orders.push({ column, ascending: options.ascending ?? true });
    return this;
  }

  limit(count: number): this {
    this.limitTo = count;
    return this;
  }

  single(): this {
    this.mode = 'single';
    return this;
  }

  maybeSingle(): this {
    this.mode = 'maybe';
    return this;
  }

  then<T1 = Result, T2 = never>(
    onfulfilled?: ((value: Result) => T1 | PromiseLike<T1>) | null,
    onrejected?: ((reason: unknown) => T2 | PromiseLike<T2>) | null,
  ): Promise<T1 | T2> {
    return this.run().then(onfulfilled, onrejected);
  }

  private async run(): Promise<Result> {
    await sleep(latency());
    try {
      return { data: this.execute(), error: null };
    } catch (error) {
      if (error instanceof PgError) return { data: null, error: pgErrorPayload(error) };
      throw error;
    }
  }

  private matches(row: AnyRow): boolean {
    return this.predicates.every(predicate => predicate(row));
  }

  private execute(): unknown {
    const returnsRows = this.kind === 'select' || this.returning;
    let affected: AnyRow[];
    switch (this.kind) {
      case 'insert': {
        const inputs = Array.isArray(this.body) ? this.body : [this.body];
        affected = inputs.map(input => insertRow(this.table, input));
        break;
      }
      case 'update':
        affected = updateWhere(this.table, row => this.matches(row), this.body as AnyRow);
        break;
      case 'delete':
        affected = deleteWhere(this.table, row => this.matches(row));
        break;
      case 'select':
        affected = this.selectRows();
        break;
    }
    return this.shape(affected, returnsRows);
  }

  private selectRows(): AnyRow[] {
    const list = rows(this.table).filter(row => this.matches(row));
    if (this.orders.length > 0) {
      list.sort((a, b) => {
        for (const { column, ascending } of this.orders) {
          const order = compareCells(a[column], b[column], ascending);
          if (order !== 0) return order;
        }
        return 0;
      });
    }
    return this.limitTo === null ? list : list.slice(0, this.limitTo);
  }

  private shape(list: AnyRow[], returnsRows: boolean): unknown {
    if (!returnsRows) return null;
    const out = list.map(row => project(row, this.columns));
    if (this.mode === 'many') return out;
    if (this.mode === 'maybe' && out.length === 0) return null;
    if (out.length !== 1) {
      throw new PgError(
        'JSON object requested, multiple (or no) rows returned',
        'PGRST116',
        `The result contains ${out.length} rows`,
      );
    }
    return out[0];
  }
}

export function from(table: string): Query {
  return new Query(assertTable(table));
}

const objects = new Map<string, { url: string }>();
const objectKey = (bucket: string, path: string): string => `${bucket}/${path}`;

export const storage = {
  from(bucket: string) {
    return {
      async list(prefix = '') {
        const base = `${bucket}/${prefix ? `${prefix.replace(/\/$/, '')}/` : ''}`;
        const names = new Set<string>();
        for (const key of objects.keys()) {
          if (key.startsWith(base)) names.add(key.slice(base.length).split('/')[0]);
        }
        await sleep(latency());
        return { data: [...names].map(name => ({ name })), error: null };
      },

      async remove(paths: string[]) {
        await sleep(latency());
        for (const path of paths) {
          const key = objectKey(bucket, path);
          const previous = objects.get(key);
          if (previous) {
            URL.revokeObjectURL(previous.url);
            objects.delete(key);
          }
        }
        return { data: paths.map(name => ({ name })), error: null };
      },

      async upload(path: string, body: Blob, options: { upsert?: boolean } = {}) {
        await sleep(latency());
        const key = objectKey(bucket, path);
        const previous = objects.get(key);
        if (previous && !options.upsert) {
          return { data: null, error: { message: 'The resource already exists' } };
        }
        if (previous) URL.revokeObjectURL(previous.url);
        objects.set(key, { url: URL.createObjectURL(body) });
        return { data: { path, id: key, fullPath: key }, error: null };
      },

      getPublicUrl(path: string) {
        return { data: { publicUrl: objects.get(objectKey(bucket, path))?.url ?? placeholderImage('#f6ecd8') } };
      },
    };
  },
};
