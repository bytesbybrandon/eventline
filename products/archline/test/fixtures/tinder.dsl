system Tinder {}
service SwipeService { team: engagement }
service ProfileService { team: profile }
service MatchService { team: match }

SwipeService -> swipeRight(userId, targetId)
  on [right-swiped*(userId:targetId, targetId: userId) as theirSwipe]
  from [PotentialMatches(userId) as potentials]
  -[!!theirSwipe]-> [right-swiped { userId, targetId }, match-detected {}]
  -[default]-> [right-swiped { userId, targetId }]

SwipeService -> swipeLeft(userId, targetId)
  -[default]-> [left-swiped { userId, targetId }]

ProfileService -> updateProfileInterests(userId, interests)
  -[default]-> [profile-interests-updated { userId, interests, ...}]

policy PotentialMatchesNeedsCheck = profile-interests-updated { userId, interests }
  -> MatchService -> updatePotentialMatches(userId)

MatchService -> updatePotentialMatches(userId)
  -[default]-> [potential-matches-updated { userId, profiles }]

readmodel PotentialMatches(userId) = [
  potential-matches-updated*(userId),
  left-swiped*(userId),
  match-detected*(userId)]
  => { userId } @query(returns=list)

readmodel Matches(userId) = [match-detected*(userId)]
  => { userId } @query(returns=list)
