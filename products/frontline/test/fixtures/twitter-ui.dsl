// ANNOTATED VARIANT of site/examples/twitter-pure.dsl, for the frontline contract only.
// Every line marked "// frontline variant" is added; nothing else is changed.
// @trigger lines are what frontline's suggested screens write back once accepted.
// @query and @update lines answer frontline's "one, list or page?" and "can it lag?" gaps.
system TwitterAPI {
  external: stripe (payments), sentry (monitoring), cloudfront (cdn)
  data-classification: public, pii
}

actor User { auth: session, tier: free|pro|enterprise }
actor Admin { auth: oauth, mfa: required }
actor Visitor { auth: none }

boundary TweetFeed(tweetId)
boundary UserTimeline(userId)
boundary UserFollows(userId)

readmodel UserTimeline(userId) = [
  user-followed*(userId, targetUserId),
  tweet-created*(targetUserId),
  tweet-retweeted*(targetUserId)
] => {
  tweetId, userId, content, media, createdAt,
  likes: count(tweet-liked*(tweetId)),
  retweets: count(tweet-retweeted*(tweetId))
}
  @query(returns=page) @update(async) // frontline variant
  @trigger(type=ui, name="HomeScreen", part="Timeline") // frontline variant

readmodel TweetDetails(tweetId) = [tweet-created(tweetId)] => {
  content, media, createdAt, likes, retweets
}
  @query(returns=one) // frontline variant
  @trigger(type=ui, name="TweetScreen", part="Tweet") // frontline variant

readmodel UserProfile(userId) = [user-created(userId), user-updated*(userId)] => {
  name, handle, bio, followers, following
}
  @query(returns=one) // frontline variant
  @trigger(type=ui, name="ProfileScreen", part="Profile header") // frontline variant

user -> postTweet(content, media?) in UserTimeline(userId)
  @trigger(type=ui, name="HomeScreen", part="Compose box") // frontline variant
  on [user-authenticated(userId)]
  --[content.length > 280]--> [tweet-rejected]
  --[default]--> [
    tweet-created { userId, content, media, createdAt: clock.wall() }
  ]

user -> followUser(targetUserId) in UserFollows(userId)
  @trigger(type=ui, name="ProfileScreen", part="Follow button") // frontline variant
  on [user-authenticated(userId), user-exists(targetUserId)]
  --[alreadyFollowing]--> [follow-rejected]
  --[default]--> [
    user-followed { userId, targetUserId, followedAt: clock.wall() }
  ]

user -> likeTweet(tweetId) in TweetFeed(tweetId)
  @trigger(type=ui, name="HomeScreen", part="Like on a timeline row") // frontline variant
  @trigger(type=ui, name="TweetScreen", part="Like button") // frontline variant
  on [user-authenticated(userId), tweet-exists(tweetId)]
  --[alreadyLiked]--> [like-rejected]
  --[default]--> [
    tweet-liked { userId, tweetId, likedAt: clock.wall() }
  ]

user -> retweet(tweetId) in TweetFeed(tweetId)
  @trigger(type=ui, name="TweetScreen", part="Retweet button") // frontline variant
  on [user-authenticated(userId), tweet-exists(tweetId)]
  --[alreadyRetweeted]--> [retweet-rejected]
  --[default]--> [
    tweet-retweeted { userId, tweetId, retweetedAt: clock.wall() }
  ]

user -> deleteTweet(tweetId) in TweetFeed(tweetId)
  @trigger(type=ui, name="TweetScreen", part="Delete button") // frontline variant
  on [user-authenticated(userId), tweet-created(tweetId, userId)]
  --[!isOwner]--> [delete-rejected]
  --[default]--> [
    tweet-deleted { tweetId, deletedAt: clock.wall() }
  ]

tweet-created { content, hashtags }
  --[count(tweet-created*(hashtag, window: 1h)) > 10000]--> trending-analyzer -> [
    trend-detected { hashtag, volume, window: "1h", detectedAt: clock.wall() }
  ]

tweet-liked { userId, tweetId }
  -> notification-worker -> sendLikeNotification(tweetId, userId)

flow PostATweet "A user posts a tweet and opens it" { postTweet, TweetDetails } // frontline variant
