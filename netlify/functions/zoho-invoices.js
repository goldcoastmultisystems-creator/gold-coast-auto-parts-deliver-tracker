// Lists Zoho Inventory invoices for the Invoices page. Read-only: it never changes anything in Zoho.
// Invoices hold customer names and amounts, so every request must carry a valid login from the owner, an admin
// or a Dispatcher (drivers and sales reps are refused):
//   { auth: { type: 'owner', email, password } }  or  { auth: { type: 'team', memberId, pin } }
// Needs ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, ZOHO_REFRESH_TOKEN and ZOHO_ORG_ID in Netlify, and the Zoho login
// (refresh token) must include the ZohoInventory.invoices.READ permission.

var ACCOUNTS_URL = 'https://accounts.zoho.com';
var INVENTORY_URL = 'https://www.zohoapis.com/inventory/v1';
var FIREBASE_API_KEY = 'AIzaSyBQiE4TlMIcO6iyCob2G1js3eEVcmmjNmI';
var FIREBASE_DB = 'https://gold-coast-auto-parts-default-rtdb.firebaseio.com';
var MAX_PAGES = 3;   // 3 x 200 = the newest 600 invoices

function reply(status, obj) { return { statusCode: status, body: JSON.stringify(obj) }; }
function lower(s) { return String(s || '').trim().toLowerCase(); }

async function loadSettings() {
  var a = await (await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + FIREBASE_API_KEY, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true })
  })).json();
  if (!a.idToken) throw new Error('Could not reach the team list.');
  var r = await fetch(FIREBASE_DB + '/gcap/settings.json?auth=' + encodeURIComponent(a.idToken));
  if (!r.ok) throw new Error('Could not read the team list.');
  return (await r.json()) || {};
}

/* Same login check as the orders function, but only the owner, admins and Dispatchers may see invoices. */
function verify(auth, settings) {
  if (!auth) return null;
  if (auth.type === 'owner') {
    if (settings.ownerEmail && settings.ownerPassword && lower(auth.email) === lower(settings.ownerEmail) && auth.password === settings.ownerPassword) return { name: 'Owner' };
  } else if (auth.type === 'team') {
    var m = (settings.team || []).find(function (x) { return x && x.id === auth.memberId && x.active !== false; });
    if (m && m.pin && m.pin === auth.pin && (m.isAdmin || m.role === 'Dispatcher')) return { name: m.name };
  }
  return null;
}

async function accessToken() {
  var resp = await fetch(ACCOUNTS_URL + '/oauth/v2/token?' + new URLSearchParams({
    refresh_token: process.env.ZOHO_REFRESH_TOKEN, client_id: process.env.ZOHO_CLIENT_ID,
    client_secret: process.env.ZOHO_CLIENT_SECRET, grant_type: 'refresh_token'
  }).toString(), { method: 'POST' });
  var d = await resp.json().catch(function () { return {}; });
  if (!d.access_token) throw new Error('Zoho refused the token: ' + (d.error || 'unknown'));
  return d.access_token;
}

exports.handler = async function (event) {
  if (event.httpMethod !== 'POST') return reply(405, { error: 'Method not allowed' });
  var missing = ['ZOHO_CLIENT_ID', 'ZOHO_CLIENT_SECRET', 'ZOHO_REFRESH_TOKEN', 'ZOHO_ORG_ID'].filter(function (k) { return !process.env[k]; });
  if (missing.length) return reply(500, { error: 'Zoho is not configured on the server (' + missing.join(', ') + ').' });

  var payload;
  try { payload = JSON.parse(event.body || '{}'); } catch (e) { return reply(400, { error: 'Invalid request.' }); }

  try {
    var who = verify(payload.auth, await loadSettings());
    if (!who) return reply(401, { error: 'Only the owner, admins and dispatchers can see invoices. Log out and back in if you should have access.' });

    var headers = { Authorization: 'Zoho-oauthtoken ' + await accessToken() };
    var org = encodeURIComponent(process.env.ZOHO_ORG_ID);
    var rows = [], hasMore = false;

    for (var page = 1; page <= MAX_PAGES; page++) {
      var resp = await fetch(INVENTORY_URL + '/invoices?organization_id=' + org + '&per_page=200&page=' + page + '&sort_column=date&sort_order=D', { headers: headers });
      var data = await resp.json().catch(function () { return {}; });
      if (!resp.ok || (typeof data.code === 'number' && data.code !== 0)) {
        var notAllowed = resp.status === 401 || resp.status === 403 || data.code === 57 || /not authorized|scope/i.test(String(data.message || ''));
        return reply(502, {
          error: notAllowed
            ? 'Zoho has not given this app permission to read invoices yet. The Zoho login (refresh token) needs the ZohoInventory.invoices.READ permission added.'
            : (data.message || 'Zoho would not return the invoices.'),
          needsScope: notAllowed,
          detail: 'Zoho said (HTTP ' + resp.status + (typeof data.code === 'number' ? ', code ' + data.code : '') + '): ' + String(data.message || 'no message').slice(0, 200)
        });
      }
      rows = rows.concat(data.invoices || []);
      hasMore = !!(data.page_context && data.page_context.has_more_page);
      if (!hasMore) break;
    }

    var invoices = rows.map(function (o) {
      var cf = [];
      Object.keys(o).forEach(function (k) {
        if (/^cf_/i.test(k) && o[k] != null && o[k] !== '') cf.push({ label: k.replace(/^cf_/i, '').replace(/_/g, ' '), value: String(o[k]) });
      });
      return {
        id: o.invoice_id, number: o.invoice_number, reference: o.reference_number || '',
        customer: o.customer_name || '', date: o.date || '', dueDate: o.due_date || '',
        zohoStatus: lower(o.status), total: Number(o.total) || 0, balance: Number(o.balance) || 0,
        symbol: o.currency_symbol || '$', salesperson: o.salesperson_name || '', soNumber: o.salesorder_number || '',
        customFields: cf
      };
    });

    return reply(200, { ok: true, invoices: invoices, hasMore: hasMore });
  } catch (e) {
    return reply(500, { error: e.message || 'Something went wrong talking to Zoho.' });
  }
};
