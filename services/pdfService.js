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

function formatNum(amount) {
  return Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function drawTwoLeavesEmblem(doc, x, y, size = 46, opacity = 1) {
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

function buildBillToLines(addr = {}, customerDetails = {}) {
  const lines = [];
  if (customerDetails.name) lines.push(customerDetails.name);
  else if (addr.fullName) lines.push(addr.fullName);

  if (addr.addressLine1) lines.push(addr.addressLine1);
  if (addr.addressLine2) lines.push(addr.addressLine2);
  const cityLine = [addr.city, addr.state, addr.postalCode].filter(Boolean).join(', ');
  if (cityLine) lines.push(cityLine);
  if (customerDetails.phone || addr.phone) lines.push(`Phone: ${customerDetails.phone || addr.phone}`);
  return lines;
}

function buildInvoicePdfBuffer(invoice) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 45 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const biz = invoice.businessSnapshot || {};
    const primary = '#173F32';
    const textDark = '#1F2937';
    const muted = '#556558';
    const rowBorder = '#E2E8E0';
    const zebraBg = '#F9FBF8';

    const left = 48;
    const right = 547;
    const width = right - left; // 499
    const currency = invoice.currency || 'INR';

    // Top-left Logo + Brand Name + Subtitle
    const logoPath = resolveLocalImagePath(biz.logoUrl);
    if (logoPath) {
      try {
        doc.image(logoPath, left, 44, { fit: [52, 52] });
      } catch (_) {
        drawTwoLeavesEmblem(doc, left, 44, 50, 1);
      }
    } else {
      drawTwoLeavesEmblem(doc, left, 44, 50, 1);
    }

    doc.fillColor(primary).font('Helvetica-Bold').fontSize(20).text(biz.businessName || 'Two Leaves', left + 64, 50, {
      width: 240,
    });
    doc
      .fillColor(muted)
      .font('Helvetica-Bold')
      .fontSize(8)
      .text((biz.subtitle || 'GARDENING & NURSERY').toUpperCase(), left + 64, doc.y + 2, {
        width: 250,
        characterSpacing: 0.6,
      });

    // Top-right Title + Invoice Number & Date
    const docTitle =
      invoice.invoiceType === 'Credit Note'
        ? 'CREDIT NOTE'
        : invoice.invoiceType === 'Estimate'
        ? 'ESTIMATE'
        : 'INVOICE';

    doc.fillColor(primary).font('Helvetica-Bold').fontSize(24).text(docTitle, left + 280, 44, {
      width: width - 280,
      align: 'right',
    });

    const invDate = new Date(invoice.invoiceDate || invoice.createdAt).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });

    const numLabel = invoice.invoiceType === 'Estimate' ? 'Estimate No' : 'Invoice No';
    const dateLabel = invoice.invoiceType === 'Estimate' ? 'Estimate Date' : 'Invoice Date';

    doc.fillColor(textDark).font('Helvetica').fontSize(9.5);
    doc.text(`${numLabel}: ${invoice.invoiceNumber}`, left + 280, 74, { width: width - 280, align: 'right' });
    doc.text(`${dateLabel}: ${invDate}`, left + 280, 88, { width: width - 280, align: 'right' });
    if (invoice.orderNumber) {
      doc.fontSize(8.5).fillColor(muted).text(`Order Ref: ${invoice.orderNumber}`, left + 280, 102, {
        width: width - 280,
        align: 'right',
      });
    }

    // Dashed divider
    const dividerY = 122;
    doc.save();
    doc.moveTo(left, dividerY).lineTo(right, dividerY).dash(4, { space: 3 }).lineWidth(0.8).strokeColor('#9EB39E').stroke();
    doc.restore();

    // FROM (left) & BILL TO (right)
    const infoY = dividerY + 16;
    doc.fillColor(primary).font('Helvetica-Bold').fontSize(9.5).text('FROM:', left, infoY);
    doc.fillColor(textDark).font('Helvetica').fontSize(9);
    const fromLines = [
      biz.businessName || 'Two Leaves Gardening & Nursery',
      ...(biz.proprietorName && biz.proprietorName !== biz.businessName ? [`Proprietor: ${biz.proprietorName}`] : []),
      biz.address,
      biz.phone ? `Phone: ${biz.phone}` : '',
      biz.gstin ? `GSTIN: ${biz.gstin}` : '',
    ].filter(Boolean);
    doc.text(fromLines.join('\n'), left, infoY + 14, { width: 235, lineGap: 2 });
    const leftEnd = doc.y;

    doc.fillColor(primary).font('Helvetica-Bold').fontSize(9.5).text('BILL TO:', left + 250, infoY, {
      width: width - 250,
      align: 'right',
    });
    doc.fillColor(textDark).font('Helvetica').fontSize(9);
    const billLines = buildBillToLines(invoice.billingAddress, invoice.customerDetails);
    doc.text(billLines.join('\n'), left + 250, infoY + 14, {
      width: width - 250,
      align: 'right',
      lineGap: 2,
    });
    const rightEnd = doc.y;

    // Optional subtle watermark behind items
    if (biz.showWatermark !== false) {
      const wmSize = 165;
      const wmX = left + (width - wmSize) / 2;
      const wmY = 340;
      if (logoPath) {
        doc.save();
        doc.opacity(0.05);
        try {
          doc.image(logoPath, wmX, wmY, { fit: [wmSize, wmSize] });
        } catch (_) {
          // ignore
        }
        doc.restore();
      } else {
        drawTwoLeavesEmblem(doc, wmX, wmY, wmSize, 0.05);
      }
    }

    // Dynamic columns
    const items = invoice.items || [];
    const hasArea = items.some((it) => it.area && it.area.trim().length > 0);
    const hasTax = Number(invoice.gstBreakdown?.totalTax || 0) > 0;

    // Total width = 499
    const cols = hasArea
      ? hasTax
        ? { sr: 36, name: 155, area: 68, bag: 54, qty: 34, rate: 58, gst: 34, amt: 60 }
        : { sr: 38, name: 175, area: 74, bag: 58, qty: 38, rate: 58, gst: 0, amt: 58 }
      : hasTax
      ? { sr: 38, name: 199, area: 0, bag: 62, qty: 38, rate: 62, gst: 38, amt: 62 }
      : { sr: 42, name: 215, area: 0, bag: 68, qty: 44, rate: 64, gst: 0, amt: 66 };

    const xSr = left;
    const xName = xSr + cols.sr;
    const xArea = xName + cols.name;
    const xBag = xArea + cols.area;
    const xQty = xBag + cols.bag;
    const xRate = xQty + cols.qty;
    const xGst = xRate + cols.rate;
    const xAmt = xGst + cols.gst;

    const drawTableHeader = (topY) => {
      const h = 28;
      doc.rect(left, topY, width, h).fill(primary);
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8.8);
      doc.text('Sr No.', xSr + 4, topY + 9, { width: cols.sr - 6, align: 'center' });
      doc.text('Plant/Product Name', xName + 6, topY + 9, { width: cols.name - 10, align: 'left' });
      if (hasArea) doc.text('Area', xArea + 4, topY + 9, { width: cols.area - 8, align: 'center' });
      doc.text('Bag Size', xBag + 2, topY + 9, { width: cols.bag - 4, align: 'center' });
      doc.text('Qty', xQty + 2, topY + 9, { width: cols.qty - 4, align: 'center' });
      doc.text(`Rate (${currency})`, xRate + 2, topY + 9, { width: cols.rate - 6, align: 'right' });
      if (hasTax) doc.text('GST', xGst + 2, topY + 9, { width: cols.gst - 4, align: 'center' });
      doc.text(`Amount (${currency})`, xAmt + 2, topY + 9, { width: cols.amt - 6, align: 'right' });
      return topY + h;
    };

    let rowY = drawTableHeader(Math.max(leftEnd, rightEnd) + 18);

    items.forEach((item, idx) => {
      const label =
        item.itemCategory && !['Item', 'Product', 'Plant'].includes(item.itemCategory)
          ? `${item.name} (${item.itemCategory})`
          : item.name;
      const textH = doc.font('Helvetica').fontSize(9).heightOfString(label, { width: cols.name - 12 });
      const rowH = Math.max(25, textH + 12);

      if (rowY + rowH > 745) {
        doc.addPage();
        rowY = drawTableHeader(48);
      }

      if (idx % 2 === 1) {
        doc.rect(left, rowY, width, rowH).fill(zebraBg);
      }
      doc.rect(left, rowY, width, rowH).lineWidth(0.5).strokeColor(rowBorder).stroke();

      doc.fillColor(textDark).font('Helvetica').fontSize(9);
      doc.text(String(idx + 1), xSr + 4, rowY + 8, { width: cols.sr - 6, align: 'center' });
      doc.text(label, xName + 6, rowY + 7, { width: cols.name - 12 });
      if (hasArea) {
        doc.fontSize(8.2).fillColor(muted).text(item.area || '-', xArea + 4, rowY + 8, { width: cols.area - 8, align: 'center' });
      }
      doc.fontSize(9).fillColor(textDark).text(item.bagSize || '-', xBag + 2, rowY + 8, { width: cols.bag - 4, align: 'center' });
      doc.text(item.isLumpSum ? '-' : String(item.quantity), xQty + 2, rowY + 8, { width: cols.qty - 4, align: 'center' });
      doc.text(formatNum(item.unitPrice), xRate + 2, rowY + 8, { width: cols.rate - 6, align: 'right' });
      if (hasTax) {
        doc.fontSize(8.2).text(`${item.gstRate || 0}%`, xGst + 2, rowY + 8, { width: cols.gst - 4, align: 'center' });
      }
      doc.fontSize(9).font('Helvetica-Bold').text(formatNum(item.lineTotal), xAmt + 2, rowY + 8, {
        width: cols.amt - 6,
        align: 'right',
      });

      rowY += rowH;
    });

    // Breakdown rows if applicable (Discount, GST, Shipping)
    const breakdown = [];
    if (Number(invoice.discountTotal || 0) > 0) breakdown.push(['Discount', `- ${formatNum(invoice.discountTotal)}`]);
    if (hasTax) {
      const gst = invoice.gstBreakdown || {};
      if (gst.cgst > 0) breakdown.push(['CGST', formatNum(gst.cgst)]);
      if (gst.sgst > 0) breakdown.push(['SGST', formatNum(gst.sgst)]);
      if (gst.igst > 0) breakdown.push(['IGST', formatNum(gst.igst)]);
    }
    if (Number(invoice.shippingCharge || 0) > 0) breakdown.push(['Shipping / Visit Charge', formatNum(invoice.shippingCharge)]);

    if (rowY + breakdown.length * 18 + 130 > 780) {
      doc.addPage();
      rowY = 56;
    }

    rowY += 10;
    breakdown.forEach(([label, val]) => {
      doc.fillColor(muted).font('Helvetica').fontSize(9).text(label, left + 250, rowY, { width: 150, align: 'right' });
      doc.fillColor(textDark).font('Helvetica').text(val, left + 405, rowY, { width: width - 410, align: 'right' });
      rowY += 16;
    });

    // Right-aligned Dark Forest Green TOTAL Bar
    rowY += 4;
    const totalBoxX = left + 210;
    const totalBoxW = width - 210;
    doc.rect(totalBoxX, rowY, totalBoxW, 28).fill(primary);
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(10.5);
    doc.text(`TOTAL (${currency}):`, totalBoxX + 14, rowY + 8, { width: 150 });
    doc.text(formatNum(invoice.grandTotal), totalBoxX + 140, rowY + 8, { width: totalBoxW - 152, align: 'right' });
    rowY += 36;

    // Amount in Words + Notes
    const words = invoice.amountInWords || amountToIndianWords(invoice.grandTotal);
    doc.fillColor(textDark).font('Helvetica-Bold').fontSize(8.8).text(`Amount in Words: ${words}`, left, rowY, {
      width: width,
    });
    rowY = doc.y + 4;

    if (invoice.notes) {
      doc.fillColor(muted).font('Helvetica').fontSize(8.2).text(`Notes: ${invoice.notes}`, left, rowY, { width: width - 190 });
    }
    if (invoice.invoiceType === 'Estimate' && invoice.validUntil) {
      doc.fillColor(muted).font('Helvetica').fontSize(8.2).text(
        `Valid Until: ${new Date(invoice.validUntil).toLocaleDateString('en-IN')}`,
        left,
        doc.y + 2
      );
    }

    // Bottom Signature & Tagline Footer
    const sigY = Math.max(rowY + 42, 705);
    if (biz.paymentFavourOf && invoice.invoiceType !== 'Estimate') {
      doc.fillColor(muted).font('Helvetica').fontSize(8).text(`Payment in favour of: ${biz.paymentFavourOf}`, left, sigY + 4);
    }

    doc
      .moveTo(right - 145, sigY)
      .lineTo(right, sigY)
      .lineWidth(0.8)
      .strokeColor(textDark)
      .stroke();
    doc.fillColor(textDark).font('Helvetica-Bold').fontSize(9.5).text(
      biz.signatoryName || 'Authorized Signature',
      right - 155,
      sigY + 6,
      { width: 155, align: 'right' }
    );

    const footerLine =
      biz.footerText ||
      `${biz.businessName || 'Two Leaves Gardening & Nursery'} • Cultivating Nature, Growing Happiness`;
    doc.fillColor(muted).font('Helvetica').fontSize(8).text(footerLine, left, 765, {
      width: width,
      align: 'center',
    });

    doc.end();
  });
}

module.exports = { buildInvoicePdfBuffer };
