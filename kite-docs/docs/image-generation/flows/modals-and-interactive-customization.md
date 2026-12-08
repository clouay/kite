---
sidebar_position: 4
---

# Modals & Interactive Customization

Modals (`suspend_response_modal`) and response buttons allow users to pick leaderboard members, themes, titles, and custom background uploads interactively.

## Supported Modal Inputs for Image Flows

| Modal Component | Expression | Typical Template Input |
| --- | --- | --- |
| `user_select` (`max_values: 5`) | `{{pickedAll('leaderboard_users')}}` | Passed to JS or directly to a Repeater |
| `string_select` | `{{input('theme_color')}}` | Passed to `accent_color` / theme parser |
| `text_input` | `{{input('card_title')}}` | Mapped to text/stat placeholders |
| `checkbox` | `{{input('show_flair')}}` | Mapped to `show_if` boolean strings |
| `file_upload` | `{{picked('bg_file')?.url ?? ''}}` | Mapped to custom background `image_url` |

## Interaction Timing Rules

- A `suspend_response_modal` block **must** respond immediately without a preceding `action_response_defer`.
- Place `action_response_defer` **after** the modal node resumes if user lookups, JavaScript execution, or image rendering could take near or over 3 seconds.
- Earlier resume contexts (`arg()`, `result()`, `pickedAll()`) stay accessible across subsequent button clicks and chained modals.
