// contexts.dsl without the Shipping context, for model updates that orphan a grouping.
system Shop {
  external: stripe (payments)
}

actor Customer { auth: session }

context Orders {
  boundary Order(orderId)

  Customer -> placeOrder(orderId: id, sku: text) in Order(orderId)
    --[default]--> [order-placed { orderId, sku }]

  readmodel OrderStatus(orderId: id) = [order-placed(orderId), payment-captured(orderId)] => { state: text }
}

context Payments {
  boundary Payment(orderId)

  order-placed { orderId }
    -> charger -> capturePayment(orderId)

  charger -> capturePayment(orderId: id) in Payment(orderId)
    --[default]--> [payment-captured { orderId }]
}

