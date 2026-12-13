import { useEffect, useMemo, useState } from "react";
import { Archive, ArrowDownToLine, Upload, Download, Boxes, Check, ChevronDown, ClipboardList, LayoutDashboard, Menu, PackagePlus, Pencil, Plus, Search, ShoppingBag, Trash2, X } from "lucide-react";

type Kind = "order" | "purchase";
type Product = "board" | "prism3" | "prism5";
type Prism = "none" | "prism3" | "prism5";
type RecordItem = { id: string; kind: Kind; platform: string; buyer: string; product: Product; quantity: number; prism?: Prism | null; shipped?: boolean; shippedAt?: string; note: string; date: string; createdAt: string };
type Draft = { kind: Kind; platform: string; customPlatform: string; buyer: string; product: Product; quantity: string; prismType: "prism3" | "prism5"; prismQuantity: "0" | "1"; shipped: boolean; shippedAt: string; note: string; date: string };
const products: { id: Product; name: string; detail: string; tone: string }[] = [
  { id: "board", name: "板子", detail: "板子商品", tone: "blue" },
  { id: "prism3", name: "3 厘米棱镜", detail: "3 厘米规格", tone: "violet" },
  { id: "prism5", name: "5 厘米棱镜", detail: "5 厘米规格", tone: "mint" },
];
const platforms = ["小红书", "PDD", "闲鱼", "抖音", "淘宝", "微信", "快手", "其他"];
const platformName = (value: string) => value === "拼多多" ? "PDD" : value;
const dateToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const emptyDraft = (kind: Kind): Draft => ({ kind, platform: "小红书", customPlatform: "", buyer: "", product: "board", quantity: "1", prismType: "prism3", prismQuantity: "0", shipped: false, shippedAt: "", note: "", date: dateToday() });
const nameOf = (id: Product) => products.find(p => p.id === id)?.name ?? id;
const orderContents = (item: RecordItem) => item.prism == null
  ? `${nameOf(item.product)} × ${item.quantity}（旧记录）`
  : `板子 × 1${item.prism === "none" ? "" : ` + ${nameOf(item.prism)} × 1`}`;
const orderHasProduct = (item: RecordItem, product: string) => item.prism == null
  ? item.product === product
  : product === "board" || item.prism === product;
const number = (n: number) => n.toLocaleString("zh-CN");
const validShippedAt = (value: string) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)
  && !Number.isNaN(Date.parse(`${value}:00Z`))
  && new Date(`${value}:00Z`).toISOString().slice(0, 16) === value;

export default function Home() {
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [active, setActive] = useState<"overview" | Kind>("overview");
  const [search, setSearch] = useState("");
  const [filterProduct, setFilterProduct] = useState("all");
  const [filterPlatform, setFilterPlatform] = useState("all");
  const [filterShipping, setFilterShipping] = useState<"all" | "shipped" | "pending">("all");
  const [shippingSort, setShippingSort] = useState<"order" | "newest" | "oldest">("order");
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft("order"));
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [mobileNav, setMobileNav] = useState(false);

  function refresh() {
    try {
      const raw = JSON.parse(localStorage.getItem("order-workbench-v1") || "[]");
      if (!Array.isArray(raw)) throw new Error("保存的数据格式无效");
      setRecords(raw);
      setError("");
    } catch (err) { setError(err instanceof Error ? err.message : "加载失败"); }
    finally { setLoading(false); }
  }
  useEffect(() => { refresh(); }, []);
  function persist(next: RecordItem[]) {
    localStorage.setItem("order-workbench-v1", JSON.stringify(next));
    setRecords(next);
    setError("");
  }

  const totals = useMemo(() => products.map(product => {
    const orders = records.filter(r => r.kind === "order" && orderHasProduct(r, product.id)).reduce((s, r) => s + (r.prism == null ? r.quantity : 1), 0);
    const purchases = records.filter(r => r.kind === "purchase" && r.product === product.id).reduce((s, r) => s + r.quantity, 0);
    return { ...product, orders, purchases, difference: purchases - orders };
  }), [records]);
  const purchaseSum = totals.reduce((sum, row) => sum + row.purchases, 0);
  const shortage = totals.reduce((sum, row) => sum + Math.max(0, -row.difference), 0);
  const visible = useMemo(() => records.filter(r => {
    if (active !== "overview" && r.kind !== active) return false;
    if (filterProduct !== "all" && (r.kind === "order" ? !orderHasProduct(r, filterProduct) : r.product !== filterProduct)) return false;
    if (filterPlatform !== "all" && (r.kind !== "order" || platformName(r.platform) !== filterPlatform)) return false;
    if (active === "order" && filterShipping !== "all" && (r.shipped === true) !== (filterShipping === "shipped")) return false;
    const query = search.trim().toLocaleLowerCase();
    return !query || [r.buyer, platformName(r.platform), r.note, r.kind === "order" ? orderContents(r) : nameOf(r.product)].some(v => v.toLocaleLowerCase().includes(query));
  }).sort((a, b) => {
    if (active === "order" && shippingSort !== "order") {
      if (Boolean(a.shipped) !== Boolean(b.shipped)) return a.shipped ? -1 : 1;
      if (a.shipped && b.shipped) {
        const byTime = shippingSort === "newest" ? (b.shippedAt ?? "").localeCompare(a.shippedAt ?? "") : (a.shippedAt ?? "").localeCompare(b.shippedAt ?? "");
        if (byTime) return byTime;
      }
    }
    return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
  }), [records, active, filterProduct, filterPlatform, filterShipping, shippingSort, search]);
  const platformOptions = Array.from(new Set(records.filter(r => r.kind === "order").map(r => platformName(r.platform)))).sort((a, b) => {
    const index = (name: string) => platforms.includes(name) ? platforms.indexOf(name) : platforms.length;
    return index(a) - index(b) || a.localeCompare(b, "zh-CN");
  });

  function openNew(kind: Kind) { setEditing(null); setDraft(emptyDraft(kind)); setFormError(""); setModal(true); }
  function openEdit(item: RecordItem) {
    setEditing(item.id);
    setDraft({ kind: item.kind, platform: platforms.includes(platformName(item.platform)) ? platformName(item.platform) : "其他", customPlatform: platforms.includes(platformName(item.platform)) ? "" : item.platform, buyer: item.buyer, product: item.kind === "order" ? "board" : item.product, quantity: item.kind === "order" ? "1" : String(item.quantity), prismType: item.prism === "prism5" ? "prism5" : "prism3", prismQuantity: item.prism && item.prism !== "none" ? "1" : "0", shipped: item.shipped === true, shippedAt: item.shippedAt ?? "", note: item.note, date: item.date });
    setFormError(""); setModal(true);
  }
  function save(event: React.FormEvent) {
    event.preventDefault();
    const platform = draft.platform === "其他" ? draft.customPlatform.trim() : draft.platform;
    if (draft.kind === "order" && (!platform || !draft.buyer.trim())) { setFormError("请填写平台和买家昵称"); return; }
    const quantity = draft.kind === "order" ? 1 : Number(draft.quantity);
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1000000) { setFormError("数量须为 1 至 1000000 的整数"); return; }
    if (!draft.date) { setFormError("请选择日期"); return; }
    if (draft.kind === "order" && draft.shipped && !validShippedAt(draft.shippedAt)) { setFormError("请选择有效的发货日期和时间"); return; }
    setBusy(true); setFormError("");
    try {
      const previous = records.find(r => r.id === editing);
      const legacyOrder = draft.kind === "order" && previous?.kind === "order" && previous.prism == null;
      const record: RecordItem = { id: editing || crypto.randomUUID(), kind: draft.kind, platform: draft.kind === "order" ? platform : "", buyer: draft.kind === "order" ? draft.buyer.trim() : "", product: legacyOrder ? previous.product : draft.kind === "order" ? "board" : draft.product, quantity: legacyOrder ? previous.quantity : quantity, prism: legacyOrder ? previous.prism : draft.kind === "order" ? (draft.prismQuantity === "0" ? "none" : draft.prismType) : null, shipped: draft.kind === "order" && draft.shipped, shippedAt: draft.kind === "order" && draft.shipped ? draft.shippedAt : "", note: draft.note.trim(), date: draft.date, createdAt: previous?.createdAt || new Date().toISOString() };
      const next = editing ? records.map(r => r.id === editing ? record : r) : [record, ...records];
      persist(next.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)));
      setModal(false);
    } catch (err) { setFormError(err instanceof Error ? err.message : "保存失败，请检查浏览器存储空间"); }
    finally { setBusy(false); }
  }
  function remove(item: RecordItem) {
    if (!window.confirm(`确定删除这条${item.kind === "order" ? "订单" : "进货"}记录吗？`)) return;
    try { persist(records.filter(r => r.id !== item.id)); }
    catch (err) { setError(err instanceof Error ? err.message : "删除失败"); }
  }
  function backupJson() {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 3, records }, null, 2)], { type: "application/json" }));
    const link = document.createElement("a"); link.href = url; link.download = `订单进货备份-${dateToday()}.json`; link.click(); URL.revokeObjectURL(url);
  }
  async function importJson(file: File | undefined) {
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const rows = data?.records;
      if (!Array.isArray(rows) || rows.length > 100000 || rows.some((r: RecordItem) => !r || typeof r.id !== "string" || !["order", "purchase"].includes(r.kind) || !["board", "prism3", "prism5"].includes(r.product) || !Number.isSafeInteger(r.quantity) || r.quantity < 1 || (r.kind === "order" && r.prism != null && (r.product !== "board" || r.quantity !== 1 || !["none", "prism3", "prism5"].includes(r.prism))) || (r.kind === "purchase" && r.prism != null) || (r.shipped != null && typeof r.shipped !== "boolean") || (r.shipped === true && (r.kind !== "order" || typeof r.shippedAt !== "string" || !validShippedAt(r.shippedAt))) || (r.shippedAt != null && typeof r.shippedAt !== "string") || typeof r.date !== "string" || typeof r.platform !== "string" || typeof r.buyer !== "string" || typeof r.note !== "string" || typeof r.createdAt !== "string")) throw new Error("备份文件格式无效");
      if (!window.confirm(`导入 ${rows.length} 条记录？现有 ${records.length} 条记录会被替换。`)) return;
      persist(rows);
    } catch (err) { setError(err instanceof Error ? err.message : "导入失败"); }
  }
  function exportCsv() {
    const rows = [["类型", "日期", "平台", "买家昵称", "板子数量", "3 厘米棱镜数量", "5 厘米棱镜数量", "备注", "发货状态", "发货时间"], ...visible.map(r => [r.kind === "order" ? "订单" : "进货", r.date, platformName(r.platform), r.buyer, String(r.kind === "order" && r.prism != null ? 1 : r.product === "board" ? r.quantity : 0), String(r.kind === "order" && r.prism != null ? Number(r.prism === "prism3") : r.product === "prism3" ? r.quantity : 0), String(r.kind === "order" && r.prism != null ? Number(r.prism === "prism5") : r.product === "prism5" ? r.quantity : 0), r.note, r.kind === "order" ? (r.shipped ? "已发货" : "未发货") : "", r.kind === "order" && r.shipped ? (r.shippedAt ?? "").replace("T", " ") : ""] )];
    const csv = "\uFEFF" + rows.map(row => row.map(cell => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = `订单进货记录-${dateToday()}.csv`; link.click(); URL.revokeObjectURL(url);
  }
  function switchView(next: "overview" | Kind) { setActive(next); setMobileNav(false); setFilterPlatform("all"); setFilterProduct("all"); setFilterShipping("all"); setShippingSort("order"); setSearch(""); }

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
      <div className="brand"><span className="brand-mark"><Boxes size={23} strokeWidth={2.3} /></span><span><strong>拾序工作台</strong><small>订单 · 进货 · 商品</small></span></div>
      <div className="nav-label">工作空间</div>
      <nav aria-label="主导航">
        <button className={`nav-item ${active === "overview" ? "selected" : ""}`} onClick={() => switchView("overview")}><LayoutDashboard size={19}/>总览</button>
        <button className={`nav-item ${active === "order" ? "selected" : ""}`} onClick={() => switchView("order")}><ShoppingBag size={19}/>订单记录<span className="nav-count">{records.filter(r => r.kind === "order").length}</span></button>
        <button className={`nav-item ${active === "purchase" ? "selected" : ""}`} onClick={() => switchView("purchase")}><PackagePlus size={19}/>进货记录<span className="nav-count">{records.filter(r => r.kind === "purchase").length}</span></button>
      </nav>
      <div className="sidebar-bottom"><div className="sidebar-tip"><span className="tip-icon"><Archive size={18}/></span><strong>数量一目了然</strong><p>每笔订单与进货都会自动计入商品汇总。</p></div><div className="sidebar-foot">当前浏览器保存 · 请定期备份</div></div>
    </aside>
    {mobileNav && <button className="nav-scrim" aria-label="关闭菜单" onClick={() => setMobileNav(false)} />}
    <div className="workspace">
      <header className="topbar"><div className="topbar-left"><button className="mobile-menu" aria-label="打开菜单" onClick={() => setMobileNav(true)}><Menu size={22}/></button><span>工作台</span><span className="crumb">/</span><strong>{active === "overview" ? "总览" : active === "order" ? "订单记录" : "进货记录"}</strong></div><div className="topbar-right"><span className="today">{dateToday().replaceAll("-", " / ")}</span><span className="avatar">我</span></div></header>
      <main className="content">
        <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/> OPERATIONS DASHBOARD</div><h1>{active === "overview" ? "订单与进货总览" : active === "order" ? "订单记录" : "进货记录"}</h1><p>{active === "overview" ? "把每一笔订单和进货放在一起，随时掌握各商品数量。" : active === "order" ? "按平台、买家昵称和商品查看已有订单。" : "集中查看商品进货数量与明细。"}</p></div><div className="heading-actions"><button className="button secondary" onClick={() => openNew("purchase")}><PackagePlus size={17}/>录入进货</button><button className="button primary" onClick={() => openNew("order")}><Plus size={18}/>新增订单</button></div></div>
        {error && <div className="alert" role="alert">{error}<button onClick={refresh}>重试</button></div>}
        <section className="summary-grid" aria-label="数量概览">
          <div className="summary-card"><div className="summary-top"><span>现有订单数量</span><span className="summary-icon blue"><ClipboardList size={21}/></span></div><div className="summary-value">{number(records.filter(r => r.kind === "order").length)}<small>单</small></div><div className="summary-caption">每单包含 1 块板子，棱镜可选</div></div>
          <div className="summary-card"><div className="summary-top"><span>累计进货数量</span><span className="summary-icon mint"><PackagePlus size={21}/></span></div><div className="summary-value">{number(purchaseSum)}<small>件</small></div><div className="summary-caption">所有商品进货数量之和</div></div>
          <div className="summary-card"><div className="summary-top"><span>待补进货数量</span><span className="summary-icon peach"><Boxes size={21}/></span></div><div className="summary-value">{number(shortage)}<small>件</small></div><div className="summary-caption">按商品分别计算的不足数量</div></div>
        </section>
        <section className="product-section"><div className="section-heading"><div><span className="section-kicker">PRODUCT BREAKDOWN</span><h2>各商品数量统筹</h2></div><span className="section-note">订单与进货实时汇总</span></div><div className="product-grid">{totals.map((row, index) => <article className={`product-card ${row.tone}`} key={row.id}><div className="product-card-top"><div className="product-symbol">{index === 0 ? <span className="board-symbol"/> : <span className="prism-symbol"/>}</div><span className={`status ${row.difference < 0 ? "short" : "fine"}`}>{row.difference < 0 ? "需要补货" : "数量充足"}</span></div><h3>{row.name}</h3><p>{row.detail}</p><div className="product-numbers"><div><small>现有订单</small><strong>{number(row.orders)}</strong></div><div><small>累计进货</small><strong>{number(row.purchases)}</strong></div></div><div className="product-balance"><span>{row.difference < 0 ? "待补进货" : "进货余量"}</span><strong className={row.difference < 0 ? "negative" : "positive"}>{number(Math.abs(row.difference))} 件</strong></div></article>)}</div></section>
        <section className="records-section"><div className="section-heading"><div><span className="section-kicker">RECORDS</span><h2>{active === "order" ? "订单明细" : active === "purchase" ? "进货明细" : "最近记录"}</h2></div><span className="section-note">共 {visible.length} 条记录</span></div><div className="records-panel"><div className="toolbar"><div className="search-field"><Search size={18}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="搜索买家、平台或备注" aria-label="搜索记录" /></div><div className="filters"><label className="select-wrap"><select value={filterProduct} onChange={e => setFilterProduct(e.target.value)} aria-label="筛选商品"><option value="all">全部商品</option>{products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select><ChevronDown size={15}/></label>{active !== "purchase" && <label className="select-wrap"><select value={filterPlatform} onChange={e => setFilterPlatform(e.target.value)} aria-label="筛选平台"><option value="all">全部平台</option>{platformOptions.map(p => <option key={p} value={p}>{p}</option>)}</select><ChevronDown size={15}/></label>}{active === "order" && <><label className="select-wrap"><select value={filterShipping} onChange={e => setFilterShipping(e.target.value as "all" | "shipped" | "pending")} aria-label="筛选发货状态"><option value="all">全部发货状态</option><option value="pending">未发货</option><option value="shipped">已发货</option></select><ChevronDown size={15}/></label><label className="select-wrap"><select value={shippingSort} onChange={e => setShippingSort(e.target.value as "order" | "newest" | "oldest")} aria-label="按发货时间排序"><option value="order">按订单日期排序</option><option value="newest">发货时间：最新优先</option><option value="oldest">发货时间：最早优先</option></select><ChevronDown size={15}/></label></>}<label className="export-button import-button"><Upload size={17}/><span>导入备份</span><input type="file" accept=".json,application/json" hidden onChange={e => { void importJson(e.target.files?.[0]); e.target.value = ""; }}/></label><button className="export-button" onClick={backupJson} title="下载完整备份"><Download size={17}/><span>备份 JSON</span></button><button className="export-button" onClick={exportCsv} disabled={!visible.length} title="导出当前筛选的记录"><ArrowDownToLine size={17}/><span>导出 CSV</span></button></div></div><div className="table-scroll"><table><thead><tr><th>类型 / 日期</th><th>平台 / 买家</th><th>商品 / 订单组成</th><th className="numeric">数量</th><th>发货状态 / 时间</th><th>备注</th><th className="actions-head">操作</th></tr></thead><tbody>{visible.map(item => <tr key={item.id}><td><span className={`kind-tag ${item.kind}`}>{item.kind === "order" ? "订单" : "进货"}</span><span className="cell-date">{item.date}</span></td><td><strong className="cell-main">{item.kind === "order" ? item.buyer : "进货记录"}</strong><span className="cell-sub">{item.kind === "order" ? platformName(item.platform) : "—"}</span></td><td><span className="product-pill">{item.kind === "order" ? orderContents(item) : nameOf(item.product)}</span></td><td className="numeric quantity-cell">{item.kind === "order" && item.prism != null ? (item.prism === "none" ? "1 板" : "1 板 + 1 棱镜") : `${number(item.quantity)} 件`}</td><td className="shipping-cell">{item.kind === "order" ? <><span className={`shipping-tag ${item.shipped ? "sent" : "pending"}`}>{item.shipped ? "已发货" : "未发货"}</span>{item.shipped && <span className="cell-date">{(item.shippedAt ?? "").replace("T", " ")}</span>}</> : "—"}</td><td className="note-cell" title={item.note}>{item.note || "—"}</td><td className="row-actions"><button title="编辑" aria-label={`编辑${item.kind === "order" ? "订单" : "进货"}记录`} onClick={() => openEdit(item)}><Pencil size={16}/></button><button title="删除" aria-label={`删除${item.kind === "order" ? "订单" : "进货"}记录`} onClick={() => remove(item)}><Trash2 size={16}/></button></td></tr>)}</tbody></table>{!loading && !visible.length && <div className="empty-state"><span><ShoppingBag size={26}/></span><h3>{records.length ? "没有找到匹配的记录" : "从第一笔记录开始"}</h3><p>{records.length ? "试试调整搜索或筛选条件。" : "录入订单或进货后，这里会显示详细记录。"}</p>{!records.length && <button className="button primary" onClick={() => openNew("order")}><Plus size={17}/>新增订单</button>}</div>}{loading && <div className="empty-state"><p>正在加载记录…</p></div>}</div></div></section>
        <footer className="page-footer">每单固定 1 块板子，可选 0 或 1 块棱镜。记录保存在当前浏览器；换设备前请下载 JSON 备份并导入。</footer>
      </main>
    </div>
    {modal && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget && !busy) setModal(false); }}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-header"><div><span className="section-kicker">NEW RECORD</span><h2 id="modal-title">{editing ? "编辑" : "录入"}{draft.kind === "order" ? "订单" : "进货"}</h2></div><button className="icon-button" aria-label="关闭" onClick={() => setModal(false)} disabled={busy}><X size={20}/></button></div><form onSubmit={save}><div className="modal-body"><div className="segmented" role="group" aria-label="记录类型"><button type="button" className={draft.kind === "order" ? "active" : ""} onClick={() => setDraft(d => ({ ...d, kind: "order" }))}>订单</button><button type="button" className={draft.kind === "purchase" ? "active" : ""} onClick={() => setDraft(d => ({ ...d, kind: "purchase" }))}>进货</button></div>{draft.kind === "order" && <div className="field-row"><label className="field">平台 <span>*</span><select value={draft.platform} onChange={e => setDraft(d => ({ ...d, platform: e.target.value }))}>{platforms.map(p => <option key={p}>{p}</option>)}</select></label><label className="field">买家昵称 <span>*</span><input value={draft.buyer} maxLength={80} onChange={e => setDraft(d => ({ ...d, buyer: e.target.value }))} placeholder="输入买家昵称" required /></label></div>}{draft.kind === "order" && draft.platform === "其他" && <label className="field">自定义平台 <span>*</span><input value={draft.customPlatform} maxLength={60} onChange={e => setDraft(d => ({ ...d, customPlatform: e.target.value }))} placeholder="输入平台名称" required /></label>}{draft.kind === "order" ? <>{editing && records.find(r => r.id === editing)?.prism == null ? <p className="form-hint">旧订单：{orderContents(records.find(r => r.id === editing)!)}。商品和数量会保持原样；可以更新发货信息。</p> : <><div className="field-row"><label className="field">板子数量<input value="1" readOnly aria-label="板子数量，固定一块" /></label><label className="field">棱镜规格<select value={draft.prismType} onChange={e => setDraft(d => ({ ...d, prismType: e.target.value as "prism3" | "prism5" }))}><option value="prism3">3 厘米棱镜</option><option value="prism5">5 厘米棱镜</option></select></label></div><label className="field">棱镜数量<select value={draft.prismQuantity} onChange={e => setDraft(d => ({ ...d, prismQuantity: e.target.value as "0" | "1" }))}><option value="0">0（不带棱镜）</option><option value="1">1</option></select></label></>}</> : <div className="field-row"><label className="field">进货商品 <span>*</span><select value={draft.product} onChange={e => setDraft(d => ({ ...d, product: e.target.value as Product }))}><option value="board">板子</option><option value="prism3">3 厘米棱镜</option><option value="prism5">5 厘米棱镜</option></select></label><label className="field">进货数量（件） <span>*</span><input type="number" min="1" max="1000000" step="1" value={draft.quantity} onChange={e => setDraft(d => ({ ...d, quantity: e.target.value }))} required /></label></div>}{draft.kind === "order" && <div className="field-row"><label className="field">发货状态<select value={draft.shipped ? "shipped" : "pending"} onChange={e => setDraft(d => ({ ...d, shipped: e.target.value === "shipped" }))}><option value="pending">未发货</option><option value="shipped">已发货</option></select></label>{draft.shipped && <label className="field">发货日期和时间 <span>*</span><input type="datetime-local" value={draft.shippedAt} onChange={e => setDraft(d => ({ ...d, shippedAt: e.target.value }))} required /></label>}</div>}<label className="field">日期 <span>*</span><input type="date" value={draft.date} onChange={e => setDraft(d => ({ ...d, date: e.target.value }))} required /></label><label className="field">备注 <span className="optional">选填</span><textarea rows={3} maxLength={300} value={draft.note} onChange={e => setDraft(d => ({ ...d, note: e.target.value }))} placeholder="例如：订单号、进货批次等" /></label>{formError && <p className="form-error" role="alert">{formError}</p>}</div><div className="modal-footer"><button type="button" className="button secondary" onClick={() => setModal(false)} disabled={busy}>取消</button><button type="submit" className="button primary" disabled={busy}><Check size={17}/>{busy ? "保存中…" : "保存记录"}</button></div></form></div></div>}
  </div>;
}
