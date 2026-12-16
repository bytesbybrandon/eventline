actor user
event swiped-right { pairId, swiperId, targetId }
event pair-matched { pairId, swiperId, targetId }
boundary Pair(pairId)

user -> swipeRight(pairId, swiperId, targetId) in Pair(pairId) @conflict(retry=3)
  @returns(Match { swiperId, targetId } from pair-matched | swiped-right)
  on [swiped-right*(pairId) as pairSwipes]
  --[liked(pairSwipes, targetId)]--> [swiped-right { pairId, swiperId, targetId }, pair-matched { pairId, swiperId, targetId }]
  --[default]--> [swiped-right { pairId, swiperId, targetId }]
