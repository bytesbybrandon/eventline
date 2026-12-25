system Shop {
  external: Supplier (sends prices)
}

actor Admin
actor Clerk

boundary Product(productId)

context Catalog {
  description: What the shop sells
  publishes: product-added

  Admin -> addProduct(productId) in Product(productId)
    --[default]--> [product-added { productId }]

  Admin -> retireProduct(productId) in Product(productId)
    --[default]--> [product-retired { productId }]

  readmodel Products(productId) = [product-added*(productId)] => { productId }
}

context Stock {
  description: How many there are, and where

  readmodel StockedProducts(productId) = [product-added*(productId)] => { productId }

  Clerk -> countStock(productId) from [Catalog.Products(productId)]
    on [product-added(productId)]
    --[default]--> [stock-counted { productId }]

  product-added { productId } -> stock-worker -> countStock(productId)

  stock-counted { productId } -> retire-worker -> retireProduct(productId)

  Clerk -> recount(productId)
    on [product-retired(productId)]
    --[default]--> [stock-recounted { productId }]

  event stock-alerted { productId }
}

context Catalog {
  role: adapter
}

Admin -> audit(productId)
  --[default]--> [audited { productId }]
