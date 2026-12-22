# Data Model: Name both files and lines for repeated workers, events and flows in a folder model

No entity changes.
`ParseError { message, line }` gains `first` on the worker, flow and event repeats and the policy-name clash, as the #51 repeats already have it; its message is unchanged.
The folder loader's error keeps its shape: `{ message, file, line }`, with a file-relative line.
