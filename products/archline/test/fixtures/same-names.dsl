// An Order read model and a cancel command in each of two contexts.
system Shop {
  external: stripe (payments)
}

actor Customer { auth: session }

context Sales {
  boundary Sale(orderId)

  Customer -> placeOrder(orderId: id, sku: text) in Sale(orderId)
    --[default]--> [order-placed { orderId, sku }]

  Customer -> cancel(orderId: id) in Sale(orderId)
    --[default]--> [order-cancelled { orderId }]

  readmodel Order(orderId: id) = [order-placed(orderId), order-cancelled(orderId)] => { state: text }
}

context Billing {
  boundary Invoice(orderId)

  order-placed { orderId }
    -> biller -> raiseInvoice(orderId)

  biller -> raiseInvoice(orderId: id) in Invoice(orderId)
    --[default]--> [invoice-raised { orderId }]

  Customer -> cancel(orderId: id) in Invoice(orderId)
    --[default]--> [invoice-voided { orderId }]

  readmodel Order(orderId: id) = [invoice-raised(orderId), invoice-voided(orderId)] => { amount: number }
}
