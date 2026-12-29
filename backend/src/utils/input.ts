/** Request values as a trimmed string. Anything else (objects, arrays) becomes '' so it can't reach a query. */
export const str = (value: unknown, max = 500): string =>
    (typeof value === 'string' || typeof value === 'number' ? String(value) : '').trim().slice(0, max);

export const num = (value: unknown): number => (value === '' || value === null || value === undefined ? NaN : Number(value));

/** An error whose message is safe to show to the user. */
export class HttpError extends Error {
    constructor(public status: number, message: string) {
        super(message);
    }
}
