---
sidebar_position: 5
---

# JavaScript Leaderboard Assembly

A **Run JavaScript** (`action_javascript_run`) block transforms selected users, stored variables, or HTTP responses into formatted leaderboard arrays and card variables.

## Minimal Leaderboard Builder Example

```javascript
const picked = Array.isArray(input.lb_users) && input.lb_users.length > 0
  ? input.lb_users.slice(0, 5)
  : [input.featured];

const defaultScores = [9850, 7420, 5100, 3200, 1900];
const leaderboard = picked.map((u, idx) => ({
  id: String(u.id || idx),
  name: u.display_name || u.username || ("User " + (idx + 1)),
  avatar: u.avatar_url || "",
  score: (defaultScores[idx] || 1000).toLocaleString("en-US") + " XP",
}));

return {
  leaderboard,
  top_name: leaderboard[0].name,
  top_avatar: leaderboard[0].avatar,
  top_score: leaderboard[0].score,
};
```

Bind `{{result('js_node').leaderboard}}` directly to a Repeater's `{{leaderboard}}` input.
