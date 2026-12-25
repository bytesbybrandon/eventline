system TwitterAPI {
  external: stripe (payments), sentry (monitoring), cloudfront (cdn)
  data-classification: public, pii
}

actor User { auth: session, tier: free|pro|enterprise }
actor Admin { auth: oauth, mfa: required }
actor Visitor { auth: none }

context Part1 {
  boundary TweetFeed1(tweetId)
  boundary UserTimeline1(userId)
  boundary UserFollows1(userId)

  readmodel UserTimeline1(userId) = [
    user-followed-1*(userId, targetUserId),
    tweet-created-1*(targetUserId),
    tweet-retweeted-1*(targetUserId)
  ] => {
    tweetId, userId, content, media, createdAt,
    likes: count(tweet-liked-1*(tweetId)),
    retweets: count(tweet-retweeted-1*(tweetId))
  }

  readmodel TweetDetails1(tweetId) = [tweet-created-1(tweetId)] => {
    content, media, createdAt, likes, retweets
  }

  readmodel UserProfile1(userId) = [user-created-1(userId), user-updated-1*(userId)] => {
    name, handle, bio, followers, following
  }

  user -> postTweet1(content, media?) in UserTimeline1(userId)
    on [user-authenticated-1(userId)]
    --[content.length > 280]--> [tweet-rejected-1]
    --[default]--> [
      tweet-created-1 { userId, content, media, createdAt: clock.wall() }
    ]

  user -> followUser1(targetUserId) in UserFollows1(userId)
    on [user-authenticated-1(userId), user-exists-1(targetUserId)]
    --[alreadyFollowing]--> [follow-rejected-1]
    --[default]--> [
      user-followed-1 { userId, targetUserId, followedAt: clock.wall() }
    ]

  user -> likeTweet1(tweetId) in TweetFeed1(tweetId)
    on [user-authenticated-1(userId), tweet-exists-1(tweetId)]
    --[alreadyLiked]--> [like-rejected-1]
    --[default]--> [
      tweet-liked-1 { userId, tweetId, likedAt: clock.wall() }
    ]

  user -> retweet1(tweetId) in TweetFeed1(tweetId)
    on [user-authenticated-1(userId), tweet-exists-1(tweetId)]
    --[alreadyRetweeted]--> [retweet-rejected-1]
    --[default]--> [
      tweet-retweeted-1 { userId, tweetId, retweetedAt: clock.wall() }
    ]

  user -> deleteTweet1(tweetId) in TweetFeed1(tweetId)
    on [user-authenticated-1(userId), tweet-created-1(tweetId, userId)]
    --[!isOwner]--> [delete-rejected-1]
    --[default]--> [
      tweet-deleted-1 { tweetId, deletedAt: clock.wall() }
    ]

  tweet-created-1 { content, hashtags }
    --[count(tweet-created-1*(hashtag, window: 1h)) > 10000]--> trending-analyzer -> [
      trend-detected-1 { hashtag, volume, window: "1h", detectedAt: clock.wall() }
    ]

  tweet-liked-1 { userId, tweetId }
    -> notification-worker -> sendLikeNotification(tweetId, userId)

}

context Part2 {
  boundary TweetFeed2(tweetId)
  boundary UserTimeline2(userId)
  boundary UserFollows2(userId)

  readmodel UserTimeline2(userId) = [
    user-followed-2*(userId, targetUserId),
    tweet-created-2*(targetUserId),
    tweet-retweeted-2*(targetUserId)
  ] => {
    tweetId, userId, content, media, createdAt,
    likes: count(tweet-liked-2*(tweetId)),
    retweets: count(tweet-retweeted-2*(tweetId))
  }

  readmodel TweetDetails2(tweetId) = [tweet-created-2(tweetId)] => {
    content, media, createdAt, likes, retweets
  }

  readmodel UserProfile2(userId) = [user-created-2(userId), user-updated-2*(userId)] => {
    name, handle, bio, followers, following
  }

  user -> postTweet2(content, media?) in UserTimeline2(userId)
    on [user-authenticated-2(userId)]
    --[content.length > 280]--> [tweet-rejected-2]
    --[default]--> [
      tweet-created-2 { userId, content, media, createdAt: clock.wall() }
    ]

  user -> followUser2(targetUserId) in UserFollows2(userId)
    on [user-authenticated-2(userId), user-exists-2(targetUserId)]
    --[alreadyFollowing]--> [follow-rejected-2]
    --[default]--> [
      user-followed-2 { userId, targetUserId, followedAt: clock.wall() }
    ]

  user -> likeTweet2(tweetId) in TweetFeed2(tweetId)
    on [user-authenticated-2(userId), tweet-exists-2(tweetId)]
    --[alreadyLiked]--> [like-rejected-2]
    --[default]--> [
      tweet-liked-2 { userId, tweetId, likedAt: clock.wall() }
    ]

  user -> retweet2(tweetId) in TweetFeed2(tweetId)
    on [user-authenticated-2(userId), tweet-exists-2(tweetId)]
    --[alreadyRetweeted]--> [retweet-rejected-2]
    --[default]--> [
      tweet-retweeted-2 { userId, tweetId, retweetedAt: clock.wall() }
    ]

  user -> deleteTweet2(tweetId) in TweetFeed2(tweetId)
    on [user-authenticated-2(userId), tweet-created-2(tweetId, userId)]
    --[!isOwner]--> [delete-rejected-2]
    --[default]--> [
      tweet-deleted-2 { tweetId, deletedAt: clock.wall() }
    ]

  tweet-created-2 { content, hashtags }
    --[count(tweet-created-2*(hashtag, window: 1h)) > 10000]--> trending-analyzer -> [
      trend-detected-2 { hashtag, volume, window: "1h", detectedAt: clock.wall() }
    ]

  tweet-liked-2 { userId, tweetId }
    -> notification-worker -> sendLikeNotification(tweetId, userId)

}

context Part3 {
  boundary TweetFeed3(tweetId)
  boundary UserTimeline3(userId)
  boundary UserFollows3(userId)

  readmodel UserTimeline3(userId) = [
    user-followed-3*(userId, targetUserId),
    tweet-created-3*(targetUserId),
    tweet-retweeted-3*(targetUserId)
  ] => {
    tweetId, userId, content, media, createdAt,
    likes: count(tweet-liked-3*(tweetId)),
    retweets: count(tweet-retweeted-3*(tweetId))
  }

  readmodel TweetDetails3(tweetId) = [tweet-created-3(tweetId)] => {
    content, media, createdAt, likes, retweets
  }

  readmodel UserProfile3(userId) = [user-created-3(userId), user-updated-3*(userId)] => {
    name, handle, bio, followers, following
  }

  user -> postTweet3(content, media?) in UserTimeline3(userId)
    on [user-authenticated-3(userId)]
    --[content.length > 280]--> [tweet-rejected-3]
    --[default]--> [
      tweet-created-3 { userId, content, media, createdAt: clock.wall() }
    ]

  user -> followUser3(targetUserId) in UserFollows3(userId)
    on [user-authenticated-3(userId), user-exists-3(targetUserId)]
    --[alreadyFollowing]--> [follow-rejected-3]
    --[default]--> [
      user-followed-3 { userId, targetUserId, followedAt: clock.wall() }
    ]

  user -> likeTweet3(tweetId) in TweetFeed3(tweetId)
    on [user-authenticated-3(userId), tweet-exists-3(tweetId)]
    --[alreadyLiked]--> [like-rejected-3]
    --[default]--> [
      tweet-liked-3 { userId, tweetId, likedAt: clock.wall() }
    ]

  user -> retweet3(tweetId) in TweetFeed3(tweetId)
    on [user-authenticated-3(userId), tweet-exists-3(tweetId)]
    --[alreadyRetweeted]--> [retweet-rejected-3]
    --[default]--> [
      tweet-retweeted-3 { userId, tweetId, retweetedAt: clock.wall() }
    ]

  user -> deleteTweet3(tweetId) in TweetFeed3(tweetId)
    on [user-authenticated-3(userId), tweet-created-3(tweetId, userId)]
    --[!isOwner]--> [delete-rejected-3]
    --[default]--> [
      tweet-deleted-3 { tweetId, deletedAt: clock.wall() }
    ]

  tweet-created-3 { content, hashtags }
    --[count(tweet-created-3*(hashtag, window: 1h)) > 10000]--> trending-analyzer -> [
      trend-detected-3 { hashtag, volume, window: "1h", detectedAt: clock.wall() }
    ]

  tweet-liked-3 { userId, tweetId }
    -> notification-worker -> sendLikeNotification(tweetId, userId)

}

context Part4 {
  boundary TweetFeed4(tweetId)
  boundary UserTimeline4(userId)
  boundary UserFollows4(userId)

  readmodel UserTimeline4(userId) = [
    user-followed-4*(userId, targetUserId),
    tweet-created-4*(targetUserId),
    tweet-retweeted-4*(targetUserId)
  ] => {
    tweetId, userId, content, media, createdAt,
    likes: count(tweet-liked-4*(tweetId)),
    retweets: count(tweet-retweeted-4*(tweetId))
  }

  readmodel TweetDetails4(tweetId) = [tweet-created-4(tweetId)] => {
    content, media, createdAt, likes, retweets
  }

  readmodel UserProfile4(userId) = [user-created-4(userId), user-updated-4*(userId)] => {
    name, handle, bio, followers, following
  }

  user -> postTweet4(content, media?) in UserTimeline4(userId)
    on [user-authenticated-4(userId)]
    --[content.length > 280]--> [tweet-rejected-4]
    --[default]--> [
      tweet-created-4 { userId, content, media, createdAt: clock.wall() }
    ]

  user -> followUser4(targetUserId) in UserFollows4(userId)
    on [user-authenticated-4(userId), user-exists-4(targetUserId)]
    --[alreadyFollowing]--> [follow-rejected-4]
    --[default]--> [
      user-followed-4 { userId, targetUserId, followedAt: clock.wall() }
    ]

  user -> likeTweet4(tweetId) in TweetFeed4(tweetId)
    on [user-authenticated-4(userId), tweet-exists-4(tweetId)]
    --[alreadyLiked]--> [like-rejected-4]
    --[default]--> [
      tweet-liked-4 { userId, tweetId, likedAt: clock.wall() }
    ]

  user -> retweet4(tweetId) in TweetFeed4(tweetId)
    on [user-authenticated-4(userId), tweet-exists-4(tweetId)]
    --[alreadyRetweeted]--> [retweet-rejected-4]
    --[default]--> [
      tweet-retweeted-4 { userId, tweetId, retweetedAt: clock.wall() }
    ]

  user -> deleteTweet4(tweetId) in TweetFeed4(tweetId)
    on [user-authenticated-4(userId), tweet-created-4(tweetId, userId)]
    --[!isOwner]--> [delete-rejected-4]
    --[default]--> [
      tweet-deleted-4 { tweetId, deletedAt: clock.wall() }
    ]

  tweet-created-4 { content, hashtags }
    --[count(tweet-created-4*(hashtag, window: 1h)) > 10000]--> trending-analyzer -> [
      trend-detected-4 { hashtag, volume, window: "1h", detectedAt: clock.wall() }
    ]

  tweet-liked-4 { userId, tweetId }
    -> notification-worker -> sendLikeNotification(tweetId, userId)

}

context Part5 {
  boundary TweetFeed5(tweetId)
  boundary UserTimeline5(userId)
  boundary UserFollows5(userId)

  readmodel UserTimeline5(userId) = [
    user-followed-5*(userId, targetUserId),
    tweet-created-5*(targetUserId),
    tweet-retweeted-5*(targetUserId)
  ] => {
    tweetId, userId, content, media, createdAt,
    likes: count(tweet-liked-5*(tweetId)),
    retweets: count(tweet-retweeted-5*(tweetId))
  }

  readmodel TweetDetails5(tweetId) = [tweet-created-5(tweetId)] => {
    content, media, createdAt, likes, retweets
  }

  readmodel UserProfile5(userId) = [user-created-5(userId), user-updated-5*(userId)] => {
    name, handle, bio, followers, following
  }

  user -> postTweet5(content, media?) in UserTimeline5(userId)
    on [user-authenticated-5(userId)]
    --[content.length > 280]--> [tweet-rejected-5]
    --[default]--> [
      tweet-created-5 { userId, content, media, createdAt: clock.wall() }
    ]

  user -> followUser5(targetUserId) in UserFollows5(userId)
    on [user-authenticated-5(userId), user-exists-5(targetUserId)]
    --[alreadyFollowing]--> [follow-rejected-5]
    --[default]--> [
      user-followed-5 { userId, targetUserId, followedAt: clock.wall() }
    ]

  user -> likeTweet5(tweetId) in TweetFeed5(tweetId)
    on [user-authenticated-5(userId), tweet-exists-5(tweetId)]
    --[alreadyLiked]--> [like-rejected-5]
    --[default]--> [
      tweet-liked-5 { userId, tweetId, likedAt: clock.wall() }
    ]

  user -> retweet5(tweetId) in TweetFeed5(tweetId)
    on [user-authenticated-5(userId), tweet-exists-5(tweetId)]
    --[alreadyRetweeted]--> [retweet-rejected-5]
    --[default]--> [
      tweet-retweeted-5 { userId, tweetId, retweetedAt: clock.wall() }
    ]

  user -> deleteTweet5(tweetId) in TweetFeed5(tweetId)
    on [user-authenticated-5(userId), tweet-created-5(tweetId, userId)]
    --[!isOwner]--> [delete-rejected-5]
    --[default]--> [
      tweet-deleted-5 { tweetId, deletedAt: clock.wall() }
    ]

  tweet-created-5 { content, hashtags }
    --[count(tweet-created-5*(hashtag, window: 1h)) > 10000]--> trending-analyzer -> [
      trend-detected-5 { hashtag, volume, window: "1h", detectedAt: clock.wall() }
    ]

  tweet-liked-5 { userId, tweetId }
    -> notification-worker -> sendLikeNotification(tweetId, userId)

}

context Part6 {
  boundary TweetFeed6(tweetId)
  boundary UserTimeline6(userId)
  boundary UserFollows6(userId)

  readmodel UserTimeline6(userId) = [
    user-followed-6*(userId, targetUserId),
    tweet-created-6*(targetUserId),
    tweet-retweeted-6*(targetUserId)
  ] => {
    tweetId, userId, content, media, createdAt,
    likes: count(tweet-liked-6*(tweetId)),
    retweets: count(tweet-retweeted-6*(tweetId))
  }

  readmodel TweetDetails6(tweetId) = [tweet-created-6(tweetId)] => {
    content, media, createdAt, likes, retweets
  }

  readmodel UserProfile6(userId) = [user-created-6(userId), user-updated-6*(userId)] => {
    name, handle, bio, followers, following
  }

  user -> postTweet6(content, media?) in UserTimeline6(userId)
    on [user-authenticated-6(userId)]
    --[content.length > 280]--> [tweet-rejected-6]
    --[default]--> [
      tweet-created-6 { userId, content, media, createdAt: clock.wall() }
    ]

  user -> followUser6(targetUserId) in UserFollows6(userId)
    on [user-authenticated-6(userId), user-exists-6(targetUserId)]
    --[alreadyFollowing]--> [follow-rejected-6]
    --[default]--> [
      user-followed-6 { userId, targetUserId, followedAt: clock.wall() }
    ]

  user -> likeTweet6(tweetId) in TweetFeed6(tweetId)
    on [user-authenticated-6(userId), tweet-exists-6(tweetId)]
    --[alreadyLiked]--> [like-rejected-6]
    --[default]--> [
      tweet-liked-6 { userId, tweetId, likedAt: clock.wall() }
    ]

  user -> retweet6(tweetId) in TweetFeed6(tweetId)
    on [user-authenticated-6(userId), tweet-exists-6(tweetId)]
    --[alreadyRetweeted]--> [retweet-rejected-6]
    --[default]--> [
      tweet-retweeted-6 { userId, tweetId, retweetedAt: clock.wall() }
    ]

  user -> deleteTweet6(tweetId) in TweetFeed6(tweetId)
    on [user-authenticated-6(userId), tweet-created-6(tweetId, userId)]
    --[!isOwner]--> [delete-rejected-6]
    --[default]--> [
      tweet-deleted-6 { tweetId, deletedAt: clock.wall() }
    ]

  tweet-created-6 { content, hashtags }
    --[count(tweet-created-6*(hashtag, window: 1h)) > 10000]--> trending-analyzer -> [
      trend-detected-6 { hashtag, volume, window: "1h", detectedAt: clock.wall() }
    ]

  tweet-liked-6 { userId, tweetId }
    -> notification-worker -> sendLikeNotification(tweetId, userId)

}

context Part7 {
  boundary TweetFeed7(tweetId)
  boundary UserTimeline7(userId)
  boundary UserFollows7(userId)

  readmodel UserTimeline7(userId) = [
    user-followed-7*(userId, targetUserId),
    tweet-created-7*(targetUserId),
    tweet-retweeted-7*(targetUserId)
  ] => {
    tweetId, userId, content, media, createdAt,
    likes: count(tweet-liked-7*(tweetId)),
    retweets: count(tweet-retweeted-7*(tweetId))
  }

  readmodel TweetDetails7(tweetId) = [tweet-created-7(tweetId)] => {
    content, media, createdAt, likes, retweets
  }

  readmodel UserProfile7(userId) = [user-created-7(userId), user-updated-7*(userId)] => {
    name, handle, bio, followers, following
  }

  user -> postTweet7(content, media?) in UserTimeline7(userId)
    on [user-authenticated-7(userId)]
    --[content.length > 280]--> [tweet-rejected-7]
    --[default]--> [
      tweet-created-7 { userId, content, media, createdAt: clock.wall() }
    ]

  user -> followUser7(targetUserId) in UserFollows7(userId)
    on [user-authenticated-7(userId), user-exists-7(targetUserId)]
    --[alreadyFollowing]--> [follow-rejected-7]
    --[default]--> [
      user-followed-7 { userId, targetUserId, followedAt: clock.wall() }
    ]

  user -> likeTweet7(tweetId) in TweetFeed7(tweetId)
    on [user-authenticated-7(userId), tweet-exists-7(tweetId)]
    --[alreadyLiked]--> [like-rejected-7]
    --[default]--> [
      tweet-liked-7 { userId, tweetId, likedAt: clock.wall() }
    ]

  user -> retweet7(tweetId) in TweetFeed7(tweetId)
    on [user-authenticated-7(userId), tweet-exists-7(tweetId)]
    --[alreadyRetweeted]--> [retweet-rejected-7]
    --[default]--> [
      tweet-retweeted-7 { userId, tweetId, retweetedAt: clock.wall() }
    ]

  user -> deleteTweet7(tweetId) in TweetFeed7(tweetId)
    on [user-authenticated-7(userId), tweet-created-7(tweetId, userId)]
    --[!isOwner]--> [delete-rejected-7]
    --[default]--> [
      tweet-deleted-7 { tweetId, deletedAt: clock.wall() }
    ]

  tweet-created-7 { content, hashtags }
    --[count(tweet-created-7*(hashtag, window: 1h)) > 10000]--> trending-analyzer -> [
      trend-detected-7 { hashtag, volume, window: "1h", detectedAt: clock.wall() }
    ]

  tweet-liked-7 { userId, tweetId }
    -> notification-worker -> sendLikeNotification(tweetId, userId)

}

context Part8 {
  boundary TweetFeed8(tweetId)
  boundary UserTimeline8(userId)
  boundary UserFollows8(userId)

  readmodel UserTimeline8(userId) = [
    user-followed-8*(userId, targetUserId),
    tweet-created-8*(targetUserId),
    tweet-retweeted-8*(targetUserId)
  ] => {
    tweetId, userId, content, media, createdAt,
    likes: count(tweet-liked-8*(tweetId)),
    retweets: count(tweet-retweeted-8*(tweetId))
  }

  readmodel TweetDetails8(tweetId) = [tweet-created-8(tweetId)] => {
    content, media, createdAt, likes, retweets
  }

  readmodel UserProfile8(userId) = [user-created-8(userId), user-updated-8*(userId)] => {
    name, handle, bio, followers, following
  }

  user -> postTweet8(content, media?) in UserTimeline8(userId)
    on [user-authenticated-8(userId)]
    --[content.length > 280]--> [tweet-rejected-8]
    --[default]--> [
      tweet-created-8 { userId, content, media, createdAt: clock.wall() }
    ]

  user -> followUser8(targetUserId) in UserFollows8(userId)
    on [user-authenticated-8(userId), user-exists-8(targetUserId)]
    --[alreadyFollowing]--> [follow-rejected-8]
    --[default]--> [
      user-followed-8 { userId, targetUserId, followedAt: clock.wall() }
    ]

  user -> likeTweet8(tweetId) in TweetFeed8(tweetId)
    on [user-authenticated-8(userId), tweet-exists-8(tweetId)]
    --[alreadyLiked]--> [like-rejected-8]
    --[default]--> [
      tweet-liked-8 { userId, tweetId, likedAt: clock.wall() }
    ]

  user -> retweet8(tweetId) in TweetFeed8(tweetId)
    on [user-authenticated-8(userId), tweet-exists-8(tweetId)]
    --[alreadyRetweeted]--> [retweet-rejected-8]
    --[default]--> [
      tweet-retweeted-8 { userId, tweetId, retweetedAt: clock.wall() }
    ]

  user -> deleteTweet8(tweetId) in TweetFeed8(tweetId)
    on [user-authenticated-8(userId), tweet-created-8(tweetId, userId)]
    --[!isOwner]--> [delete-rejected-8]
    --[default]--> [
      tweet-deleted-8 { tweetId, deletedAt: clock.wall() }
    ]

  tweet-created-8 { content, hashtags }
    --[count(tweet-created-8*(hashtag, window: 1h)) > 10000]--> trending-analyzer -> [
      trend-detected-8 { hashtag, volume, window: "1h", detectedAt: clock.wall() }
    ]

  tweet-liked-8 { userId, tweetId }
    -> notification-worker -> sendLikeNotification(tweetId, userId)

}

context Part9 {
  boundary TweetFeed9(tweetId)
  boundary UserTimeline9(userId)
  boundary UserFollows9(userId)

  readmodel UserTimeline9(userId) = [
    user-followed-9*(userId, targetUserId),
    tweet-created-9*(targetUserId),
    tweet-retweeted-9*(targetUserId)
  ] => {
    tweetId, userId, content, media, createdAt,
    likes: count(tweet-liked-9*(tweetId)),
    retweets: count(tweet-retweeted-9*(tweetId))
  }

  readmodel TweetDetails9(tweetId) = [tweet-created-9(tweetId)] => {
    content, media, createdAt, likes, retweets
  }

  readmodel UserProfile9(userId) = [user-created-9(userId), user-updated-9*(userId)] => {
    name, handle, bio, followers, following
  }

  user -> postTweet9(content, media?) in UserTimeline9(userId)
    on [user-authenticated-9(userId)]
    --[content.length > 280]--> [tweet-rejected-9]
    --[default]--> [
      tweet-created-9 { userId, content, media, createdAt: clock.wall() }
    ]

  user -> followUser9(targetUserId) in UserFollows9(userId)
    on [user-authenticated-9(userId), user-exists-9(targetUserId)]
    --[alreadyFollowing]--> [follow-rejected-9]
    --[default]--> [
      user-followed-9 { userId, targetUserId, followedAt: clock.wall() }
    ]

  user -> likeTweet9(tweetId) in TweetFeed9(tweetId)
    on [user-authenticated-9(userId), tweet-exists-9(tweetId)]
    --[alreadyLiked]--> [like-rejected-9]
    --[default]--> [
      tweet-liked-9 { userId, tweetId, likedAt: clock.wall() }
    ]

  user -> retweet9(tweetId) in TweetFeed9(tweetId)
    on [user-authenticated-9(userId), tweet-exists-9(tweetId)]
    --[alreadyRetweeted]--> [retweet-rejected-9]
    --[default]--> [
      tweet-retweeted-9 { userId, tweetId, retweetedAt: clock.wall() }
    ]

  user -> deleteTweet9(tweetId) in TweetFeed9(tweetId)
    on [user-authenticated-9(userId), tweet-created-9(tweetId, userId)]
    --[!isOwner]--> [delete-rejected-9]
    --[default]--> [
      tweet-deleted-9 { tweetId, deletedAt: clock.wall() }
    ]

  tweet-created-9 { content, hashtags }
    --[count(tweet-created-9*(hashtag, window: 1h)) > 10000]--> trending-analyzer -> [
      trend-detected-9 { hashtag, volume, window: "1h", detectedAt: clock.wall() }
    ]

  tweet-liked-9 { userId, tweetId }
    -> notification-worker -> sendLikeNotification(tweetId, userId)

}

context Part10 {
  boundary TweetFeed10(tweetId)
  boundary UserTimeline10(userId)
  boundary UserFollows10(userId)

  readmodel UserTimeline10(userId) = [
    user-followed-10*(userId, targetUserId),
    tweet-created-10*(targetUserId),
    tweet-retweeted-10*(targetUserId)
  ] => {
    tweetId, userId, content, media, createdAt,
    likes: count(tweet-liked-10*(tweetId)),
    retweets: count(tweet-retweeted-10*(tweetId))
  }

  readmodel TweetDetails10(tweetId) = [tweet-created-10(tweetId)] => {
    content, media, createdAt, likes, retweets
  }

  readmodel UserProfile10(userId) = [user-created-10(userId), user-updated-10*(userId)] => {
    name, handle, bio, followers, following
  }

  user -> postTweet10(content, media?) in UserTimeline10(userId)
    on [user-authenticated-10(userId)]
    --[content.length > 280]--> [tweet-rejected-10]
    --[default]--> [
      tweet-created-10 { userId, content, media, createdAt: clock.wall() }
    ]

  user -> followUser10(targetUserId) in UserFollows10(userId)
    on [user-authenticated-10(userId), user-exists-10(targetUserId)]
    --[alreadyFollowing]--> [follow-rejected-10]
    --[default]--> [
      user-followed-10 { userId, targetUserId, followedAt: clock.wall() }
    ]

  user -> likeTweet10(tweetId) in TweetFeed10(tweetId)
    on [user-authenticated-10(userId), tweet-exists-10(tweetId)]
    --[alreadyLiked]--> [like-rejected-10]
    --[default]--> [
      tweet-liked-10 { userId, tweetId, likedAt: clock.wall() }
    ]

  user -> retweet10(tweetId) in TweetFeed10(tweetId)
    on [user-authenticated-10(userId), tweet-exists-10(tweetId)]
    --[alreadyRetweeted]--> [retweet-rejected-10]
    --[default]--> [
      tweet-retweeted-10 { userId, tweetId, retweetedAt: clock.wall() }
    ]

  user -> deleteTweet10(tweetId) in TweetFeed10(tweetId)
    on [user-authenticated-10(userId), tweet-created-10(tweetId, userId)]
    --[!isOwner]--> [delete-rejected-10]
    --[default]--> [
      tweet-deleted-10 { tweetId, deletedAt: clock.wall() }
    ]

  tweet-created-10 { content, hashtags }
    --[count(tweet-created-10*(hashtag, window: 1h)) > 10000]--> trending-analyzer -> [
      trend-detected-10 { hashtag, volume, window: "1h", detectedAt: clock.wall() }
    ]

  tweet-liked-10 { userId, tweetId }
    -> notification-worker -> sendLikeNotification(tweetId, userId)

}

context Part11 {
  boundary TweetFeed11(tweetId)
  boundary UserTimeline11(userId)
  boundary UserFollows11(userId)

  readmodel UserTimeline11(userId) = [
    user-followed-11*(userId, targetUserId),
    tweet-created-11*(targetUserId),
    tweet-retweeted-11*(targetUserId)
  ] => {
    tweetId, userId, content, media, createdAt,
    likes: count(tweet-liked-11*(tweetId)),
    retweets: count(tweet-retweeted-11*(tweetId))
  }

  readmodel TweetDetails11(tweetId) = [tweet-created-11(tweetId)] => {
    content, media, createdAt, likes, retweets
  }

  readmodel UserProfile11(userId) = [user-created-11(userId), user-updated-11*(userId)] => {
    name, handle, bio, followers, following
  }

  user -> postTweet11(content, media?) in UserTimeline11(userId)
    on [user-authenticated-11(userId)]
    --[content.length > 280]--> [tweet-rejected-11]
    --[default]--> [
      tweet-created-11 { userId, content, media, createdAt: clock.wall() }
    ]

  user -> followUser11(targetUserId) in UserFollows11(userId)
    on [user-authenticated-11(userId), user-exists-11(targetUserId)]
    --[alreadyFollowing]--> [follow-rejected-11]
    --[default]--> [
      user-followed-11 { userId, targetUserId, followedAt: clock.wall() }
    ]

  user -> likeTweet11(tweetId) in TweetFeed11(tweetId)
    on [user-authenticated-11(userId), tweet-exists-11(tweetId)]
    --[alreadyLiked]--> [like-rejected-11]
    --[default]--> [
      tweet-liked-11 { userId, tweetId, likedAt: clock.wall() }
    ]

  user -> retweet11(tweetId) in TweetFeed11(tweetId)
    on [user-authenticated-11(userId), tweet-exists-11(tweetId)]
    --[alreadyRetweeted]--> [retweet-rejected-11]
    --[default]--> [
      tweet-retweeted-11 { userId, tweetId, retweetedAt: clock.wall() }
    ]

  user -> deleteTweet11(tweetId) in TweetFeed11(tweetId)
    on [user-authenticated-11(userId), tweet-created-11(tweetId, userId)]
    --[!isOwner]--> [delete-rejected-11]
    --[default]--> [
      tweet-deleted-11 { tweetId, deletedAt: clock.wall() }
    ]

  tweet-created-11 { content, hashtags }
    --[count(tweet-created-11*(hashtag, window: 1h)) > 10000]--> trending-analyzer -> [
      trend-detected-11 { hashtag, volume, window: "1h", detectedAt: clock.wall() }
    ]

  tweet-liked-11 { userId, tweetId }
    -> notification-worker -> sendLikeNotification(tweetId, userId)

}

context Part12 {
  boundary TweetFeed12(tweetId)
  boundary UserTimeline12(userId)
  boundary UserFollows12(userId)

  readmodel UserTimeline12(userId) = [
    user-followed-12*(userId, targetUserId),
    tweet-created-12*(targetUserId),
    tweet-retweeted-12*(targetUserId)
  ] => {
    tweetId, userId, content, media, createdAt,
    likes: count(tweet-liked-12*(tweetId)),
    retweets: count(tweet-retweeted-12*(tweetId))
  }

  readmodel TweetDetails12(tweetId) = [tweet-created-12(tweetId)] => {
    content, media, createdAt, likes, retweets
  }

  readmodel UserProfile12(userId) = [user-created-12(userId), user-updated-12*(userId)] => {
    name, handle, bio, followers, following
  }

  user -> postTweet12(content, media?) in UserTimeline12(userId)
    on [user-authenticated-12(userId)]
    --[content.length > 280]--> [tweet-rejected-12]
    --[default]--> [
      tweet-created-12 { userId, content, media, createdAt: clock.wall() }
    ]

  user -> followUser12(targetUserId) in UserFollows12(userId)
    on [user-authenticated-12(userId), user-exists-12(targetUserId)]
    --[alreadyFollowing]--> [follow-rejected-12]
    --[default]--> [
      user-followed-12 { userId, targetUserId, followedAt: clock.wall() }
    ]

  user -> likeTweet12(tweetId) in TweetFeed12(tweetId)
    on [user-authenticated-12(userId), tweet-exists-12(tweetId)]
    --[alreadyLiked]--> [like-rejected-12]
    --[default]--> [
      tweet-liked-12 { userId, tweetId, likedAt: clock.wall() }
    ]

  user -> retweet12(tweetId) in TweetFeed12(tweetId)
    on [user-authenticated-12(userId), tweet-exists-12(tweetId)]
    --[alreadyRetweeted]--> [retweet-rejected-12]
    --[default]--> [
      tweet-retweeted-12 { userId, tweetId, retweetedAt: clock.wall() }
    ]

  user -> deleteTweet12(tweetId) in TweetFeed12(tweetId)
    on [user-authenticated-12(userId), tweet-created-12(tweetId, userId)]
    --[!isOwner]--> [delete-rejected-12]
    --[default]--> [
      tweet-deleted-12 { tweetId, deletedAt: clock.wall() }
    ]

  tweet-created-12 { content, hashtags }
    --[count(tweet-created-12*(hashtag, window: 1h)) > 10000]--> trending-analyzer -> [
      trend-detected-12 { hashtag, volume, window: "1h", detectedAt: clock.wall() }
    ]

  tweet-liked-12 { userId, tweetId }
    -> notification-worker -> sendLikeNotification(tweetId, userId)

}

context Part13 {
  boundary TweetFeed13(tweetId)
  boundary UserTimeline13(userId)
  boundary UserFollows13(userId)

  readmodel UserTimeline13(userId) = [
    user-followed-13*(userId, targetUserId),
    tweet-created-13*(targetUserId),
    tweet-retweeted-13*(targetUserId)
  ] => {
    tweetId, userId, content, media, createdAt,
    likes: count(tweet-liked-13*(tweetId)),
    retweets: count(tweet-retweeted-13*(tweetId))
  }

  readmodel TweetDetails13(tweetId) = [tweet-created-13(tweetId)] => {
    content, media, createdAt, likes, retweets
  }

  readmodel UserProfile13(userId) = [user-created-13(userId), user-updated-13*(userId)] => {
    name, handle, bio, followers, following
  }

  user -> postTweet13(content, media?) in UserTimeline13(userId)
    on [user-authenticated-13(userId)]
    --[content.length > 280]--> [tweet-rejected-13]
    --[default]--> [
      tweet-created-13 { userId, content, media, createdAt: clock.wall() }
    ]

  user -> followUser13(targetUserId) in UserFollows13(userId)
    on [user-authenticated-13(userId), user-exists-13(targetUserId)]
    --[alreadyFollowing]--> [follow-rejected-13]
    --[default]--> [
      user-followed-13 { userId, targetUserId, followedAt: clock.wall() }
    ]

  user -> likeTweet13(tweetId) in TweetFeed13(tweetId)
    on [user-authenticated-13(userId), tweet-exists-13(tweetId)]
    --[alreadyLiked]--> [like-rejected-13]
    --[default]--> [
      tweet-liked-13 { userId, tweetId, likedAt: clock.wall() }
    ]

  user -> retweet13(tweetId) in TweetFeed13(tweetId)
    on [user-authenticated-13(userId), tweet-exists-13(tweetId)]
    --[alreadyRetweeted]--> [retweet-rejected-13]
    --[default]--> [
      tweet-retweeted-13 { userId, tweetId, retweetedAt: clock.wall() }
    ]

  user -> deleteTweet13(tweetId) in TweetFeed13(tweetId)
    on [user-authenticated-13(userId), tweet-created-13(tweetId, userId)]
    --[!isOwner]--> [delete-rejected-13]
    --[default]--> [
      tweet-deleted-13 { tweetId, deletedAt: clock.wall() }
    ]

  tweet-created-13 { content, hashtags }
    --[count(tweet-created-13*(hashtag, window: 1h)) > 10000]--> trending-analyzer -> [
      trend-detected-13 { hashtag, volume, window: "1h", detectedAt: clock.wall() }
    ]

  tweet-liked-13 { userId, tweetId }
    -> notification-worker -> sendLikeNotification(tweetId, userId)

}
