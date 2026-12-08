// Plain custom element with no build step, same approach as the other BaryoDev dashboards.
const API = "/umbraco/management/api/v1/share-like";
const BASE = "/App_Plugins/BaryoDev.ShareLike";
const V = new URL(import.meta.url).search;
const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 134 32" role="img" aria-label="baryo.dev"><rect x="0" y="0" width="32" height="32" rx="8" fill="#0b7a55"/><path d="M9 8v16h7a5 5 0 0 0 0-10h-3" fill="none" stroke="#fbf7ee" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="24" cy="9" r="2.4" fill="#ffcd3c"/><text x="40" y="22" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="18" font-weight="700" fill="currentColor">baryo.dev</text></svg>`;

const Base = await import("@umbraco-cms/backoffice/element-api")
  .then(({ UmbElementMixin }) => UmbElementMixin(HTMLElement))
  .catch(() => HTMLElement);

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

async function token(host) {
  try {
    const [{ UmbContextConsumer }, { UMB_AUTH_CONTEXT }] = await Promise.all([
      import("@umbraco-cms/backoffice/context-api"),
      import("@umbraco-cms/backoffice/auth"),
    ]);
    const consumer = new UmbContextConsumer(host, UMB_AUTH_CONTEXT);
    const auth = consumer.asPromise();
    consumer.request();
    return (await auth).getLatestToken();
  } catch {
    return null;
  }
}

class ShareLikeDashboard extends Base {
  async connectedCallback() {
    super.connectedCallback?.();
    this.innerHTML = `
      <link rel="stylesheet" href="${BASE}/dashboard.css${V}">
      <div class="sl">
        <div class="sl-head">${LOGO}<h1 class="sl-title">Most liked</h1></div>
        <uui-box headline="Most liked content"><div id="sl-body"><p class="sl-note"><uui-loader></uui-loader> Loading.</p></div></uui-box>
      </div>`;
    await this.#load();
  }

  async #load() {
    const body = this.querySelector("#sl-body");
    try {
      const t = await token(this);
      const response = await fetch(`${API}/top?take=20`, {
        credentials: "same-origin",
        headers: t ? { Authorization: `Bearer ${t}` } : {},
      });
      if (response.status === 401 || response.status === 403) throw new Error("You do not have access to this.");
      if (!response.ok) throw new Error(`Request failed (${response.status}).`);
      const items = await response.json();
      if (!items.length) {
        body.innerHTML = `<p class="sl-note">No likes yet.</p>`;
        return;
      }
      const max = Math.max(...items.map((i) => Number(i.count)), 1);
      const rows = items.map((i) => {
        const n = Number(i.count);
        return `<uui-table-row>
          <uui-table-cell>${esc(i.name)}<div class="sl-bar" aria-hidden="true"><div style="width:${Math.round((n / max) * 100)}%"></div></div></uui-table-cell>
          <uui-table-cell class="sl-n">${n}</uui-table-cell>
        </uui-table-row>`;
      }).join("");
      body.innerHTML = `
        <uui-table aria-label="Most liked content"><uui-table-head><uui-table-head-cell>Content</uui-table-head-cell><uui-table-head-cell class="sl-n">Likes</uui-table-head-cell></uui-table-head>
        ${rows}</uui-table>`;
    } catch (e) {
      body.innerHTML = `<div class="sl-msg sl-msg--danger" role="alert">${esc(e.message)}</div>`;
    }
  }
}

customElements.define("baryodev-share-like-dashboard", ShareLikeDashboard);

export default ShareLikeDashboard;
export { ShareLikeDashboard as element };
