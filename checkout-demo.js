'use strict';
// Deliberately offline integration boundary for a DEMONSTRATION. No network.
// Real orders must be priced, verified and confirmed on a server.
(() => {
  const basePrices = Object.freeze([69, 59, 49, 79, 65, 72, 149]);
  const multipliers = Object.freeze({250: 1, 500: 1.9, 1000: 3.6});
  const grinds = new Set(['W ziarnach','Do przelewu','Do espresso','Do kawiarki']);
  function finish(order) {
    if (!order || order.currency !== 'PLN' ||
        !['automat','odbior'].includes(order.fulfillment) ||
        !Array.isArray(order.lines) || !order.lines.length ||
        order.lines.length > 200) return {ok:false, code:'INVALID_ORDER'};
    let subtotal = 0;
    for (const row of order.lines) {
      if (!row || typeof row.sku !== 'string') return {ok:false, code:'INVALID_SKU'};
      const m = /^R-([1-7])-(250|500|1000)$/.exec(row.sku);
      if (!m || !grinds.has(row.grind) || !Number.isInteger(row.quantity) ||
          row.quantity < 1 || row.quantity > 99)
        return {ok:false, code:'INVALID_LINE'};
      const expected = Math.round(basePrices[Number(m[1])-1] * multipliers[m[2]]);
      if (row.price !== expected) return {ok:false, code:'PRICE_MISMATCH'};
      subtotal += row.quantity * expected;
    }
    const shipping = order.fulfillment === 'odbior' || subtotal >= 150 ? 0 : 12;
    if (order.shipping !== shipping) return {ok:false, code:'SHIPPING_MISMATCH'};
    return {ok:true, mode:'demo', currency:'PLN', subtotal, shipping, total:subtotal+shipping};
  }
  window.RownoCheckout = Object.freeze({finish});
})();
