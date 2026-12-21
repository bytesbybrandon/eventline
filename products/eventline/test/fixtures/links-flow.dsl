// Every diagram kind can be drawn from this model, and check() builds the containers diagram for its @link (#196).
system Shop {
  region: eu, us
}
actor Customer { auth: session }

context Cart {
  boundary Basket(cartId) @partition(shardKey="cartId")

  Customer -> addItem(cartId, sku) in Basket(cartId)
    --[default]--> [item-added { cartId, sku }]

  Customer -> checkout(cartId) in Basket(cartId)
    on [item-added*(cartId)]
    --[default]--> [order-placed { cartId }]

  readmodel CartSummary(cartId) = [item-added*(cartId)] => {
    items: count(item-added*(cartId))
  } @link(to="containers", node="view:CartSummary", label="Where the summary is stored")
}

context Shipping {
  order-placed { cartId }
    -> fulfilment-worker -> shipOrder(cartId)
}

flow PlaceOrder "a customer buys" { addItem, checkout, shipOrder }
