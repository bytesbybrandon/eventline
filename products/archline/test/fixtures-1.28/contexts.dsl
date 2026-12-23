// Three contexts, so the microservices topology has three services.
system Shop {
  external: stripe (payments)
}

actor Customer { auth: session }

context Orders {
  boundary Order(orderId)

  Customer -> placeOrder(orderId: id, sku: text) in Order(orderId)
    --[default]--> [order-placed { orderId, sku }]

  readmodel OrderStatus(orderId: id) = [order-placed(orderId), payment-captured(orderId), parcel-shipped(orderId)] => { state: text }
}

context Payments {
  boundary Payment(orderId)

  order-placed { orderId }
    -> charger -> capturePayment(orderId)

  charger -> capturePayment(orderId: id) in Payment(orderId)
    --[default]--> [payment-captured { orderId }]
}

context Shipping {
  boundary Parcel(orderId)

  payment-captured { orderId }
    -> packer -> shipParcel(orderId)

  packer -> shipParcel(orderId: id) in Parcel(orderId)
    --[default]--> [parcel-shipped { orderId }]
}
