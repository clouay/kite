---
sidebar_position: 9
---

# Variable Field Input

`VariableFieldInput` (`{ }` button beside supported layer fields) creates, inserts, renames, and removes `{{placeholder}}` tokens.

## Picker Sections

1. **Create unique `{{suggestion}}` / Wrap as `{{selected}}`**: Generates an unused placeholder name derived from the field context, incrementing suffixes (`title`, `title_2`, `title_3`) to prevent unintended collisions with existing layers. If text is highlighted before opening the picker, offers to wrap that selection into a variable token.
2. **In This Template**: Lists all active placeholders already used elsewhere in the template with their sample previews and `Auto` indicators.
3. **Built-in Flow Data (Editable in Block)**: Lists standard Discord context placeholders grouped by **Command User**, **Server**, and **Channel**.
4. **Custom Insert**: Typing an arbitrary identifier and pressing `Enter` or clicking **Insert `{{...}}`** inserts the variable and initializes a sensible mock value in `sample_data` if none exists.

Clicking a variable badge below the input enables inline renaming (which updates both the field string and matching `sample_data` key) or quick removal.
