system Shop {
  event-naming: kebab
}

actor Shopper { auth: session }
actor Clerk { auth: session }
actor Manager { auth: session }

context Catalog {
  description: What the shop sells
  publishes: product-added

  boundary Product(productId)

  Shopper -> addProduct(productId: id, note: text) in Product(productId)
    @trigger(type=ui, name="ProductPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [product-added { productId, note }]

  Shopper -> changeProduct(productId: id, note: text) in Product(productId)
    @trigger(type=ui, name="ProductPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [product-changed { productId, note }]

  Shopper -> checkProduct(productId: id, note: text) in Product(productId)
    @trigger(type=ui, name="ProductPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [product-checked { productId, note }]

  Shopper -> removeProduct(productId: id, note: text) in Product(productId)
    @trigger(type=ui, name="ProductPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [product-removed { productId, note }]

  readmodel CurrentProducts(productId: id) = [product-added*(productId), product-changed*(productId), product-checked*(productId), product-removed*(productId)] => { productId: id, note: text }

  boundary Price(priceId)

  Clerk -> addPrice(priceId: id, note: text) in Price(priceId)
    @trigger(type=ui, name="PricePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [price-added { priceId, note }]

  Clerk -> changePrice(priceId: id, note: text) in Price(priceId)
    @trigger(type=ui, name="PricePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [price-changed { priceId, note }]

  Clerk -> checkPrice(priceId: id, note: text) in Price(priceId)
    @trigger(type=ui, name="PricePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [price-checked { priceId, note }]

  Clerk -> removePrice(priceId: id, note: text) in Price(priceId)
    @trigger(type=ui, name="PricePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [price-removed { priceId, note }]

  readmodel CurrentPrices(priceId: id) = [price-added*(priceId), price-changed*(priceId), price-checked*(priceId), price-removed*(priceId)] => { priceId: id, note: text }

  boundary Photo(photoId)

  Manager -> addPhoto(photoId: id, note: text) in Photo(photoId)
    @trigger(type=ui, name="PhotoPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [photo-added { photoId, note }]

  Manager -> changePhoto(photoId: id, note: text) in Photo(photoId)
    @trigger(type=ui, name="PhotoPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [photo-changed { photoId, note }]

  Manager -> checkPhoto(photoId: id, note: text) in Photo(photoId)
    @trigger(type=ui, name="PhotoPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [photo-checked { photoId, note }]

  Manager -> removePhoto(photoId: id, note: text) in Photo(photoId)
    @trigger(type=ui, name="PhotoPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [photo-removed { photoId, note }]

  readmodel CurrentPhotos(photoId: id) = [photo-added*(photoId), photo-changed*(photoId), photo-checked*(photoId), photo-removed*(photoId)] => { photoId: id, note: text }

  supplier-order-added { supplierOrderId }
    -> catalog-supplier-order-worker -> addProduct(productId)
}

context Stock {
  description: How many there are, and where
  publishes: stock-count-added

  boundary StockItem(stockItemId)

  Clerk -> addStockItem(stockItemId: id, note: text) in StockItem(stockItemId)
    @trigger(type=ui, name="StockItemPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [stock-item-added { stockItemId, note }]

  Clerk -> changeStockItem(stockItemId: id, note: text) in StockItem(stockItemId)
    @trigger(type=ui, name="StockItemPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [stock-item-changed { stockItemId, note }]

  Clerk -> checkStockItem(stockItemId: id, note: text) in StockItem(stockItemId)
    @trigger(type=ui, name="StockItemPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [stock-item-checked { stockItemId, note }]

  Clerk -> removeStockItem(stockItemId: id, note: text) in StockItem(stockItemId)
    @trigger(type=ui, name="StockItemPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [stock-item-removed { stockItemId, note }]

  readmodel CurrentStockItems(stockItemId: id) = [stock-item-added*(stockItemId), stock-item-changed*(stockItemId), stock-item-checked*(stockItemId), stock-item-removed*(stockItemId)] => { stockItemId: id, note: text }

  boundary Bin(binId)

  Manager -> addBin(binId: id, note: text) in Bin(binId)
    @trigger(type=ui, name="BinPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [bin-added { binId, note }]

  Manager -> changeBin(binId: id, note: text) in Bin(binId)
    @trigger(type=ui, name="BinPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [bin-changed { binId, note }]

  Manager -> checkBin(binId: id, note: text) in Bin(binId)
    @trigger(type=ui, name="BinPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [bin-checked { binId, note }]

  Manager -> removeBin(binId: id, note: text) in Bin(binId)
    @trigger(type=ui, name="BinPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [bin-removed { binId, note }]

  readmodel CurrentBins(binId: id) = [bin-added*(binId), bin-changed*(binId), bin-checked*(binId), bin-removed*(binId)] => { binId: id, note: text }

  boundary StockCount(stockCountId)

  Shopper -> addStockCount(stockCountId: id, note: text) in StockCount(stockCountId)
    @trigger(type=ui, name="StockCountPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [stock-count-added { stockCountId, note }]

  Shopper -> changeStockCount(stockCountId: id, note: text) in StockCount(stockCountId)
    @trigger(type=ui, name="StockCountPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [stock-count-changed { stockCountId, note }]

  Shopper -> checkStockCount(stockCountId: id, note: text) in StockCount(stockCountId)
    @trigger(type=ui, name="StockCountPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [stock-count-checked { stockCountId, note }]

  Shopper -> removeStockCount(stockCountId: id, note: text) in StockCount(stockCountId)
    @trigger(type=ui, name="StockCountPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [stock-count-removed { stockCountId, note }]

  readmodel CurrentStockCounts(stockCountId: id) = [stock-count-added*(stockCountId), stock-count-changed*(stockCountId), stock-count-checked*(stockCountId), stock-count-removed*(stockCountId)] => { stockCountId: id, note: text }

  product-added { productId }
    -> stock-product-worker -> addStockItem(stockItemId)

  order-added { orderId }
    -> stock-order-worker -> addBin(binId)
}

context Orders {
  description: What people buy
  publishes: order-added

  boundary Order(orderId)

  Manager -> addOrder(orderId: id, note: text) in Order(orderId)
    @trigger(type=ui, name="OrderPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [order-added { orderId, note }]

  Manager -> changeOrder(orderId: id, note: text) in Order(orderId)
    @trigger(type=ui, name="OrderPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [order-changed { orderId, note }]

  Manager -> checkOrder(orderId: id, note: text) in Order(orderId)
    @trigger(type=ui, name="OrderPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [order-checked { orderId, note }]

  Manager -> removeOrder(orderId: id, note: text) in Order(orderId)
    @trigger(type=ui, name="OrderPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [order-removed { orderId, note }]

  readmodel CurrentOrders(orderId: id) = [order-added*(orderId), order-changed*(orderId), order-checked*(orderId), order-removed*(orderId)] => { orderId: id, note: text }

  boundary OrderLine(orderLineId)

  Shopper -> addOrderLine(orderLineId: id, note: text) in OrderLine(orderLineId)
    @trigger(type=ui, name="OrderLinePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [order-line-added { orderLineId, note }]

  Shopper -> changeOrderLine(orderLineId: id, note: text) in OrderLine(orderLineId)
    @trigger(type=ui, name="OrderLinePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [order-line-changed { orderLineId, note }]

  Shopper -> checkOrderLine(orderLineId: id, note: text) in OrderLine(orderLineId)
    @trigger(type=ui, name="OrderLinePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [order-line-checked { orderLineId, note }]

  Shopper -> removeOrderLine(orderLineId: id, note: text) in OrderLine(orderLineId)
    @trigger(type=ui, name="OrderLinePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [order-line-removed { orderLineId, note }]

  readmodel CurrentOrderLines(orderLineId: id) = [order-line-added*(orderLineId), order-line-changed*(orderLineId), order-line-checked*(orderLineId), order-line-removed*(orderLineId)] => { orderLineId: id, note: text }

  boundary Basket(basketId)

  Clerk -> addBasket(basketId: id, note: text) in Basket(basketId)
    @trigger(type=ui, name="BasketPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [basket-added { basketId, note }]

  Clerk -> changeBasket(basketId: id, note: text) in Basket(basketId)
    @trigger(type=ui, name="BasketPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [basket-changed { basketId, note }]

  Clerk -> checkBasket(basketId: id, note: text) in Basket(basketId)
    @trigger(type=ui, name="BasketPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [basket-checked { basketId, note }]

  Clerk -> removeBasket(basketId: id, note: text) in Basket(basketId)
    @trigger(type=ui, name="BasketPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [basket-removed { basketId, note }]

  readmodel CurrentBaskets(basketId: id) = [basket-added*(basketId), basket-changed*(basketId), basket-checked*(basketId), basket-removed*(basketId)] => { basketId: id, note: text }

  payment-added { paymentId }
    -> orders-payment-worker -> addOrder(orderId)
}

context Payments {
  description: Money coming in
  publishes: payment-added, refund-added, card-added

  boundary Payment(paymentId)

  Shopper -> addPayment(paymentId: id, note: text) in Payment(paymentId)
    @trigger(type=ui, name="PaymentPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [payment-added { paymentId, note }]

  Shopper -> changePayment(paymentId: id, note: text) in Payment(paymentId)
    @trigger(type=ui, name="PaymentPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [payment-changed { paymentId, note }]

  Shopper -> checkPayment(paymentId: id, note: text) in Payment(paymentId)
    @trigger(type=ui, name="PaymentPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [payment-checked { paymentId, note }]

  Shopper -> removePayment(paymentId: id, note: text) in Payment(paymentId)
    @trigger(type=ui, name="PaymentPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [payment-removed { paymentId, note }]

  readmodel CurrentPayments(paymentId: id) = [payment-added*(paymentId), payment-changed*(paymentId), payment-checked*(paymentId), payment-removed*(paymentId)] => { paymentId: id, note: text }

  boundary Refund(refundId)

  Clerk -> addRefund(refundId: id, note: text) in Refund(refundId)
    @trigger(type=ui, name="RefundPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [refund-added { refundId, note }]

  Clerk -> changeRefund(refundId: id, note: text) in Refund(refundId)
    @trigger(type=ui, name="RefundPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [refund-changed { refundId, note }]

  Clerk -> checkRefund(refundId: id, note: text) in Refund(refundId)
    @trigger(type=ui, name="RefundPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [refund-checked { refundId, note }]

  Clerk -> removeRefund(refundId: id, note: text) in Refund(refundId)
    @trigger(type=ui, name="RefundPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [refund-removed { refundId, note }]

  readmodel CurrentRefunds(refundId: id) = [refund-added*(refundId), refund-changed*(refundId), refund-checked*(refundId), refund-removed*(refundId)] => { refundId: id, note: text }

  boundary Card(cardId)

  Manager -> addCard(cardId: id, note: text) in Card(cardId)
    @trigger(type=ui, name="CardPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [card-added { cardId, note }]

  Manager -> changeCard(cardId: id, note: text) in Card(cardId)
    @trigger(type=ui, name="CardPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [card-changed { cardId, note }]

  Manager -> checkCard(cardId: id, note: text) in Card(cardId)
    @trigger(type=ui, name="CardPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [card-checked { cardId, note }]

  Manager -> removeCard(cardId: id, note: text) in Card(cardId)
    @trigger(type=ui, name="CardPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [card-removed { cardId, note }]

  readmodel CurrentCards(cardId: id) = [card-added*(cardId), card-changed*(cardId), card-checked*(cardId), card-removed*(cardId)] => { cardId: id, note: text }

  return-request-added { returnRequestId }
    -> payments-return-request-worker -> addPayment(paymentId)
}

context Billing {
  description: Invoices and tax
  publishes: invoice-added, credit-note-added

  boundary Invoice(invoiceId)

  Clerk -> addInvoice(invoiceId: id, note: text) in Invoice(invoiceId)
    @trigger(type=ui, name="InvoicePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [invoice-added { invoiceId, note }]

  Clerk -> changeInvoice(invoiceId: id, note: text) in Invoice(invoiceId)
    @trigger(type=ui, name="InvoicePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [invoice-changed { invoiceId, note }]

  Clerk -> checkInvoice(invoiceId: id, note: text) in Invoice(invoiceId)
    @trigger(type=ui, name="InvoicePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [invoice-checked { invoiceId, note }]

  Clerk -> removeInvoice(invoiceId: id, note: text) in Invoice(invoiceId)
    @trigger(type=ui, name="InvoicePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [invoice-removed { invoiceId, note }]

  readmodel CurrentInvoices(invoiceId: id) = [invoice-added*(invoiceId), invoice-changed*(invoiceId), invoice-checked*(invoiceId), invoice-removed*(invoiceId)] => { invoiceId: id, note: text }

  boundary TaxRate(taxRateId)

  Manager -> addTaxRate(taxRateId: id, note: text) in TaxRate(taxRateId)
    @trigger(type=ui, name="TaxRatePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [tax-rate-added { taxRateId, note }]

  Manager -> changeTaxRate(taxRateId: id, note: text) in TaxRate(taxRateId)
    @trigger(type=ui, name="TaxRatePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [tax-rate-changed { taxRateId, note }]

  Manager -> checkTaxRate(taxRateId: id, note: text) in TaxRate(taxRateId)
    @trigger(type=ui, name="TaxRatePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [tax-rate-checked { taxRateId, note }]

  Manager -> removeTaxRate(taxRateId: id, note: text) in TaxRate(taxRateId)
    @trigger(type=ui, name="TaxRatePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [tax-rate-removed { taxRateId, note }]

  readmodel CurrentTaxRates(taxRateId: id) = [tax-rate-added*(taxRateId), tax-rate-changed*(taxRateId), tax-rate-checked*(taxRateId), tax-rate-removed*(taxRateId)] => { taxRateId: id, note: text }

  boundary CreditNote(creditNoteId)

  Shopper -> addCreditNote(creditNoteId: id, note: text) in CreditNote(creditNoteId)
    @trigger(type=ui, name="CreditNotePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [credit-note-added { creditNoteId, note }]

  Shopper -> changeCreditNote(creditNoteId: id, note: text) in CreditNote(creditNoteId)
    @trigger(type=ui, name="CreditNotePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [credit-note-changed { creditNoteId, note }]

  Shopper -> checkCreditNote(creditNoteId: id, note: text) in CreditNote(creditNoteId)
    @trigger(type=ui, name="CreditNotePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [credit-note-checked { creditNoteId, note }]

  Shopper -> removeCreditNote(creditNoteId: id, note: text) in CreditNote(creditNoteId)
    @trigger(type=ui, name="CreditNotePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [credit-note-removed { creditNoteId, note }]

  readmodel CurrentCreditNotes(creditNoteId: id) = [credit-note-added*(creditNoteId), credit-note-changed*(creditNoteId), credit-note-checked*(creditNoteId), credit-note-removed*(creditNoteId)] => { creditNoteId: id, note: text }

  order-added { orderId }
    -> billing-order-worker -> addInvoice(invoiceId)

  refund-added { refundId }
    -> billing-refund-worker -> addTaxRate(taxRateId)
}

context Shipping {
  description: Getting orders to people
  publishes: shipment-added, parcel-added

  boundary Shipment(shipmentId)

  Manager -> addShipment(shipmentId: id, note: text) in Shipment(shipmentId)
    @trigger(type=ui, name="ShipmentPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [shipment-added { shipmentId, note }]

  Manager -> changeShipment(shipmentId: id, note: text) in Shipment(shipmentId)
    @trigger(type=ui, name="ShipmentPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [shipment-changed { shipmentId, note }]

  Manager -> checkShipment(shipmentId: id, note: text) in Shipment(shipmentId)
    @trigger(type=ui, name="ShipmentPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [shipment-checked { shipmentId, note }]

  Manager -> removeShipment(shipmentId: id, note: text) in Shipment(shipmentId)
    @trigger(type=ui, name="ShipmentPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [shipment-removed { shipmentId, note }]

  readmodel CurrentShipments(shipmentId: id) = [shipment-added*(shipmentId), shipment-changed*(shipmentId), shipment-checked*(shipmentId), shipment-removed*(shipmentId)] => { shipmentId: id, note: text }

  boundary Parcel(parcelId)

  Shopper -> addParcel(parcelId: id, note: text) in Parcel(parcelId)
    @trigger(type=ui, name="ParcelPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [parcel-added { parcelId, note }]

  Shopper -> changeParcel(parcelId: id, note: text) in Parcel(parcelId)
    @trigger(type=ui, name="ParcelPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [parcel-changed { parcelId, note }]

  Shopper -> checkParcel(parcelId: id, note: text) in Parcel(parcelId)
    @trigger(type=ui, name="ParcelPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [parcel-checked { parcelId, note }]

  Shopper -> removeParcel(parcelId: id, note: text) in Parcel(parcelId)
    @trigger(type=ui, name="ParcelPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [parcel-removed { parcelId, note }]

  readmodel CurrentParcels(parcelId: id) = [parcel-added*(parcelId), parcel-changed*(parcelId), parcel-checked*(parcelId), parcel-removed*(parcelId)] => { parcelId: id, note: text }

  boundary Carrier(carrierId)

  Clerk -> addCarrier(carrierId: id, note: text) in Carrier(carrierId)
    @trigger(type=ui, name="CarrierPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [carrier-added { carrierId, note }]

  Clerk -> changeCarrier(carrierId: id, note: text) in Carrier(carrierId)
    @trigger(type=ui, name="CarrierPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [carrier-changed { carrierId, note }]

  Clerk -> checkCarrier(carrierId: id, note: text) in Carrier(carrierId)
    @trigger(type=ui, name="CarrierPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [carrier-checked { carrierId, note }]

  Clerk -> removeCarrier(carrierId: id, note: text) in Carrier(carrierId)
    @trigger(type=ui, name="CarrierPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [carrier-removed { carrierId, note }]

  readmodel CurrentCarriers(carrierId: id) = [carrier-added*(carrierId), carrier-changed*(carrierId), carrier-checked*(carrierId), carrier-removed*(carrierId)] => { carrierId: id, note: text }

  pick-list-added { pickListId }
    -> shipping-pick-list-worker -> addShipment(shipmentId)
}

context Returns {
  description: What comes back
  publishes: return-request-added

  boundary ReturnRequest(returnRequestId)

  Shopper -> addReturnRequest(returnRequestId: id, note: text) in ReturnRequest(returnRequestId)
    @trigger(type=ui, name="ReturnRequestPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [return-request-added { returnRequestId, note }]

  Shopper -> changeReturnRequest(returnRequestId: id, note: text) in ReturnRequest(returnRequestId)
    @trigger(type=ui, name="ReturnRequestPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [return-request-changed { returnRequestId, note }]

  Shopper -> checkReturnRequest(returnRequestId: id, note: text) in ReturnRequest(returnRequestId)
    @trigger(type=ui, name="ReturnRequestPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [return-request-checked { returnRequestId, note }]

  Shopper -> removeReturnRequest(returnRequestId: id, note: text) in ReturnRequest(returnRequestId)
    @trigger(type=ui, name="ReturnRequestPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [return-request-removed { returnRequestId, note }]

  readmodel CurrentReturnRequests(returnRequestId: id) = [return-request-added*(returnRequestId), return-request-changed*(returnRequestId), return-request-checked*(returnRequestId), return-request-removed*(returnRequestId)] => { returnRequestId: id, note: text }

  boundary Inspection(inspectionId)

  Clerk -> addInspection(inspectionId: id, note: text) in Inspection(inspectionId)
    @trigger(type=ui, name="InspectionPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [inspection-added { inspectionId, note }]

  Clerk -> changeInspection(inspectionId: id, note: text) in Inspection(inspectionId)
    @trigger(type=ui, name="InspectionPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [inspection-changed { inspectionId, note }]

  Clerk -> checkInspection(inspectionId: id, note: text) in Inspection(inspectionId)
    @trigger(type=ui, name="InspectionPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [inspection-checked { inspectionId, note }]

  Clerk -> removeInspection(inspectionId: id, note: text) in Inspection(inspectionId)
    @trigger(type=ui, name="InspectionPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [inspection-removed { inspectionId, note }]

  readmodel CurrentInspections(inspectionId: id) = [inspection-added*(inspectionId), inspection-changed*(inspectionId), inspection-checked*(inspectionId), inspection-removed*(inspectionId)] => { inspectionId: id, note: text }

  boundary ReturnLabel(returnLabelId)

  Manager -> addReturnLabel(returnLabelId: id, note: text) in ReturnLabel(returnLabelId)
    @trigger(type=ui, name="ReturnLabelPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [return-label-added { returnLabelId, note }]

  Manager -> changeReturnLabel(returnLabelId: id, note: text) in ReturnLabel(returnLabelId)
    @trigger(type=ui, name="ReturnLabelPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [return-label-changed { returnLabelId, note }]

  Manager -> checkReturnLabel(returnLabelId: id, note: text) in ReturnLabel(returnLabelId)
    @trigger(type=ui, name="ReturnLabelPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [return-label-checked { returnLabelId, note }]

  Manager -> removeReturnLabel(returnLabelId: id, note: text) in ReturnLabel(returnLabelId)
    @trigger(type=ui, name="ReturnLabelPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [return-label-removed { returnLabelId, note }]

  readmodel CurrentReturnLabels(returnLabelId: id) = [return-label-added*(returnLabelId), return-label-changed*(returnLabelId), return-label-checked*(returnLabelId), return-label-removed*(returnLabelId)] => { returnLabelId: id, note: text }

  complaint-added { complaintId }
    -> returns-complaint-worker -> addReturnRequest(returnRequestId)
}

context Customers {
  description: Who buys
  publishes: consent-added

  boundary Profile(profileId)

  Clerk -> addProfile(profileId: id, note: text) in Profile(profileId)
    @trigger(type=ui, name="ProfilePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [profile-added { profileId, note }]

  Clerk -> changeProfile(profileId: id, note: text) in Profile(profileId)
    @trigger(type=ui, name="ProfilePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [profile-changed { profileId, note }]

  Clerk -> checkProfile(profileId: id, note: text) in Profile(profileId)
    @trigger(type=ui, name="ProfilePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [profile-checked { profileId, note }]

  Clerk -> removeProfile(profileId: id, note: text) in Profile(profileId)
    @trigger(type=ui, name="ProfilePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [profile-removed { profileId, note }]

  readmodel CurrentProfiles(profileId: id) = [profile-added*(profileId), profile-changed*(profileId), profile-checked*(profileId), profile-removed*(profileId)] => { profileId: id, note: text }

  boundary Address(addressId)

  Manager -> addAddress(addressId: id, note: text) in Address(addressId)
    @trigger(type=ui, name="AddressPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [address-added { addressId, note }]

  Manager -> changeAddress(addressId: id, note: text) in Address(addressId)
    @trigger(type=ui, name="AddressPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [address-changed { addressId, note }]

  Manager -> checkAddress(addressId: id, note: text) in Address(addressId)
    @trigger(type=ui, name="AddressPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [address-checked { addressId, note }]

  Manager -> removeAddress(addressId: id, note: text) in Address(addressId)
    @trigger(type=ui, name="AddressPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [address-removed { addressId, note }]

  readmodel CurrentAddresss(addressId: id) = [address-added*(addressId), address-changed*(addressId), address-checked*(addressId), address-removed*(addressId)] => { addressId: id, note: text }

  boundary Consent(consentId)

  Shopper -> addConsent(consentId: id, note: text) in Consent(consentId)
    @trigger(type=ui, name="ConsentPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [consent-added { consentId, note }]

  Shopper -> changeConsent(consentId: id, note: text) in Consent(consentId)
    @trigger(type=ui, name="ConsentPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [consent-changed { consentId, note }]

  Shopper -> checkConsent(consentId: id, note: text) in Consent(consentId)
    @trigger(type=ui, name="ConsentPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [consent-checked { consentId, note }]

  Shopper -> removeConsent(consentId: id, note: text) in Consent(consentId)
    @trigger(type=ui, name="ConsentPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [consent-removed { consentId, note }]

  readmodel CurrentConsents(consentId: id) = [consent-added*(consentId), consent-changed*(consentId), consent-checked*(consentId), consent-removed*(consentId)] => { consentId: id, note: text }
}

context Support {
  description: Questions and complaints
  publishes: ticket-added, complaint-added

  boundary Ticket(ticketId)

  Manager -> addTicket(ticketId: id, note: text) in Ticket(ticketId)
    @trigger(type=ui, name="TicketPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [ticket-added { ticketId, note }]

  Manager -> changeTicket(ticketId: id, note: text) in Ticket(ticketId)
    @trigger(type=ui, name="TicketPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [ticket-changed { ticketId, note }]

  Manager -> checkTicket(ticketId: id, note: text) in Ticket(ticketId)
    @trigger(type=ui, name="TicketPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [ticket-checked { ticketId, note }]

  Manager -> removeTicket(ticketId: id, note: text) in Ticket(ticketId)
    @trigger(type=ui, name="TicketPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [ticket-removed { ticketId, note }]

  readmodel CurrentTickets(ticketId: id) = [ticket-added*(ticketId), ticket-changed*(ticketId), ticket-checked*(ticketId), ticket-removed*(ticketId)] => { ticketId: id, note: text }

  boundary Answer(answerId)

  Shopper -> addAnswer(answerId: id, note: text) in Answer(answerId)
    @trigger(type=ui, name="AnswerPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [answer-added { answerId, note }]

  Shopper -> changeAnswer(answerId: id, note: text) in Answer(answerId)
    @trigger(type=ui, name="AnswerPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [answer-changed { answerId, note }]

  Shopper -> checkAnswer(answerId: id, note: text) in Answer(answerId)
    @trigger(type=ui, name="AnswerPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [answer-checked { answerId, note }]

  Shopper -> removeAnswer(answerId: id, note: text) in Answer(answerId)
    @trigger(type=ui, name="AnswerPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [answer-removed { answerId, note }]

  readmodel CurrentAnswers(answerId: id) = [answer-added*(answerId), answer-changed*(answerId), answer-checked*(answerId), answer-removed*(answerId)] => { answerId: id, note: text }

  boundary Complaint(complaintId)

  Clerk -> addComplaint(complaintId: id, note: text) in Complaint(complaintId)
    @trigger(type=ui, name="ComplaintPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [complaint-added { complaintId, note }]

  Clerk -> changeComplaint(complaintId: id, note: text) in Complaint(complaintId)
    @trigger(type=ui, name="ComplaintPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [complaint-changed { complaintId, note }]

  Clerk -> checkComplaint(complaintId: id, note: text) in Complaint(complaintId)
    @trigger(type=ui, name="ComplaintPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [complaint-checked { complaintId, note }]

  Clerk -> removeComplaint(complaintId: id, note: text) in Complaint(complaintId)
    @trigger(type=ui, name="ComplaintPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [complaint-removed { complaintId, note }]

  readmodel CurrentComplaints(complaintId: id) = [complaint-added*(complaintId), complaint-changed*(complaintId), complaint-checked*(complaintId), complaint-removed*(complaintId)] => { complaintId: id, note: text }

  shipment-added { shipmentId }
    -> support-shipment-worker -> addTicket(ticketId)
}

context Reviews {
  description: What people think of it
  publishes: review-added, rating-added

  boundary Review(reviewId)

  Shopper -> addReview(reviewId: id, note: text) in Review(reviewId)
    @trigger(type=ui, name="ReviewPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [review-added { reviewId, note }]

  Shopper -> changeReview(reviewId: id, note: text) in Review(reviewId)
    @trigger(type=ui, name="ReviewPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [review-changed { reviewId, note }]

  Shopper -> checkReview(reviewId: id, note: text) in Review(reviewId)
    @trigger(type=ui, name="ReviewPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [review-checked { reviewId, note }]

  Shopper -> removeReview(reviewId: id, note: text) in Review(reviewId)
    @trigger(type=ui, name="ReviewPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [review-removed { reviewId, note }]

  readmodel CurrentReviews(reviewId: id) = [review-added*(reviewId), review-changed*(reviewId), review-checked*(reviewId), review-removed*(reviewId)] => { reviewId: id, note: text }

  boundary Rating(ratingId)

  Clerk -> addRating(ratingId: id, note: text) in Rating(ratingId)
    @trigger(type=ui, name="RatingPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [rating-added { ratingId, note }]

  Clerk -> changeRating(ratingId: id, note: text) in Rating(ratingId)
    @trigger(type=ui, name="RatingPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [rating-changed { ratingId, note }]

  Clerk -> checkRating(ratingId: id, note: text) in Rating(ratingId)
    @trigger(type=ui, name="RatingPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [rating-checked { ratingId, note }]

  Clerk -> removeRating(ratingId: id, note: text) in Rating(ratingId)
    @trigger(type=ui, name="RatingPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [rating-removed { ratingId, note }]

  readmodel CurrentRatings(ratingId: id) = [rating-added*(ratingId), rating-changed*(ratingId), rating-checked*(ratingId), rating-removed*(ratingId)] => { ratingId: id, note: text }

  boundary Question(questionId)

  Manager -> addQuestion(questionId: id, note: text) in Question(questionId)
    @trigger(type=ui, name="QuestionPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [question-added { questionId, note }]

  Manager -> changeQuestion(questionId: id, note: text) in Question(questionId)
    @trigger(type=ui, name="QuestionPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [question-changed { questionId, note }]

  Manager -> checkQuestion(questionId: id, note: text) in Question(questionId)
    @trigger(type=ui, name="QuestionPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [question-checked { questionId, note }]

  Manager -> removeQuestion(questionId: id, note: text) in Question(questionId)
    @trigger(type=ui, name="QuestionPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [question-removed { questionId, note }]

  readmodel CurrentQuestions(questionId: id) = [question-added*(questionId), question-changed*(questionId), question-checked*(questionId), question-removed*(questionId)] => { questionId: id, note: text }

  parcel-added { parcelId }
    -> reviews-parcel-worker -> addReview(reviewId)
}

context Marketing {
  description: Bringing people in
  publishes: coupon-added

  boundary Campaign(campaignId)

  Clerk -> addCampaign(campaignId: id, note: text) in Campaign(campaignId)
    @trigger(type=ui, name="CampaignPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [campaign-added { campaignId, note }]

  Clerk -> changeCampaign(campaignId: id, note: text) in Campaign(campaignId)
    @trigger(type=ui, name="CampaignPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [campaign-changed { campaignId, note }]

  Clerk -> checkCampaign(campaignId: id, note: text) in Campaign(campaignId)
    @trigger(type=ui, name="CampaignPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [campaign-checked { campaignId, note }]

  Clerk -> removeCampaign(campaignId: id, note: text) in Campaign(campaignId)
    @trigger(type=ui, name="CampaignPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [campaign-removed { campaignId, note }]

  readmodel CurrentCampaigns(campaignId: id) = [campaign-added*(campaignId), campaign-changed*(campaignId), campaign-checked*(campaignId), campaign-removed*(campaignId)] => { campaignId: id, note: text }

  boundary Coupon(couponId)

  Manager -> addCoupon(couponId: id, note: text) in Coupon(couponId)
    @trigger(type=ui, name="CouponPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [coupon-added { couponId, note }]

  Manager -> changeCoupon(couponId: id, note: text) in Coupon(couponId)
    @trigger(type=ui, name="CouponPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [coupon-changed { couponId, note }]

  Manager -> checkCoupon(couponId: id, note: text) in Coupon(couponId)
    @trigger(type=ui, name="CouponPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [coupon-checked { couponId, note }]

  Manager -> removeCoupon(couponId: id, note: text) in Coupon(couponId)
    @trigger(type=ui, name="CouponPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [coupon-removed { couponId, note }]

  readmodel CurrentCoupons(couponId: id) = [coupon-added*(couponId), coupon-changed*(couponId), coupon-checked*(couponId), coupon-removed*(couponId)] => { couponId: id, note: text }

  boundary Audience(audienceId)

  Shopper -> addAudience(audienceId: id, note: text) in Audience(audienceId)
    @trigger(type=ui, name="AudiencePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [audience-added { audienceId, note }]

  Shopper -> changeAudience(audienceId: id, note: text) in Audience(audienceId)
    @trigger(type=ui, name="AudiencePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [audience-changed { audienceId, note }]

  Shopper -> checkAudience(audienceId: id, note: text) in Audience(audienceId)
    @trigger(type=ui, name="AudiencePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [audience-checked { audienceId, note }]

  Shopper -> removeAudience(audienceId: id, note: text) in Audience(audienceId)
    @trigger(type=ui, name="AudiencePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [audience-removed { audienceId, note }]

  readmodel CurrentAudiences(audienceId: id) = [audience-added*(audienceId), audience-changed*(audienceId), audience-checked*(audienceId), audience-removed*(audienceId)] => { audienceId: id, note: text }

  consent-added { consentId }
    -> marketing-consent-worker -> addCampaign(campaignId)
}

context Loyalty {
  description: Rewards for coming back

  boundary Reward(rewardId)

  Manager -> addReward(rewardId: id, note: text) in Reward(rewardId)
    @trigger(type=ui, name="RewardPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [reward-added { rewardId, note }]

  Manager -> changeReward(rewardId: id, note: text) in Reward(rewardId)
    @trigger(type=ui, name="RewardPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [reward-changed { rewardId, note }]

  Manager -> checkReward(rewardId: id, note: text) in Reward(rewardId)
    @trigger(type=ui, name="RewardPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [reward-checked { rewardId, note }]

  Manager -> removeReward(rewardId: id, note: text) in Reward(rewardId)
    @trigger(type=ui, name="RewardPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [reward-removed { rewardId, note }]

  readmodel CurrentRewards(rewardId: id) = [reward-added*(rewardId), reward-changed*(rewardId), reward-checked*(rewardId), reward-removed*(rewardId)] => { rewardId: id, note: text }

  boundary PointsAccount(pointsAccountId)

  Shopper -> addPointsAccount(pointsAccountId: id, note: text) in PointsAccount(pointsAccountId)
    @trigger(type=ui, name="PointsAccountPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [points-account-added { pointsAccountId, note }]

  Shopper -> changePointsAccount(pointsAccountId: id, note: text) in PointsAccount(pointsAccountId)
    @trigger(type=ui, name="PointsAccountPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [points-account-changed { pointsAccountId, note }]

  Shopper -> checkPointsAccount(pointsAccountId: id, note: text) in PointsAccount(pointsAccountId)
    @trigger(type=ui, name="PointsAccountPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [points-account-checked { pointsAccountId, note }]

  Shopper -> removePointsAccount(pointsAccountId: id, note: text) in PointsAccount(pointsAccountId)
    @trigger(type=ui, name="PointsAccountPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [points-account-removed { pointsAccountId, note }]

  readmodel CurrentPointsAccounts(pointsAccountId: id) = [points-account-added*(pointsAccountId), points-account-changed*(pointsAccountId), points-account-checked*(pointsAccountId), points-account-removed*(pointsAccountId)] => { pointsAccountId: id, note: text }

  boundary Tier(tierId)

  Clerk -> addTier(tierId: id, note: text) in Tier(tierId)
    @trigger(type=ui, name="TierPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [tier-added { tierId, note }]

  Clerk -> changeTier(tierId: id, note: text) in Tier(tierId)
    @trigger(type=ui, name="TierPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [tier-changed { tierId, note }]

  Clerk -> checkTier(tierId: id, note: text) in Tier(tierId)
    @trigger(type=ui, name="TierPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [tier-checked { tierId, note }]

  Clerk -> removeTier(tierId: id, note: text) in Tier(tierId)
    @trigger(type=ui, name="TierPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [tier-removed { tierId, note }]

  readmodel CurrentTiers(tierId: id) = [tier-added*(tierId), tier-changed*(tierId), tier-checked*(tierId), tier-removed*(tierId)] => { tierId: id, note: text }

  order-added { orderId }
    -> loyalty-order-worker -> addReward(rewardId)

  review-added { reviewId }
    -> loyalty-review-worker -> addPointsAccount(pointsAccountId)
}

context Search {
  description: Finding a product

  boundary SearchTerm(searchTermId)

  Shopper -> addSearchTerm(searchTermId: id, note: text) in SearchTerm(searchTermId)
    @trigger(type=ui, name="SearchTermPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [search-term-added { searchTermId, note }]

  Shopper -> changeSearchTerm(searchTermId: id, note: text) in SearchTerm(searchTermId)
    @trigger(type=ui, name="SearchTermPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [search-term-changed { searchTermId, note }]

  Shopper -> checkSearchTerm(searchTermId: id, note: text) in SearchTerm(searchTermId)
    @trigger(type=ui, name="SearchTermPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [search-term-checked { searchTermId, note }]

  Shopper -> removeSearchTerm(searchTermId: id, note: text) in SearchTerm(searchTermId)
    @trigger(type=ui, name="SearchTermPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [search-term-removed { searchTermId, note }]

  readmodel CurrentSearchTerms(searchTermId: id) = [search-term-added*(searchTermId), search-term-changed*(searchTermId), search-term-checked*(searchTermId), search-term-removed*(searchTermId)] => { searchTermId: id, note: text }

  boundary Synonym(synonymId)

  Clerk -> addSynonym(synonymId: id, note: text) in Synonym(synonymId)
    @trigger(type=ui, name="SynonymPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [synonym-added { synonymId, note }]

  Clerk -> changeSynonym(synonymId: id, note: text) in Synonym(synonymId)
    @trigger(type=ui, name="SynonymPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [synonym-changed { synonymId, note }]

  Clerk -> checkSynonym(synonymId: id, note: text) in Synonym(synonymId)
    @trigger(type=ui, name="SynonymPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [synonym-checked { synonymId, note }]

  Clerk -> removeSynonym(synonymId: id, note: text) in Synonym(synonymId)
    @trigger(type=ui, name="SynonymPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [synonym-removed { synonymId, note }]

  readmodel CurrentSynonyms(synonymId: id) = [synonym-added*(synonymId), synonym-changed*(synonymId), synonym-checked*(synonymId), synonym-removed*(synonymId)] => { synonymId: id, note: text }

  boundary SearchFilter(searchFilterId)

  Manager -> addSearchFilter(searchFilterId: id, note: text) in SearchFilter(searchFilterId)
    @trigger(type=ui, name="SearchFilterPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [search-filter-added { searchFilterId, note }]

  Manager -> changeSearchFilter(searchFilterId: id, note: text) in SearchFilter(searchFilterId)
    @trigger(type=ui, name="SearchFilterPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [search-filter-changed { searchFilterId, note }]

  Manager -> checkSearchFilter(searchFilterId: id, note: text) in SearchFilter(searchFilterId)
    @trigger(type=ui, name="SearchFilterPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [search-filter-checked { searchFilterId, note }]

  Manager -> removeSearchFilter(searchFilterId: id, note: text) in SearchFilter(searchFilterId)
    @trigger(type=ui, name="SearchFilterPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [search-filter-removed { searchFilterId, note }]

  readmodel CurrentSearchFilters(searchFilterId: id) = [search-filter-added*(searchFilterId), search-filter-changed*(searchFilterId), search-filter-checked*(searchFilterId), search-filter-removed*(searchFilterId)] => { searchFilterId: id, note: text }

  product-added { productId }
    -> search-product-worker -> addSearchTerm(searchTermId)

  rating-added { ratingId }
    -> search-rating-worker -> addSynonym(synonymId)
}

context Suppliers {
  description: Where products come from
  publishes: supplier-order-added

  boundary Supplier(supplierId)

  Clerk -> addSupplier(supplierId: id, note: text) in Supplier(supplierId)
    @trigger(type=ui, name="SupplierPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [supplier-added { supplierId, note }]

  Clerk -> changeSupplier(supplierId: id, note: text) in Supplier(supplierId)
    @trigger(type=ui, name="SupplierPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [supplier-changed { supplierId, note }]

  Clerk -> checkSupplier(supplierId: id, note: text) in Supplier(supplierId)
    @trigger(type=ui, name="SupplierPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [supplier-checked { supplierId, note }]

  Clerk -> removeSupplier(supplierId: id, note: text) in Supplier(supplierId)
    @trigger(type=ui, name="SupplierPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [supplier-removed { supplierId, note }]

  readmodel CurrentSuppliers(supplierId: id) = [supplier-added*(supplierId), supplier-changed*(supplierId), supplier-checked*(supplierId), supplier-removed*(supplierId)] => { supplierId: id, note: text }

  boundary Contract(contractId)

  Manager -> addContract(contractId: id, note: text) in Contract(contractId)
    @trigger(type=ui, name="ContractPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [contract-added { contractId, note }]

  Manager -> changeContract(contractId: id, note: text) in Contract(contractId)
    @trigger(type=ui, name="ContractPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [contract-changed { contractId, note }]

  Manager -> checkContract(contractId: id, note: text) in Contract(contractId)
    @trigger(type=ui, name="ContractPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [contract-checked { contractId, note }]

  Manager -> removeContract(contractId: id, note: text) in Contract(contractId)
    @trigger(type=ui, name="ContractPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [contract-removed { contractId, note }]

  readmodel CurrentContracts(contractId: id) = [contract-added*(contractId), contract-changed*(contractId), contract-checked*(contractId), contract-removed*(contractId)] => { contractId: id, note: text }

  boundary SupplierOrder(supplierOrderId)

  Shopper -> addSupplierOrder(supplierOrderId: id, note: text) in SupplierOrder(supplierOrderId)
    @trigger(type=ui, name="SupplierOrderPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [supplier-order-added { supplierOrderId, note }]

  Shopper -> changeSupplierOrder(supplierOrderId: id, note: text) in SupplierOrder(supplierOrderId)
    @trigger(type=ui, name="SupplierOrderPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [supplier-order-changed { supplierOrderId, note }]

  Shopper -> checkSupplierOrder(supplierOrderId: id, note: text) in SupplierOrder(supplierOrderId)
    @trigger(type=ui, name="SupplierOrderPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [supplier-order-checked { supplierOrderId, note }]

  Shopper -> removeSupplierOrder(supplierOrderId: id, note: text) in SupplierOrder(supplierOrderId)
    @trigger(type=ui, name="SupplierOrderPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [supplier-order-removed { supplierOrderId, note }]

  readmodel CurrentSupplierOrders(supplierOrderId: id) = [supplier-order-added*(supplierOrderId), supplier-order-changed*(supplierOrderId), supplier-order-checked*(supplierOrderId), supplier-order-removed*(supplierOrderId)] => { supplierOrderId: id, note: text }

  stock-count-added { stockCountId }
    -> suppliers-stock-count-worker -> addSupplier(supplierId)
}

context Warehouse {
  description: Picking and packing
  publishes: pick-list-added

  boundary PickList(pickListId)

  Manager -> addPickList(pickListId: id, note: text) in PickList(pickListId)
    @trigger(type=ui, name="PickListPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [pick-list-added { pickListId, note }]

  Manager -> changePickList(pickListId: id, note: text) in PickList(pickListId)
    @trigger(type=ui, name="PickListPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [pick-list-changed { pickListId, note }]

  Manager -> checkPickList(pickListId: id, note: text) in PickList(pickListId)
    @trigger(type=ui, name="PickListPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [pick-list-checked { pickListId, note }]

  Manager -> removePickList(pickListId: id, note: text) in PickList(pickListId)
    @trigger(type=ui, name="PickListPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [pick-list-removed { pickListId, note }]

  readmodel CurrentPickLists(pickListId: id) = [pick-list-added*(pickListId), pick-list-changed*(pickListId), pick-list-checked*(pickListId), pick-list-removed*(pickListId)] => { pickListId: id, note: text }

  boundary Pallet(palletId)

  Shopper -> addPallet(palletId: id, note: text) in Pallet(palletId)
    @trigger(type=ui, name="PalletPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [pallet-added { palletId, note }]

  Shopper -> changePallet(palletId: id, note: text) in Pallet(palletId)
    @trigger(type=ui, name="PalletPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [pallet-changed { palletId, note }]

  Shopper -> checkPallet(palletId: id, note: text) in Pallet(palletId)
    @trigger(type=ui, name="PalletPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [pallet-checked { palletId, note }]

  Shopper -> removePallet(palletId: id, note: text) in Pallet(palletId)
    @trigger(type=ui, name="PalletPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [pallet-removed { palletId, note }]

  readmodel CurrentPallets(palletId: id) = [pallet-added*(palletId), pallet-changed*(palletId), pallet-checked*(palletId), pallet-removed*(palletId)] => { palletId: id, note: text }

  boundary Dock(dockId)

  Clerk -> addDock(dockId: id, note: text) in Dock(dockId)
    @trigger(type=ui, name="DockPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [dock-added { dockId, note }]

  Clerk -> changeDock(dockId: id, note: text) in Dock(dockId)
    @trigger(type=ui, name="DockPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [dock-changed { dockId, note }]

  Clerk -> checkDock(dockId: id, note: text) in Dock(dockId)
    @trigger(type=ui, name="DockPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [dock-checked { dockId, note }]

  Clerk -> removeDock(dockId: id, note: text) in Dock(dockId)
    @trigger(type=ui, name="DockPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [dock-removed { dockId, note }]

  readmodel CurrentDocks(dockId: id) = [dock-added*(dockId), dock-changed*(dockId), dock-checked*(dockId), dock-removed*(dockId)] => { dockId: id, note: text }

  order-added { orderId }
    -> warehouse-order-worker -> addPickList(pickListId)
}

context Staff {
  description: Who works here

  boundary Employee(employeeId)

  Shopper -> addEmployee(employeeId: id, note: text) in Employee(employeeId)
    @trigger(type=ui, name="EmployeePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [employee-added { employeeId, note }]

  Shopper -> changeEmployee(employeeId: id, note: text) in Employee(employeeId)
    @trigger(type=ui, name="EmployeePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [employee-changed { employeeId, note }]

  Shopper -> checkEmployee(employeeId: id, note: text) in Employee(employeeId)
    @trigger(type=ui, name="EmployeePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [employee-checked { employeeId, note }]

  Shopper -> removeEmployee(employeeId: id, note: text) in Employee(employeeId)
    @trigger(type=ui, name="EmployeePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [employee-removed { employeeId, note }]

  readmodel CurrentEmployees(employeeId: id) = [employee-added*(employeeId), employee-changed*(employeeId), employee-checked*(employeeId), employee-removed*(employeeId)] => { employeeId: id, note: text }

  boundary Shift(shiftId)

  Clerk -> addShift(shiftId: id, note: text) in Shift(shiftId)
    @trigger(type=ui, name="ShiftPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [shift-added { shiftId, note }]

  Clerk -> changeShift(shiftId: id, note: text) in Shift(shiftId)
    @trigger(type=ui, name="ShiftPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [shift-changed { shiftId, note }]

  Clerk -> checkShift(shiftId: id, note: text) in Shift(shiftId)
    @trigger(type=ui, name="ShiftPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [shift-checked { shiftId, note }]

  Clerk -> removeShift(shiftId: id, note: text) in Shift(shiftId)
    @trigger(type=ui, name="ShiftPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [shift-removed { shiftId, note }]

  readmodel CurrentShifts(shiftId: id) = [shift-added*(shiftId), shift-changed*(shiftId), shift-checked*(shiftId), shift-removed*(shiftId)] => { shiftId: id, note: text }

  boundary Permission(permissionId)

  Manager -> addPermission(permissionId: id, note: text) in Permission(permissionId)
    @trigger(type=ui, name="PermissionPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [permission-added { permissionId, note }]

  Manager -> changePermission(permissionId: id, note: text) in Permission(permissionId)
    @trigger(type=ui, name="PermissionPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [permission-changed { permissionId, note }]

  Manager -> checkPermission(permissionId: id, note: text) in Permission(permissionId)
    @trigger(type=ui, name="PermissionPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [permission-checked { permissionId, note }]

  Manager -> removePermission(permissionId: id, note: text) in Permission(permissionId)
    @trigger(type=ui, name="PermissionPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [permission-removed { permissionId, note }]

  readmodel CurrentPermissions(permissionId: id) = [permission-added*(permissionId), permission-changed*(permissionId), permission-checked*(permissionId), permission-removed*(permissionId)] => { permissionId: id, note: text }
}

context Fraud {
  description: Payments that look wrong

  boundary RiskCheck(riskCheckId)

  Clerk -> addRiskCheck(riskCheckId: id, note: text) in RiskCheck(riskCheckId)
    @trigger(type=ui, name="RiskCheckPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [risk-check-added { riskCheckId, note }]

  Clerk -> changeRiskCheck(riskCheckId: id, note: text) in RiskCheck(riskCheckId)
    @trigger(type=ui, name="RiskCheckPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [risk-check-changed { riskCheckId, note }]

  Clerk -> checkRiskCheck(riskCheckId: id, note: text) in RiskCheck(riskCheckId)
    @trigger(type=ui, name="RiskCheckPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [risk-check-checked { riskCheckId, note }]

  Clerk -> removeRiskCheck(riskCheckId: id, note: text) in RiskCheck(riskCheckId)
    @trigger(type=ui, name="RiskCheckPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [risk-check-removed { riskCheckId, note }]

  readmodel CurrentRiskChecks(riskCheckId: id) = [risk-check-added*(riskCheckId), risk-check-changed*(riskCheckId), risk-check-checked*(riskCheckId), risk-check-removed*(riskCheckId)] => { riskCheckId: id, note: text }

  boundary BlockedCard(blockedCardId)

  Manager -> addBlockedCard(blockedCardId: id, note: text) in BlockedCard(blockedCardId)
    @trigger(type=ui, name="BlockedCardPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [blocked-card-added { blockedCardId, note }]

  Manager -> changeBlockedCard(blockedCardId: id, note: text) in BlockedCard(blockedCardId)
    @trigger(type=ui, name="BlockedCardPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [blocked-card-changed { blockedCardId, note }]

  Manager -> checkBlockedCard(blockedCardId: id, note: text) in BlockedCard(blockedCardId)
    @trigger(type=ui, name="BlockedCardPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [blocked-card-checked { blockedCardId, note }]

  Manager -> removeBlockedCard(blockedCardId: id, note: text) in BlockedCard(blockedCardId)
    @trigger(type=ui, name="BlockedCardPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [blocked-card-removed { blockedCardId, note }]

  readmodel CurrentBlockedCards(blockedCardId: id) = [blocked-card-added*(blockedCardId), blocked-card-changed*(blockedCardId), blocked-card-checked*(blockedCardId), blocked-card-removed*(blockedCardId)] => { blockedCardId: id, note: text }

  boundary Alert(alertId)

  Shopper -> addAlert(alertId: id, note: text) in Alert(alertId)
    @trigger(type=ui, name="AlertPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [alert-added { alertId, note }]

  Shopper -> changeAlert(alertId: id, note: text) in Alert(alertId)
    @trigger(type=ui, name="AlertPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [alert-changed { alertId, note }]

  Shopper -> checkAlert(alertId: id, note: text) in Alert(alertId)
    @trigger(type=ui, name="AlertPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [alert-checked { alertId, note }]

  Shopper -> removeAlert(alertId: id, note: text) in Alert(alertId)
    @trigger(type=ui, name="AlertPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [alert-removed { alertId, note }]

  readmodel CurrentAlerts(alertId: id) = [alert-added*(alertId), alert-changed*(alertId), alert-checked*(alertId), alert-removed*(alertId)] => { alertId: id, note: text }

  payment-added { paymentId }
    -> fraud-payment-worker -> addRiskCheck(riskCheckId)

  card-added { cardId }
    -> fraud-card-worker -> addBlockedCard(blockedCardId)
}

context Reporting {
  description: Numbers for the managers

  boundary Report(reportId)

  Manager -> addReport(reportId: id, note: text) in Report(reportId)
    @trigger(type=ui, name="ReportPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [report-added { reportId, note }]

  Manager -> changeReport(reportId: id, note: text) in Report(reportId)
    @trigger(type=ui, name="ReportPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [report-changed { reportId, note }]

  Manager -> checkReport(reportId: id, note: text) in Report(reportId)
    @trigger(type=ui, name="ReportPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [report-checked { reportId, note }]

  Manager -> removeReport(reportId: id, note: text) in Report(reportId)
    @trigger(type=ui, name="ReportPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [report-removed { reportId, note }]

  readmodel CurrentReports(reportId: id) = [report-added*(reportId), report-changed*(reportId), report-checked*(reportId), report-removed*(reportId)] => { reportId: id, note: text }

  boundary Dashboard(dashboardId)

  Shopper -> addDashboard(dashboardId: id, note: text) in Dashboard(dashboardId)
    @trigger(type=ui, name="DashboardPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [dashboard-added { dashboardId, note }]

  Shopper -> changeDashboard(dashboardId: id, note: text) in Dashboard(dashboardId)
    @trigger(type=ui, name="DashboardPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [dashboard-changed { dashboardId, note }]

  Shopper -> checkDashboard(dashboardId: id, note: text) in Dashboard(dashboardId)
    @trigger(type=ui, name="DashboardPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [dashboard-checked { dashboardId, note }]

  Shopper -> removeDashboard(dashboardId: id, note: text) in Dashboard(dashboardId)
    @trigger(type=ui, name="DashboardPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [dashboard-removed { dashboardId, note }]

  readmodel CurrentDashboards(dashboardId: id) = [dashboard-added*(dashboardId), dashboard-changed*(dashboardId), dashboard-checked*(dashboardId), dashboard-removed*(dashboardId)] => { dashboardId: id, note: text }

  boundary ExportFile(exportFileId)

  Clerk -> addExportFile(exportFileId: id, note: text) in ExportFile(exportFileId)
    @trigger(type=ui, name="ExportFilePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [export-file-added { exportFileId, note }]

  Clerk -> changeExportFile(exportFileId: id, note: text) in ExportFile(exportFileId)
    @trigger(type=ui, name="ExportFilePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [export-file-changed { exportFileId, note }]

  Clerk -> checkExportFile(exportFileId: id, note: text) in ExportFile(exportFileId)
    @trigger(type=ui, name="ExportFilePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [export-file-checked { exportFileId, note }]

  Clerk -> removeExportFile(exportFileId: id, note: text) in ExportFile(exportFileId)
    @trigger(type=ui, name="ExportFilePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [export-file-removed { exportFileId, note }]

  readmodel CurrentExportFiles(exportFileId: id) = [export-file-added*(exportFileId), export-file-changed*(exportFileId), export-file-checked*(exportFileId), export-file-removed*(exportFileId)] => { exportFileId: id, note: text }

  invoice-added { invoiceId }
    -> reporting-invoice-worker -> addReport(reportId)
}

context Messages {
  description: Mail and notifications

  boundary Message(messageId)

  Shopper -> addMessage(messageId: id, note: text) in Message(messageId)
    @trigger(type=ui, name="MessagePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [message-added { messageId, note }]

  Shopper -> changeMessage(messageId: id, note: text) in Message(messageId)
    @trigger(type=ui, name="MessagePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [message-changed { messageId, note }]

  Shopper -> checkMessage(messageId: id, note: text) in Message(messageId)
    @trigger(type=ui, name="MessagePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [message-checked { messageId, note }]

  Shopper -> removeMessage(messageId: id, note: text) in Message(messageId)
    @trigger(type=ui, name="MessagePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [message-removed { messageId, note }]

  readmodel CurrentMessages(messageId: id) = [message-added*(messageId), message-changed*(messageId), message-checked*(messageId), message-removed*(messageId)] => { messageId: id, note: text }

  boundary Template(templateId)

  Clerk -> addTemplate(templateId: id, note: text) in Template(templateId)
    @trigger(type=ui, name="TemplatePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [template-added { templateId, note }]

  Clerk -> changeTemplate(templateId: id, note: text) in Template(templateId)
    @trigger(type=ui, name="TemplatePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [template-changed { templateId, note }]

  Clerk -> checkTemplate(templateId: id, note: text) in Template(templateId)
    @trigger(type=ui, name="TemplatePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [template-checked { templateId, note }]

  Clerk -> removeTemplate(templateId: id, note: text) in Template(templateId)
    @trigger(type=ui, name="TemplatePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [template-removed { templateId, note }]

  readmodel CurrentTemplates(templateId: id) = [template-added*(templateId), template-changed*(templateId), template-checked*(templateId), template-removed*(templateId)] => { templateId: id, note: text }

  boundary Channel(channelId)

  Manager -> addChannel(channelId: id, note: text) in Channel(channelId)
    @trigger(type=ui, name="ChannelPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [channel-added { channelId, note }]

  Manager -> changeChannel(channelId: id, note: text) in Channel(channelId)
    @trigger(type=ui, name="ChannelPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [channel-changed { channelId, note }]

  Manager -> checkChannel(channelId: id, note: text) in Channel(channelId)
    @trigger(type=ui, name="ChannelPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [channel-checked { channelId, note }]

  Manager -> removeChannel(channelId: id, note: text) in Channel(channelId)
    @trigger(type=ui, name="ChannelPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [channel-removed { channelId, note }]

  readmodel CurrentChannels(channelId: id) = [channel-added*(channelId), channel-changed*(channelId), channel-checked*(channelId), channel-removed*(channelId)] => { channelId: id, note: text }

  shipment-added { shipmentId }
    -> messages-shipment-worker -> addMessage(messageId)

  ticket-added { ticketId }
    -> messages-ticket-worker -> addTemplate(templateId)

  coupon-added { couponId }
    -> messages-coupon-worker -> addChannel(channelId)
}

context Finance {
  description: Money going out

  boundary Payout(payoutId)

  Clerk -> addPayout(payoutId: id, note: text) in Payout(payoutId)
    @trigger(type=ui, name="PayoutPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [payout-added { payoutId, note }]

  Clerk -> changePayout(payoutId: id, note: text) in Payout(payoutId)
    @trigger(type=ui, name="PayoutPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [payout-changed { payoutId, note }]

  Clerk -> checkPayout(payoutId: id, note: text) in Payout(payoutId)
    @trigger(type=ui, name="PayoutPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [payout-checked { payoutId, note }]

  Clerk -> removePayout(payoutId: id, note: text) in Payout(payoutId)
    @trigger(type=ui, name="PayoutPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [payout-removed { payoutId, note }]

  readmodel CurrentPayouts(payoutId: id) = [payout-added*(payoutId), payout-changed*(payoutId), payout-checked*(payoutId), payout-removed*(payoutId)] => { payoutId: id, note: text }

  boundary Budget(budgetId)

  Manager -> addBudget(budgetId: id, note: text) in Budget(budgetId)
    @trigger(type=ui, name="BudgetPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [budget-added { budgetId, note }]

  Manager -> changeBudget(budgetId: id, note: text) in Budget(budgetId)
    @trigger(type=ui, name="BudgetPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [budget-changed { budgetId, note }]

  Manager -> checkBudget(budgetId: id, note: text) in Budget(budgetId)
    @trigger(type=ui, name="BudgetPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [budget-checked { budgetId, note }]

  Manager -> removeBudget(budgetId: id, note: text) in Budget(budgetId)
    @trigger(type=ui, name="BudgetPage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [budget-removed { budgetId, note }]

  readmodel CurrentBudgets(budgetId: id) = [budget-added*(budgetId), budget-changed*(budgetId), budget-checked*(budgetId), budget-removed*(budgetId)] => { budgetId: id, note: text }

  boundary Expense(expenseId)

  Shopper -> addExpense(expenseId: id, note: text) in Expense(expenseId)
    @trigger(type=ui, name="ExpensePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [expense-added { expenseId, note }]

  Shopper -> changeExpense(expenseId: id, note: text) in Expense(expenseId)
    @trigger(type=ui, name="ExpensePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [expense-changed { expenseId, note }]

  Shopper -> checkExpense(expenseId: id, note: text) in Expense(expenseId)
    @trigger(type=ui, name="ExpensePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [expense-checked { expenseId, note }]

  Shopper -> removeExpense(expenseId: id, note: text) in Expense(expenseId)
    @trigger(type=ui, name="ExpensePage")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [expense-removed { expenseId, note }]

  readmodel CurrentExpenses(expenseId: id) = [expense-added*(expenseId), expense-changed*(expenseId), expense-checked*(expenseId), expense-removed*(expenseId)] => { expenseId: id, note: text }

  credit-note-added { creditNoteId }
    -> finance-credit-note-worker -> addPayout(payoutId)

  supplier-order-added { supplierOrderId }
    -> finance-supplier-order-worker -> addBudget(budgetId)
}
