/* Redacted contracts shown on the home page (#contracts). Add a contract = add one object; order here = order on the page.
   client  buyer name as it may be shown          year   contract / award year
   type    document kind (Award notice, …)         scope  optional, what was bought
   cover   optional diagonal-cut composite (top = redacted Page 1, bottom = redacted signature/seals page)
   pages   full redacted document pages; each page opens in the lightbox (‹ › walk cover + full pages)
   Images come from _script/redact_contracts.py and _script/compose_contract_covers.py. */
const contractPage = k => ({ src: `img/contracts/${k}_s.webp?v=public3`, large: `img/contracts/${k}_l.webp?v=public3` });
window.CONTRACTS = [
  { client: 'ABB Chongqing Transformer', year: 2023, type: 'Framework purchase contract', scope: 'CT terminal plates & connection plinths', cover: contractPage('abb_combo'), pages: [contractPage('abb_p1'), contractPage('abb_p14')] },
  { client: 'China XD Electric', year: 2025, type: 'Centralized procurement framework agreement', scope: 'CT terminal plates & CT outlet boxes', cover: contractPage('xd_combo'), pages: [contractPage('xd_p1'), contractPage('xd_p14'), contractPage('xd_notice')] },
  { client: 'TBEA Shenyang Transformer Group', year: 2025, type: 'Purchase contract', scope: 'Terminal boxes, 92,560 sets', cover: contractPage('tbea_sy_combo'), pages: [contractPage('tbea_sy_p1'), contractPage('tbea_sy_p23')] },
  { client: 'TBEA Hengyang Transformer', year: 2025, type: 'Framework agreement', scope: 'Secondary terminal plates, Jun 2025 – Dec 2026', cover: contractPage('tbea_hy_combo'), pages: [contractPage('tbea_hy_p1'), contractPage('tbea_hy_p17')] },
  { client: 'Chongqing NARI Borui Transformer', year: 2025, type: 'Framework agreement', scope: 'Current transformers', cover: contractPage('borui_combo'), pages: [contractPage('borui_p1'), contractPage('borui_p6'), contractPage('borui_sdee_notice')] },
  { client: 'Shandong Electric Power Equipment', year: 2025, type: 'Award notice', scope: 'CT terminal boxes', pages: [contractPage('sdpe_notice')] },
  { client: 'TBEA (Hunan) Energy Construction', year: 2025, type: 'Framework agreement', scope: 'Secondary terminal plates, Jun 2025 – Dec 2026', cover: contractPage('tbea_hn_combo'), pages: [contractPage('tbea_hn_p1'), contractPage('tbea_hn_p17')] },
  { client: 'China Electrical Equipment Group Supply Chain', year: 2025, type: 'Award notice', scope: 'Bushing CTs, lot E101 (40% share), 21 user plants', pages: [contractPage('ceeg_notice'), contractPage('ceeg_users')] },
];
