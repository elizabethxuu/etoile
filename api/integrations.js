import crypto from "node:crypto";

const COOKIE_PREFIX = "etoile_oauth_";
const TOKEN_PREFIX = "etoile_tokens_";
const API_VERSION = process.env.SALESFORCE_API_VERSION || "v61.0";

function secret() {
  const value = process.env.ETOILE_SESSION_SECRET || "";
  if (value.length < 32) throw new Error("ETOILE_SESSION_SECRET must be at least 32 characters.");
  return crypto.createHash("sha256").update(value).digest();
}
function seal(value) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", secret(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
}
function unseal(value) {
  if (!value) return null;
  try {
    const raw = Buffer.from(value, "base64url");
    const decipher = crypto.createDecipheriv("aes-256-gcm", secret(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8"));
  } catch { return null; }
}
function cookies(req) {
  return Object.fromEntries((req.headers.cookie || "").split(";").map(x => x.trim()).filter(Boolean).map(x => {
    const i = x.indexOf("="); return [x.slice(0, i), decodeURIComponent(x.slice(i + 1))];
  }));
}
function setCookie(res, name, value, maxAge = 60 * 60 * 24 * 30) {
  const cookie = `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
  const old = res.getHeader("Set-Cookie");
  res.setHeader("Set-Cookie", old ? [...(Array.isArray(old) ? old : [old]), cookie] : [cookie]);
}
function clearCookie(res, name) { setCookie(res, name, "", 0); }
function json(res, status, body) { res.status(status).setHeader("Content-Type", "application/json; charset=utf-8").end(JSON.stringify(body)); }
function appUrl(req) {
  // Prefer APP_URL; otherwise use the host the visitor is actually on, so the
  // OAuth callback matches the registered URL and the state cookie's domain.
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const proto = req.headers["x-forwarded-proto"] || "https";
  return (process.env.APP_URL || `${proto}://${host}`).replace(/\/$/, "");
}
function redirect(res, url) { res.statusCode = 302; res.setHeader("Location", url); res.end(); }
function callbackUrl(req) { return `${appUrl(req)}/api/integrations?action=callback`; }
function providerConfig(provider) {
  if (provider === "salesforce") return {
    id: process.env.SALESFORCE_CLIENT_ID,
    secret: process.env.SALESFORCE_CLIENT_SECRET,
    base: (process.env.SALESFORCE_LOGIN_URL || "https://login.salesforce.com").replace(/\/$/, ""),
  };
  if (provider === "google") return { id: process.env.GOOGLE_CLIENT_ID, secret: process.env.GOOGLE_CLIENT_SECRET };
  if (provider === "notion") return { id: process.env.NOTION_CLIENT_ID, secret: process.env.NOTION_CLIENT_SECRET };
  return null;
}
function configured(provider) {
  const c = providerConfig(provider);
  return !!(c && c.id && c.secret && (process.env.ETOILE_SESSION_SECRET || "").length >= 32);
}
function randomVerifier() { return crypto.randomBytes(32).toString("base64url"); }
function challenge(verifier) { return crypto.createHash("sha256").update(verifier).digest("base64url"); }
function tokenCookie(provider) { return TOKEN_PREFIX + provider; }
function readTokens(req, provider) { return unseal(cookies(req)[tokenCookie(provider)]); }
function writeTokens(res, provider, tokens) { setCookie(res, tokenCookie(provider), seal(tokens)); }
function safeText(value) { return String(value || "").replace(/[\\%_]/g, " ").replace(/'/g, "\\'").slice(0, 100); }

async function exchange(provider, code, verifier, req) {
  const c = providerConfig(provider);
  const redirect_uri = callbackUrl(req);
  if (provider === "notion") {
    const response = await fetch("https://api.notion.com/v1/oauth/token", {
      method: "POST",
      headers: { Authorization: "Basic " + Buffer.from(`${c.id}:${c.secret}`).toString("base64"), "Content-Type": "application/json" },
      body: JSON.stringify({ grant_type: "authorization_code", code, redirect_uri }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error_description || data.message || "Notion authorization failed.");
    return { access_token: data.access_token, workspace_name: data.workspace_name, workspace_id: data.workspace_id, bot_id: data.bot_id, owner: data.owner, expires_at: 0 };
  }
  const endpoint = provider === "salesforce" ? `${c.base}/services/oauth2/token` : "https://oauth2.googleapis.com/token";
  const body = new URLSearchParams({ grant_type: "authorization_code", code, client_id: c.id, client_secret: c.secret, redirect_uri, code_verifier: verifier || "" });
  const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error_description || data.error || "OAuth token exchange failed.");
  return {
    access_token: data.access_token, refresh_token: data.refresh_token,
    instance_url: data.instance_url, token_type: data.token_type,
    expires_at: Date.now() + (Number(data.expires_in || 3600) * 1000),
  };
}
async function refresh(provider, tokens) {
  if (!tokens?.refresh_token || !["google", "salesforce"].includes(provider)) return tokens;
  if (tokens.expires_at && tokens.expires_at > Date.now() + 90000) return tokens;
  const c = providerConfig(provider);
  const endpoint = provider === "salesforce" ? `${c.base}/services/oauth2/token` : "https://oauth2.googleapis.com/token";
  const body = new URLSearchParams({ grant_type: "refresh_token", refresh_token: tokens.refresh_token, client_id: c.id, client_secret: c.secret });
  const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error_description || data.error || `Could not refresh ${provider} access.`);
  return { ...tokens, access_token: data.access_token, instance_url: data.instance_url || tokens.instance_url, expires_at: Date.now() + (Number(data.expires_in || 3600) * 1000) };
}
async function searchSalesforce(tokens, query) {
  const q = safeText(query);
  const headers = { Authorization: `Bearer ${tokens.access_token}` };
  const accountSoql = `SELECT Id, Name, Industry, Website, Description FROM Account WHERE Name LIKE '%${q}%' OR Description LIKE '%${q}%' LIMIT 10`;
  const opportunitySoql = `SELECT Id, Name, StageName, Amount, CloseDate, Description, Account.Name FROM Opportunity WHERE Name LIKE '%${q}%' OR Description LIKE '%${q}%' OR Account.Name LIKE '%${q}%' LIMIT 10`;
  const querySalesforce = async soql => {
    const url = `${tokens.instance_url}/services/data/${API_VERSION}/query?q=${encodeURIComponent(soql)}`;
    const response = await fetch(url, { headers });
    const data = await response.json();
    if (!response.ok) throw new Error(data[0]?.message || "Salesforce query failed.");
    return data.records || [];
  };
  const [accounts, opportunities] = await Promise.all([
    querySalesforce(accountSoql),
    querySalesforce(opportunitySoql).catch(() => []),
  ]);
  return [
    ...accounts.map(x => ({ source:"Salesforce", type:"Account", title:x.Name, description:[x.Industry,x.Website,x.Description].filter(Boolean).join(" · "), content:x.Description || "", url:`${tokens.instance_url}/${x.Id}`, id:x.Id })),
    ...opportunities.map(x => ({ source:"Salesforce", type:"Opportunity", title:x.Name, description:[x.Account?.Name,x.StageName,x.Amount != null ? `Amount: ${x.Amount}` : "",x.CloseDate ? `Close: ${x.CloseDate}` : "",x.Description].filter(Boolean).join(" · "), content:x.Description || "", url:`${tokens.instance_url}/${x.Id}`, id:x.Id })),
  ];
}
async function searchGoogle(tokens, query) {
  const q = safeText(query).replace(/'/g, "\\'");
  const params = new URLSearchParams({ q:`trashed = false and (fullText contains '${q}' or name contains '${q}')`, pageSize:"10", orderBy:"modifiedTime desc", fields:"files(id,name,mimeType,modifiedTime,webViewLink,description)" });
  const r = await fetch(`https://www.googleapis.com/drive/v3/files?${params}`, { headers:{Authorization:`Bearer ${tokens.access_token}`} });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error?.message || "Google Drive search failed.");
  return Promise.all((d.files || []).map(async x => {
    let content = "";
    if (x.mimeType === "application/vnd.google-apps.document") {
      const doc = await fetch(`https://www.googleapis.com/drive/v3/files/${x.id}/export?mimeType=text%2Fplain`, {headers:{Authorization:`Bearer ${tokens.access_token}`}});
      if (doc.ok) content = (await doc.text()).slice(0, 6000);
    } else if (x.mimeType === "text/plain" || x.mimeType === "text/markdown") {
      const file = await fetch(`https://www.googleapis.com/drive/v3/files/${x.id}?alt=media`, {headers:{Authorization:`Bearer ${tokens.access_token}`}});
      if (file.ok) content = (await file.text()).slice(0, 6000);
    }
    return { source:"Google Drive", type:x.mimeType, title:x.name, description:x.description || `Updated ${x.modifiedTime || "recently"}`, content, url:x.webViewLink || `https://drive.google.com/open?id=${x.id}`, id:x.id };
  }));
}
async function searchPublicWeb(query) {
  if (!process.env.TAVILY_API_KEY) return [];
  const response = await fetch("https://api.tavily.com/search", {
    method:"POST", headers:{"Content-Type":"application/json"},
    body:JSON.stringify({api_key:process.env.TAVILY_API_KEY,query,search_depth:"advanced",max_results:5,include_answer:false,include_raw_content:false}),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Public web search failed.");
  return (data.results || []).map(x => ({source:"Public web",type:"Web result",title:x.title,description:x.content || "",content:(x.content || "").slice(0,5000),url:x.url,score:x.score}));
}
async function searchNotion(tokens, query) {
  const r = await fetch("https://api.notion.com/v1/search", {
    method:"POST", headers:{Authorization:`Bearer ${tokens.access_token}`,"Notion-Version":"2022-06-28","Content-Type":"application/json"},
    body:JSON.stringify({query, page_size:10, sort:{direction:"descending",timestamp:"last_edited_time"}}),
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d.message || "Notion search failed.");
  return Promise.all((d.results || []).map(async x => {
    const title = (x.title || x.properties?.title?.title || x.properties?.Name?.title || []).map(t => t.plain_text).join("") || "Untitled page";
    let content = "";
    const blocks = await fetch(`https://api.notion.com/v1/blocks/${x.id}/children?page_size=50`, {headers:{Authorization:`Bearer ${tokens.access_token}`,"Notion-Version":"2022-06-28"}});
    if (blocks.ok) {
      const blockData = await blocks.json();
      content = (blockData.results || []).map(block => {
        const value = block[block.type];
        return (value?.rich_text || value?.title || []).map(t => t.plain_text || t.text?.content || "").join("");
      }).filter(Boolean).join("\n").slice(0, 6000);
    }
    return { source:"Notion", type:x.object, title, description:x.last_edited_time ? `Updated ${x.last_edited_time}` : "Workspace page", content, url:x.url, id:x.id };
  }));
}

export default async function handler(req, res) {
  const action = req.query.action || "status";
  const provider = req.query.provider;
  const valid = ["salesforce", "google", "notion"];
  try {
    if (action === "status" && req.method === "GET") {
      const c = cookies(req);
      const providers = Object.fromEntries(valid.map(p => {
        const t = unseal(c[tokenCookie(p)]);
        return [p, { configured:configured(p), connected:!!t?.access_token, label:p === "google" ? "Google Drive" : p === "salesforce" ? "Salesforce" : "Notion", workspace:t?.workspace_name || null }];
      }));
      return json(res, 200, { providers, publicWebConfigured:!!process.env.TAVILY_API_KEY });
    }
    if (action === "start" && req.method === "GET") {
      if (!valid.includes(provider)) return json(res, 400, { error:"Unknown provider." });
      if (!configured(provider)) return json(res, 503, { error:`${provider} OAuth is not configured. Add its client ID and secret plus ETOILE_SESSION_SECRET in Vercel environment variables.` });
      const state = crypto.randomBytes(24).toString("base64url");
      const verifier = randomVerifier();
      const auth = new URL(provider === "salesforce" ? `${providerConfig(provider).base}/services/oauth2/authorize` : provider === "google" ? "https://accounts.google.com/o/oauth2/v2/auth" : "https://api.notion.com/v1/oauth/authorize");
      auth.searchParams.set("client_id", providerConfig(provider).id);
      auth.searchParams.set("redirect_uri", callbackUrl(req));
      auth.searchParams.set("response_type", "code");
      auth.searchParams.set("state", state);
      if (provider !== "notion") {
        auth.searchParams.set("code_challenge", challenge(verifier));
        auth.searchParams.set("code_challenge_method", "S256");
      }
      if (provider === "google") {
        // drive.readonly covers search, Docs export and text downloads.
        auth.searchParams.set("scope", "https://www.googleapis.com/auth/drive.readonly");
        auth.searchParams.set("access_type", "offline");
        auth.searchParams.set("prompt", "consent");
        auth.searchParams.set("include_granted_scopes", "true");
      }
      if (provider === "salesforce") auth.searchParams.set("scope", "api refresh_token");
      if (provider === "notion") auth.searchParams.set("owner", "user");
      setCookie(res, COOKIE_PREFIX + provider, seal({ state, verifier, created_at:Date.now() }), 600);
      return redirect(res, auth.toString());
    }
    if (action === "callback" && req.method === "GET") {
      const jar = cookies(req);
      const p = valid.find(candidate => unseal(jar[COOKIE_PREFIX + candidate])?.state === req.query.state);
      if (!p) return redirect(res, `${appUrl(req)}/?integration_error=invalid_state#integrations`);
      const pending = unseal(jar[COOKIE_PREFIX + p]);
      clearCookie(res, COOKIE_PREFIX + p);
      if (!pending || Date.now() - pending.created_at > 600000) return redirect(res, `${appUrl(req)}/?integration_error=invalid_state#integrations`);
      if (req.query.error) return redirect(res, `${appUrl(req)}/?integration_error=${encodeURIComponent(req.query.error)}#integrations`);
      try {
        const tokens = await exchange(p, req.query.code, pending.verifier, req);
        writeTokens(res, p, tokens);
        return redirect(res, `${appUrl(req)}/?connected=${p}#integrations`);
      } catch (e) {
        return redirect(res, `${appUrl(req)}/?integration_error=${encodeURIComponent(e.message)}#integrations`);
      }
    }
    if (action === "disconnect" && req.method === "POST") {
      if (!valid.includes(provider)) return json(res, 400, { error:"Unknown provider." });
      clearCookie(res, tokenCookie(provider));
      return json(res, 200, { ok:true, provider });
    }
    if (action === "search" && req.method === "POST") {
      const query = String(req.body?.query || "").trim();
      if (query.length < 2) return json(res, 400, { error:"Enter at least two characters to search connected sources." });
      const results = [], errors = [];
      if (process.env.TAVILY_API_KEY) { try { results.push(...await searchPublicWeb(query)); } catch (e) { errors.push({provider:"web",message:e.message}); } }
      for (const p of valid) {
        let tokens = readTokens(req, p);
        if (!tokens?.access_token) continue;
        try {
          tokens = await refresh(p, tokens);
          if (tokens !== readTokens(req, p)) writeTokens(res, p, tokens);
          const rows = p === "salesforce" ? await searchSalesforce(tokens, query) : p === "google" ? await searchGoogle(tokens, query) : await searchNotion(tokens, query);
          results.push(...rows);
        } catch (e) { errors.push({ provider:p, message:e.message }); }
      }
      return json(res, 200, { query, results, errors, searched:[...valid.filter(p => !!readTokens(req,p)?.access_token), ...(process.env.TAVILY_API_KEY ? ["web"] : [])] });
    }
    return json(res, 405, { error:"Unsupported action or method." });
  } catch (error) {
    return json(res, 500, { error:error.message || "Integration request failed." });
  }
}
