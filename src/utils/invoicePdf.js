const PDFDocument = require('pdfkit');

function formatINR(amount) {
  return `INR ${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function streamInvoicePdf(res, booking) {
  const doc = new PDFDocument({ size: 'A4', margin: 48 });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="DriveEase-Invoice-${booking.booking_ref}.pdf"`
  );

  doc.pipe(res);

  // Header band
  doc.rect(0, 0, doc.page.width, 118).fill('#0B1220');

  doc
    .fillColor('#10B981')
    .fontSize(26)
    .font('Helvetica-Bold')
    .text('DriveEase', 48, 36);

  doc
    .fillColor('#CBD5E1')
    .fontSize(10)
    .font('Helvetica')
    .text('Premium Self-Drive & Chauffeur Car Rentals', 48, 68);

  doc
    .fillColor('#FFFFFF')
    .fontSize(18)
    .font('Helvetica-Bold')
    .text('BOOKING INVOICE', 360, 38, { align: 'right', width: 187 });

  doc
    .fillColor('#94A3B8')
    .fontSize(10)
    .font('Helvetica')
    .text(`Ref: ${booking.booking_ref}`, 360, 64, { align: 'right', width: 187 })
    .text(`Status: ${String(booking.status || 'pending').toUpperCase()}`, 360, 80, {
      align: 'right',
      width: 187,
    });

  // Two-column metadata: Customer & Trip
  let y = 148;
  doc.fillColor('#64748B').fontSize(9).font('Helvetica-Bold').text('BILLED TO', 48, y);
  doc.fillColor('#64748B').fontSize(9).font('Helvetica-Bold').text('RENTAL DETAILS', 310, y);

  y += 16;
  doc.fillColor('#0F172A').fontSize(11).font('Helvetica-Bold').text(booking.customer_name, 48, y);
  doc.fillColor('#0F172A').fontSize(11).font('Helvetica-Bold').text(booking.car_name, 310, y);

  y += 16;
  doc
    .fillColor('#334155')
    .fontSize(10)
    .font('Helvetica')
    .text(`Email: ${booking.customer_email}`, 48, y)
    .text(`Phone: ${booking.customer_contact}`, 48, y + 15)
    .text(`Address: ${booking.customer_address}`, 48, y + 30, { width: 230 });

  doc
    .fillColor('#334155')
    .fontSize(10)
    .font('Helvetica')
    .text(`Pickup Date: ${booking.pickup_date}`, 310, y)
    .text(`Drop-off Date: ${booking.dropoff_date}`, 310, y + 15)
    .text(`Duration: ${booking.total_days} day(s)`, 310, y + 30)
    .text(
      `Option: ${booking.driver_option === 'chauffeur' ? 'Chauffeur-Driven' : 'Self-Drive'}`,
      310,
      y + 45
    )
    .text(`Pickup Location: ${booking.pickup_location || 'Main Hub'}`, 310, y + 60, {
      width: 235,
    });

  // Line items table
  y = 285;
  doc.rect(48, y, 499, 28).fill('#F1F5F9');
  doc
    .fillColor('#0F172A')
    .fontSize(10)
    .font('Helvetica-Bold')
    .text('Description', 60, y + 9)
    .text('Amount', 420, y + 9, { align: 'right', width: 115 });

  y += 40;
  const rows = [
    {
      label: `Base Vehicle Rental (${booking.car_name} x ${booking.total_days} day(s))`,
      amount: formatINR(booking.base_price),
    },
  ];

  if (Number(booking.chauffeur_fee) > 0) {
    rows.push({
      label: `Chauffeur Service Fee (${booking.total_days} day(s) x INR 900)`,
      amount: formatINR(booking.chauffeur_fee),
    });
  }

  if (Number(booking.discount_amount) > 0) {
    rows.push({
      label: `Coupon Discount (${booking.coupon_code || 'PROMO'})`,
      amount: `- ${formatINR(booking.discount_amount)}`,
      isDiscount: true,
    });
  }

  rows.push({
    label: 'GST & Service Taxes (12%)',
    amount: formatINR(booking.taxes),
  });

  rows.forEach((row) => {
    doc
      .fillColor(row.isDiscount ? '#059669' : '#1E293B')
      .fontSize(10)
      .font('Helvetica')
      .text(row.label, 60, y, { width: 340 })
      .text(row.amount, 420, y, { align: 'right', width: 115 });
    y += 24;
    doc
      .moveTo(48, y - 6)
      .lineTo(547, y - 6)
      .strokeColor('#E2E8F0')
      .lineWidth(0.75)
      .stroke();
  });

  // Grand Total box
  y += 12;
  doc.rect(310, y, 237, 42).fill('#0B1220');
  doc
    .fillColor('#94A3B8')
    .fontSize(10)
    .font('Helvetica-Bold')
    .text('TOTAL PAYABLE', 326, y + 15);
  doc
    .fillColor('#10B981')
    .fontSize(14)
    .font('Helvetica-Bold')
    .text(formatINR(booking.final_price), 415, y + 13, { align: 'right', width: 118 });

  // Terms & Footer
  y += 88;
  doc
    .fillColor('#0F172A')
    .fontSize(10)
    .font('Helvetica-Bold')
    .text('Important Rental Terms', 48, y);

  y += 16;
  doc
    .fillColor('#475569')
    .fontSize(9)
    .font('Helvetica')
    .text(
      '• Please carry a valid original driving license (for self-drive) and government-issued photo ID at pickup.',
      48,
      y,
      { width: 499 }
    )
    .text(
      '• Cancellations made before trip start can be requested directly from your DriveEase Bookings dashboard.',
      48,
      y + 16,
      { width: 499 }
    )
    .text(
      '• Support: support@driveease.in | 24/7 WhatsApp Assistance available on the DriveEase website.',
      48,
      y + 32,
      { width: 499 }
    );

  doc
    .moveTo(48, 760)
    .lineTo(547, 760)
    .strokeColor('#E2E8F0')
    .lineWidth(0.75)
    .stroke();

  doc
    .fillColor('#94A3B8')
    .fontSize(8)
    .font('Helvetica')
    .text(
      `Generated electronically by DriveEase Car Rental Platform on ${new Date().toISOString().slice(0, 10)}. No physical signature required.`,
      48,
      770,
      { align: 'center', width: 499 }
    );

  doc.end();
}

module.exports = { streamInvoicePdf };
