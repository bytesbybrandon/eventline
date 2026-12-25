actor Fan { auth: session }

boundary Seats(showId) @arch.shard(showId)
boundary Orders(orderId) @arch.shard(orderId)

readmodel SeatMap(showId) = [seat-reserved*(showId)] => {
  seatId, state
}

fan -> reserveSeat(showId, seatId) in Seats(showId)
on [show-on-sale(showId)]
  --[seatTaken]--> [reservation-rejected]
  --[default]--> [
    seat-reserved { showId, seatId, reservedAt: clock.wall() }
  ]

fan -> buyTicket(orderId, seatId) in Orders(orderId)
on [seat-reserved(seatId)]
  --[default]--> [
    ticket-bought { orderId, seatId, boughtAt: clock.wall() }
  ]

ticket-bought { orderId }
  --[default]--> ticket-mailer -> [
    ticket-mailed { orderId, mailedAt: clock.wall() }
  ]
