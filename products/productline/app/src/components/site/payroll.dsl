actor Employer { auth: session }
actor Staff { auth: session }

boundary Salaries(staffId) @arch.shard(staffId)
boundary Payouts(payoutId) @arch.shard(payoutId)

readmodel Balance(staffId) = [salary-paid*(staffId), payout-requested*(staffId)] => {
  amount, updatedAt
}

employer -> paySalary(runId, staffId) in Salaries(staffId)
on [payrun-approved(runId)]
  --[alreadyPaid]--> [salary-rejected]
  --[default]--> [
    salary-paid { runId, staffId, paidAt: clock.wall() }
  ]

staff -> withdraw(payoutId, staffId) in Payouts(payoutId)
on [salary-paid(staffId)]
  --[default]--> [
    payout-requested { payoutId, staffId, requestedAt: clock.wall() }
  ]

payout-requested { payoutId }
  --[default]--> bank-transfer -> [
    payout-sent { payoutId, sentAt: clock.wall() }
  ]
