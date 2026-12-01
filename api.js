const config = fetch('./config.json', { cache: 'no-store' }).then(async response => {
  if (!response.ok) throw new Error('Could not load config.json.');
  const settings = await response.json();
  if (!settings.supabaseUrl || !settings.supabasePublishableKey) {
    throw new Error('Set the Supabase project URL and public key in config.json.');
  }
  return settings;
});

export async function request(table, params = {}, method = 'GET', body) {
  const { supabaseUrl, supabasePublishableKey: supabaseKey } = await config;
  const url = new URL('/rest/v1/' + table, supabaseUrl);
  url.search = new URLSearchParams(params);
  const headers = { apikey: supabaseKey };
  // Legacy anon keys are JWTs. Publishable keys only need the apikey header.
  if (supabaseKey.startsWith('eyJ')) headers.Authorization = 'Bearer ' + supabaseKey;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET') headers.Prefer = 'return=representation';
  const response = await fetch(url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.message || 'REST request failed.');
  if (method !== 'GET' && result.length === 0) {
    throw new Error('No matching record was updated. Refresh and try again.');
  }
  return result;
}

export async function readAll(table, params) {
  const rows = [];
  let lastId = '0';
  while (true) {
    const page = await request(table, { ...params, order: 'id.asc', id: 'gt.' + lastId, limit: 500 });
    if (page.length === 0) return rows;
    rows.push(...page);
    lastId = page.at(-1).id;
  }
}
