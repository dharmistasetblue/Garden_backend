const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');
const { amountToIndianWords } = require('../utils/numberToWords');

function resolveLocalImagePath(urlOrPath) {
  if (!urlOrPath || typeof urlOrPath !== 'string') return null;
  if (urlOrPath.startsWith('/uploads/')) {
    const candidate = path.join(__dirname, '..', urlOrPath);
    if (fs.existsSync(candidate)) {
      const ext = path.extname(candidate).toLowerCase();
      if (['.png', '.jpg', '.jpeg'].includes(ext)) return candidate;
    }
  }
  return null;
}

function splitRsPaise(amount) {
  const num = Math.max(0, Number(amount || 0));
  const totalPaise = Math.round(num * 100);
  const rs = Math.floor(totalPaise / 100);
  const p = totalPaise % 100;
  return {
    rs: rs.toLocaleString('en-IN'),
    p: String(p).padStart(2, '0'),
  };
}

function drawTwoLeavesEmblem(doc, x, y, size = 36, opacity = 1) {
  const r = size / 2;
  doc.save();
  doc.opacity(opacity);
  doc.fillColor('#173F32').circle(x + r, y + r, r).fill();
  doc.fillColor('#DDEBD8');
  doc
    .moveTo(x + r, y + size * 0.78)
    .bezierCurveTo(x + size * 0.22, y + size * 0.62, x + size * 0.22, y + size * 0.28, x + r, y + size * 0.22)
    .bezierCurveTo(x + size * 0.62, y + size * 0.38, x + size * 0.62, y + size * 0.62, x + r, y + size * 0.78)
    .fill();
  doc.fillColor('#4F8B52');
  doc
    .moveTo(x + r, y + size * 0.78)
    .bezierCurveTo(x + size * 0.78, y + size * 0.66, x + size * 0.84, y + size * 0.38, x + size * 0.62, y + size * 0.28)
    .bezierCurveTo(x + r, y + size * 0.44, x + size * 0.48, y + size * 0.62, x + r, y + size * 0.78)
    .fill();
  doc.restore();
}

function buildAddressSummary(addr = {}, customerDetails = {}) {
  const parts = [];
  if (customerDetails.name) parts.push(customerDetails.name);
  else if (addr.fullName) parts.push(addr.fullName);

  const addrText = [addr.addressLine1, addr.addressLine2, addr.city, addr.state, addr.postalCode]
    .filter(Boolean)
    .join(', ');
  if (addrText) parts.push(`(${addrText})`);
  if (customerDetails.phone || addr.phone) parts.push(`Mob: ${customerDetails.phone || addr.phone}`);
  return parts.join(' ');
}

function buildInvoicePdfBuffer(invoice) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 32 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const biz = invoice.businessSnapshot || {};
    const primary = '#173F32';
    const borderCol = '#26352A';
    const muted = '#556558';
    const pageLeft = 36;
    const pageRight = 559;
    const contentWidth = pageRight - pageLeft; // 523

    // Outer frame border (matches classic clean bill format)
    doc.rect(pageLeft, 32, contentWidth, 774).lineWidth(1.1).strokeColor(borderCol).stroke();

    // Top-right contact info
    doc.fillColor(muted).font('Helvetica').fontSize(8.5);
    if (biz.phone) {
      doc.text(`Mob : ${biz.phone}`, pageLeft + 10, 40, { width: contentWidth - 20, align: 'right' });
    }

    // Top-left logo
    const logoPath = resolveLocalImagePath(biz.logoUrl);
    if (logoPath) {
      try {
        doc.image(logoPath, pageLeft + 14, 42, { fit: [54, 54] });
      } catch (_) {
        drawTwoLeavesEmblem(doc, pageLeft + 14, 42, 48, 1);
      }
    } else {
      drawTwoLeavesEmblem(doc, pageLeft + 14, 42, 48, 1);
    }

    // Centered Title & Business Header
    const docTitle =
      invoice.invoiceType === 'Credit Note'
        ? 'CREDIT NOTE'
        : invoice.invoiceType === 'Estimate'
        ? 'ESTIMATE / QUOTATION'
        : 'INVOICE';

    doc.fillColor(primary).font('Helvetica-Bold').fontSize(15).text(docTitle, pageLeft + 80, 46, {
      width: contentWidth - 160,
      align: 'center',
    });

    doc.fillColor('#111827').font('Helvetica-Bold').fontSize(13.5).text(biz.businessName || 'TWO LEAVES', pageLeft + 75, 67, {
      width: contentWidth - 150,
      align: 'center',
    });

    if (biz.subtitle) {
      doc.fillColor(muted).font('Helvetica-Bold').fontSize(8.5).text(biz.subtitle, pageLeft + 65, 86, {
        width: contentWidth - 130,
        align: 'center',
      });
    }

    // Metadata section
    const invDate = new Date(invoice.invoiceDate || invoice.createdAt).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });

    let y = 112;
    doc.fillColor('#111827').font('Helvetica-Bold').fontSize(9.5);
    doc.text(
      `${invoice.invoiceType === 'Estimate' ? 'Estimate No.' : 'Bill / Invoice No.'} ${invoice.invoiceNumber}`,
      pageLeft + 14,
      y
    );
    if (invoice.orderNumber) {
      doc.font('Helvetica').fontSize(8.5).text(`Order Ref: ${invoice.orderNumber}`, pageLeft + 260, y, {
        width: contentWidth - 274,
        align: 'right',
      });
    }

    y += 18;
    doc.font('Helvetica-Bold').fontSize(9).text(`From: ${biz.businessName || 'TWO LEAVES'}`, pageLeft + 14, y);
    doc.font('Helvetica-Bold').text(`Date:  ${invDate}`, pageLeft + 360, y, { width: 185, align: 'right' });

    y += 14;
    if (biz.proprietorName) {
      doc.font('Helvetica-Bold').fontSize(8.5).text(`(Proprietor: ${biz.proprietorName})`, pageLeft + 14, y);
      y += 13;
    }
    if (biz.gstin) {
      doc.font('Helvetica').fontSize(8).fillColor(muted).text(`GSTIN: ${biz.gstin}`, pageLeft + 14, y);
      y += 12;
    }
    if (biz.address) {
      doc.font('Helvetica').fontSize(8).fillColor(muted).text(biz.address, pageLeft + 14, y, { width: contentWidth - 28 });
      y = doc.y + 4;
    }

    y += 4;
    doc.fillColor('#111827').font('Helvetica-Bold').fontSize(9);
    const toText = buildAddressSummary(invoice.billingAddress, invoice.customerDetails);
    doc.text(`To: ${toText}`, pageLeft + 14, y, { width: contentWidth - 28 });
    y = doc.y + 6;

    if (invoice.invoiceType === 'Estimate' && invoice.validUntil) {
      const validStr = new Date(invoice.validUntil).toLocaleDateString('en-IN');
      doc.font('Helvetica').fontSize(8).fillColor(muted).text(`Estimate Valid Until: ${validStr}`, pageLeft + 14, y);
      y += 12;
    }

    // Determine dynamic columns
    const items = invoice.items || [];
    const hasArea = items.some((it) => it.area && it.area.trim().length > 0);
    const hasTax = Number(invoice.gstBreakdown?.totalTax || 0) > 0;

    // Column geometry summing to contentWidth (523)
    const cols = hasArea
      ? hasTax
        ? { sno: 34, area: 82, desc: 179, qty: 40, rate: 56, gst: 46, rs: 60, p: 26 }
        : { sno: 36, area: 92, desc: 205, qty: 44, rate: 58, gst: 0, rs: 62, p: 26 }
      : hasTax
      ? { sno: 36, area: 0, desc: 245, qty: 46, rate: 62, gst: 48, rs: 60, p: 26 }
      : { sno: 38, area: 0, desc: 281, qty: 48, rate: 64, gst: 0, rs: 66, p: 26 };

    const tableTop = y + 4;
    const headerHeight = 34;
    const footerReserve = 128;
    const maxTableBottom = 806 - footerReserve;

    // Draw subtle centered watermark behind the table
    if (biz.showWatermark !== false) {
      const wmSize = 185;
      const wmX = pageLeft + (contentWidth - wmSize) / 2;
      const wmY = tableTop + 110;
      if (logoPath) {
        doc.save();
        doc.opacity(0.08);
        try {
          doc.image(logoPath, wmX, wmY, { fit: [wmSize, wmSize] });
        } catch (_) {
          // fallback below
        }
        doc.restore();
      } else {
        drawTwoLeavesEmblem(doc, wmX, wmY, wmSize, 0.08);
      }
      doc.save();
      doc.opacity(0.07).fillColor(primary).font('Helvetica-Bold').fontSize(26);
      doc.text(biz.businessName || 'TWO LEAVES', pageLeft + 40, wmY + wmSize + 6, {
        width: contentWidth - 80,
        align: 'center',
      });
      doc.restore();
    }

    // Helper to compute column X positions
    const xSno = pageLeft;
    const xArea = xSno + cols.sno;
    const xDesc = xArea + cols.area;
    const xQty = xDesc + cols.desc;
    const xRate = xQty + cols.qty;
    const xGst = xRate + cols.rate;
    const xRs = xGst + cols.gst;
    const xP = xRs + cols.rs;

    const drawTableHeader = (topY) => {
      doc.rect(pageLeft, topY, contentWidth, headerHeight).lineWidth(1).strokeColor(borderCol).stroke();
      // Amount sub-header split
      doc.moveTo(xRs, topY + 17).lineTo(pageRight, topY + 17).stroke();

      doc.fillColor('#111827').font('Helvetica-Bold').fontSize(9);
      doc.text('S no.', xSno + 2, topY + 11, { width: cols.sno - 4, align: 'center' });
      if (hasArea) doc.text('Area / Zone', xArea + 3, topY + 11, { width: cols.area - 6, align: 'center' });
      doc.text('Name / Service', xDesc + 4, topY + 11, { width: cols.desc - 8, align: 'center' });
      doc.text('Qty', xQty + 2, topY + 11, { width: cols.qty - 4, align: 'center' });
      doc.text('Rate', xRate + 2, topY + 11, { width: cols.rate - 4, align: 'center' });
      if (hasTax) doc.text('GST', xGst + 2, topY + 11, { width: cols.gst - 4, align: 'center' });
      doc.text('Amount', xRs, topY + 4, { width: cols.rs + cols.p, align: 'center' });
      doc.fontSize(8.5);
      doc.text('Rs', xRs, topY + 21, { width: cols.rs, align: 'center' });
      doc.text('p', xP, topY + 21, { width: cols.p, align: 'center' });

      // Vertical header lines
      [xArea, xDesc, xQty, xRate, xGst, xRs].forEach((xv) => {
        if (xv > pageLeft && xv < pageRight) {
          doc.moveTo(xv, topY).lineTo(xv, topY + headerHeight).stroke();
        }
      });
      doc.moveTo(xP, topY + 17).lineTo(xP, topY + headerHeight).stroke();

      return topY + headerHeight;
    };

    let rowY = drawTableHeader(tableTop);

    items.forEach((item, idx) => {
      const label = item.itemCategory && item.itemCategory !== 'Item' && item.itemCategory !== 'Product'
        ? `${item.name} [${item.itemCategory}]`
        : item.name;
      const textHeight = doc.font('Helvetica').fontSize(9).heightOfString(label, { width: cols.desc - 10 });
      const rowH = Math.max(24, textHeight + 12);

      if (rowY + rowH > maxTableBottom - 70) {
        doc.addPage();
        doc.rect(pageLeft, 32, contentWidth, 774).lineWidth(1.1).strokeColor(borderCol).stroke();
        rowY = drawTableHeader(44);
      }

      doc.rect(pageLeft, rowY, contentWidth, rowH).lineWidth(0.6).strokeColor(borderCol).stroke();
      [xArea, xDesc, xQty, xRate, xGst, xRs, xP].forEach((xv) => {
        if (xv > pageLeft && xv < pageRight) {
          doc.moveTo(xv, rowY).lineTo(xv, rowY + rowH).stroke();
        }
      });

      const amt = splitRsPaise(item.lineTotal);
      doc.fillColor('#111827').font('Helvetica').fontSize(9);
      doc.text(`${idx + 1}.`, xSno + 2, rowY + 7, { width: cols.sno - 4, align: 'center' });
      if (hasArea) {
        doc.fontSize(8).text(item.area || '—', xArea + 4, rowY + 7, { width: cols.area - 8, align: 'center' });
      }
      doc.fontSize(9).text(label, xDesc + 6, rowY + 6, { width: cols.desc - 12 });
      doc.text(String(item.quantity), xQty + 2, rowY + 7, { width: cols.qty - 4, align: 'center' });
      doc.text(Number(item.unitPrice || 0).toFixed(0), xRate + 2, rowY + 7, { width: cols.rate - 4, align: 'right' });
      if (hasTax) {
        doc.fontSize(8).text(`${item.gstRate || 0}%`, xGst + 2, rowY + 7, { width: cols.gst - 4, align: 'center' });
      }
      doc.fontSize(9).text(amt.rs, xRs + 2, rowY + 7, { width: cols.rs - 6, align: 'right' });
      doc.text(amt.p, xP + 2, rowY + 7, { width: cols.p - 4, align: 'center' });

      rowY += rowH;
    });

    // Optional extra summary rows (Discount, GST breakdown, Shipping/Visit Charge)
    const extraRows = [];
    if (Number(invoice.discountTotal || 0) > 0) {
      extraRows.push(['Discount', -Number(invoice.discountTotal)]);
    }
    if (hasTax) {
      const gst = invoice.gstBreakdown || {};
      if (gst.cgst > 0) extraRows.push(['CGST', gst.cgst]);
      if (gst.sgst > 0) extraRows.push(['SGST', gst.sgst]);
      if (gst.igst > 0) extraRows.push(['IGST', gst.igst]);
    }
    if (Number(invoice.shippingCharge || 0) > 0) {
      extraRows.push(['Shipping / Visit Charge', invoice.shippingCharge]);
    }

    extraRows.forEach(([label, val]) => {
      const rH = 22;
      doc.rect(pageLeft, rowY, contentWidth, rH).lineWidth(0.6).strokeColor(borderCol).stroke();
      doc.moveTo(xRs, rowY).lineTo(xRs, rowY + rH).stroke();
      doc.moveTo(xP, rowY).lineTo(xP, rowY + rH).stroke();
      const sp = splitRsPaise(Math.abs(val));
      doc.font('Helvetica').fontSize(8.5).fillColor(muted);
      doc.text(label, xDesc + 6, rowY + 6, { width: xRs - xDesc - 12, align: 'right' });
      doc.fillColor('#111827').text(`${val < 0 ? '-' : ''}${sp.rs}`, xRs + 2, rowY + 6, { width: cols.rs - 6, align: 'right' });
      doc.text(sp.p, xP + 2, rowY + 6, { width: cols.p - 4, align: 'center' });
      rowY += rH;
    });

    // Pad blank grid rows down to summary section for classic neat bill appearance
    while (rowY + 24 <= maxTableBottom - 26) {
      const rH = 22;
      doc.rect(pageLeft, rowY, contentWidth, rH).lineWidth(0.5).strokeColor(borderCol).stroke();
      [xArea, xDesc, xQty, xRate, xGst, xRs, xP].forEach((xv) => {
        if (xv > pageLeft && xv < pageRight) {
          doc.moveTo(xv, rowY).lineTo(xv, rowY + rH).stroke();
        }
      });
      rowY += rH;
    }

    // Grand Total Row
    const totalRowH = 26;
    doc.rect(pageLeft, rowY, contentWidth, totalRowH).lineWidth(1).strokeColor(borderCol).stroke();
    doc.moveTo(xRs, rowY).lineTo(xRs, rowY + totalRowH).stroke();
    doc.moveTo(xP, rowY).lineTo(xP, rowY + totalRowH).stroke();
    const gt = splitRsPaise(invoice.grandTotal);
    doc.fillColor(primary).font('Helvetica-Bold').fontSize(10.5);
    doc.text('GRAND TOTAL', xDesc + 6, rowY + 7, { width: xRs - xDesc - 12, align: 'right' });
    doc.text(gt.rs, xRs + 2, rowY + 7, { width: cols.rs - 6, align: 'right' });
    doc.text(gt.p, xP + 2, rowY + 7, { width: cols.p - 4, align: 'center' });
    rowY += totalRowH;

    // Total Amount in Words Row
    const words = invoice.amountInWords || amountToIndianWords(invoice.grandTotal);
    const wordsRowH = 24;
    doc.rect(pageLeft, rowY, contentWidth, wordsRowH).lineWidth(0.8).strokeColor(borderCol).stroke();
    doc.fillColor('#111827').font('Helvetica-Bold').fontSize(9.5);
    doc.text(`Total Amount : ${words}`, pageLeft + 10, rowY + 7, { width: contentWidth - 20 });
    rowY += wordsRowH;

    // Notes + Payment in favour of + Authorised Signatory
    const footerY = Math.max(rowY + 8, 718);
    if (invoice.notes) {
      doc.fillColor(muted).font('Helvetica').fontSize(8).text(`Notes: ${invoice.notes}`, pageLeft + 12, footerY - 12, {
        width: contentWidth - 24,
        ellipsis: true,
        lineBreak: false,
      });
    }

    doc.fillColor('#111827').font('Helvetica').fontSize(9);
    if (invoice.invoiceType === 'Estimate') {
      doc.text('Note: This is an estimate / quotation. Final bill will be issued upon approval.', pageLeft + 12, footerY + 6, {
        width: 310,
      });
    } else {
      const favour = biz.paymentFavourOf || biz.businessName || 'TWO LEAVES';
      doc.text('Note: Payment to be made in favour of:', pageLeft + 12, footerY + 6);
      doc.font('Helvetica-Bold').fontSize(9).text(favour, pageLeft + 12, footerY + 20);
      doc.font('Helvetica').fontSize(8).fillColor(muted).text(
        `Payment: ${invoice.paymentMethod || 'N/A'} (${invoice.paymentStatus || 'Pending'})`,
        pageLeft + 12,
        footerY + 36
      );
    }

    doc.fillColor('#111827').font('Helvetica').fontSize(9);
    doc.text(biz.businessName || 'TWO LEAVES', pageLeft + 340, footerY + 8, { width: 205, align: 'right' });
    doc.font('Helvetica-Bold').fontSize(9.5).text(
      biz.signatoryName || 'Authorised Sign',
      pageLeft + 340,
      footerY + 34,
      { width: 205, align: 'right' }
    );

    if (biz.footerText) {
      doc.fillColor(muted).font('Helvetica').fontSize(7.5).text(biz.footerText, pageLeft + 12, 790, {
        width: contentWidth - 24,
        align: 'center',
      });
    }

    doc.end();
  });
}

module.exports = { buildInvoicePdfBuffer };
