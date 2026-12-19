# Data Model: Reject readmodel from [...] with a hint

No entity changes.
The parsed model gains no field; a text that used to give a policy on an event called `readmodel` or `view` now gives a `ParseError { message, line }`, and `readmodel from [a] = [E] => { a }` now gives a read model named `from`, shaped as every other read model.
The `automation-reads-event` finding keeps its fields; only its message changes for an event named `readmodel` or `view`.
