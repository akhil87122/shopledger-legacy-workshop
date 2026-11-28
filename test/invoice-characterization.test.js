var test = require('node:test');
var assert = require('node:assert/strict');

var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function orderWith(items, coupon) {
  return {
    id: 1,
    customer: 'In-memory customer',
    items: items,
    coupon: coupon || ''
  };
}

test('invoice figures match the billed pricing totals for HSN-taxed discounted items', function () {
  var order = orderWith([{
    id: 1,
    sku: 'RICE-1',
    name: 'Rice',
    hsn: '1006',
    price: 640,
    qty: 1
  }], 'SAVE10');

  var billed = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual(
    {
      discount: printed.discount,
      tax: printed.tax,
      cgst: printed.cgst,
      sgst: printed.sgst,
      total: printed.total
    },
    {
      discount: billed.discount,
      tax: billed.tax,
      cgst: billed.cgst,
      sgst: billed.sgst,
      total: billed.total
    }
  );
});

test('invoice uses the HSN GST slab when the line has no gstRate', function () {
  var order = orderWith([{
    id: 1,
    sku: 'RICE-1',
    name: 'Rice',
    hsn: '1006',
    price: 640,
    qty: 1
  }]);

  var billed = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual(
    {
      tax: billed.tax,
      cgst: billed.cgst,
      sgst: billed.sgst,
      total: billed.total,
      lineGstPercent: billed.lines[0].gstPercent
    },
    { tax: 32, cgst: 16, sgst: 16, total: 672, lineGstPercent: 5 }
  );
  assert.deepEqual(
    {
      tax: printed.tax,
      cgst: printed.cgst,
      sgst: printed.sgst,
      total: printed.total,
      lineGstPercent: printed.rows[0].gstPercent
    },
    { tax: 32, cgst: 16, sgst: 16, total: 672, lineGstPercent: 5 }
  );
});

test('invoice applies SAVE10 before GST, matching billed totals', function () {
  var order = orderWith([{
    id: 1,
    sku: 'RICE-1',
    name: 'Rice',
    hsn: '1006',
    price: 640,
    qty: 1
  }], 'SAVE10');

  var billed = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual(
    { discount: billed.discount, tax: billed.tax, total: billed.total },
    { discount: 64, tax: 28.8, total: 604.8 }
  );
  assert.deepEqual(
    { discount: printed.discount, tax: printed.tax, total: printed.total },
    { discount: 64, tax: 28.8, total: 604.8 }
  );
});

test('invoice applies the configured SAVE10 maximum discount', function () {
  var order = orderWith([{
    id: 1,
    sku: 'RICE-BULK',
    name: 'Rice',
    hsn: '1006',
    price: 2000,
    qty: 1
  }], 'SAVE10');

  var billed = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);

  assert.equal(billed.discount, 150);
  assert.equal(printed.discount, 150);
  assert.equal(billed.total, 1942.5);
  assert.equal(printed.total, 1942.5);
});

test('rendered invoice shows the billed total without a reconciliation warning', function () {
  var order = orderWith([{
    id: 1,
    sku: 'RICE-1',
    name: 'Rice',
    hsn: '1006',
    price: 640,
    qty: 1
  }]);
  order.total = 672;

  var html = invoice.render(order);

  assert.match(html, /Invoice Total<\/td><td class="r">₹672\.00<\/td>/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice:/);
});
