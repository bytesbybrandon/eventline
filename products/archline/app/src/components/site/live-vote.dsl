actor Viewer { auth: session }

boundary Ballots(voterId) @arch.shard(voterId)

readmodel Tally(pollId) = [vote-cast*(pollId)] => {
  choice, votes
}

viewer -> castVote(pollId, voterId, choice) in Ballots(voterId)
on [poll-opened(pollId)]
  --[alreadyVoted]--> [vote-rejected]
  --[default]--> [
    vote-cast { pollId, voterId, choice, castAt: clock.wall() }
  ]
