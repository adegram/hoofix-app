export class ApiError extends Error { code?: string; constructor(m: string, code?: string) { super(m); this.code = code; } }
export const makeApi = (token: () => string | null) => async (path: string, method = 'GET', body?: unknown): Promise<any> => {
  const r = await fetch('/api' + path, { method, headers: { ...(token() ? { authorization: 'Bearer ' + token() } : {}), ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined }).catch(() => { throw new ApiError('We can’t reach Hoofix. Check your internet and try again.'); });
  const j = await r.json().catch(() => null); if (!r.ok) throw new ApiError(j?.error ?? 'Something went wrong. Try again.', j?.code); return j;
};
/** Wires a two-step phone sign-in form. Calls `done` with the token. */
export function phoneForm(form: HTMLFormElement, done: (token: string, me: any) => Promise<void> | void) {
  const api = makeApi(() => null), note = form.querySelector<HTMLElement>('.note')!, step2 = form.querySelector<HTMLElement>('[data-code]')!, btn = form.querySelector('button')!, tel = form.elements.namedItem('phone') as HTMLInputElement, code = form.elements.namedItem('code') as HTMLInputElement;
  let phone = '';
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); btn.disabled = true; note.textContent = '';
    try {
      if (!phone) { const r = await api('/auth/code', 'POST', { phone: tel.value }); phone = r.phone; tel.readOnly = true; step2.hidden = false; code.required = true; code.focus(); btn.textContent = 'Confirm'; note.textContent = r.devCode ? `Demo: your code is ${r.devCode}.` : 'We sent you a code.'; }
      else { const r = await api('/auth/verify', 'POST', { phone, code: code.value }); await done(r.token, r.me); }
    } catch (err) { note.textContent = (err as Error).message; } finally { btn.disabled = false; }
  });
}
