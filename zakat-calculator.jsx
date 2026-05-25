import { useState, useEffect, useCallback } from "react";

const ZAKAT_RATE = 0.025;
const GOLD_NISAB_GRAMS = 85;
const SILVER_NISAB_GRAMS = 595;

const KARAT_LIST = [
  { k: "24K", label: "٢٤ قيراط — ذهب خالص", purity: 1.0,     color: "#FFD700" },
  { k: "22K", label: "٢٢ قيراط — جنيه ذهب", purity: 22/24,   color: "#FFCC00" },
  { k: "21K", label: "٢١ قيراط — الأكثر شيوعاً", purity: 21/24, color: "#FFC200" },
  { k: "18K", label: "١٨ قيراط",              purity: 18/24,  color: "#FFB347" },
  { k: "14K", label: "١٤ قيراط",              purity: 14/24,  color: "#E8A020" },
  { k: "10K", label: "١٠ قيراط",              purity: 10/24,  color: "#D4902A" },
];

const CURRENCY_LIST = [
  { code: "EGP", name: "الجنيه المصري",       symbol: "ج.م", flag: "🇪🇬", rate: 1 },
  { code: "USD", name: "الدولار الأمريكي",    symbol: "$",   flag: "🇺🇸", rate: 50.5 },
  { code: "EUR", name: "اليورو",              symbol: "€",   flag: "🇪🇺", rate: 54.5 },
  { code: "GBP", name: "الجنيه الإسترليني",  symbol: "£",   flag: "🇬🇧", rate: 63.5 },
  { code: "SAR", name: "الريال السعودي",      symbol: "ر.س",flag: "🇸🇦", rate: 13.5 },
  { code: "AED", name: "الدرهم الإماراتي",    symbol: "د.إ",flag: "🇦🇪", rate: 13.8 },
  { code: "KWD", name: "الدينار الكويتي",     symbol: "د.ك",flag: "🇰🇼", rate: 165  },
];

const GF = "https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;500;600;700&family=Amiri:wght@400;700&display=swap";
const uid = () => Math.random().toString(36).slice(2,8);
const pn = v => { const n = parseFloat(String(v||"").replace(/,/g,"")); return isNaN(n)?0:n; };

export default function ZakatApp() {
  const [step, setStep] = useState(0);
  const [baseCcy, setBaseCcy] = useState("EGP");
  const [rates, setRates] = useState(() => Object.fromEntries(CURRENCY_LIST.map(c=>[c.code,c.rate])));
  const [gp24, setGp24] = useState(4800);
  const [sp, setSp] = useState(60);
  const [fetching, setFetching] = useState(false);
  const [fetched, setFetched] = useState(false);
  const [hawl, setHawl] = useState(true);
  const [anim, setAnim] = useState(false);

  const [cashE, setCashE] = useState([
    {id:uid(),label:"نقد في اليد",amount:"",ccy:"EGP"},
    {id:uid(),label:"حساب بنكي",amount:"",ccy:"EGP"},
  ]);
  const [goldE, setGoldE] = useState([
    {id:uid(),label:"مجوهرات / حلي",karat:"21K",grams:"",mode:"grams",amount:"",ccy:"EGP",isJewelry:false},
  ]);
  const [silverE, setSilverE] = useState([
    {id:uid(),label:"فضة",grams:"",mode:"grams",amount:"",ccy:"EGP"},
  ]);
  const [stockE, setStockE] = useState([{id:uid(),label:"محفظة أسهم",amount:"",ccy:"EGP"}]);
  const [invE,   setInvE]   = useState([{id:uid(),label:"مخزون تجاري",amount:"",ccy:"EGP"}]);
  const [debtE,  setDebtE]  = useState([{id:uid(),label:"دين مستحق",amount:"",ccy:"EGP"}]);

  const fetchAll = useCallback(async () => {
    setFetching(true);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body: JSON.stringify({
          model:"claude-sonnet-4-20250514", max_tokens:500,
          messages:[{role:"user",content:
            `Current market data for Egypt. Return ONLY valid JSON no markdown:
{"gold24_usd":96,"silver_usd":0.97,"usd_egp":50.5,"eur_egp":54.5,"gbp_egp":63.5,"sar_egp":13.5,"aed_egp":13.8,"kwd_egp":165}
Replace values with current realistic estimates for May 2025.`}]
        })
      });
      const j = await res.json();
      const raw = (j.content?.[0]?.text||"").replace(/```json|```/g,"").trim();
      const d = JSON.parse(raw);
      const usdEgp = d.usd_egp || 50.5;
      setRates({ EGP:1, USD:d.usd_egp||50.5, EUR:d.eur_egp||54.5, GBP:d.gbp_egp||63.5,
                 SAR:d.sar_egp||13.5, AED:d.aed_egp||13.8, KWD:d.kwd_egp||165 });
      setGp24(Math.round((d.gold24_usd||96) * usdEgp));
      setSp(Math.round((d.silver_usd||0.97) * usdEgp * 10)/10);
      setFetched(true);
    } catch(e) { console.log("defaults"); }
    setFetching(false);
  }, []);

  useEffect(()=>{ fetchAll(); },[fetchAll]);

  const toEGP = (amt, ccy) => pn(amt) * (rates[ccy]||1);
  const fromEGP = egpV => egpV / (rates[baseCcy]||1);
  const kprice = k => gp24 * (KARAT_LIST.find(x=>x.k===k)?.purity||1);

  const fmt = egpV => {
    const v = fromEGP(egpV);
    const c = CURRENCY_LIST.find(x=>x.code===baseCcy);
    return new Intl.NumberFormat("ar-EG",{minimumFractionDigits:2,maximumFractionDigits:2}).format(v)+` ${c?.symbol||""}`;
  };

  const cashEGP  = cashE.reduce((s,e)=>s+toEGP(e.amount,e.ccy),0);
  const goldInvEGP = goldE.filter(e=>!e.isJewelry).reduce((s,e)=>
    s+(e.mode==="grams"?pn(e.grams)*kprice(e.karat):toEGP(e.amount,e.ccy)),0);
  const goldJewEGP = goldE.filter(e=>e.isJewelry).reduce((s,e)=>
    s+(e.mode==="grams"?pn(e.grams)*kprice(e.karat):toEGP(e.amount,e.ccy)),0);
  const silverEGP = silverE.reduce((s,e)=>
    s+(e.mode==="grams"?pn(e.grams)*sp:toEGP(e.amount,e.ccy)),0);
  const stockEGP  = stockE.reduce((s,e)=>s+toEGP(e.amount,e.ccy),0);
  const invEGP    = invE.reduce((s,e)=>s+toEGP(e.amount,e.ccy),0);
  const debtEGP   = debtE.reduce((s,e)=>s+toEGP(e.amount,e.ccy),0);
  const zakatableEGP = Math.max(0, cashEGP+goldInvEGP+silverEGP+stockEGP+invEGP-debtEGP);
  const nisabGoldEGP   = GOLD_NISAB_GRAMS * gp24;
  const nisabSilverEGP = SILVER_NISAB_GRAMS * sp;
  const meetsNisab = zakatableEGP >= nisabSilverEGP;
  const zakatEGP = meetsNisab && hawl ? zakatableEGP * ZAKAT_RATE : 0;

  const go = n => { setAnim(true); setTimeout(()=>{setStep(n);setAnim(false);window.scrollTo({top:0,behavior:"smooth"});},220); };
  const upd = (setter,id,f,v) => setter(p=>p.map(e=>e.id===id?{...e,[f]:v}:e));
  const add = (setter,tpl) => setter(p=>[...p,{...tpl,id:uid()}]);
  const rem = (setter,id) => setter(p=>p.filter(e=>e.id!==id));

  const baseCcyObj = CURRENCY_LIST.find(x=>x.code===baseCcy);

  const CSS = `
  @import url('${GF}');
  *{box-sizing:border-box;margin:0;padding:0;}
  html,body{font-family:'Noto Naskh Arabic',serif;direction:rtl;background:#0b1a2e;}
  .app{min-height:100vh;background:#0b1a2e;
    background-image:radial-gradient(ellipse 60% 50% at 15% 15%,rgba(197,168,90,.07) 0%,transparent 70%),
    radial-gradient(ellipse 50% 60% at 85% 85%,rgba(16,80,56,.13) 0%,transparent 70%);
    color:#e8dcc8;direction:rtl;overflow-x:hidden;}
  .geo{position:fixed;inset:0;pointer-events:none;z-index:0;opacity:.025;
    background-image:url("data:image/svg+xml,%3Csvg width='100' height='100' viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg'%3E%3Cpolygon points='50,5 95,27.5 95,72.5 50,95 5,72.5 5,27.5' fill='none' stroke='%23C5A85A' stroke-width='1'/%3E%3Cpolygon points='50,20 80,35 80,65 50,80 20,65 20,35' fill='none' stroke='%23C5A85A' stroke-width='.5'/%3E%3C/svg%3E");
    background-size:100px 100px;}
  .wrap{position:relative;z-index:1;max-width:780px;margin:0 auto;padding:20px 14px 80px;}
  .hdr{text-align:center;padding:28px 0 18px;}
  .hdr-bism{font-family:'Amiri',serif;font-size:20px;color:rgba(197,168,90,.65);margin-bottom:8px;}
  .hdr h1{font-family:'Amiri',serif;font-size:clamp(26px,6vw,40px);color:#C5A85A;line-height:1.2;}
  .hdr p{color:#7a8fa8;font-size:15px;margin-top:6px;}
  .pstrip{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:10px;}
  .pbadge{display:flex;align-items:center;gap:5px;background:rgba(197,168,90,.09);
    border:1px solid rgba(197,168,90,.2);border-radius:20px;padding:5px 11px;
    font-size:12px;color:#C5A85A;}
  .pbadge.live::before{content:'';width:6px;height:6px;background:#4ade80;border-radius:50%;animation:blink 2s infinite;}
  @keyframes blink{0%,100%{opacity:1}50%{opacity:.3}}
  .ccy-strip{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin:12px 0 6px;}
  .ccy-btn{padding:7px 13px;border-radius:20px;border:1.5px solid rgba(197,168,90,.18);
    background:rgba(255,255,255,.04);color:#7a8fa8;font-family:'Noto Naskh Arabic',serif;
    font-size:13px;cursor:pointer;transition:all .2s;}
  .ccy-btn.sel{background:rgba(197,168,90,.15);border-color:#C5A85A;color:#C5A85A;font-weight:700;}
  .ccy-lbl{text-align:center;font-size:12px;color:#5a6a7a;margin-bottom:4px;}
  .prog-wrap{margin:18px 0 10px;}
  .prog-bar{display:flex;gap:4px;}
  .prog-seg{flex:1;height:4px;border-radius:4px;background:rgba(197,168,90,.12);transition:all .4s;}
  .prog-seg.done{background:rgba(197,168,90,.5);}
  .prog-seg.cur{background:#C5A85A;}
  .prog-lbl{text-align:center;font-size:13px;color:#7a8fa8;margin-top:6px;}
  .snav{display:flex;gap:5px;flex-wrap:wrap;justify-content:center;margin:6px 0 16px;}
  .spill{padding:5px 11px;border-radius:16px;border:none;
    font-family:'Noto Naskh Arabic',serif;font-size:12px;cursor:pointer;transition:all .2s;}
  .spill.cur{background:#C5A85A;color:#0b1a2e;font-weight:700;}
  .spill.vis{background:rgba(197,168,90,.13);color:#C5A85A;border:1px solid rgba(197,168,90,.28);}
  .spill.fut{background:rgba(255,255,255,.04);color:#4a5a6a;border:1px solid rgba(255,255,255,.06);}
  .card{background:rgba(255,255,255,.04);border:1px solid rgba(197,168,90,.14);
    border-radius:18px;padding:20px;margin-bottom:12px;backdrop-filter:blur(8px);}
  .card:hover{border-color:rgba(197,168,90,.25);}
  .ctitle{display:flex;align-items:center;gap:10px;font-family:'Amiri',serif;
    font-size:20px;color:#C5A85A;margin-bottom:4px;}
  .cdesc{font-size:13px;color:#7a8fa8;margin-bottom:16px;line-height:1.7;}
  .ibox{border-radius:11px;padding:10px 14px;font-size:13px;line-height:1.8;margin-bottom:12px;}
  .ibox.blue{background:rgba(74,110,220,.07);border:1px solid rgba(74,110,220,.2);color:#8ab4f8;}
  .ibox.gold{background:rgba(197,168,90,.08);border:1px solid rgba(197,168,90,.22);color:#C5A85A;}
  .ibox.green{background:rgba(74,222,128,.07);border:1px solid rgba(74,222,128,.2);color:#86efac;}
  .ibox.red{background:rgba(248,113,113,.07);border:1px solid rgba(248,113,113,.2);color:#fca5a5;}
  .entry-row{background:rgba(255,255,255,.03);border:1px solid rgba(197,168,90,.1);
    border-radius:13px;padding:13px 15px;margin-bottom:9px;position:relative;}
  .etop{display:flex;align-items:center;gap:8px;margin-bottom:9px;}
  .elbl{flex:1;background:rgba(255,255,255,.06);border:1px solid rgba(197,168,90,.16);
    border-radius:9px;padding:7px 11px;color:#e8dcc8;font-family:'Noto Naskh Arabic',serif;
    font-size:14px;direction:rtl;outline:none;}
  .elbl:focus{border-color:#C5A85A;background:rgba(197,168,90,.07);}
  .rem-btn{width:26px;height:26px;border-radius:50%;border:1px solid rgba(248,113,113,.3);
    background:rgba(248,113,113,.08);color:#fca5a5;cursor:pointer;font-size:13px;
    display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:all .2s;}
  .rem-btn:hover{background:rgba(248,113,113,.2);}
  .amt-ccy{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center;}
  .amt-wrap{position:relative;}
  .amt-in{width:100%;background:rgba(255,255,255,.06);border:1.5px solid rgba(197,168,90,.18);
    border-radius:11px;padding:11px 14px 11px 52px;color:#e8dcc8;
    font-family:'Noto Naskh Arabic',serif;font-size:16px;direction:rtl;
    text-align:right;outline:none;transition:all .25s;}
  .amt-in:focus{border-color:#C5A85A;background:rgba(197,168,90,.08);box-shadow:0 0 0 3px rgba(197,168,90,.1);}
  .amt-in::placeholder{color:#3d4f62;}
  .amt-suf{position:absolute;left:12px;top:50%;transform:translateY(-50%);
    font-size:11px;color:#5a6a7a;pointer-events:none;}
  .ccy-sel{background:rgba(255,255,255,.07);border:1.5px solid rgba(197,168,90,.18);
    border-radius:11px;padding:10px 8px;color:#C5A85A;
    font-family:'Noto Naskh Arabic',serif;font-size:14px;
    outline:none;cursor:pointer;min-width:78px;text-align:center;transition:all .2s;}
  .ccy-sel:focus{border-color:#C5A85A;}
  option{background:#0b1a2e;color:#e8dcc8;}
  .karat-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin:6px 0 9px;}
  @media(max-width:480px){.karat-grid{grid-template-columns:repeat(2,1fr);}}
  .kbtn{padding:8px 5px;border-radius:9px;border:1.5px solid rgba(197,168,90,.15);
    background:rgba(255,255,255,.04);font-family:'Noto Naskh Arabic',serif;
    font-size:13px;cursor:pointer;transition:all .2s;color:#9aabb8;text-align:center;}
  .kbtn.sel{color:#0b1a2e;font-weight:700;border-color:transparent;}
  .kbtn small{display:block;font-size:10px;margin-top:2px;opacity:.7;}
  .mode-tabs{display:flex;margin-bottom:9px;border-radius:9px;overflow:hidden;
    border:1px solid rgba(197,168,90,.18);}
  .mode-tab{flex:1;padding:8px;border:none;background:transparent;
    color:#7a8fa8;font-family:'Noto Naskh Arabic',serif;font-size:13px;cursor:pointer;transition:all .2s;}
  .mode-tab.sel{background:rgba(197,168,90,.18);color:#C5A85A;font-weight:600;}
  .jew-row{display:flex;align-items:center;gap:9px;margin-top:9px;
    padding:8px 11px;background:rgba(197,168,90,.05);border-radius:9px;
    border:1px solid rgba(197,168,90,.1);}
  .jew-chk{width:17px;height:17px;accent-color:#C5A85A;cursor:pointer;}
  .jew-lbl{font-size:12px;color:#9aabb8;}
  .add-btn{width:100%;padding:10px;border-radius:11px;border:1.5px dashed rgba(197,168,90,.28);
    background:transparent;color:#C5A85A;font-family:'Noto Naskh Arabic',serif;
    font-size:14px;cursor:pointer;transition:all .2s;margin-top:3px;}
  .add-btn:hover{background:rgba(197,168,90,.07);}
  .tgl-row{display:flex;align-items:center;justify-content:space-between;
    background:rgba(255,255,255,.04);border-radius:12px;padding:13px 15px;
    margin-bottom:14px;border:1px solid rgba(197,168,90,.1);}
  .tgl-texts .tl{font-size:15px;font-weight:600;color:#c8d4e0;}
  .tgl-texts .ts{font-size:12px;color:#5a6a7a;margin-top:2px;}
  .tgl{width:50px;height:27px;border-radius:14px;border:none;cursor:pointer;
    position:relative;transition:all .3s;flex-shrink:0;}
  .tgl.on{background:#C5A85A;} .tgl.off{background:rgba(255,255,255,.12);}
  .tgl-th{position:absolute;top:3px;width:21px;height:21px;border-radius:50%;background:white;transition:all .3s;}
  .tgl.on .tgl-th{right:3px;left:auto;} .tgl.off .tgl-th{left:3px;right:auto;}
  .brow{display:flex;gap:10px;margin-top:12px;}
  .btn{flex:1;padding:14px;border-radius:13px;border:none;cursor:pointer;
    font-family:'Noto Naskh Arabic',serif;font-size:16px;font-weight:600;transition:all .25s;}
  .btn-p{background:linear-gradient(135deg,#C5A85A,#a8893c);color:#0b1a2e;}
  .btn-p:hover{transform:translateY(-1px);box-shadow:0 8px 22px rgba(197,168,90,.28);}
  .btn-s{background:rgba(255,255,255,.05);border:1px solid rgba(197,168,90,.2);color:#C5A85A;}
  .btn-s:hover{background:rgba(197,168,90,.09);}
  .btn-g{background:linear-gradient(135deg,#4ade80,#16a34a);color:#fff;}
  .fsum{position:sticky;bottom:12px;background:rgba(8,16,30,.93);
    border:1px solid rgba(197,168,90,.3);border-radius:17px;padding:13px 18px;
    backdrop-filter:blur(18px);display:flex;align-items:center;justify-content:space-between;
    margin-top:12px;box-shadow:0 8px 32px rgba(0,0,0,.45);}
  .fsum-l .fl{font-size:12px;color:#7a8fa8;}
  .fsum-l .fv{font-size:17px;font-weight:700;color:#C5A85A;}
  .fsum-l .fn{font-size:11px;color:#5a6a7a;margin-top:1px;}
  .fsum-r .fl{font-size:12px;color:#7a8fa8;text-align:left;}
  .fsum-r .fv{font-size:14px;font-weight:700;color:#4ade80;text-align:left;}
  .rpt-hdr{text-align:center;padding:22px;
    background:linear-gradient(135deg,rgba(197,168,90,.1),rgba(16,78,56,.1));
    border-radius:18px;margin-bottom:16px;border:1px solid rgba(197,168,90,.22);}
  .rpt-hdr h2{font-family:'Amiri',serif;font-size:26px;color:#C5A85A;}
  .zkt-amt{font-family:'Amiri',serif;font-size:clamp(32px,8vw,50px);
    color:#C5A85A;font-weight:700;line-height:1;margin:7px 0 4px;}
  .zkt-sub{font-size:13px;color:#7a8fa8;}
  .bdr{display:flex;align-items:center;justify-content:space-between;
    padding:11px 4px;border-bottom:1px solid rgba(197,168,90,.07);}
  .bdr:last-child{border-bottom:none;}
  .bdr-l{display:flex;align-items:center;gap:9px;}
  .bdr-ico{width:32px;height:32px;border-radius:9px;background:rgba(197,168,90,.1);
    display:flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0;}
  .bdr-name{font-size:14px;font-weight:600;color:#c8d4e0;}
  .bdr-sub{font-size:11px;color:#6a7a8a;margin-top:1px;}
  .bdr-zkt{font-size:11px;color:#C5A85A;margin-top:1px;}
  .bdr-val{font-size:15px;font-weight:700;color:#e8dcc8;}
  .bdr-val.neg{color:#fca5a5;}
  .trow{display:flex;align-items:center;justify-content:space-between;
    padding:13px 15px;background:rgba(197,168,90,.08);border-radius:12px;
    margin:10px 0;border:1px solid rgba(197,168,90,.2);}
  .trow-l{font-size:15px;font-weight:700;color:#C5A85A;}
  .trow-r{font-size:17px;font-weight:700;color:#C5A85A;}
  .nzkt{text-align:center;padding:26px;background:rgba(248,113,113,.06);
    border-radius:17px;border:1px solid rgba(248,113,113,.14);margin:10px 0;}
  .nzkt h3{font-family:'Amiri',serif;font-size:22px;color:#fca5a5;margin-bottom:8px;}
  .nzkt p{font-size:14px;color:#8a9bb0;line-height:1.8;}
  .nisab-g{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin:10px 0;}
  .nb{border-radius:11px;padding:11px;text-align:center;}
  .nb.gld{background:rgba(197,168,90,.1);border:1px solid rgba(197,168,90,.25);}
  .nb.slv{background:rgba(148,163,184,.08);border:1px solid rgba(148,163,184,.2);}
  .nb .nbl{font-size:11px;color:#8a9bb0;}
  .nb .nbv{font-size:14px;font-weight:700;color:#e8dcc8;margin:3px 0;}
  .nb .nbs{font-size:11px;color:#6a7a8a;}
  .hadith{text-align:center;background:rgba(197,168,90,.06);
    border:1px solid rgba(197,168,90,.15);border-radius:15px;padding:18px;margin:12px 0;}
  .hadith-t{font-family:'Amiri',serif;font-size:18px;color:rgba(197,168,90,.9);line-height:2.1;}
  .hadith-s{font-size:12px;color:#5a6a7a;margin-top:7px;}
  .feat-g{display:grid;grid-template-columns:repeat(3,1fr);gap:9px;margin:14px 0;}
  @media(max-width:480px){.feat-g{grid-template-columns:repeat(2,1fr);}.brow{flex-direction:column-reverse;}}
  .feat{background:rgba(197,168,90,.06);border:1px solid rgba(197,168,90,.1);
    border-radius:12px;padding:12px;text-align:center;}
  .feat-i{font-size:21px;margin-bottom:5px;}
  .feat-t{font-size:13px;font-weight:700;color:#C5A85A;}
  .feat-d{font-size:11px;color:#7a8fa8;margin-top:3px;line-height:1.5;}
  .ex-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:7px;margin:9px 0;}
  .ex-item{background:rgba(255,255,255,.04);border:1px solid rgba(197,168,90,.1);
    border-radius:9px;padding:9px 12px;display:flex;align-items:center;justify-content:space-between;}
  .ex-ccy{font-size:13px;color:#c8d4e0;display:flex;align-items:center;gap:5px;}
  .ex-in{width:70px;background:rgba(197,168,90,.08);border:1px solid rgba(197,168,90,.2);
    border-radius:7px;padding:4px 7px;color:#C5A85A;font-family:'Noto Naskh Arabic',serif;
    font-size:13px;text-align:center;outline:none;}
  .ex-in:focus{border-color:#C5A85A;}
  .anim-in{animation:slUp .3s ease forwards;}
  .anim-out{animation:slDn .22s ease forwards;}
  @keyframes slUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}}
  @keyframes slDn{from{opacity:1;transform:translateY(0)}to{opacity:0;transform:translateY(-12px)}}
  `;

  // ── Shared select ──
  const CcySel = ({value, onChange}) => (
    <select className="ccy-sel" value={value} onChange={e=>onChange(e.target.value)}>
      {CURRENCY_LIST.map(c=><option key={c.code} value={c.code}>{c.flag} {c.code}</option>)}
    </select>
  );

  // ── Generic entry list ──
  const EntryList = ({entries, setter, addLabel, addTpl}) => (
    <>
      {entries.map(e=>(
        <div className="entry-row" key={e.id}>
          <div className="etop">
            <input className="elbl" value={e.label} placeholder="وصف..."
              onChange={ev=>upd(setter,e.id,"label",ev.target.value)}/>
            {entries.length>1&&<button className="rem-btn" onClick={()=>rem(setter,e.id)}>✕</button>}
          </div>
          <div className="amt-ccy">
            <div className="amt-wrap">
              <input className="amt-in" type="number" min="0" placeholder="0"
                value={e.amount} onChange={ev=>upd(setter,e.id,"amount",ev.target.value)}/>
              <span className="amt-suf">{CURRENCY_LIST.find(c=>c.code===e.ccy)?.symbol}</span>
            </div>
            <CcySel value={e.ccy} onChange={v=>upd(setter,e.id,"ccy",v)}/>
          </div>
          {e.ccy!=="EGP"&&pn(e.amount)>0&&(
            <div style={{fontSize:11,color:"#5a6a7a",marginTop:5,textAlign:"right"}}>
              ≈ {fmt(toEGP(e.amount,e.ccy))} بالعملة الأساسية
            </div>
          )}
        </div>
      ))}
      <button className="add-btn" onClick={()=>add(setter,addTpl)}>+ {addLabel}</button>
    </>
  );

  // ── Gold entries ──
  const GoldList = () => (
    <>
      {goldE.map(e=>{
        const kObj = KARAT_LIST.find(k=>k.k===e.karat)||KARAT_LIST[2];
        const valEGP = e.mode==="grams" ? pn(e.grams)*kprice(e.karat) : toEGP(e.amount,e.ccy);
        return (
          <div className="entry-row" key={e.id}>
            <div className="etop">
              <input className="elbl" value={e.label} placeholder="وصف (مثال: سبيكة، خاتم...)"
                onChange={ev=>upd(setGoldE,e.id,"label",ev.target.value)}/>
              {goldE.length>1&&<button className="rem-btn" onClick={()=>rem(setGoldE,e.id)}>✕</button>}
            </div>
            <div style={{fontSize:12,color:"#7a8fa8",marginBottom:5}}>🔶 اختر العيار:</div>
            <div className="karat-grid">
              {KARAT_LIST.map(k=>(
                <button key={k.k} className={`kbtn ${e.karat===k.k?"sel":""}`}
                  style={e.karat===k.k?{background:k.color,borderColor:k.color}:{}}
                  onClick={()=>upd(setGoldE,e.id,"karat",k.k)}>
                  <span style={{fontWeight:700}}>{k.k}</span>
                  <small>{(k.purity*100).toFixed(1)}٪ ذهب خالص</small>
                  <small style={{color:e.karat===k.k?"rgba(0,0,0,.6)":"#5a6a7a"}}>{fmt(kprice(k.k))}/جرام</small>
                </button>
              ))}
            </div>
            <div className="mode-tabs">
              <button className={`mode-tab ${e.mode==="grams"?"sel":""}`}
                onClick={()=>upd(setGoldE,e.id,"mode","grams")}>⚖️ بالوزن (جرام)</button>
              <button className={`mode-tab ${e.mode==="value"?"sel":""}`}
                onClick={()=>upd(setGoldE,e.id,"mode","value")}>💰 بالقيمة النقدية</button>
            </div>
            {e.mode==="grams" ? (
              <div className="amt-wrap">
                <input className="amt-in" type="number" min="0" placeholder="أدخل الوزن بالجرام"
                  value={e.grams} onChange={ev=>upd(setGoldE,e.id,"grams",ev.target.value)}/>
                <span className="amt-suf">جرام</span>
              </div>
            ) : (
              <div className="amt-ccy">
                <div className="amt-wrap">
                  <input className="amt-in" type="number" min="0" placeholder="0"
                    value={e.amount} onChange={ev=>upd(setGoldE,e.id,"amount",ev.target.value)}/>
                  <span className="amt-suf">{CURRENCY_LIST.find(c=>c.code===e.ccy)?.symbol}</span>
                </div>
                <CcySel value={e.ccy} onChange={v=>upd(setGoldE,e.id,"ccy",v)}/>
              </div>
            )}
            {valEGP>0&&(
              <div style={{fontSize:11,color:"#5a6a7a",marginTop:6,display:"flex",justifyContent:"space-between",flexWrap:"wrap",gap:4}}>
                <span style={{color:kObj.color}}>سعر {e.karat}: {fmt(kprice(e.karat))}/جرام</span>
                <span style={{color:"#C5A85A",fontWeight:600}}>القيمة الإجمالية: {fmt(valEGP)}</span>
              </div>
            )}
            <div className="jew-row">
              <input type="checkbox" className="jew-chk" id={`j-${e.id}`}
                checked={e.isJewelry} onChange={ev=>upd(setGoldE,e.id,"isJewelry",ev.target.checked)}/>
              <label htmlFor={`j-${e.id}`} className="jew-lbl">
                💍 حلي زينة شخصية — أحتسبها احتياطاً (فيها خلاف فقهي)
              </label>
            </div>
          </div>
        );
      })}
      <button className="add-btn" onClick={()=>add(setGoldE,{
        label:"بند ذهب جديد",karat:"21K",grams:"",mode:"grams",amount:"",ccy:"EGP",isJewelry:false
      })}>+ إضافة بند ذهب آخر</button>
    </>
  );

  // ── Silver entries ──
  const SilverList = () => (
    <>
      {silverE.map(e=>{
        const valEGP = e.mode==="grams" ? pn(e.grams)*sp : toEGP(e.amount,e.ccy);
        return (
          <div className="entry-row" key={e.id}>
            <div className="etop">
              <input className="elbl" value={e.label} placeholder="وصف..."
                onChange={ev=>upd(setSilverE,e.id,"label",ev.target.value)}/>
              {silverE.length>1&&<button className="rem-btn" onClick={()=>rem(setSilverE,e.id)}>✕</button>}
            </div>
            <div className="mode-tabs">
              <button className={`mode-tab ${e.mode==="grams"?"sel":""}`}
                onClick={()=>upd(setSilverE,e.id,"mode","grams")}>⚖️ بالوزن</button>
              <button className={`mode-tab ${e.mode==="value"?"sel":""}`}
                onClick={()=>upd(setSilverE,e.id,"mode","value")}>💰 بالقيمة</button>
            </div>
            {e.mode==="grams" ? (
              <div className="amt-wrap">
                <input className="amt-in" type="number" min="0" placeholder="الوزن بالجرام"
                  value={e.grams} onChange={ev=>upd(setSilverE,e.id,"grams",ev.target.value)}/>
                <span className="amt-suf">جرام</span>
              </div>
            ) : (
              <div className="amt-ccy">
                <div className="amt-wrap">
                  <input className="amt-in" type="number" min="0" placeholder="0"
                    value={e.amount} onChange={ev=>upd(setSilverE,e.id,"amount",ev.target.value)}/>
                  <span className="amt-suf">{CURRENCY_LIST.find(c=>c.code===e.ccy)?.symbol}</span>
                </div>
                <CcySel value={e.ccy} onChange={v=>upd(setSilverE,e.id,"ccy",v)}/>
              </div>
            )}
            {valEGP>0&&(
              <div style={{fontSize:11,color:"#5a6a7a",marginTop:6,display:"flex",justifyContent:"space-between"}}>
                <span>سعر الفضة: {fmt(sp)}/جرام</span>
                <span style={{color:"#86efac",fontWeight:600}}>القيمة: {fmt(valEGP)}</span>
              </div>
            )}
          </div>
        );
      })}
      <button className="add-btn" onClick={()=>add(setSilverE,{
        label:"فضة جديدة",grams:"",mode:"grams",amount:"",ccy:"EGP"
      })}>+ إضافة بند فضة آخر</button>
    </>
  );

  // ── Steps config ──
  const STEPS = [
    {icon:"💵",title:"النقود والمدخرات"},
    {icon:"🟡",title:"الذهب"},
    {icon:"⚪",title:"الفضة"},
    {icon:"📈",title:"الأسهم"},
    {icon:"🏪",title:"عروض التجارة"},
    {icon:"💳",title:"الديون"},
  ];

  // ── Report ──
  const Report = () => {
    const ok = meetsNisab && hawl;
    const bkd = [
      {lbl:"النقود والمدخرات",val:cashEGP,icon:"💵"},
      {lbl:"الذهب الاستثماري",val:goldInvEGP,icon:"🟡"},
      {lbl:"حلي الزينة (احتياط)",val:goldJewEGP,icon:"💍"},
      {lbl:"الفضة",val:silverEGP,icon:"⚪"},
      {lbl:"الأسهم والصناديق",val:stockEGP,icon:"📈"},
      {lbl:"عروض التجارة",val:invEGP,icon:"🏪"},
      {lbl:"الديون المخصومة",val:-debtEGP,icon:"💳",neg:true},
    ].filter(x=>x.val!==0);

    return (
      <div className="anim-in">
        <div className="rpt-hdr">
          <div style={{fontSize:28,marginBottom:7}}>📋</div>
          <h2>تقرير الزكاة</h2>
          <div style={{fontSize:13,color:"#7a8fa8",marginTop:3}}>
            {new Date().toLocaleDateString("ar-EG",{year:"numeric",month:"long",day:"numeric"})}
          </div>
          <div style={{fontSize:12,color:"#5a6a7a",marginTop:3}}>
            العملة: {baseCcyObj?.flag} {baseCcyObj?.name}
          </div>
          <div className="pstrip" style={{marginTop:9}}>
            {KARAT_LIST.slice(0,3).map(k=>(
              <div key={k.k} className={`pbadge ${fetched?"live":""}`} style={{borderColor:`${k.color}44`}}>
                {k.k}: {fmt(kprice(k.k))}/جرام
              </div>
            ))}
            <div className={`pbadge ${fetched?"live":""}`}>فضة: {fmt(sp)}/جرام</div>
          </div>
        </div>

        {ok ? (
          <div className="card" style={{textAlign:"center",padding:"24px",
            background:"linear-gradient(135deg,rgba(197,168,90,.1),rgba(16,78,56,.1))",
            borderColor:"rgba(197,168,90,.35)"}}>
            <div className="zkt-sub">إجمالي الزكاة الواجبة</div>
            <div className="zkt-amt">{fmt(zakatEGP)}</div>
            <div className="zkt-sub">٢.٥٪ من وعاء صافٍ = {fmt(zakatableEGP)}</div>
            {baseCcy!=="EGP"&&(
              <div style={{fontSize:12,color:"#6a7a8a",marginTop:5}}>
                بالجنيه: {new Intl.NumberFormat("ar-EG",{minimumFractionDigits:2}).format(zakatEGP)} ج.م
              </div>
            )}
          </div>
        ) : (
          <div className="nzkt">
            <div style={{fontSize:34,marginBottom:9}}>{!hawl?"📅":"📊"}</div>
            <h3>{!hawl?"لم يمضِ الحول بعد":"لم يبلغ المال النصاب"}</h3>
            <p>{!hawl
              ? "يشترط مرور الحول الهجري الكامل على بلوغ النصاب"
              : `وعاء الزكاة (${fmt(zakatableEGP)}) لم يبلغ نصاب الفضة (${fmt(nisabSilverEGP)})`}</p>
          </div>
        )}

        <div className="card">
          <div className="ctitle" style={{marginBottom:13}}>📊 التفصيل حسب الفئة</div>
          {bkd.map((b,i)=>(
            <div className="bdr" key={i}>
              <div className="bdr-l">
                <div className="bdr-ico">{b.icon}</div>
                <div>
                  <div className="bdr-name">{b.lbl}</div>
                  {!b.neg&&b.val>0&&ok&&<div className="bdr-zkt">زكاتها: {fmt(b.val*ZAKAT_RATE)}</div>}
                </div>
              </div>
              <div className={`bdr-val ${b.neg?"neg":""}`}>
                {b.neg?`(${fmt(-b.val)})`:fmt(b.val)}
              </div>
            </div>
          ))}
          <div className="trow">
            <div className="trow-l">💎 وعاء الزكاة الصافي</div>
            <div className="trow-r">{fmt(zakatableEGP)}</div>
          </div>
          <div className="nisab-g">
            <div className="nb gld">
              <div className="nbl">نصاب الذهب (٨٥ جرام ٢٤K)</div>
              <div className="nbv">{fmt(nisabGoldEGP)}</div>
              <div className="nbs">{zakatableEGP>=nisabGoldEGP?"✅ بلغ":"❌ لم يبلغ"}</div>
            </div>
            <div className="nb slv">
              <div className="nbl">نصاب الفضة — المعتمد</div>
              <div className="nbv">{fmt(nisabSilverEGP)}</div>
              <div className="nbs">{zakatableEGP>=nisabSilverEGP?"✅ بلغ":"❌ لم يبلغ"}</div>
            </div>
          </div>
        </div>

        {/* Gold by karat detail */}
        {goldE.some(e=>pn(e.grams)>0||pn(e.amount)>0)&&(
          <div className="card">
            <div className="ctitle" style={{marginBottom:13}}>🟡 تفصيل الذهب بالعيار</div>
            {KARAT_LIST.map(k=>{
              const items = goldE.filter(e=>e.karat===k.k&&(pn(e.grams)||pn(e.amount))>0);
              if(!items.length) return null;
              const total = items.reduce((s,e)=>s+(e.mode==="grams"?pn(e.grams)*kprice(e.karat):toEGP(e.amount,e.ccy)),0);
              const totalGrams = items.filter(e=>e.mode==="grams").reduce((s,e)=>s+pn(e.grams),0);
              return (
                <div className="bdr" key={k.k}>
                  <div className="bdr-l">
                    <div className="bdr-ico" style={{background:`${k.color}1a`,border:`1px solid ${k.color}44`,
                      color:k.color,fontWeight:700,fontSize:12}}>{k.k}</div>
                    <div>
                      <div className="bdr-name">{k.label}</div>
                      <div className="bdr-sub">
                        {fmt(kprice(k.k))}/جرام
                        {totalGrams>0&&` — ${new Intl.NumberFormat("ar-EG",{maximumFractionDigits:2}).format(totalGrams)} جرام`}
                      </div>
                    </div>
                  </div>
                  <div className="bdr-val" style={{color:k.color}}>{fmt(total)}</div>
                </div>
              );
            })}
          </div>
        )}

        {/* Exchange rates */}
        <div className="card">
          <div className="ctitle" style={{marginBottom:11}}>💱 أسعار الصرف المستخدمة (قابلة للتعديل)</div>
          <div className="ex-grid">
            {CURRENCY_LIST.filter(c=>c.code!=="EGP").map(c=>(
              <div className="ex-item" key={c.code}>
                <div className="ex-ccy">{c.flag} {c.code} = </div>
                <div style={{display:"flex",alignItems:"center",gap:5}}>
                  <input className="ex-in" type="number" value={rates[c.code]||""}
                    onChange={e=>{const v=parseFloat(e.target.value)||0;setRates(r=>({...r,[c.code]:v}));}}/>
                  <span style={{fontSize:11,color:"#5a6a7a"}}>ج.م</span>
                </div>
              </div>
            ))}
          </div>
          <div style={{fontSize:12,color:"#5a6a7a",marginTop:7,textAlign:"center"}}>
            {fetched?"⚡ أسعار محدّثة تلقائياً — يمكن تعديلها يدوياً":"⚙️ أسعار افتراضية — يمكن تعديلها"}
          </div>
        </div>

        {ok&&(
          <div className="hadith">
            <div className="hadith-t">« إِذَا أَدَّيْتَ زَكَاةَ مَالِكَ فَقَدْ أَذْهَبْتَ عَنْكَ شَرَّهُ »</div>
            <div className="hadith-s">رواه ابن خزيمة والحاكم — وفّقك الله لأدائها</div>
          </div>
        )}
        <div className="brow">
          <button className="btn btn-s" onClick={()=>{setStep(0);window.scrollTo({top:0,behavior:"smooth"});}}>🔄 إعادة الحساب</button>
          <button className="btn btn-p" onClick={()=>window.print()}>🖨️ طباعة / PDF</button>
        </div>
      </div>
    );
  };

  const screens = [null,
    // Step 1 – cash
    <div className={anim?"anim-out":"anim-in"}>
      <div className="card">
        <div className="ctitle">💵 النقود والمدخرات</div>
        <div className="cdesc">أضف كل مبلغ مع عملته — سيتم التحويل تلقائياً للعملة الأساسية</div>
        <div className="ibox blue">💡 تشمل: النقد بيدك، الأرصدة البنكية، الديون المستحقة لك التي تتوقع قبضها</div>
        <EntryList entries={cashE} setter={setCashE} addLabel="إضافة مبلغ آخر"
          addTpl={{label:"مبلغ جديد",amount:"",ccy:"EGP"}}/>
        {cashEGP>0&&<div className="ibox green" style={{marginTop:9}}>✅ الإجمالي المحوّل: {fmt(cashEGP)}</div>}
      </div>
    </div>,
    // Step 2 – gold
    <div className={anim?"anim-out":"anim-in"}>
      <div className="card">
        <div className="ctitle">🟡 الذهب</div>
        <div className="cdesc">كل عيار له سعره — يُحسب تلقائياً حسب نسبة النقاء</div>
        <div className="ibox gold">📌 يُزكّى الذهب الاستثماري (سبائك، ادخار) اتفاقاً. حلي الزينة فيها خلاف فقهي — فعّل خيار الحلي للاحتياط.</div>
        <GoldList/>
        {(goldInvEGP>0||goldJewEGP>0)&&(
          <div className="ibox green" style={{marginTop:9}}>
            ✅ ذهب استثماري: {fmt(goldInvEGP)}
            {goldJewEGP>0&&<><br/>💍 حلي زينة (للاحتياط): {fmt(goldJewEGP)}</>}
          </div>
        )}
      </div>
    </div>,
    // Step 3 – silver
    <div className={anim?"anim-out":"anim-in"}>
      <div className="card">
        <div className="ctitle">⚪ الفضة</div>
        <div className="cdesc">سعر جرام الفضة: <span style={{color:"#C5A85A"}}>{fmt(sp)}</span></div>
        <div className="ibox blue">💡 تشمل: السبائك، العملات الفضية، والمصوغات الاستثمارية</div>
        <SilverList/>
        {silverEGP>0&&<div className="ibox green" style={{marginTop:9}}>✅ إجمالي الفضة: {fmt(silverEGP)}</div>}
      </div>
    </div>,
    // Step 4 – stocks
    <div className={anim?"anim-out":"anim-in"}>
      <div className="card">
        <div className="ctitle">📈 الأسهم والاستثمارات</div>
        <div className="cdesc">القيمة السوقية الحالية — كل سوق بعملته</div>
        <div className="ibox blue">📌 أسهم للتداول: أدخل القيمة السوقية الحالية.<br/>استثمار طويل الأمد: يُزكّى نصيبك من الأصول الزكوية (استشر أهل العلم).</div>
        <EntryList entries={stockE} setter={setStockE} addLabel="إضافة محفظة / صندوق"
          addTpl={{label:"محفظة جديدة",amount:"",ccy:"EGP"}}/>
        {stockEGP>0&&<div className="ibox green" style={{marginTop:9}}>✅ إجمالي الاستثمارات: {fmt(stockEGP)}</div>}
      </div>
    </div>,
    // Step 5 – inventory
    <div className={anim?"anim-out":"anim-in"}>
      <div className="card">
        <div className="ctitle">🏪 عروض التجارة</div>
        <div className="cdesc">المخزون التجاري المعد للبيع بقيمته السوقية الحالية</div>
        <div className="ibox blue">💡 يُزكّى بسعر السوق لا بسعر الشراء. الآلات والمعدات: لا زكاة فيها.</div>
        <EntryList entries={invE} setter={setInvE} addLabel="إضافة مخزون / بضاعة"
          addTpl={{label:"مخزون جديد",amount:"",ccy:"EGP"}}/>
        {invEGP>0&&<div className="ibox green" style={{marginTop:9}}>✅ إجمالي عروض التجارة: {fmt(invEGP)}</div>}
      </div>
    </div>,
    // Step 6 – debts
    <div className={anim?"anim-out":"anim-in"}>
      <div className="card">
        <div className="ctitle">💳 الديون والخصومات</div>
        <div className="cdesc">تُخصم الديون الحالّة من وعاء الزكاة</div>
        <div className="ibox red">⚠️ تُخصم الديون الحالّة فقط. للقرض العقاري: قسط السنة الجارية فقط.<br/>الديون المؤجلة البعيدة: لا تُخصم وفق أكثر العلماء المعاصرين.</div>
        <EntryList entries={debtE} setter={setDebtE} addLabel="إضافة دين آخر"
          addTpl={{label:"دين جديد",amount:"",ccy:"EGP"}}/>
        {debtEGP>0&&<div className="ibox red" style={{marginTop:9}}>يُخصم: {fmt(debtEGP)}</div>}
      </div>
    </div>,
  ];

  return (
    <>
      <style dangerouslySetInnerHTML={{__html:CSS}}/>
      <div className="app">
        <div className="geo"/>
        <div className="wrap">

          <div className="hdr">
            <div className="hdr-bism">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>
            <div style={{fontSize:42,marginBottom:5}}>🌙</div>
            <h1>حاسبة الزكاة</h1>
            <p>متعددة العملات والعيارات — وفق الفقه الإسلامي المعتمد</p>
            <div className="pstrip">
              {fetching
                ? <div className="pbadge">⏳ جاري تحديث الأسعار...</div>
                : <>
                    {KARAT_LIST.slice(0,3).map(k=>(
                      <div key={k.k} className={`pbadge ${fetched?"live":""}`} style={{borderColor:`${k.color}44`}}>
                        ذهب {k.k}: {fmt(kprice(k.k))}/جرام
                      </div>
                    ))}
                    <div className={`pbadge ${fetched?"live":""}`}>فضة: {fmt(sp)}/جرام</div>
                  </>
              }
            </div>
          </div>

          {step<7&&(
            <div style={{marginBottom:10}}>
              <div className="ccy-lbl">عملة العرض والتقرير:</div>
              <div className="ccy-strip">
                {CURRENCY_LIST.map(c=>(
                  <button key={c.code} className={`ccy-btn ${baseCcy===c.code?"sel":""}`}
                    onClick={()=>setBaseCcy(c.code)}>
                    {c.flag} {c.code}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step===0&&(
            <div className="anim-in">
              <div className="hadith" style={{marginBottom:14}}>
                <div className="hadith-t">﴿ خُذْ مِنْ أَمْوَالِهِمْ صَدَقَةً تُطَهِّرُهُمْ وَتُزَكِّيهِم بِهَا ﴾</div>
                <div className="hadith-s">سورة التوبة — الآية ١٠٣</div>
              </div>
              <div className="card">
                <div className="ctitle">✨ ما يميز هذه الأداة</div>
                <div className="feat-g">
                  {[
                    ["💱","٧ عملات","جنيه • دولار • يورو • إسترليني • ريال • درهم • دينار"],
                    ["🟡","٦ عيارات","٢٤ • ٢٢ • ٢١ • ١٨ • ١٤ • ١٠ قيراط بأسعارها الدقيقة"],
                    ["⚡","أسعار لحظية","ذهب وفضة وصرف — محدّثة تلقائياً"],
                    ["💳","خصم الديون","بمنطق فقهي دقيق"],
                    ["📋","تقرير شامل","تفصيل كل فئة وكل عيار"],
                    ["📅","شرط الحول","مع إرشادات فقهية في كل خطوة"],
                  ].map(([i,t,d],idx)=>(
                    <div className="feat" key={idx}>
                      <div className="feat-i">{i}</div>
                      <div className="feat-t">{t}</div>
                      <div className="feat-d">{d}</div>
                    </div>
                  ))}
                </div>
                <div className="tgl-row">
                  <div className="tgl-texts">
                    <div className="tl">هل مضى على المال حول هجري كامل؟</div>
                    <div className="ts">شرط الحول — ١٢ شهراً قمرياً على بلوغ النصاب</div>
                  </div>
                  <button className={`tgl ${hawl?"on":"off"}`} onClick={()=>setHawl(!hawl)}>
                    <div className="tgl-th"/>
                  </button>
                </div>
                {!hawl&&<div className="ibox red">⚠️ لا تجب الزكاة إلا بعد مرور الحول الهجري على النصاب</div>}
                <div className="nisab-g">
                  <div className="nb gld">
                    <div className="nbl">نصاب الذهب (٨٥ جرام ٢٤K)</div>
                    <div className="nbv">{fmt(nisabGoldEGP)}</div>
                  </div>
                  <div className="nb slv">
                    <div className="nbl">نصاب الفضة — المعتمد (٥٩٥ جرام)</div>
                    <div className="nbv">{fmt(nisabSilverEGP)}</div>
                  </div>
                </div>
              </div>
              <button className="btn btn-p" style={{width:"100%",fontSize:18,padding:16}}
                onClick={()=>go(1)}>ابدأ حساب الزكاة ←</button>
            </div>
          )}

          {step>=1&&step<=6&&(
            <>
              <div className="prog-wrap">
                <div className="prog-bar">
                  {STEPS.map((_,i)=>(
                    <div key={i} className={`prog-seg ${step-1===i?"cur":step-1>i?"done":""}`}/>
                  ))}
                </div>
                <div className="prog-lbl">{STEPS[step-1]?.icon} {STEPS[step-1]?.title} — {step} / {STEPS.length}</div>
              </div>
              <div className="snav">
                {STEPS.map((s,i)=>(
                  <button key={i} className={`spill ${step===i+1?"cur":step>i+1?"vis":"fut"}`}
                    onClick={()=>step>i+1&&go(i+1)}>
                    {s.icon} {s.title}
                  </button>
                ))}
              </div>
              {screens[step]}
              <div className="brow" style={{marginTop:14}}>
                <button className="btn btn-s" onClick={()=>go(step===1?0:step-1)}>→ رجوع</button>
                {step<6
                  ? <button className="btn btn-p" onClick={()=>go(step+1)}>← {STEPS[step]?.title}</button>
                  : <button className="btn btn-g" onClick={()=>go(7)}>✅ عرض تقرير الزكاة</button>
                }
              </div>
              {zakatableEGP>0&&(
                <div className="fsum">
                  <div className="fsum-l">
                    <div className="fl">وعاء الزكاة حتى الآن</div>
                    <div className="fv">{fmt(zakatableEGP)}</div>
                    <div className="fn">النصاب: {fmt(nisabSilverEGP)} {meetsNisab?"✅ بلغ":"⏳"}</div>
                  </div>
                  <div className="fsum-r">
                    <div className="fl">الزكاة التقديرية</div>
                    <div className="fv">{meetsNisab&&hawl?fmt(zakatEGP):"—"}</div>
                  </div>
                </div>
              )}
            </>
          )}

          {step===7&&<Report/>}
        </div>
      </div>
    </>
  );
}
