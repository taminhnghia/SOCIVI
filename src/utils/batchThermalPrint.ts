// Batch Thermal Receipt (K80) & Shipping Label (A6) Printer
// Prints multiple selected orders continuously in 1 click via a safe hidden iframe (no window.open popups).
// Automatically reflects White-Label Custom Brand logo, name, hotline, footer note, VietQR & Tracking QR.

import QRCode from "qrcode";
import { loadWhiteLabelBrandConfig } from "./brandConfig";
import { buildOrderTrackUrl } from "./ceoReportsAndForecast";
import type { RoarOrderRecord } from "./orderLabelsPdf";
import { formatVnd } from "./productCatalog";
import { loadBankVietQrConfig, renderVietQrDataUrl } from "./vietQrGenerator";

export type BatchPrintFormat = "k80" | "a6";

function escapeHtml(text: string): string {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildOrderBarcodeSvg(code: string): string {
  const clean = (code || "ORDER").toUpperCase();
  const bars: string[] = [];
  let x = 4;
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean.charCodeAt(i);
    const w1 = (ch % 3) + 1;
    const g1 = ((ch >> 2) % 2) + 1;
    const w2 = ((ch >> 4) % 2) + 1;
    bars.push(`<rect x="${x}" y="0" width="${w1}" height="28" fill="#0f172a"/>`);
    x += w1 + g1;
    bars.push(`<rect x="${x}" y="0" width="${w2}" height="28" fill="#0f172a"/>`);
    x += w2 + 2;
  }
  const totalW = Math.max(120, x + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} 28" width="100%" height="26" preserveAspectRatio="none">${bars.join("")}</svg>`;
}

export async function printBatchOrdersThermal(
  orders: RoarOrderRecord[],
  format: BatchPrintFormat,
): Promise<{ count: number }> {
  if (!orders.length || typeof document === "undefined") {
    return { count: 0 };
  }

  const brand = loadWhiteLabelBrandConfig();
  const bankCfg = loadBankVietQrConfig();

  const renderedCards = await Promise.all(
    orders.map(async (ord, idx) => {
      const trackUrl = buildOrderTrackUrl(ord.orderCode);
      const trackQr = await QRCode.toDataURL(trackUrl, {
        width: 150,
        margin: 1,
        color: { dark: "#0f172a", light: "#ffffff" },
      });

      const isPaid = ord.paymentStatus === "paid";
      let vietQr = "";
      if (!isPaid && bankCfg.accountNo) {
        try {
          const qrRes = await renderVietQrDataUrl({
            amountVnd: ord.totalVnd,
            description: `${ord.orderCode} ${ord.customerName}`,
            width: 160,
          });
          vietQr = qrRes.dataUrl;
        } catch {
          vietQr = "";
        }
      }

      const paymentBadge = isPaid
        ? "ĐÃ THANH TOÁN (0đ COD)"
        : `THU HỘ / CK: ${formatVnd(ord.totalVnd)}`;

      return `
        <section class="ticket ${idx < orders.length - 1 ? "page-break" : ""}">
          <header class="head">
            <div class="brand-row">
              <div>
                <div class="brand-name">${escapeHtml(brand.brandName)}</div>
                <div class="brand-sub">Hotline: ${escapeHtml(brand.hotline)} · ${escapeHtml(brand.address)}</div>
              </div>
              <div class="fmt-tag">${format === "k80" ? "K80" : "PHIẾU A6"}</div>
            </div>
            <div class="order-code">${escapeHtml(ord.orderCode)}</div>
            <div class="barcode">${buildOrderBarcodeSvg(ord.orderCode)}</div>
          </header>

          <div class="box">
            <div class="label">NGƯỜI NHẬN</div>
            <div class="strong">${escapeHtml(ord.customerName)} · ${escapeHtml(ord.customerPhone)}</div>
            <div class="addr">${escapeHtml(ord.shippingAddress)}</div>
          </div>

          <div class="box">
            <div class="label">CHI TIẾT ĐƠN HÀNG (${escapeHtml(ord.batchCode || "Mẻ mới")})</div>
            <table class="items">
              <thead>
                <tr>
                  <th style="text-align:left">Sản phẩm</th>
                  <th style="text-align:right">SL</th>
                  <th style="text-align:right">Thành tiền</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <div class="prod-name">${escapeHtml(ord.productName)}</div>
                    <div class="prod-meta">${escapeHtml(ord.sku)} · ${escapeHtml(ord.grindType)}</div>
                  </td>
                  <td style="text-align:right;white-space:nowrap">${ord.qty} ${escapeHtml(ord.unit)}</td>
                  <td style="text-align:right;white-space:nowrap;font-weight:700">${escapeHtml(formatVnd(ord.totalVnd))}</td>
                </tr>
              </tbody>
            </table>
            <div class="total-bar">
              <span>${escapeHtml(paymentBadge)}</span>
              <span>${escapeHtml(ord.carrier || "Giao chuẩn")}</span>
            </div>
          </div>

          <div class="qr-grid">
            <div class="qr-cell">
              <img src="${trackQr}" alt="Track QR" />
              <div class="qr-cap">Quét tra cứu đơn & đặt lại</div>
            </div>
            ${
              vietQr
                ? `<div class="qr-cell">
                    <img src="${vietQr}" alt="VietQR" />
                    <div class="qr-cap">VietQR · ${escapeHtml(bankCfg.bankShortName)}</div>
                  </div>`
                : `<div class="qr-cell paid-box">
                    <div class="paid-stamp">ĐÃ THU TIỀN</div>
                    <div class="qr-cap">${escapeHtml(ord.paidAtLabel || ord.createdAtLabel)}</div>
                  </div>`
            }
          </div>

          <footer class="foot">
            <div>${escapeHtml(brand.invoiceFooterNote)}</div>
            ${
              brand.hidePoweredBySocialFlow
                ? ""
                : `<div class="powered">In bởi SocialFlow · ${escapeHtml(ord.roastDate)}</div>`
            }
          </footer>
        </section>
      `;
    }),
  );

  const pageWidthMm = format === "k80" ? "76mm" : "101mm";
  const pageSizeCss = format === "k80" ? "80mm auto" : "105mm 148mm";

  const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>In hàng loạt ${orders.length} phiếu (${format.toUpperCase()})</title>
  <style>
    @page { size: ${pageSizeCss}; margin: 2mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #0f172a;
      background: #ffffff;
    }
    .ticket {
      width: ${pageWidthMm};
      margin: 0 auto 6mm;
      padding: 3mm;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
    }
    .page-break { page-break-after: always; break-after: page; }
    .head { border-bottom: 1px dashed #64748b; padding-bottom: 6px; margin-bottom: 6px; }
    .brand-row { display: flex; justify-content: space-between; align-items: flex-start; gap: 6px; }
    .brand-name { font-size: ${format === "k80" ? "13px" : "15px"}; font-weight: 800; letter-spacing: -0.01em; }
    .brand-sub { font-size: 9px; color: #475569; margin-top: 2px; }
    .fmt-tag { font-size: 9px; font-weight: 700; border: 1px solid #0f172a; padding: 1px 5px; border-radius: 4px; white-space: nowrap; }
    .order-code { font-family: monospace; font-size: ${format === "k80" ? "12px" : "14px"}; font-weight: 800; text-align: center; margin: 5px 0 2px; }
    .barcode { padding: 0 6px; }
    .box { border-bottom: 1px dashed #94a3b8; padding: 5px 0; }
    .label { font-size: 9px; font-weight: 700; color: #475569; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 2px; }
    .strong { font-size: ${format === "k80" ? "11px" : "12.5px"}; font-weight: 700; }
    .addr { font-size: ${format === "k80" ? "10px" : "11px"}; color: #1e293b; margin-top: 2px; line-height: 1.35; }
    .items { width: 100%; border-collapse: collapse; margin-top: 3px; font-size: ${format === "k80" ? "10px" : "11px"}; }
    .items th { font-size: 9px; color: #475569; border-bottom: 1px solid #cbd5e1; padding: 2px 0; }
    .items td { padding: 4px 0; vertical-align: top; }
    .prod-name { font-weight: 600; line-height: 1.3; }
    .prod-meta { font-size: 9px; color: #64748b; }
    .total-bar { display: flex; justify-content: space-between; align-items: center; margin-top: 6px; padding: 5px 6px; background: #f1f5f9; border-radius: 4px; font-size: ${format === "k80" ? "10.5px" : "12px"}; font-weight: 800; }
    .qr-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding: 7px 0 4px; text-align: center; }
    .qr-cell { border: 1px solid #e2e8f0; border-radius: 6px; padding: 4px; display: flex; flex-direction: column; align-items: center; justify-content: center; }
    .qr-cell img { width: ${format === "k80" ? "76px" : "96px"}; height: ${format === "k80" ? "76px" : "96px"}; object-fit: contain; }
    .qr-cap { font-size: 8.5px; color: #475569; margin-top: 3px; line-height: 1.25; }
    .paid-stamp { font-size: 11px; font-weight: 800; border: 2px solid #0f172a; padding: 4px 6px; border-radius: 4px; margin-bottom: 4px; }
    .foot { padding-top: 5px; font-size: 8.5px; color: #475569; text-align: center; line-height: 1.35; }
    .powered { margin-top: 3px; font-size: 8px; color: #64748b; }
    @media print {
      .ticket { border: none; margin: 0 auto; }
    }
  </style>
</head>
<body>
  ${renderedCards.join("\n")}
</body>
</html>`;

  return new Promise((resolve) => {
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      resolve({ count: 0 });
      return;
    }

    doc.open();
    doc.write(html);
    doc.close();

    window.setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        window.setTimeout(() => {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
          resolve({ count: orders.length });
        }, 1200);
      }
    }, 350);
  });
}
