# Data model: The Model aspect, second slice

No saved project changes.

## View, per open project, in memory

| Field | Values | Starts as | PR |
|---|---|---|---|
| `diagram` | `eventmodel`, `context`, `contextmap`, `flow` | `eventmodel` | A |
| `selected` | a box id, or none | none | A |
| `zoom` | fit, fit width, fit height, or a scale from 0.2 to 3 | 1, full size | A |
| `unfolded` | yes or no | no | B |
| `context` | undecided, or overview, everything or a context's name, with the names of the contexts and statements there were then; another model, one with under half of its names from before, is undecided again | undecided: a large model gives overview, others everything | B |
| `links` | on or off; off while a context is drawn | off | B |
| `profile` | `core`, `workshop`, `eventmodeling`, `slicerm` | `core` | C |

Opening another project starts a new view, and with it a new drawing.
A diagram the model no longer has becomes `eventmodel`.
A selected box that is no longer drawn becomes the one its name was retyped to, or none.

## Address

`#project=<id>`, then `&side=model` or `&side=architecture` once a side was chosen.
No side, an unknown one, or one the project does not have shows Model.
Screens can add its own value later; an unsaved draft has no address, as today.

## Choices kept in the browser

| Key | Value |
|---|---|
| `productline.v1.ui.looseEnds` | `on` or `off`, off at first |
| `productline.v1.ui.lightBoard` | `on` or `off`, off at first |
| `productline.v1.ui.split` | whole percent from 20 to 70, 38 at first; anything else is read as 38 |
| `productline.v1.ui.textHidden` | `on` or `off`, off at first |

## Engine state, per page

`waiting`, `ready` with the engine, or `failed`; "Try again" goes from `failed` to `waiting`.

## Drawing

| State | When | Shown |
|---|---|---|
| none yet | the engine is waiting or failed | "Loading the drawing", or the failure and "Try again" |
| empty | the model has no command, event, read model or policy | how to start |
| current | the text parses | the drawing |
| behind | the text does not parse, and one drew before in this project | that drawing and the parser's error |
| nothing drawn | the text does not parse and none drew before | the parser's error |

## Box, read from the SVG

`id`, `kind`, `label`, `lines` as ranges, and `of` when it repeats another box; an arrow has `from` and `to`.
