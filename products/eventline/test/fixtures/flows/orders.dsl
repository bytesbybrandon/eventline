actor Customer

context Shop {
  publishes: order-placed

  Customer -> addItem(cartId, sku)
    --[default]--> [item-added { cartId, sku }]

  readmodel Cart(cartId) = [item-added*(cartId)] => { sku }

  Customer -> checkout(cartId)
    from [Cart(cartId)]
    --[default]--> [order-placed { cartId }]

  readmodel OrdersToCharge(cartId) = [order-placed*(cartId)] => { cartId }
}

// Placing an order, end to end, across Shop and Billing
flow PlaceOrder "A customer buys what is in their cart"
  {
    addItem, checkout, // the customer's part
    ChargeOrders,
    chargeCard,
    sendReceipt,
  }
