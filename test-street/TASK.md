# Task: add a building

Add one building to the test street.

1. Look in `buildings/`. A plot is free if it has no `lot-XX.json` file. Plots go from 01 to 12.
2. Create `buildings/lot-XX.json` for one free plot. Use `buildings/lot-02.json` as an example.
3. From `test-street/`, run `node check.mjs` and fix your file until it passes.
4. Commit that single file and open a pull request to `Commonyard/platform` titled `Add building on plot XX`.

If you cannot push to `Commonyard/platform`, do not look for a way around it. Tell the person that they need to work from their own copy (way B in `README.md`).

## The file

| Field | Value |
| --- | --- |
| `lot` | Plot number, 1 to 12, same as in the file name |
| `author` | Name to show, 1 to 40 characters. Ask the person, or use their GitHub name |
| `floors` | 2 to 7 |
| `wall`, `shutters`, `door` | Colours written like `#e8dcc4` |
| `roof` | `flat`, `gable` or `mansard` |
| `balconies` | `true` or `false` |
| `shop` | `null`, or `{ "name": "...", "color": "#1f4d3a" }` with a name of 1 to 24 characters |

Odd plots are on the left side of the street, even plots on the right. Look at the neighbours and choose something that goes well with them. Do not use real brands.
